'use client';

import { ReactNode, useEffect } from 'react';
import { WagmiProvider, createConfig, http } from 'wagmi';
import { mainnet, sepolia, polygon, base } from 'wagmi/chains';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAccount, useWalletClient } from 'wagmi';
import { useDisconnect, useConnections } from 'wagmi';
import { AUTH_LOGOUT_HARD_EVENT } from '@/constants/events';

// Configuration Wagmi (exported for adapter use)
export const wagmiConfig = createConfig({
  chains: [mainnet, sepolia, polygon, base],
  transports: {
    [mainnet.id]: http(process.env.NEXT_PUBLIC_RPC_URL || 'https://eth.llamarpc.com'),
    [sepolia.id]: http(process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com'),
    [polygon.id]: http('https://polygon-rpc.com'),
    [base.id]: http('https://mainnet.base.org'),
  },
  ssr: true,
});

// Query Client pour React Query
const queryClient = new QueryClient();

function WalletSessionResetListener() {
  const { disconnectAsync } = useDisconnect();
  const connections = useConnections();

  useEffect(() => {
    const handleHardLogout = async () => {
      const activeConnections = connections ?? [];

      for (const connection of activeConnections) {
        try {
          await disconnectAsync({ connector: connection.connector });
        } catch {
          // best effort disconnect
        }
      }

      if (typeof window !== 'undefined') {
        Object.keys(localStorage)
          .filter((key) => key.startsWith('wc@2:') || key.includes('walletconnect'))
          .forEach((key) => {
            localStorage.removeItem(key);
          });

        Object.keys(sessionStorage)
          .filter((key) => key.startsWith('wc@2:') || key.includes('walletconnect'))
          .forEach((key) => {
            sessionStorage.removeItem(key);
          });
      }
    };

    window.addEventListener(AUTH_LOGOUT_HARD_EVENT, handleHardLogout);
    return () => {
      window.removeEventListener(AUTH_LOGOUT_HARD_EVENT, handleHardLogout);
    };
  }, [disconnectAsync, connections]);

  return null;
}

/**
 * Provider Web3 englobant l'application
 */
export function Web3Provider({ children }: { children: ReactNode }) {
  useEffect(() => {
    // Override console.error to suppress the harmless WalletConnect expirer error
    const originalConsoleError = console.error;
    console.error = (...args: any[]) => {
      const msg = args.map(a => (typeof a === 'string' ? a : JSON.stringify(a || ''))).join(' ');
      if (msg.includes('No matching key') && msg.includes('expirer')) {
        return; // Suppress WalletConnect error
      }
      originalConsoleError.apply(console, args);
    };

    return () => {
      console.error = originalConsoleError;
    };
  }, []);

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <WalletSessionResetListener />
        {children}
      </QueryClientProvider>
    </WagmiProvider>
  );
}

/**
 * Hook personnalisé pour accéder aux informations Web3
 */
export function useWeb3Account() {
  const { address, chainId, isConnected } = useAccount();
  return {
    address,
    chainId,
    isConnected,
  };
}

/**
 * Hook personnalisé pour ouvrir le modal Web3
 */
export function useWeb3ModalOpen() {
  const open = async () => {
    // Web3Modal is temporarily disabled while dependency versions are reconciled.
    if (typeof window !== 'undefined') {
      console.warn('Web3 modal is temporarily unavailable.');
    }
  };

  return { open };
}

/**
 * Hook personnalisé pour signer un message
 */
export function useWeb3Sign() {
  const { data: walletClient } = useWalletClient();

  const signMessage = async (message: string): Promise<string> => {
    if (!walletClient) {
      throw new Error('Wallet client not available');
    }

    try {
      const signature = await walletClient.signMessage({
        message,
      });

      return signature;
    } catch (error) {
      console.error('Error signing message:', error);
      throw error;
    }
  };

  return { signMessage };
}
