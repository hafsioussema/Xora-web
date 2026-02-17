/**
 * Service API pour la communication avec le backend
 * Centralise toutes les requêtes HTTP vers PromptChain API
 */

import axios, { AxiosInstance } from 'axios';
import { AuthResponse, LoginCredentials, RegisterCredentials, UpdateProfileData, User } from '@/types/auth';
import { Web3NonceResponse, Web3VerifyRequest, Web3LoginResponse } from '@/types/web3';
import { NFTGenerationRequest, NFTGenerationResponse, GeneratedNFT } from '@/types/nft';

class ApiService {
  private api: AxiosInstance;
  private readonly BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001') + '/api';
  private onUnauthorized: (() => void) | null = null;

  constructor() {
    this.api = axios.create({
      baseURL: this.BASE_URL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Interceptor pour ajouter le token JWT aux requêtes
    this.api.interceptors.request.use(
      (config) => {
        const token = this.getAccessToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Interceptor pour gérer les réponses et les erreurs
    this.api.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;

        // Don't retry for logout requests
        // Don't retry for logout or login requests
        const isLogoutRequest = originalRequest.url?.includes('/auth/logout');
        const isLoginRequest = originalRequest.url?.includes('/auth/login');

        if (error.response?.status === 401 && !originalRequest._retry && !isLogoutRequest && !isLoginRequest) {
          originalRequest._retry = true;

          try {
            const refreshToken = this.getRefreshToken();
            if (!refreshToken) {
              throw new Error('No refresh token available');
            }

            const response = await axios.post(`${this.BASE_URL}/auth/refresh`, {
              refresh_token: refreshToken,
            });

            this.setTokens(response.data.access_token, response.data.refresh_token);
            originalRequest.headers.Authorization = `Bearer ${response.data.access_token}`;
            return this.api(originalRequest);
          } catch (refreshError) {
            this.clearTokens();
            // Trigger redirection via callback
            if (this.onUnauthorized) {
              this.onUnauthorized();
            }
            throw refreshError;
          }
        }

        return Promise.reject(error);
      }
    );
  }

  /**
   * Register a callback to be called when the user is unauthorized (401)
   * and token refresh fails.
   */
  setUnauthorizedCallback(callback: () => void): void {
    this.onUnauthorized = callback;
  }

  // ====== AUTHENTIFICATION ======

  /**
   * Enregistrer un nouvel utilisateur
   */
  async register(credentials: RegisterCredentials): Promise<AuthResponse> {
    const response = await this.api.post<AuthResponse>('/auth/register', credentials);
    return response.data;
  }

  /**
   * Connexion utilisateur
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const response = await this.api.post<AuthResponse>('/auth/login', credentials);
    return response.data;
  }

  // ====== WEB3 AUTHENTIFICATION ======

  /**
   * Obtenir un nonce pour l'authentification Web3
   */
  async getWeb3Nonce(walletAddress: string): Promise<Web3NonceResponse> {
    const response = await this.api.get<Web3NonceResponse>(
      `/auth/web3/nonce?walletAddress=${walletAddress}`
    );
    return response.data;
  }

  /**
   * Vérifier la signature Web3 et obtenir les tokens JWT
   */
  async verifyWeb3Signature(verifyRequest: Web3VerifyRequest): Promise<Web3LoginResponse> {
    const response = await this.api.post<Web3LoginResponse>('/auth/web3/verify', verifyRequest);
    return response.data;
  }

  /**
   * Authentification complète avec Web3 (nonce + verify)
   */
  async loginWithWeb3(walletAddress: string, signMessage: (message: string) => Promise<string>): Promise<Web3LoginResponse> {
    try {
      // 1. Obtenir le nonce du backend
      const nonceResponse = await this.getWeb3Nonce(walletAddress);

      // 2. Créer le message SIWE
      const message = this.createSiweMessage({
        address: walletAddress,
        nonce: nonceResponse.nonce,
      });

      // 3. Demander la signature au wallet
      const signature = await signMessage(message);

      // 4. Vérifier la signature sur le backend
      const authResponse = await this.verifyWeb3Signature({
        message,
        signature,
      });

      return authResponse;
    } catch (error) {
      console.error('Web3 login error:', error);
      throw error;
    }
  }

  /**
   * Crée un message SIWE au format standard EIP-4361
   */
  private createSiweMessage(params: {
    address: string;
    nonce: string;
    domain?: string;
    chainId?: number;
    statement?: string;
    uri?: string;
  }): string {
    const {
      address,
      nonce,
      domain = typeof window !== 'undefined' ? window.location.host : 'promptchain.app',
      chainId = 1,
      statement = 'Sign in to PromptChain',
      uri = typeof window !== 'undefined' ? window.location.origin : 'https://promptchain.app',
    } = params;

    const now = new Date();
    const iso8601 = now.toISOString();

    return (
      `promptchain.app wants you to sign in with your Hedera account:\n` +
      `${address}\n` +
      `\n` +
      `${statement}\n` +
      `\n` +
      `URI: ${uri}\n` +
      `Version: 1\n` +
      `Chain ID: ${chainId}\n` +
      `Nonce: ${nonce}\n` +
      `Issued At: ${iso8601}`
    );
  }

  /**
   * Déconnexion utilisateur
   */
  async logout(): Promise<void> {
    try {
      const token = this.getAccessToken();
      if (token) {
        await this.api.post('/auth/logout');
      }
    } catch (error) {
      // Ignore errors during logout - we still want to clear tokens
      console.warn('Logout API call failed, clearing tokens anyway');
    } finally {
      this.clearTokens();
    }
  }

  /**
   * Rafraîchir le token d'accès
   */
  async refreshToken(): Promise<{ access_token: string; refresh_token: string }> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await this.api.post('/auth/refresh', {
      refresh_token: refreshToken,
    });
    return response.data;
  }

  // ====== UTILISATEUR ======

  /**
   * Obtient le profil de l'utilisateur connecté
   */
  async getCurrentUser(): Promise<User | null> {
    if (!this.isAuthenticated()) {
      return null;
    }
    try {
      const response = await this.api.get<User>('/users/me');
      return response.data;
    } catch (error) {
      return null;
    }
  }

  /**
   * Mettre à jour le profil utilisateur
   */
  async updateProfile(data: UpdateProfileData): Promise<User> {
    const response = await this.api.put<User>('/users/profile', data);
    return response.data;
  }

  /**
   * Obtenir tous les utilisateurs
   */
  async getAllUsers(): Promise<User[]> {
    const response = await this.api.get<User[]>('/users');
    return response.data;
  }

  // ====== WALLET LINKING ======

  /**
   * Obtenir un nonce pour lier un wallet (endpoint authentifié)
   */
  private async getWalletLinkNonce(walletAddress: string): Promise<Web3NonceResponse> {
    const response = await this.api.get<Web3NonceResponse>(
      `/auth/wallet/nonce?walletAddress=${walletAddress}`,
    );
    return response.data;
  }

  /**
   * Vérifier la signature Web3 pour lier le wallet
   */
  private async verifyWalletLink(verifyRequest: Web3VerifyRequest): Promise<{ success: boolean; user: User; message: string }> {
    const response = await this.api.post<{ success: boolean; user: User; message: string }>(
      '/auth/wallet/verify',
      verifyRequest,
    );
    return response.data;
  }

  /**
   * Connecter un wallet au compte existant (flux complet nonce + verify)
   */
  async connectWallet(
    walletAddress: string,
    signMessage: (message: string) => Promise<string>,
  ): Promise<{ success: boolean; user: User; message: string }> {
    try {
      // 1. Obtenir le nonce du backend
      const nonceResponse = await this.getWalletLinkNonce(walletAddress);

      // 2. Créer le message SIWE
      const message = this.createSiweMessage({
        address: walletAddress,
        nonce: nonceResponse.nonce,
        statement: 'Link your wallet to PromptChain',
      });

      // 3. Demander la signature au wallet
      const signature = await signMessage(message);

      // 4. Vérifier la signature et lier le wallet
      const linkResponse = await this.verifyWalletLink({
        message,
        signature,
      });

      return linkResponse;
    } catch (error) {
      console.error('Wallet connection error:', error);
      throw error;
    }
  }

  /**
   * Déconnecter (délier) le wallet du compte existant
   */
  async disconnectWallet(): Promise<{ success: boolean; message: string }> {
    const response = await this.api.post<{ success: boolean; message: string }>(
      '/auth/wallet/disconnect',
    );
    return response.data;
  }

  // ====== NFT GENERATION ======

  /**
   * Générer des NFTs
   */
  async generateNFT(request: NFTGenerationRequest): Promise<NFTGenerationResponse> {
    const response = await this.api.post<NFTGenerationResponse>('/nft/generate', request);
    return response.data;
  }

  /**
   * Récupérer les NFTs de l'utilisateur
   */
  async getUserNFTs(): Promise<GeneratedNFT[]> {
    try {
      console.log('[getUserNFTs] isAuthenticated:', this.isAuthenticated());
      console.log('[getUserNFTs] token:', this.getAccessToken()?.substring(0, 20) + '...');
      const response = await this.api.get<GeneratedNFT[]>('/nft/user');
      console.log('[getUserNFTs] response data:', response.data);
      return response.data;
    } catch (error: any) {
      console.log('Error fetching user NFTs:', error);
      return [];
    }
  }

  /**
   * Récupérer un NFT par son ID
   */
  async getNFTById(id: string): Promise<GeneratedNFT> {
    const response = await this.api.get<GeneratedNFT>(`/nft/${id}`);
    return response.data;
  }

  // ====== TOKEN MANAGEMENT ======

  /**
   * Stocker les tokens dans le localStorage
   */
  setTokens(accessToken: string, refreshToken: string): void {
    if (typeof window !== 'undefined') {
      console.log('Saving tokens to localStorage');
      localStorage.setItem('access_token', accessToken);
      localStorage.setItem('refresh_token', refreshToken);
      console.log('Token saved:', accessToken ? 'Yes' : 'No');
    }
  }

  /**
   * Récupérer le token d'accès
   */
  getAccessToken(): string | null {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('access_token');
    }
    return null;
  }

