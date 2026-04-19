'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { useDisconnect } from 'wagmi';
import { motion, AnimatePresence } from 'framer-motion';
import {
    LayoutGrid, ChevronDown, Wallet, User, Settings,
    Sparkles, Compass, Box, Calendar, Code, Search, Trophy, ShoppingCart, LogOut,
    Coins
} from 'lucide-react';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import styles from './TopBar.module.css';

export default function TopBar() {
    const router = useRouter();
    const pathname = usePathname();
    const { user, logout } = useAuthStore();
    const { disconnect } = useDisconnect();
    const { wallet: hederaWallet, connectWallet: connectHedera, disconnectWallet: disconnectHedera, getAccountBalance } = useHederaWeb3();
    const [profileOpen, setProfileOpen] = useState(false);
    const [pctBalance, setPctBalance] = useState<string | null>(null);
    const [buyCoinsOpen, setBuyCoinsOpen] = useState(false);

    const refreshPctBalance = useCallback(async () => {
        try {
            const bal = await getAccountBalance();
            setPctBalance(bal.pctBalance);
        } catch {
            setPctBalance('0');
        }
    }, [getAccountBalance]);

    useEffect(() => {
        const initialRefresh = window.setTimeout(() => {
            void refreshPctBalance();
        }, 0);

        const handlePctUpdate = (e: Event) => {
            const event = e as CustomEvent<number | string | undefined>;
            if (event.detail !== undefined) {
                setPctBalance(event.detail.toString());
            } else {
                void refreshPctBalance();
            }
        };

        window.addEventListener('pct-balance-changed', handlePctUpdate);
        return () => {
            window.clearTimeout(initialRefresh);
            window.removeEventListener('pct-balance-changed', handlePctUpdate);
        };
    }, [hederaWallet?.isConnected, hederaWallet?.accountId, refreshPctBalance]);

    const handleLogout = async () => {
        disconnect();
        await logout();
        router.replace('/auth/login');
    };

    const isActive = (path: string) => pathname === path;
    const isExploreActive = pathname === '/explore';
    const isGenerateActive = pathname === '/nft-generator';
    const isMyNftsActive = pathname === '/my-nfts';
    const isDashboardActive = pathname === '/dashboard';
    const isEventsActive = pathname === '/events';

    return (
        <header className={styles.topBar}>
            <div className={styles.topBarInner}>
                <div className={styles.topBarLeft}>
                    <div className={styles.logoLink} style={{ cursor: 'default' }}>
                        <div className={styles.logoIcon}>
                            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>link</span>
                        </div>
                        <span className={styles.logoText}>
                            Prompt<span className={styles.logoAccent}>Chain</span>
                        </span>
                    </div>

                    <nav className="hidden lg:flex items-center gap-0">
                        <Link
                            href="/dashboard"
                            className={`${styles.navLink} ${isDashboardActive ? styles.navLinkActive : ''}`}
                        >
                            <LayoutGrid size={16} /> DASHBOARD
                        </Link>
                        <div className={styles.navDividerTall} />

                        <Link
                            href="/nft-generator"
                            className={`${styles.navLink} ${isGenerateActive ? styles.navLinkActive : ''}`}
                        >
                            <Sparkles size={16} /> Generate
                        </Link>
                        <Link
                            href="/explore"
                            className={`${styles.navLink} ${isExploreActive ? styles.navLinkActive : ''}`}
                        >
                            <Compass size={16} /> Explore
                        </Link>
                        <div className={styles.navDivider} />

                        <Link
                            href="/my-nfts"
                            className={`${styles.navLink} ${isMyNftsActive ? styles.navLinkActive : ''}`}
                        >
                            <Box size={16} /> My NFTs
                        </Link>
                        <div className={styles.navDivider} />

                        <Link
                            href="/events"
                            className={`${styles.navLink} ${isEventsActive ? styles.navLinkActive : ''}`}
                        >
                            <Calendar size={16} /> Events
                        </Link>
                        <div className={styles.navDivider} />

                        <Link
                            href="/marketplace"
                            className={`${styles.navLink} ${pathname === '/marketplace' || pathname.startsWith('/marketplace/') ? styles.navLinkActive : ''}`}
                        >
                            <ShoppingCart size={16} /> Market
                        </Link>
                    </nav>
                </div>

                <div className={styles.topBarRight}>
                    {/* Hedera Wallet Bar */}
                    {hederaWallet?.isConnected && hederaWallet?.accountId ? (
                        <div className={styles.walletConnected}>
                            <div className={styles.walletNetwork}>{hederaWallet.network === 'mainnet' ? 'MAINNET' : 'TESTNET'}</div>
                            <div className={styles.walletAccountId}>{hederaWallet.accountId}</div>
                            {pctBalance !== null && (
                                <div className={styles.pctBalanceBadge}>
                                    {pctBalance} PCT
                                </div>
                            )}
                            <button className={styles.buyCoinsBtn} onClick={() => setBuyCoinsOpen(true)}>
                                <Coins size={14} /> Buy
                            </button>
                            <button className={styles.walletDisconnectBtn} onClick={disconnectHedera} title="Disconnect">
                                <LogOut size={14} />
                            </button>
                        </div>
                    ) : (
                        <>
                            {pctBalance !== null && (
                                <div className={styles.pctBalanceBadge}>
                                    {pctBalance} PCT
                                </div>
                            )}
                            <button
                                className={styles.walletConnectBtn}
                                onClick={() => connectHedera()}
                                disabled={hederaWallet?.isConnecting}
                            >
                                <Wallet size={16} />
                                {hederaWallet?.isConnecting ? 'Connecting...' : 'Connect Wallet'}
                            </button>
                        </>
                    )}

                    <div style={{ position: 'relative' }}>
                        <button className={styles.profileBtn} onClick={() => setProfileOpen(!profileOpen)}>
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

                                    {/* Unified Wallets Section Removed */}

                                    <div className={styles.profileActions}>
                                        <button
                                            className={styles.profileAction}
                                            onClick={() => {
                                                setProfileOpen(false);
                                                router.push('/trading-assistant/profile');
                                            }}
                                        >
                                            <Settings size={16} /> Trading Profile
                                        </button>
                                        <button className={styles.profileActionDanger} onClick={handleLogout}>
                                            <LogOut size={16} /> Logout / Disconnect All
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
                onPurchaseComplete={refreshPctBalance}
            />
        </header>
    );
}
