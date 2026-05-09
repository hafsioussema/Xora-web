'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Coins, Wallet, LogOut, LayoutGrid, Database, FolderOpen, Wrench, User, Settings, ShoppingBag } from 'lucide-react';
import { useAuthStore } from '@/context/auth';
import { useHederaWeb3 } from '@/context/hedera-web3';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import styles from './teachable.module.css';

export default function TeachableTopBar() {
    const router = useRouter();
    const pathname = usePathname();
    const { user, logout } = useAuthStore();
    const { wallet, connectWallet, disconnectWallet, getAccountBalance } = useHederaWeb3();
    const [pcttBalance, setPcttBalance] = useState<string | null>(null);
    const [buyCoinsOpen, setBuyCoinsOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);

    const handleLogout = async () => {
        await logout();
        router.replace('/auth/login');
    };

    const isDashboard = pathname === '/dashboard';
    const isBuilder = pathname === '/teachable' || pathname === '/teachable/';
    const isMyModels = pathname === '/teachable/models' || pathname?.startsWith('/teachable/models');
    const isDataset = pathname === '/teachable/dataset';

    const fetchBalance = useCallback(async () => {
        try {
            const bal = await getAccountBalance();
            setPcttBalance(bal.pcttBalance);
        } catch {
            setPcttBalance('0');
        }
    }, [getAccountBalance]);

    // Fetch PCTT balance for authenticated user
    useEffect(() => {
        const initialRefresh = window.setTimeout(() => {
            void fetchBalance();
        }, 0);

        // Listen for balance updates
        const handlePctUpdate = (e: Event) => {
            const event = e as CustomEvent<number | string | undefined>;
            if (event.detail !== undefined) {
                setPcttBalance(event.detail.toString());
            } else {
                void fetchBalance();
            }
        };

        window.addEventListener('pctt-balance-changed', handlePctUpdate);
        return () => {
            window.clearTimeout(initialRefresh);
            window.removeEventListener('pctt-balance-changed', handlePctUpdate);
        };
    }, [wallet.isConnected, wallet.accountId, fetchBalance]);

    return (
        <header className={styles.topBar}>
            <div className={styles.topBarInner}>
                {/* Left: Logo + Navigation */}
                <div className={styles.topBarLeft}>
                    <div className={styles.logoLink}>
                        <div className={styles.logoIcon} style={{ background: 'transparent' }}>
                            <img src="/images/logos/logo.png" alt="Xora" style={{ width: 32, height: 32 }} />
                        </div>
                        <span className={styles.logoText}>
                            Xor<span className={styles.logoAccent}>a</span>
                        </span>
                    </div>

                    <nav className={styles.navSection}>
                        <Link
                            href="/dashboard"
                            className={`${styles.navLink} ${isDashboard ? styles.navLinkActive : ''}`}
                        >
                            <LayoutGrid size={16} /> DASHBOARD
                        </Link>
                        <div className={styles.navDividerTall} />

                        <Link
                            href="/teachable"
                            className={`${styles.navLink} ${isBuilder ? styles.navLinkActive : ''}`}
                        >
                            <Wrench size={16} /> Builder
                        </Link>
                        <div className={styles.navDivider} />
                        <Link
                            href="/teachable/models"
                            className={`${styles.navLink} ${isMyModels ? styles.navLinkActive : ''}`}
                        >
                            <FolderOpen size={16} /> My Models
                        </Link>
                        <div className={styles.navDivider} />
                        <Link
                            href="/teachable/dataset"
                            className={`${styles.navLink} ${isDataset ? styles.navLinkActive : ''}`}
                        >
                            <ShoppingBag size={16} /> Market
                        </Link>
                    </nav>
                </div>

                {/* Right: Wallet + Profile */}
                <div className={styles.topBarRight}>
                    {wallet.isConnected && wallet.accountId ? (
                        <div className={styles.walletConnected}>
                            <div className={styles.walletNetwork}>
                                {wallet.network === 'mainnet' ? 'MAINNET' : 'TESTNET'}
                            </div>
                            <div className={styles.walletAccountId}>{wallet.accountId}</div>
                            {pcttBalance !== null && (
                                <div className={styles.pctBalanceBadge}>
                                    {pcttBalance} PCTT
                                </div>
                            )}
                            <button 
                                className={styles.buyCoinsBtn}
                                onClick={() => setBuyCoinsOpen(true)}
                            >
                                <Coins size={14} /> Buy
                            </button>
                            <button 
                                className={styles.walletDisconnectBtn}
                                onClick={disconnectWallet}
                                title="Disconnect"
                            >
                                <LogOut size={14} />
                            </button>
                        </div>
                    ) : (
                        <>
                            {pcttBalance !== null && (
                                <div className={styles.pctBalanceBadge}>
                                    {pcttBalance} PCTT
                                </div>
                            )}
                            <button
                                className={styles.walletConnectBtn}
                                onClick={() => connectWallet()}
                                disabled={wallet.isConnecting}
                            >
                                <Wallet size={16} />
                                {wallet.isConnecting ? 'Connecting...' : 'Connect Wallet'}
                            </button>
                        </>
                    )}

                    {/* User Profile */}
                    <div style={{ position: 'relative' }}>
                        <button 
                            className={styles.profileBtn}
                            onClick={() => setProfileOpen(!profileOpen)}
                        >
                            <User size={18} />
                        </button>

                        <AnimatePresence>
                            {profileOpen && (
                                <motion.div
                                    className={styles.profileDropdown}
                                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                    transition={{ duration: 0.2 }}
                                >
                                    <div className={styles.profileInfo}>
                                        <div className={styles.profileName}>{user?.firstName} {user?.lastName}</div>
                                        <div className={styles.profileEmail}>{user?.email}</div>
                                        <span className={styles.profileRole}>{user?.role || 'User'}</span>
                                    </div>

                                    <div className={styles.profileActions}>
                                        <button className={styles.profileAction}>
                                            <Settings size={16} /> Settings
                                        </button>
                                        <button className={styles.profileActionDanger} onClick={handleLogout}>
                                            <LogOut size={16} /> Logout
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </div>

            <BuyCoinsModal
                isOpen={buyCoinsOpen}
                onClose={() => setBuyCoinsOpen(false)}
                onPurchaseComplete={() => {
                    void fetchBalance();
                }}
            />
        </header>
    );
}
