/**
 * Base Wallet Adapter Interface
 * All wallet adapters must implement this interface
 */

export type ChainType = 'ethereum' | 'hedera';

export interface WalletConnection {
  address: string;
  chainType: ChainType;
  network: string;
}

export type AdapterEvent = 
  | 'connected'
  | 'disconnected'
  | 'accountChanged'
  | 'chainChanged'
  | 'error';

export interface WalletAdapter {
  // Metadata
  readonly name: string;
  readonly type: string;
  readonly chainType: ChainType;
  readonly icon: string;
  
  // State
  isAvailable(): boolean;
  isConnected(): boolean;
  getAddress(): string | null;
  
  // Lifecycle
  initialize(): Promise<void>;
  connect(): Promise<WalletConnection>;
  disconnect(): Promise<void>;
  
  // Operations
  signMessage(message: string): Promise<string>;
  
  // Events
  on(event: AdapterEvent, handler: (data?: any) => void): void;
  off(event: AdapterEvent, handler: (data?: any) => void): void;
}

/**
 * Simple EventEmitter for adapters
 */
export class AdapterEventEmitter {
  private handlers: Map<string, Set<Function>> = new Map();
  
  on(event: string, handler: Function): void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    this.handlers.get(event)!.add(handler);
  }
  
  off(event: string, handler: Function): void {
    const handlers = this.handlers.get(event);
    if (handlers) {
      handlers.delete(handler);
    }
  }
  
  emit(event: string, data?: any): void {
    const handlers = this.handlers.get(event);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data);
        } catch (error) {
          console.error(`Error in ${event} handler:`, error);
        }
      });
    }
  }
  
  removeAllListeners(event?: string): void {
    if (event) {
      this.handlers.delete(event);
    } else {
      this.handlers.clear();
    }
  }
}
