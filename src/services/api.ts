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
      headers: { 'Content-Type': 'application/json' },
    });

    this.api.interceptors.request.use(
      (config) => {
        const token = this.getAccessToken();
        if (token) config.headers.Authorization = `Bearer ${token}`;
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.api.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;
        const isLogoutRequest = originalRequest.url?.includes('/auth/logout');
        const isLoginRequest = originalRequest.url?.includes('/auth/login');

        if (error.response?.status === 401 && !originalRequest._retry && !isLogoutRequest && !isLoginRequest) {
          originalRequest._retry = true;
          try {
            const refreshToken = this.getRefreshToken();
            if (!refreshToken) throw new Error('No refresh token available');
            const response = await axios.post(`${this.BASE_URL}/auth/refresh`, { refresh_token: refreshToken });
            this.setTokens(response.data.access_token, response.data.refresh_token);
            originalRequest.headers.Authorization = `Bearer ${response.data.access_token}`;
            return this.api(originalRequest);
          } catch (refreshError) {
            this.clearTokens();
            throw refreshError;
          }
        }
        return Promise.reject(error);
      }
    );
  }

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

  async getCurrentUser(): Promise<User> {
    const response = await this.api.get<User>('/users/me');
    return response.data;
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

  setTokens(accessToken: string, refreshToken: string): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem('access_token', accessToken);
      localStorage.setItem('refresh_token', refreshToken);
    }
  }

  getAccessToken(): string | null {
    return typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  }

  private getRefreshToken(): string | null {
    return typeof window !== 'undefined' ? localStorage.getItem('refresh_token') : null;
  }

  // FIX: public (was private) — auth.ts can call directly without bracket notation
  clearTokens(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
    }
  }

  isAuthenticated(): boolean {
    return this.getAccessToken() !== null;
  }
}

export const apiService = new ApiService();