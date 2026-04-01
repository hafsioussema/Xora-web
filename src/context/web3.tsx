'use client';

import { ReactNode, useEffect } from 'react';
import { createWeb3Modal } from '@web3modal/wagmi/react';
import { WagmiProvider, createConfig, http } from 'wagmi';
import { mainnet, sepolia, polygon, base } from 'wagmi/chains';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAccount, useWalletClient } from 'wagmi';
import { useWeb3Modal } from '@web3modal/wagmi/react';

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

// Initialiser Web3Modal
const projectId = process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID || '';

// Store modal instance for programmatic access
export const web3Modal = createWeb3Modal({
  wagmiConfig,
  projectId,
  metadata: {
    name: 'PromptChain',
    description: 'AI Platform with Blockchain Integration',
    url: typeof window !== 'undefined' ? window.location.origin : 'https://promptchain.app',
    icons: ['https://promptchain.app/logo.png'],
  },
});

// Query Client pour React Query
const queryClient = new QueryClient();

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
  const { open } = useWeb3Modal();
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