  /**
   * Récupérer le token de rafraîchissement
   */
  private getRefreshToken(): string | null {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('refresh_token');
    }
    return null;
  }

  /**
   * Supprimer les tokens
   */
  clearTokens(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
    }
  }

  /**
   * Vérifier si l'utilisateur est authentifié
   */
  isAuthenticated(): boolean {
    return this.getAccessToken() !== null;
  }

  // ====== CONTRACT HISTORY ======

  /**
   * List all contracts (paginated)
   */
  async getContracts(limit: number = 20, skip: number = 0): Promise<{ contracts: any[]; total: number }> {
    const response = await this.api.get('/contracts', { params: { limit, skip } });
    return response.data;
  }

  /**
   * Get a contract by ID
   */
  async getContractById(contractId: string): Promise<any> {
    const response = await this.api.get(`/contracts/${contractId}`);
    return response.data;
  }

  /**
   * Search contracts
   */
  async searchContracts(query: string, status?: string): Promise<any[]> {
    const response = await this.api.post('/contracts/search', { query, status });
    return response.data;
  }

  /**
   * Delete a contract
   */
  async deleteContract(contractId: string): Promise<void> {
    await this.api.post(`/contracts/${contractId}/delete`);
  }

  /**
   * Get global contract stats
   */
  async getContractStats(): Promise<{ total: number; successful: number; deployed: number; byNetwork: Record<string, number> }> {
    const response = await this.api.get('/contracts/stats');
    return response.data;
  }

  /**
   * Update contract status
   */
  async updateContractStatus(contractId: string, status: 'draft' | 'validated' | 'deployed' | 'archived'): Promise<any> {
    const response = await this.api.post(`/contracts/${contractId}/status`, { status });
    return response.data;
  }
}

export const apiService = new ApiService();
