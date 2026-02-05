/**
 * Service API pour la communication avec le backend
 * Centralise toutes les requêtes HTTP vers PromptChain API
 */

import axios, { AxiosInstance } from 'axios';
import { AuthResponse, LoginCredentials, RegisterCredentials, UpdateProfileData, User } from '@/types/auth';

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
