/**
 * AuthService - Handles secure crypto authentication
 * Orchestrates the "Nonce -> Sign -> Verify" flow
 */

import axios from 'axios';
import { walletManager } from '../wallet/WalletManager';
import { User } from '@/types/auth'; // Import global User type
import { ChainType } from '@/types/wallets'; // Import global ChainType

export interface AuthState {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;
}

export type WalletAuthStatus = 'unknown' | 'unverified' | 'verified';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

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
     * 1. Check if wallet exists in backend
     */
    async checkWalletStatus(address: string): Promise<WalletAuthStatus> {
        try {
            // Logic would be: Call an endpoint to check if address exists
            // Current API doesn't have a direct "check status", but we can try to get nonce
            // If nonce generation fails with "not found", it's unknown.
            // If it works, it's known.

            // Ideally we should add a specific endpoint for this in Backend, 
            // but for now we can infer or use existing findByAddress

            return 'unknown'; // Placeholder until backend update
        } catch (error) {
            return 'unknown';
        }
    }

    /**
     * 2. Web3 Login (Pre-Auth)
     * Connect -> Get Nonce -> Sign -> Verify -> Login
     */
    async loginWithWallet(address: string, chainType: ChainType): Promise<User> {


        // Normalize chain type for auth logic (polygon/bsc -> ethereum)
        const effectiveChainType = chainType === 'hedera' ? 'hedera' : 'ethereum';

        // Step A: Get Nonce
        const nonceData = await this.getWeb3Nonce(address);


        // Step B: Sign Nonce
        const message = this.createSiweMessage(address, nonceData.nonce, effectiveChainType);
        const signature = await walletManager.signMessage(message);


        // Step C: Verify & Login
        const response = await axios.post(`${API_URL}/auth/web3/verify`, {
            message,
            signature
        });

        const { access_token, refresh_token, user } = response.data;

        // Step D: Store Session
        this.setSession(access_token, refresh_token);

        return user;
    }

    /**
     * 3. Link Wallet (Post-Auth)
     * Create Wallet -> Sign -> Verify
     */
    async linkWallet(address: string, chainType: ChainType): Promise<void> {
        const token = this.getAccessToken();
        if (!token) throw new Error('User not authenticated');

        // Normalize chain type
        const effectiveChainType = chainType === 'hedera' ? 'hedera' : 'ethereum';



        // Step A: Create Wallet (Unverified)
        try {
            await axios.post(
                `${API_URL}/wallets`,
                { address, chainType: effectiveChainType },
                { headers: { Authorization: `Bearer ${token}` } }
            );
        } catch (e: any) {
            // If it exists, we must check if it belongs to THIS user
            if (e.response?.data?.message?.includes('already linked')) {
                // We'll verify ownership in the next step
            } else {
                throw e;
            }
        }

        // Step B: Get Nonce (for verification)
        // Fetch user wallets to find the new one or check if it exists
        const wallets = await axios.get(`${API_URL}/wallets`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        const wallet = wallets.data.wallets.find((w: any) => w.address.toLowerCase() === address.toLowerCase());

        if (!wallet) {
            // If createWallet failed with "already linked" BUT it's not in our list,
            // it means it belongs to ANOTHER user.
            throw new Error('This wallet is already linked to another account.');
        }

        // Generate nonce for this wallet
        const nonceRes = await axios.post(
            `${API_URL}/wallets/${wallet.id}/nonce`,
            {},
            { headers: { Authorization: `Bearer ${token}` } }
        );
        const { nonce } = nonceRes.data;

        // Step C: Sign
        const message = this.createVerificationMessage(address, nonce);
        const signature = await walletManager.signMessage(message);

        // Step D: Verify
        await axios.post(
            `${API_URL}/wallets/${wallet.id}/verify`,
            { message, signature },
            { headers: { Authorization: `Bearer ${token}` } }
        );


    }

    // --- Helpers ---

    private async getWeb3Nonce(address: string): Promise<{ nonce: string }> {
        const response = await axios.get(`${API_URL}/auth/web3/nonce`, {
            params: { walletAddress: address }
        });
        return response.data;
    }

    private createSiweMessage(address: string, nonce: string, chainType: string): string {
        const domain = window.location.host;
        const origin = window.location.origin;
        const statement = 'Sign in with specific chain account';

        if (chainType === 'hedera') {
            // Hedera usually just signs the nonce or a simple string, 
            // but for consistency we can use a structural message if the backend supports it.
            // Our backend WalletsService supports SiweMessage parsing OR direct nonce check.
            // For Hedera, let's keep it simple as HashPack signs abstractly.
            // Wait, HashPack signs "data".

            // Backend `verifyLoginSignature` logic:
            // if SiweMessage fails, checks `extractHederaAccountId`.
            // So we should construct a message that contains the address and the nonce.

            return `${domain} wants you to sign in with your Hedera account:\n${address}\n\nNonce: ${nonce}`;
        }

        // SIWE format for EVM
        return `${domain} wants you to sign in with your Ethereum account:\n${address}\n\n${statement}\n\nURI: ${origin}\nVersion: 1\nChain ID: 1\nNonce: ${nonce}\nIssued At: ${new Date().toISOString()}`;
    }

    private createVerificationMessage(address: string, nonce: string): string {
        const domain = window.location.host;
        const origin = window.location.origin;
        const statement = 'Verify wallet ownership';

        // SIWE format:
        // ${domain} wants you to sign in with your Ethereum account:
        // ${address}
        //
        // ${statement}
        //
        // URI: ${origin}
        // Version: 1
        // Chain ID: 1
        // Nonce: ${nonce}
        // Issued At: ${new Date().toISOString()}

        return `${domain} wants you to sign in with your Ethereum account:\n${address}\n\n${statement}\n\nURI: ${origin}\nVersion: 1\nChain ID: 1\nNonce: ${nonce}\nIssued At: ${new Date().toISOString()}`;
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
        walletManager.disconnect();
    }
}

export const authService = AuthService.getInstance();
