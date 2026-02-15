/**
 * useAuth Hook
 * Provides authentication state and methods
 */

import { useState, useEffect, useCallback } from 'react';
import { authService } from '../services/auth/AuthService';
import { User } from '@/types/auth';
import { walletManager } from '../services/wallet/WalletManager';

export function useAuth() {
    const [user, setUser] = useState<User | null>(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Initial check (restore session)
    useEffect(() => {
        // In a real app, we would validate the stored token or fetch /auth/me
        // For now, we assume if token exists, we are potentially logged in
        const token = authService.getAccessToken();
        if (token) {
            setIsAuthenticated(true);
            // TODO: Implement user fetching from backend
            // fetchUser();
        }
        setIsLoading(false);
    }, []);

    const loginWithWallet = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            const conn = walletManager.getConnection();
            if (!conn) {
                throw new Error('Connect wallet first');
            }

            // Check support
            const chainType = conn.walletType === 'hashpack' ? 'hedera' : 'ethereum';

            const user = await authService.loginWithWallet(conn.address, chainType);

            setUser(user);
            setIsAuthenticated(true);

            return user;
        } catch (err: any) {
            console.error('Login failed:', err);
            setError(err.message || 'Login failed');
            throw err;
        } finally {
            setIsLoading(false);
        }
    }, []);

    const linkWallet = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            const conn = walletManager.getConnection();
            if (!conn) {
                throw new Error('Connect wallet first');
            }

            const chainType = conn.walletType === 'hashpack' ? 'hedera' : 'ethereum';

            await authService.linkWallet(conn.address, chainType);

            // Refresh user data (wallets list) here

        } catch (err: any) {
            console.error('Link wallet failed:', err);
            setError(err.message || 'Link wallet failed');
            throw err;
        } finally {
            setIsLoading(false);
        }
    }, []);

    const logout = useCallback(() => {
        authService.logout();
        setIsAuthenticated(false);
        setUser(null);
    }, []);

    return {
        user,
        isAuthenticated,
        isLoading,
        error,
        loginWithWallet,
        linkWallet,
        logout
    };
}
