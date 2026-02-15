/**
 * Service API pour la communication avec le backend
 * Centralise toutes les requêtes HTTP vers PromptChain API
 */

import axios, { AxiosInstance } from 'axios';
import { AuthResponse, LoginCredentials, RegisterCredentials, UpdateProfileData, User } from '@/types/auth';
import { Web3NonceResponse, Web3VerifyRequest, Web3LoginResponse } from '@/types/web3';
import { WalletsListResponse, WalletResponse, WalletNonceResponse, ChainType } from '@/types/wallets';

class ApiService {
  private api: AxiosInstance;
  private readonly BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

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
            // Redirection vers login géré par le contexte
            throw refreshError;
          }
        }

        return Promise.reject(error);
      }
    );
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
  async loginWithWeb3(
    walletAddress: string,
    signMessage: (message: string) => Promise<string>,
    chainType: ChainType = 'ethereum',
  ): Promise<Web3LoginResponse> {
    try {
      // 1. Obtenir le nonce du backend
      const nonceResponse = await this.getWeb3Nonce(walletAddress);
      
      // 2. Créer le message de signature
      const message = chainType === 'hedera'
        ? this.createHederaMessage({
            address: walletAddress,
            nonce: nonceResponse.nonce,
            statement: 'Sign in to PromptChain',
          })
        : this.createSiweMessage({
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
      `promptchain.app wants you to sign in with your Ethereum account:\n` +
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
   * Create Hedera verification message
   */
  private createHederaMessage(params: {
    address: string;
    nonce: string;
    statement?: string;
  }): string {
    const { address, nonce, statement = 'Verify wallet ownership for PromptChain' } = params;
    const now = new Date().toISOString();

    return (
      `PromptChain Wallet Verification\n` +
      `Account: ${address}\n` +
      `${statement}\n` +
      `Nonce: ${nonce}\n` +
      `Issued At: ${now}`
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
   * Obtenir le profil de l'utilisateur connecté
   */
  async getCurrentUser(): Promise<User> {
    const response = await this.api.get<User>('/users/me');
    return response.data;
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

  // ====== WALLET MANAGEMENT ======

  /**
   * List all wallets for the authenticated user
   */
  async getWallets(): Promise<WalletsListResponse> {
    const response = await this.api.get<WalletsListResponse>('/wallets');
    return response.data;
  }

  /**
   * Connect a new wallet (create + verify)
   */
  async connectWallet(
    walletAddress: string,
    chainType: ChainType,
    signMessage: (message: string) => Promise<string>,
    label?: string,
  ): Promise<WalletResponse> {
    try {
      // 1. Create wallet connection
      const created = await this.api.post<WalletResponse>('/wallets', {
        address: walletAddress,
        chainType,
        label,
      });

      // 2. Generate nonce
      const nonceResponse = await this.api.post<WalletNonceResponse>(
        `/wallets/${created.data.id}/nonce`,
        {},
      );

      // 3. Create message based on chain type
      const message = chainType === 'hedera'
        ? this.createHederaMessage({
            address: walletAddress,
            nonce: nonceResponse.data.nonce,
          })
        : this.createSiweMessage({
            address: walletAddress,
            nonce: nonceResponse.data.nonce,
            statement: 'Link your wallet to PromptChain',
          });

      // 4. Sign message
      const signature = await signMessage(message);

      // 5. Verify wallet
      const verified = await this.api.post<WalletResponse>(
        `/wallets/${created.data.id}/verify`,
        { message, signature } as Web3VerifyRequest,
      );

      return verified.data;
    } catch (error) {
      console.error('Wallet connection error:', error);
      throw error;
    }
  }

  /**
   * Set primary wallet
   */
  async setPrimaryWallet(walletId: string): Promise<WalletResponse> {
    const response = await this.api.patch<WalletResponse>(
      `/wallets/${walletId}/set-primary`,
    );
    return response.data;
  }

  /**
   * Update wallet label
   */
  async updateWalletLabel(walletId: string, label: string): Promise<WalletResponse> {
    const response = await this.api.patch<WalletResponse>(
      `/wallets/${walletId}/label`,
      { label },
    );
    return response.data;
  }

  /**
   * Disconnect a wallet by id
   */
  async disconnectWalletById(walletId: string): Promise<{ success: boolean; message: string }> {
    const response = await this.api.delete<{ success: boolean; message: string }>(
      `/wallets/${walletId}`,
    );
    return response.data;
  }

  /**
   * Disconnect primary wallet (fallback)
   */
  async disconnectWallet(): Promise<{ success: boolean; message: string }> {
    const wallets = await this.getWallets();
    if (!wallets.primaryWallet) {
      throw new Error('No primary wallet to disconnect');
    }
    return this.disconnectWalletById(wallets.primaryWallet.id);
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
}

export const apiService = new ApiService();
