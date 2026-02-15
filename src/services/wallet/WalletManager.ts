/**
 * WalletManager - Central orchestrator for all wallet adapters
 * Singleton pattern for global access
 */

import { WalletAdapter, WalletConnection, AdapterEvent } from './adapters/BaseAdapter';
import { EVMAdapter } from './adapters/EVMAdapter';
import { HashPackAdapter } from './adapters/HashPackAdapter';

export type WalletType = 'evm' | 'hashpack';

export class WalletManager {
  private static instance: WalletManager;
  private adapters: Map<string, WalletAdapter>;
  private evmAdapter: EVMAdapter;
  private hashPackAdapter: HashPackAdapter;
  private currentAdapter: WalletAdapter | null = null;
  private currentWalletType: WalletType | null = null;
  private autoConnectPromise: Promise<WalletConnection | null> | null = null;

  private constructor() {
    this.adapters = new Map();

    // Initialize Core Adapters
    this.evmAdapter = new EVMAdapter();
    this.hashPackAdapter = new HashPackAdapter();

    this.registerAdapters();
  }

  static getInstance(): WalletManager {
    if (!WalletManager.instance) {
      WalletManager.instance = new WalletManager();
    }
    return WalletManager.instance;
  }

  private registerAdapters(): void {
    // Map specific wallet types to their handling adapters
    this.adapters.set('evm', this.evmAdapter);
    this.adapters.set('hashpack', this.hashPackAdapter);


  }

  /**
   * Get all available wallets (installed/supported)
   */
  getAvailableWallets(): Array<{ type: WalletType; adapter: WalletAdapter }> {
    const available: Array<{ type: WalletType; adapter: WalletAdapter }> = [];

    // Explicitly check availability for each type
    if (this.evmAdapter.isAvailable()) {
      available.push({ type: 'evm', adapter: this.evmAdapter });
    }

    if (this.hashPackAdapter.isAvailable()) {
      available.push({ type: 'hashpack', adapter: this.hashPackAdapter });
    }

    return available;
  }

  /**
   * Get currently connected adapter
   */
  getCurrentAdapter(): WalletAdapter | null {
    return this.currentAdapter;
  }

  /**
   * Connect to a specific wallet
   */
  async connect(type: WalletType): Promise<WalletConnection> {
    const adapter = this.adapters.get(type);

    if (!adapter) {
      throw new Error(`Wallet adapter '${type}' not found`);
    }



    try {
      // Initialize if needed
      await adapter.initialize();

      let connection: WalletConnection;

      // Route to specific connection logic based on type
      if (type === 'evm') {
        // EVM Adapter's connect handles both Injected and WalletConnect internally
        connection = await this.evmAdapter.connect();
      } else {
        // Standard connect for HashPack
        connection = await adapter.connect();
      }

      // Update state
      this.currentAdapter = adapter;
      this.currentWalletType = type;



      return connection;
    } catch (error: any) {
      console.error(`❌ Failed to connect to ${type}:`, error);
      throw error;
    }
  }

  /**
   * Disconnect current wallet
   */
  async disconnect(): Promise<void> {

    if (!this.currentAdapter) {
      return;
    }

    const walletName = this.currentAdapter.name;

    try {
      await this.currentAdapter.disconnect();
      this.currentAdapter = null;
      this.currentWalletType = null;


    } catch (error) {
      console.error(`❌ Failed to disconnect from ${walletName}:`, error);
      throw error;
    }
  }

  /**
   * Sign a message with current wallet
   */
  async signMessage(message: string): Promise<string> {
    if (!this.currentAdapter) {
      throw new Error('No wallet connected');
    }

    if (!this.currentAdapter.isConnected()) {
      throw new Error('Wallet is not connected');
    }



    const signature = await this.currentAdapter.signMessage(message);



    return signature;
  }

  /**
   * Get current connection info
   */
  getConnection(): { address: string; walletType: WalletType } | null {
    if (!this.currentAdapter || !this.currentAdapter.isConnected()) {
      return null;
    }

    const address = this.currentAdapter.getAddress();
    if (!address) return null;

    return {
      address,
      walletType: this.currentWalletType || 'hashpack' // Fallback
    };
  }

  /**
   * Subscribe to adapter events
   */
  on(event: AdapterEvent, handler: (data?: any) => void): void {
    // Listen to ALL adapters to ensure we catch events even if currentAdapter is not set yet
    this.evmAdapter.on(event, handler);
    this.hashPackAdapter.on(event, handler);
  }

  /**
   * Unsubscribe from adapter events
   */
  off(event: AdapterEvent, handler: (data?: any) => void): void {
    this.evmAdapter.off(event, handler);
    this.hashPackAdapter.off(event, handler);
  }

  /**
   * Check if any wallet is connected
   */
  isConnected(): boolean {
    return this.currentAdapter?.isConnected() ?? false;
  }

  /**
   * Auto-detect and connect to available wallet
   * Useful for reconnection on page load
   */
  async autoConnect(): Promise<WalletConnection | null> {
    if (this.autoConnectPromise) return this.autoConnectPromise;

    const autoConnectPromise = (async () => {


      if (this.currentAdapter?.isConnected()) {
        const address = this.currentAdapter.getAddress();
        if (address) {
          return {
            address,
            chainType: this.currentAdapter.chainType,
            network: 'auto-detected'
          };
        }
      }

      // Check localStorage for last connected wallet
      const lastWallet = this.getLastConnectedWallet();

      if (lastWallet) {
        try {
          const adapter = this.adapters.get(lastWallet);
          if (adapter) {
            await adapter.initialize();

            // Check if still connected
            if (adapter.isConnected()) {
              this.currentAdapter = adapter;
              this.currentWalletType = lastWallet;
              const address = adapter.getAddress();

              if (address) {

                return {
                  address,
                  chainType: adapter.chainType,
                  network: 'auto-detected'
                };
              }
            }
          }
        } catch (error) {
          console.error('Auto-connect failed:', error);
        }
      }

      return null;
    })().finally(() => {
      this.autoConnectPromise = null;
    });

    this.autoConnectPromise = autoConnectPromise;
    return autoConnectPromise;
  }

  private getLastConnectedWallet(): WalletType | null {
    try {
      const stored = localStorage.getItem('last_wallet');
      return stored as WalletType | null;
    } catch {
      return null;
    }
  }

  /**
   * Save last connected wallet for auto-reconnect
   */
  saveLastConnectedWallet(type: WalletType): void {
    try {
      localStorage.setItem('last_wallet', type);
    } catch (error) {
      console.error('Failed to save last wallet:', error);
    }
  }

  /**
   * Get chain type of current connection
   */
  getChainType(): 'ethereum' | 'hedera' | null {
    return this.currentAdapter?.chainType || null;
  }
}

// Export singleton instance with Global persistence for HMR
// This prevents multiple managers (and thus multiple adapters/listeners) being created on hot reload
const globalForWallet = global as unknown as { walletManager: WalletManager };

export const walletManager = globalForWallet.walletManager || WalletManager.getInstance();

if (process.env.NODE_ENV !== 'production') {
  globalForWallet.walletManager = walletManager;
}
