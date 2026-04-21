/**
 * AuthService - Handles secure crypto authentication
 * Orchestrates the "Nonce -> Sign -> Verify" flow
 */

import axios from 'axios';
import { User } from '@/types/auth';
import { getApiBase } from '@/lib/runtime-config';

export interface AuthState {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;
}

const API_URL = getApiBase();

class AuthService {
    private static instance: AuthService;

    private constructor() { }

    static getInstance(): AuthService {
        if (!AuthService.instance) {
            AuthService.instance = new AuthService();
        }
        return AuthService.instance;
    }

    /**
     * Login with email and password
     */
    async login(email: string, password: string): Promise<User> {
        const response = await axios.post(`${API_URL}/auth/login`, {
            email,
            password
        });

        const { access_token, refresh_token, user } = response.data;
        this.setSession(access_token, refresh_token);

        return user;
    }

    /**
     * Register new user
     */
    async register(data: {
        email: string;
        password: string;
        firstName: string;
        lastName: string;
        bio?: string;
    }): Promise<User> {
        const response = await axios.post(`${API_URL}/auth/register`, data);

        const { access_token, refresh_token, user } = response.data;
        this.setSession(access_token, refresh_token);

        return user;
    }

    setSession(accessToken: string, refreshToken: string) {
        localStorage.setItem('access_token', accessToken);
        localStorage.setItem('refresh_token', refreshToken);
    }

    getAccessToken(): string | null {
        if (typeof window !== 'undefined') {
            return localStorage.getItem('access_token');
        }
        return null;
    }

    logout() {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
    }
}

export const authService = AuthService.getInstance();
