/**
 * EVM Wallet Adapter
 * Handles Ethereum wallet connection via Wagmi Core + WalletConnect v2
 * Supports MetaMask, Trust, Rainbow, etc.
 */

import { WalletAdapter, WalletConnection, AdapterEventEmitter } from './BaseAdapter';
import {
    createConfig,
    http,
    connect,
    disconnect,
    signMessage,
    injected,
    getAccount,
    watchAccount,
    reconnect,
    Config
} from '@wagmi/core';
import { mainnet, sepolia } from '@wagmi/core/chains';
import { walletConnect } from '@wagmi/connectors';

// Configure these properly in env
const PROJECT_ID = process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID || '1de44487a53c155f8b50df2c55b6c374';

export class EVMAdapter implements WalletAdapter {
    readonly name = 'Ethereum Wallet';
    readonly type = 'evm';
    readonly chainType = 'ethereum' as const;
    readonly icon = '⚡';

    private eventEmitter = new AdapterEventEmitter();
    private config: Config | null = null;
    private isInitialized = false;

    constructor() { }

    isAvailable(): boolean {
        // Always available as it supports WalletConnect (QR)
        return true;
    }

    isConnected(): boolean {
        if (!this.config) return false;
        const { isConnected } = getAccount(this.config);
        return isConnected;
    }

    getAddress(): string | null {
        if (!this.config) return null;
        const { address } = getAccount(this.config);
        return address || null;
    }

    async initialize(): Promise<void> {
        if (this.isInitialized) return;



        // Create Wagmi Config
        this.config = createConfig({
            chains: [mainnet, sepolia],
            transports: {
                [mainnet.id]: http(),
                [sepolia.id]: http(),
            },
            connectors: [
                injected(), // MetaMask, etc.
                walletConnect({ projectId: PROJECT_ID, showQrModal: true }), // WalletConnect v2
            ],
        });

        // Auto-reconnect if possible
        try {
            await reconnect(this.config);
        } catch (e) {
            // Ignore reconnect errors
        }

        // Watch for account changes
        watchAccount(this.config, {
            onChange: (account) => {
                if (account.isConnected && account.address) {
                    this.eventEmitter.emit('connected', {
                        address: account.address,
                        chainType: this.chainType,
                        network: account.chain?.name || 'unknown'
                    });
                    this.eventEmitter.emit('accountChanged', { newAddress: account.address });
                } else if (account.isDisconnected) {
                    this.eventEmitter.emit('disconnected');
                }
            },
        });

        this.isInitialized = true;
    }

    async connect(): Promise<WalletConnection> {
        if (!this.isInitialized || !this.config) {
            await this.initialize();
        }

        if (!this.config) throw new Error('Wagmi config not initialized');

        const account = getAccount(this.config);

        if (account.isConnected && account.address) {
            return {
                address: account.address,
                chainType: this.chainType,
                network: account.chain?.name || 'unknown'
            };
        }



        // Strategy: Try Injected first (MetaMask), fallback to WalletConnect
        try {

            const result = await connect(this.config, {
                connector: injected()
            });

            return {
                address: result.accounts[0],
                chainType: this.chainType,
                network: 'ethereum' // wagmi handles chain details
            };
        } catch (injectedError: any) {
            console.warn('⚠️ Injected connection failed or rejected, falling back to WalletConnect:', injectedError.message);

            try {
                // Fallback to WalletConnect

                const wcConnector = this.config.connectors.find(c => c.id === 'walletConnect');
                if (!wcConnector) throw new Error('WalletConnect connector not found');

                const result = await connect(this.config, { connector: wcConnector });

                return {
                    address: result.accounts[0],
                    chainType: this.chainType,
                    network: 'ethereum'
                };
            } catch (wcError: any) {
                console.error('❌ All connection attempts failed:', wcError);
                throw wcError;
            }
        }
    }

    async disconnect(): Promise<void> {
        if (!this.config) return;
        await disconnect(this.config);
        this.eventEmitter.emit('disconnected');
    }

    async signMessage(message: string): Promise<string> {
        if (!this.config) throw new Error('Config missing');

        const signature = await signMessage(this.config, {
            message
        });

        return signature;
    }

    on(event: string, handler: (data?: any) => void): void {
        this.eventEmitter.on(event, handler);
    }

    off(event: string, handler: (data?: any) => void): void {
        this.eventEmitter.off(event, handler);
    }
}
