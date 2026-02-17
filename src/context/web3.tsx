'use client';

import { ReactNode } from 'react';
import { createWeb3Modal } from '@web3modal/wagmi/react';
import { WagmiProvider, createConfig, http } from 'wagmi';
import type { Chain } from 'wagmi/chains';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAccount, useWalletClient } from 'wagmi';
import { useWeb3Modal } from '@web3modal/wagmi/react';

// Hedera Mainnet chain definition
const hederaMainnet: Chain = {
  id: 295,
  name: 'Hedera Mainnet',
  nativeCurrency: { name: 'HBAR', symbol: 'HBAR', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://mainnet.hashio.io/api'] },
  },
  blockExplorers: {
    default: { name: 'HashScan', url: 'https://hashscan.io/mainnet' },
  },
};

// Hedera Testnet chain definition
const hederaTestnet: Chain = {
  id: 296,
  name: 'Hedera Testnet',
  nativeCurrency: { name: 'HBAR', symbol: 'HBAR', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://testnet.hashio.io/api'] },
  },
  blockExplorers: {
    default: { name: 'HashScan', url: 'https://hashscan.io/testnet' },
  },
  testnet: true,
};

// Configuration Wagmi
const wagmiConfig = createConfig({
  chains: [hederaMainnet, hederaTestnet],
  transports: {
    [hederaMainnet.id]: http(
      process.env.NEXT_PUBLIC_RPC_URL || 'https://mainnet.hashio.io/api'
    ),
    [hederaTestnet.id]: http('https://testnet.hashio.io/api'),
  },
  ssr: true,
});

// Initialiser Web3Modal
const projectId = process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID || '';

createWeb3Modal({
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
