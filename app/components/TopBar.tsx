'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useDisconnect, useAccount, useBalance } from 'wagmi';
import { motion, AnimatePresence } from 'framer-motion';
import {
    LayoutGrid, ChevronDown, Wallet, User, Settings,
    Sparkles, Compass, Box, Calendar, Code, Search, Trophy, ShoppingCart, LogOut
} from 'lucide-react';
import styles from './TopBar.module.css';

export default function TopBar() {
    const router = useRouter();
    const pathname = usePathname();
    const { user, logout } = useAuthStore();
    const { disconnect } = useDisconnect();
    const { address } = useAccount();
    const { data: balance } = useBalance({
        address: (user?.walletAddress as `0x${string}`) || address,
    });
    const [profileOpen, setProfileOpen] = useState(false);

    const handleLogout = async () => {
        disconnect();
        await logout();
        router.replace('/auth/login');
    };

    const shortenAddress = (addr: string) => {
        if (!addr) return '';
        return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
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
                        <div className={styles.navDivider} />

                        <div className={`relative ${styles.exploreGroup}`}>
                            <Link
                                href="/explore"
                                className={`${styles.navLink} ${isExploreActive ? styles.navLinkActive : ''}`}
                            >
                                <Compass size={16} /> Explore{' '}
                                <ChevronDown size={14} style={{ transition: 'transform 0.2s' }} />
                            </Link>
                            <div className={styles.exploreDropdown}>
                                <div className={styles.dropdownInner}>
                                    <Link href="/explore" className={styles.dropdownItem}>
                                        <Search size={15} className={styles.dropdownIcon} /> Explore All NFTs
                                    </Link>
                                    <Link href="#" className={styles.dropdownItem}>
                                        <Trophy size={15} className={styles.dropdownIcon} /> Leaderboard
                                    </Link>
                                    <Link href="/marketplace" className={`${styles.dropdownItem} ${pathname === '/marketplace' || pathname.startsWith('/marketplace/') ? styles.dropdownItemActive : ''}`}>
                                        <ShoppingCart size={15} className={styles.dropdownIcon} /> Marketplace
                                    </Link>
                                </div>
                            </div>
                        </div>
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

                        <Link href="#" className={styles.navLink}>
                            <Code size={16} /> Dev <ChevronDown size={14} />
                        </Link>
                    </nav>
                </div>

                <div className={styles.topBarRight}>
                    <div className={styles.creditsBox}>
                        <span className={styles.creditsValue}>{user?.credits || 0}</span>
                        <span className={styles.creditsLabel}>Credits</span>
                    </div>

                    <div className={styles.divider} />

                    {balance && (
                        <>
                            <div className={styles.balanceBox}>
                                <span className={styles.balanceLabel}>Balance</span>
                                <span className={styles.balanceValue}>
                                    {parseFloat(balance.formatted).toFixed(4)} {balance.symbol}
                                </span>
                            </div>
                        </>
                    )}

                    {user?.walletAddress || address ? (
                        <div className={styles.walletChip}>
                            <div className={styles.walletDot} />
                            <span className={styles.walletAddress}>
                                {shortenAddress(user?.walletAddress || address || '')}
                            </span>
                        </div>
                    ) : (
                        <div className={styles.walletEmpty}>
                            <Wallet size={18} />
                            <span>No Wallet</span>
                        </div>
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
        </header>
    );
}
