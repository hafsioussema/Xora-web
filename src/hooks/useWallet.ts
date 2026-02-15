/**
 * useWallet Hook - React integration for WalletManager
 * Provides wallet connection state and operations
 */

import { useState, useEffect, useCallback } from 'react';
import { walletManager, WalletType } from '../services/wallet/WalletManager';
import { WalletConnection } from '../services/wallet/adapters/BaseAdapter';

export interface UseWalletReturn {
  // State
  isConnected: boolean;
  address: string | null;
  walletType: WalletType | null;
  isConnecting: boolean;
  error: string | null;

  // Available wallets
  availableWallets: Array<{
    type: WalletType;
    name: string;
    icon: string;
    chainType: 'ethereum' | 'hedera';
  }>;

  // Actions
  connect: (type: WalletType) => Promise<void>;
  disconnect: () => Promise<void>;
  signMessage: (message: string) => Promise<string>;
}

export function useWallet(): UseWalletReturn {
  const [isConnected, setIsConnected] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  const [walletType, setWalletType] = useState<WalletType | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availableWallets, setAvailableWallets] = useState<Array<{
    type: WalletType;
    name: string;
    icon: string;
    chainType: 'ethereum' | 'hedera';
  }>>([]);

  // Load available wallets on mount
  useEffect(() => {
    const detected = walletManager.getAvailableWallets();
    setAvailableWallets(
      detected.map(({ type, adapter }) => ({
        type,
        name: adapter.name,
        icon: adapter.icon,
        chainType: adapter.chainType
      }))
    );
  }, []);

  // Auto-connect on mount
  useEffect(() => {
    const init = async () => {
      try {
        const connection = await walletManager.autoConnect();
        if (connection) {
          console.log('🔄 Auto-connected wallet:', connection);
          setIsConnected(true);
          setAddress(connection.address);
          setWalletType(connection.chainType === 'hedera' ? 'hashpack' : 'evm');
        }
      } catch (err) {
        console.warn('Auto-connect failed:', err);
      }
    };
    init();
  }, []);

  // Setup event listeners for current adapter
  useEffect(() => {
    if (!isConnected) return;

    const handleAccountChanged = (data: any) => {
      console.log('🔄 Account changed:', data);

      if (data.newAddress) {
        setAddress(data.newAddress);
      } else {
        // Disconnected
        setIsConnected(false);
        setAddress(null);
        setWalletType(null);
      }
    };

    const handleDisconnected = () => {
      console.log('🔌 Wallet disconnected');
      setIsConnected(false);
      setAddress(null);
      setWalletType(null);
    };

    const handleChainChanged = (data: any) => {
      console.log('🔄 Chain changed:', data);
      // Optionally trigger re-authentication
    };

    walletManager.on('accountChanged', handleAccountChanged);
    walletManager.on('disconnected', handleDisconnected);
    walletManager.on('chainChanged', handleChainChanged);

    return () => {
      walletManager.off('accountChanged', handleAccountChanged);
      walletManager.off('disconnected', handleDisconnected);
      walletManager.off('chainChanged', handleChainChanged);
    };
  }, [isConnected]);

  const connect = useCallback(async (type: WalletType) => {
    setIsConnecting(true);
    setError(null);

    try {
      const connection = await walletManager.connect(type);

      setIsConnected(true);
      setAddress(connection.address);
      setWalletType(type);

      // Save for auto-reconnect
      walletManager.saveLastConnectedWallet(type);

    } catch (err: any) {
      console.error('Connection failed:', err);
      setError(err.message || 'Failed to connect wallet');
      throw err;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await walletManager.disconnect();

      setIsConnected(false);
      setAddress(null);
      setWalletType(null);
      setError(null);

    } catch (err: any) {
      console.error('Disconnect failed:', err);
      setError(err.message || 'Failed to disconnect wallet');
      throw err;
    }
  }, []);

  const signMessage = useCallback(async (message: string): Promise<string> => {
    if (!isConnected) {
      throw new Error('No wallet connected');
    }

    try {
      setError(null);
      const signature = await walletManager.signMessage(message);
      return signature;
    } catch (err: any) {
      console.error('Signature failed:', err);
      setError(err.message || 'Failed to sign message');
      throw err;
    }
  }, [isConnected]);

  return {
    isConnected,
    address,
    walletType,
    isConnecting,
    error,
    availableWallets,
    connect,
    disconnect,
    signMessage
  };
}
