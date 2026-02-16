'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { WalletConnectButton } from '@/components/WalletConnectButton';
import { WalletManagementModal } from '@/components/WalletManagementModal';
import styles from './trading.module.css';

interface WalletGateProps {
    isConnected: boolean;
    children: React.ReactNode;
}

export default function WalletGate({ isConnected, children }: WalletGateProps) {
    const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);

    if (isConnected) return <>{children}</>;

    return (
        <>
            <motion.div
                className={styles.walletGate}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
            >
                <div className={styles.walletGateIcon}>
                    <Lock size={32} />
                </div>
                <h2 className={styles.walletGateTitle}>Connect wallet to unlock AI insights</h2>
                <p className={styles.walletGateSubtitle}>
                    Link your Hedera wallet to access real-time predictions, risk analysis,
                    and trading signals powered by machine learning.
                </p>
                <WalletConnectButton onConnect={() => setIsWalletModalOpen(true)} />
            </motion.div>

            <WalletManagementModal
                isOpen={isWalletModalOpen}
                onClose={() => setIsWalletModalOpen(false)}
            />
        </>
    );
}
