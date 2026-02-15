/**
 * HashPack Wallet Adapter (HashConnect v3 - WalletConnect Protocol)
 * Handles Hedera wallet connection via HashConnect SDK v3
 *
 * HashConnect v3 uses WalletConnect under the hood instead of the old
 * SimpleCrypto relay. This resolves the "Invalid encrypted text received"
 * error that occurred with @hashgraph/hashconnect v1.24.0.
 *
 * IMPORTANT: The 'hashconnect' package is dynamically imported to avoid
 * "dynamic usage of require is not supported" errors in Next.js SSR.
 * WalletConnect internals use CommonJS require() which fails during
 * server-side module evaluation.
 */

import {
  WalletAdapter,
  WalletConnection,
  AdapterEventEmitter,
} from './BaseAdapter';

// WalletConnect Project ID - reuse the one from EVMAdapter / .env
const WALLETCONNECT_PROJECT_ID =
  process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID ||
  '748c69be564404cb925205b7ec8ad85c';

// Types are declared locally to avoid top-level import of 'hashconnect'
// which triggers server-side evaluation errors in Next.js
type HashConnectInstance = any;

enum LocalConnectionState {
  Connecting = 'Connecting',
  Connected = 'Connected',
  Disconnected = 'Disconnected',
  Paired = 'Paired',
}

interface LocalSessionData {
  metadata: any;
  accountIds: string[];
  network: string;
}

export class HashPackAdapter implements WalletAdapter {
  readonly name = 'HashPack';
  readonly type = 'hashpack';
  readonly chainType = 'hedera' as const;
  readonly icon = '🟣';

  private eventEmitter = new AdapterEventEmitter();
  private hashConnect: HashConnectInstance = null;
  private sessionData: LocalSessionData | null = null;
  private connectionState: string = LocalConnectionState.Disconnected;
  private isInitialized = false;
  private initializePromise: Promise<void> | null = null;
  private connectPromise: Promise<WalletConnection> | null = null;
  private isPairing = false;

  constructor() { }

  isAvailable(): boolean {
    // Only available in browser
    return typeof window !== 'undefined';
  }

  isConnected(): boolean {
    return (
      this.connectionState === LocalConnectionState.Paired &&
      !!this.sessionData &&
      this.sessionData.accountIds.length > 0
    );
  }

  getAddress(): string | null {
    return this.sessionData?.accountIds[0] || null;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;
    if (this.initializePromise) return this.initializePromise;

    this.initializePromise = (async () => {
      if (typeof window === 'undefined') {
        throw new Error('HashConnect can only be initialized in the browser');
      }

      try {


        // Dynamic import to avoid SSR issues with WalletConnect's require() calls
        const { HashConnect } = await import('hashconnect');
        const { LedgerId } = await import('@hashgraph/sdk');

        const appMetadata = {
          name: 'PromptChain',
          description: 'Multi-chain Web3 Platform',
          icons: ['https://promptchain.com/favicon.ico'],
          url: window.location.origin,
        };

        // HashConnect v3 constructor: (ledgerId, projectId, metadata, debug)
        this.hashConnect = new HashConnect(
          LedgerId.TESTNET,
          WALLETCONNECT_PROJECT_ID,
          appMetadata,
          true // debug mode
        );

        // Setup event listeners BEFORE init
        this.setupEvents();

        // Initialize - this sets up WalletConnect sign client internally
        await this.hashConnect.init();



        // Check if there's an existing pairing restored


        this.isInitialized = true;
      } catch (error) {
        console.error('❌ HashConnect v3 Init Failed:', error);
        throw error;
      }
    })().finally(() => {
      this.initializePromise = null;
    });

    return this.initializePromise;
  }

  private setupEvents(): void {
    if (!this.hashConnect) return;

    // Pairing Event - fires when user accepts pairing or existing pairing restored
    this.hashConnect.pairingEvent.on((pairingData: LocalSessionData) => {

      try {
        this.sessionData = pairingData;
        this.emitConnection(pairingData);
      } catch (error) {
        console.error('❌ Error handling pairing event:', error);
      }
    });

    // Disconnection Event
    this.hashConnect.disconnectionEvent.on(() => {

      this.sessionData = null;
      this.eventEmitter.emit('disconnected');
    });

    // Connection Status Change
    this.hashConnect.connectionStatusChangeEvent.on((status: string) => {

      this.connectionState = status;
    });
  }

