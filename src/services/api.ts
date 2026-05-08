/**
 * Service API pour la communication avec le backend
 * Centralise toutes les requêtes HTTP vers PromptChain API
 */

import axios, { AxiosHeaders, AxiosInstance } from 'axios';
import { SiweMessage } from 'siwe';
import { AuthResponse, LoginCredentials, RegisterCredentials, UpdateProfileData, User } from '@/types/auth';
import { Web3NonceResponse, Web3VerifyRequest, Web3LoginResponse } from '@/types/web3';
import { NFTGenerationRequest, NFTGenerationResponse, GeneratedNFT } from '@/types/nft';
import {
  MarketplaceListing, MarketplaceOffer, CreateListingRequest,
  CreateOfferRequest, FilterListingsParams, ListingsResponse,
  LiveNFTListing, LiveListingsResponse,
} from '@/types/marketplace';
import { ChatMessage } from '@/components/chat/types';
import { API_SERVER_DOWN_EVENT, API_SERVER_UP_EVENT, AUTH_FORCE_LOGOUT_EVENT } from '@/constants/events';

export interface WebMakerBillingStatus {
  pcttCost: number;
  freeTrialLimit: number;
  freeTrialUsed: number;
  freeTrialRemaining: number;
  pcttBalance: number;
  canGenerate: boolean;
  nextChargeType: 'trial' | 'pctt';
}

// Multiple IPFS gateways to try in order
const IPFS_GATEWAYS = [
  'https://nftstorage.link/ipfs/',
  'https://cloudflare-ipfs.com/ipfs/',
  'https://ipfs.io/ipfs/',
  'https://dweb.link/ipfs/',
];

export function resolveImageUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (url.startsWith('ipfs://')) {
    return IPFS_GATEWAYS[0] + url.slice(7);
  }
  // Swap slow ipfs.io for faster nftstorage.link
  if (url.includes('ipfs.io/ipfs/')) {
    return url.replace('https://ipfs.io/ipfs/', IPFS_GATEWAYS[0]);
  }
  return url;
}


class ApiService {
  private api: AxiosInstance;
  private readonly BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001') + '/api';
  private onUnauthorized: (() => void) | null = null;
  private serverDownNotified = false;

