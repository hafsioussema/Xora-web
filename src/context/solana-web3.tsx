'use client';

import React, { FC, ReactNode, useMemo, useEffect } from 'react';
import { ConnectionProvider, WalletProvider, useWallet } from '@solana/wallet-adapter-react';
import { WalletAdapterNetwork } from '@solana/wallet-adapter-base';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-wallets';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { clusterApiUrl } from '@solana/web3.js';
import { AUTH_LOGOUT_HARD_EVENT } from '@/constants/events';

// Default styles that can be overridden by your app
// @ts-ignore - CSS import for wallet styles
import '@solana/wallet-adapter-react-ui/styles.css';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const TypedConnectionProvider = ConnectionProvider as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const TypedWalletProvider = WalletProvider as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const TypedWalletModalProvider = WalletModalProvider as any;

export const SolanaWeb3Provider: FC<{ children: ReactNode }> = ({ children }) => {
    // The network can be set to 'devnet', 'testnet', or 'mainnet-beta'.
    const network = WalletAdapterNetwork.Devnet;

    // You can also provide a custom RPC endpoint.
    const endpoint = useMemo(() => clusterApiUrl(network), [network]);

    const wallets = useMemo(
        () => [
            new PhantomWalletAdapter()
        ],
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [network]
    );

    return (
        <TypedConnectionProvider endpoint={endpoint}>
            <TypedWalletProvider wallets={wallets} autoConnect>
                <TypedWalletModalProvider>
                    <SolanaWalletSessionResetListener />
                    {children}
                </TypedWalletModalProvider>
            </TypedWalletProvider>
        </TypedConnectionProvider>
    );
};

function SolanaWalletSessionResetListener() {
    const { connected, disconnect } = useWallet();

    useEffect(() => {
        const handleHardLogout = async () => {
            if (!connected) {
                return;
            }

            try {
                await disconnect();
            } catch {
                // best effort
            }
        };

        window.addEventListener(AUTH_LOGOUT_HARD_EVENT, handleHardLogout);
        return () => {
            window.removeEventListener(AUTH_LOGOUT_HARD_EVENT, handleHardLogout);
        };
    }, [connected, disconnect]);

    return null;
}