  private emitConnection(sessionData: LocalSessionData): void {
    const address = sessionData.accountIds[0];
    const network = sessionData.network || 'testnet';

    this.eventEmitter.emit('connected', {
      address,
      chainType: this.chainType,
      network,
    });

    // Also emit accountChanged for listeners (like useWallet)
    this.eventEmitter.emit('accountChanged', { newAddress: address });
  }

  async connect(): Promise<WalletConnection> {
    if (this.connectPromise) return this.connectPromise;

    const connectPromise = (async () => {
      if (!this.isInitialized) {
        await this.initialize();
      }

      if (!this.hashConnect) {
        throw new Error('HashConnect not initialized');
      }

      // If already connected, return existing connection
      if (this.isConnected() && this.sessionData) {
        return {
          address: this.sessionData.accountIds[0],
          chainType: this.chainType,
          network: this.sessionData.network || 'testnet',
        };
      }

      if (!this.isPairing) {
        this.isPairing = true;


        // hashconnect v3 opens the WalletConnect pairing modal
        // If HashPack extension is detected, it will directly trigger the extension
        this.hashConnect.openPairingModal();
      }

      // Wait for the pairing event to fire
      return new Promise<WalletConnection>((resolve, reject) => {
        let resolved = false;

        const timeout = setTimeout(() => {
          if (!resolved) {
            resolved = true;
            reject(
              new Error(
                'HashPack connection timeout.\n' +
                '1. Make sure HashPack extension is installed and unlocked\n' +
                '2. Approve the pairing request when prompted\n' +
                '3. If using mobile, scan the QR code with the HashPack app'
              )
            );
          }
        }, 120000); // 2 minutes for QR scanning

        // Listen for pairing completion
        const checkPairing = () => {
          if (resolved) return;
          if (this.isConnected() && this.sessionData) {
            resolved = true;
            clearTimeout(timeout);

            resolve({
              address: this.sessionData.accountIds[0],
              chainType: this.chainType,
              network: this.sessionData.network || 'testnet',
            });
          } else {
            setTimeout(checkPairing, 500);
          }
        };
        checkPairing();
      });
    })().finally(() => {
      this.connectPromise = null;
      this.isPairing = false;
    });

    this.connectPromise = connectPromise;
    return connectPromise;
  }

  async disconnect(): Promise<void> {


    if (!this.hashConnect) {
      return;
    }

    try {
      await this.hashConnect.disconnect();
    } catch (error) {
      console.warn('⚠️ Error during HashConnect disconnect:', error);
    }

    this.sessionData = null;
    this.connectionState = LocalConnectionState.Disconnected;
    this.isInitialized = false;
    this.hashConnect = null;

    this.eventEmitter.emit('disconnected');

  }

  async signMessage(message: string): Promise<string> {
    if (!this.isConnected() || !this.sessionData) {
      throw new Error('Wallet not connected');
    }

    if (!this.hashConnect) {
      throw new Error('HashConnect SDK not initialized');
    }

    // Dynamic import to avoid SSR issues
    const { AccountId } = await import('@hashgraph/sdk');
    const accountId = AccountId.fromString(this.sessionData.accountIds[0]);



    try {
      // HashConnect v3 signMessages API
      // Note: type cast needed due to @hashgraph/sdk version mismatch
      // between our project (2.80.0) and hashconnect's bundled (2.41.0)
      const signerSignatures = await this.hashConnect.signMessages(
        accountId as any,
        message
      );

      if (!signerSignatures || signerSignatures.length === 0) {
        throw new Error('User declined signature or no signature returned');
      }

      // Extract the signature bytes and convert to base64
      const signature = signerSignatures[0];
      const signatureBytes = signature.signature;

      if (signatureBytes instanceof Uint8Array) {
        return Buffer.from(signatureBytes).toString('base64');
      }

      return String(signatureBytes);
    } catch (error: any) {
      console.error('❌ Signature Failed:', error);
      throw error;
    }
  }

  on(event: string, handler: (data?: any) => void): void {
    this.eventEmitter.on(event, handler);
  }

  off(event: string, handler: (data?: any) => void): void {
    this.eventEmitter.off(event, handler);
  }
}