  constructor() {
    this.api = axios.create({
      baseURL: this.BASE_URL,
      timeout: 120000, // 2 min — compilation & AI audit can take 30s+
      headers: { 'Content-Type': 'application/json' },
    });

    this.api.interceptors.request.use(
      (config) => {
        const token = this.getAccessToken();
        const userId = this.getDebugUserId();
        const headers = AxiosHeaders.from(config.headers);

        if (token) headers.set('Authorization', `Bearer ${token}`);
        if (userId) headers.set('x-user-id', userId);

        config.headers = headers;
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.api.interceptors.response.use(
      (response) => {
        this.emitServerUp();
        return response;
      },
      async (error) => {
        const originalRequest = error.config || {};
        const status = error?.response?.status;
        const isLogoutRequest = originalRequest.url?.includes('/auth/logout');
        const isLoginRequest = originalRequest.url?.includes('/auth/login');
        const isRefreshRequest = originalRequest.url?.includes('/auth/refresh');

        const isCanceled = error?.code === 'ERR_CANCELED';
        if (!isCanceled && (!error?.response || status >= 500)) {
          this.emitServerDown();
        }

        if (status === 401 && !originalRequest._retry && !isLogoutRequest && !isLoginRequest && !isRefreshRequest) {
          originalRequest._retry = true;
          try {
            const refreshToken = this.getRefreshToken();
            if (!refreshToken) throw new Error('No refresh token available');
            const response = await axios.post(`${this.BASE_URL}/auth/refresh`, { refresh_token: refreshToken });
            this.setTokens(response.data.access_token, response.data.refresh_token);
            originalRequest.headers = originalRequest.headers || {};
            originalRequest.headers.Authorization = `Bearer ${response.data.access_token}`;
            this.emitServerUp();
            return this.api(originalRequest);
          } catch (refreshError) {
            this.clearTokens();
            this.emitForceLogout();
            // Trigger redirection via callback
            if (this.onUnauthorized) {
              this.onUnauthorized();
            }
            throw refreshError;
          }
        }

        if (status === 401) {
          this.clearTokens();
          this.emitForceLogout();
          if (this.onUnauthorized) {
            this.onUnauthorized();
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

  private emitForceLogout(): void {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new Event(AUTH_FORCE_LOGOUT_EVENT));
  }

  private emitServerDown(): void {
    if (typeof window === 'undefined') return;
    if (this.serverDownNotified) return;
    this.serverDownNotified = true;
    window.dispatchEvent(new Event(API_SERVER_DOWN_EVENT));
  }

  private emitServerUp(): void {
    if (typeof window === 'undefined') return;
    if (!this.serverDownNotified) return;
    this.serverDownNotified = false;
    window.dispatchEvent(new Event(API_SERVER_UP_EVENT));
  }

  // ====== AUTHENTIFICATION ======

  /**
   * Enregistrer un nouvel utilisateur
   */
  async register(credentials: RegisterCredentials): Promise<AuthResponse> {
    const response = await this.api.post<AuthResponse>('/auth/register', credentials);
    return response.data;
  }

  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const response = await this.api.post<AuthResponse>('/auth/login', credentials);
    return response.data;
  }

  async logout(): Promise<void> {
    try {
      if (this.getAccessToken()) await this.api.post('/auth/logout');
    } catch {
      console.warn('Logout API call failed, clearing tokens anyway');
    } finally {
      this.clearTokens();
    }
  }

  async refreshToken(): Promise<{ access_token: string; refresh_token: string }> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) throw new Error('No refresh token available');
    const response = await this.api.post('/auth/refresh', { refresh_token: refreshToken });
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

  async getContractStats(): Promise<{ total: number; successful: number; deployed: number; byNetwork: Record<string, number> }> {
    const response = await this.api.get('/contracts/stats');
    return response.data;
  }

  async getContracts(limit: number, offset: number): Promise<{ contracts: any[]; total: number }> {
    const response = await this.api.get(`/contracts?limit=${limit}&offset=${offset}`);
    return response.data;
  }

  async searchContracts(query: string, status?: string): Promise<any[]> {
    const params = new URLSearchParams();
    params.append('q', query);
    if (status) params.append('status', status);
    const response = await this.api.get(`/contracts/search?${params.toString()}`);
    return response.data;
  }

  async deleteNFT(id: string): Promise<{ success: boolean }> {
    const response = await this.api.delete<{ success: boolean }>(`/nft/${id}`);
    return response.data;
  }

  async transferNFTToCollection(id: string): Promise<{ success: boolean }> {
    const response = await this.api.post<{ success: boolean }>(`/nft/${id}/transfer`);
    return response.data;
  }

  async deleteContract(contractId: string): Promise<void> {
    await this.api.delete(`/contracts/${contractId}`);
  }

  async updateProfile(data: UpdateProfileData): Promise<User> {
    const response = await this.api.put<User>('/users/profile', data);
    return response.data;
  }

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
   * Créer le message SIWE (Sign-In with Ethereum)
   */
  private createSiweMessage({ address, nonce, statement }: { address: string; nonce: string; statement: string }): string {
    const domain = typeof window !== 'undefined' ? window.location.host : 'localhost:3000';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const message = new SiweMessage({
      domain,
      address,
      statement,
      uri: origin,
      version: '1',
      chainId: 1, // Ethereum mainnet by default
      nonce,
    });
    return message.prepareMessage();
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
      const siweMessage = new SiweMessage({
        domain: window.location.host,
        address: walletAddress,
        statement: 'Link your wallet to PromptChain',
        uri: window.location.origin,
        version: '1',
        chainId: 1, // Ethereum mainnet by default
        nonce: nonceResponse.nonce,
      });
      const message = siweMessage.prepareMessage();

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
  async generateNFT(request: NFTGenerationRequest): Promise<any> {
    const response = await this.api.post<any>('/nft/generate', request);
    return response.data;
  }

  async getJobStatus(id: string): Promise<{ id: string, isCompleted: boolean, isFailed: boolean, failedReason?: string, result?: GeneratedNFT }> {
    const response = await this.api.get(`/nft/jobs/${id}`);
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

  /**
   * Mint an NFT on Hedera
   */
  async mintNFT(id: string, accountId?: string): Promise<{
    success: boolean;
    transactionHash: string;
    hederaTokenId: string;
    serialNumber: number;
    hashscanUrl: string;
    transferredTo?: string | null;
  }> {
    const response = await this.api.post(`/nft/${id}/mint`, accountId ? { accountId } : {});
    return response.data;
  }

  /**
   * Update NFT metadata and traits
   */
  async updateNFTMetadata(id: string, metadata: {
    name?: string;
    description?: string;
    attributes?: Array<{ trait_type: string; value: string }>;
  }): Promise<any> {
    const response = await this.api.patch(`/nft/${id}/metadata`, metadata);
    return response.data;
  }

  /**
   * Mark an NFT as minted on Solana (legacy client-side)
   */
  async markSolanaMinted(id: string, txHash: string): Promise<any> {
    const response = await this.api.patch(`/nft/${id}/solana-mint`, { txHash });
    return response.data;
  }

  /**
   * Mint an NFT on EVM (server-side)
   */
  async mintOnEvm(id: string): Promise<{
    success: boolean;
    txHash: string;
    explorerUrl: string;
  }> {
    const response = await this.api.post(`/nft/${id}/evm-mint`);
    return response.data;
  }

  /**
   * Mint an NFT on Solana (server-side)
   */
  async mintOnSolanaServer(id: string): Promise<{
    success: boolean;
    txHash: string;
    explorerUrl: string;
  }> {
    const response = await this.api.post(`/nft/${id}/solana-server-mint`);
    return response.data;
  }

  // ====== MARKETPLACE ======

  async createListing(data: CreateListingRequest): Promise<MarketplaceListing> {
    const response = await this.api.post<MarketplaceListing>('/marketplace/listings', data);
    return response.data;
  }

  async getListings(params?: FilterListingsParams): Promise<ListingsResponse> {
    const response = await this.api.get<ListingsResponse>('/marketplace/listings', { params });
    return response.data;
  }

  async getListing(id: string): Promise<MarketplaceListing & { offers: MarketplaceOffer[] }> {
    const response = await this.api.get<MarketplaceListing & { offers: MarketplaceOffer[] }>(`/marketplace/listings/${id}`);
    return response.data;
  }

  async cancelListing(id: string): Promise<{ success: boolean }> {
    const response = await this.api.patch<{ success: boolean }>(`/marketplace/listings/${id}/cancel`);
    return response.data;
  }

  async getMyListings(): Promise<MarketplaceListing[]> {
    const response = await this.api.get<MarketplaceListing[]>('/marketplace/my-listings');
    return response.data;
  }

  async createOffer(data: CreateOfferRequest): Promise<MarketplaceOffer> {
    const response = await this.api.post<MarketplaceOffer>('/marketplace/offers', data);
    return response.data;
  }

  async acceptOffer(offerId: string): Promise<{ success: boolean; offer: MarketplaceOffer }> {
    const response = await this.api.patch<{ success: boolean; offer: MarketplaceOffer }>(`/marketplace/offers/${offerId}/accept`);
    return response.data;
  }

  async rejectOffer(offerId: string): Promise<{ success: boolean }> {
    const response = await this.api.patch<{ success: boolean }>(`/marketplace/offers/${offerId}/reject`);
    return response.data;
  }

  async getMyOffers(): Promise<MarketplaceOffer[]> {
    const response = await this.api.get<MarketplaceOffer[]>('/marketplace/my-offers');
    return response.data;
  }

  async getLiveListings(chain?: string, limit = 20, page = 1): Promise<LiveListingsResponse> {
    const params: Record<string, string | number> = { limit, page };
    if (chain) params.chain = chain;
    const response = await this.api.get<LiveListingsResponse>('/marketplace/live-listings', { params });
    return response.data;
  }

  // --- Real OpenSea Offers ---
  async buildOpenSeaOffer(contractAddress: string, tokenId: string, offerer: string, priceEth: number): Promise<any> {
    const response = await this.api.post('/marketplace/opensea/build-offer', {
      contractAddress, tokenId, offerer, priceEth
    });
    return response.data;
  }

  async postOpenSeaOffer(parameters: any, signature: string): Promise<any> {
    const response = await this.api.post('/marketplace/opensea/post-offer', {
      parameters, signature
    });
    return response.data;
  }

  async getLiveDetail(source: string, contract?: string, tokenId?: string, chain?: string): Promise<any> {
    const params: Record<string, string> = { source };
    if (contract) params.contract = contract;
    if (tokenId) params.tokenId = tokenId;
    if (chain) params.chain = chain;
    const response = await this.api.get<any>('/marketplace/live-detail', { params });
    return response.data;
  }

  /**
   * Stocker les tokens dans le localStorage
   */
  setTokens(accessToken: string, refreshToken: string): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem('access_token', accessToken);
      localStorage.setItem('refresh_token', refreshToken);
      sessionStorage.setItem('access_token', accessToken);
      sessionStorage.setItem('refresh_token', refreshToken);
    }
  }

  getAccessToken(): string | null {
    return typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  }

  private getDebugUserId(): string | null {
    if (typeof window === 'undefined') return null;

    const directCandidates = [
      localStorage.getItem('user_id'),
      sessionStorage.getItem('user_id'),
    ];

    for (const candidate of directCandidates) {
      const trimmed = candidate?.trim();
      if (trimmed) return trimmed;
    }

    const authStoreRaw = localStorage.getItem('auth-store');
    if (authStoreRaw) {
      try {
        const authStore = JSON.parse(authStoreRaw);
        const user = authStore?.state?.user || authStore?.user;
        const nestedCandidates = [user?.user_id, user?.userId, user?.sub, user?.id, user?._id];
        for (const candidate of nestedCandidates) {
          if (typeof candidate === 'string' && candidate.trim()) {
            return candidate.trim();
          }
        }
      } catch {
        // ignore malformed persisted auth state
      }
    }

    const token = this.getAccessToken();
    if (!token) return null;

    try {
      const parts = token.split('.');
      if (parts.length < 2) return null;
      const payloadRaw = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = payloadRaw + '='.repeat((4 - (payloadRaw.length % 4)) % 4);
      const payload = JSON.parse(atob(padded));
      const candidates = [payload?.user_id, payload?.userId, payload?.sub, payload?.id];
      for (const candidate of candidates) {
        if (typeof candidate === 'string' && candidate.trim()) {
          return candidate.trim();
        }
      }
    } catch {
      // ignore invalid token payloads and fall through
    }

    return null;
  }

  private getRefreshToken(): string | null {
    return typeof window !== 'undefined' ? localStorage.getItem('refresh_token') : null;
  }

  // FIX: public (was private) — auth.ts can call directly without bracket notation
  clearTokens(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      sessionStorage.removeItem('access_token');
      sessionStorage.removeItem('refresh_token');
    }
  }

  isAuthenticated(): boolean {
    return this.getAccessToken() !== null;
  }

  // ====== TEACHABLE ======

  async deductTeachableTraining(): Promise<{ success: boolean; pctBalance: number; error?: string }> {
    try {
      const response = await this.api.post('/teachable/deduct-training');
      return response.data;
    } catch (error: any) {
      return { success: false, pctBalance: 0, error: error.response?.data?.message || error.message };
    }
  }

  async confirmDatasetPurchase(datasetId: string): Promise<any> {
    const response = await this.api.post(`/teachable/dataset/${datasetId}/confirm-purchase`);
    return response.data;
  }

  /** Omni-Chain chat history (MongoDB-backed, JWT required) */
  async getOmniChatHistory(): Promise<ChatMessage[]> {
    const res = await this.api.get<{ messages: ChatMessage[] }>('/chat/history');
    return res.data.messages ?? [];
  }

  async clearOmniChatHistory(): Promise<void> {
    await this.api.delete('/chat/history');
  }
  /** ═══════════════════════════════════════════════════════════════
   *  Chat Sessions (ChatGPT-style multiple conversations)
   * ═══════════════════════════════════════════════════════════════ */

  async listChatSessions(limit?: number, skip?: number) {
    const params: Record<string, number> = {};
    if (limit) params.limit = limit;
    if (skip) params.skip = skip;
    const res = await this.api.get('/chat/sessions', { params });
    return res.data;
  }

  async createChatSession(title?: string) {
    const res = await this.api.post('/chat/sessions', { title });
    return res.data;
  }

  async getChatSession(sessionId: string) {
    const res = await this.api.get(`/chat/sessions/${sessionId}`);
    return res.data;
  }

  async renameChatSession(sessionId: string, title: string) {
    const res = await this.api.patch(`/chat/sessions/${sessionId}`, { title });
    return res.data;
  }

  async pinChatSession(sessionId: string, pinned: boolean) {
    const res = await this.api.patch(`/chat/sessions/${sessionId}/pin`, { pinned });
    return res.data;
  }

  async deleteChatSession(sessionId: string) {
    const res = await this.api.delete(`/chat/sessions/${sessionId}`);
    return res.data;
  }

  async deleteAllChatSessions() {
    const res = await this.api.delete('/chat/sessions');
    return res.data;
  }

  /** Send message with session support */
  async sendChatMessage(message: string, sessionId?: string, history?: any[], contextCode?: string) {
    const res = await this.api.post('/chat', { message, sessionId, history, contextCode });
    return res.data;
  }

  async confirmChatAction(pendingConfirmationId: string, sessionId?: string, history?: any[]) {
    const res = await this.api.post('/chat', { pendingConfirmationId, sessionId, history });
    return res.data;
  }

  /** ═══════════════════════════════════════════════════════════════
   *  Real-time Crypto News (via our backend)
   * ═══════════════════════════════════════════════════════════════ */

  async getCryptoNews(limit = 20, lang = 'EN') {
    const res = await this.api.get('/news', { params: { limit, lang } });
    return res.data;
  }

  async getWebMakerBillingStatus(): Promise<WebMakerBillingStatus> {
    const response = await this.api.get<WebMakerBillingStatus>('/codegen/web-maker/billing-status');
    return response.data;
  }
}

export const apiService = new ApiService();
