'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { useDisconnect, useAccount, useBalance } from 'wagmi';
import { useWeb3Modal } from '@web3modal/wagmi/react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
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
    const { open: openWeb3Modal } = useWeb3Modal();
    const { publicKey, disconnect: disconnectSolana } = useWallet();
    const { wallet: hederaWallet, connectWallet: connectHedera, disconnectWallet: disconnectHedera } = useHederaWeb3();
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

                                    {/* Unified Wallets Section */}
                                    <div className={styles.dropdownSection}>
                                        <div className={styles.dropdownSectionTitle}>Connected Wallets</div>

                                        {/* EVM Wallet */}
                                        {user?.walletAddress || address ? (
                                            <div className={styles.walletListItem}>
                                                <div className={styles.walletListLeft}>
                                                    <div className={styles.walletDot} />
                                                    <span className={styles.walletListAddress}>
                                                        {shortenAddress(user?.walletAddress || address || '')}
                                                    </span>
                                                </div>
                                                <button
                                                    className={styles.walletListDisconnect}
                                                    onClick={() => disconnect()}
                                                    title="Disconnect EVM"
                                                >
                                                    <LogOut size={14} />
                                                </button>
                                            </div>
                                        ) : (
                                            <button className={styles.walletConnectRow} onClick={() => openWeb3Modal()}>
                                                <Wallet size={14} />
                                                <span>Connect EVM</span>
                                            </button>
                                        )}

                                        {/* Solana Wallet */}
                                        {publicKey ? (
                                            <div className={styles.walletListItem}>
                                                <div className={styles.walletListLeft}>
                                                    <div className={styles.walletDot} style={{ background: '#9945FF', boxShadow: '0 0 8px rgba(153, 69, 255, 0.5)' }} />
                                                    <span className={styles.walletListAddress}>
                                                        {shortenAddress(publicKey.toBase58())}
                                                    </span>
                                                </div>
                                                <button
                                                    className={styles.walletListDisconnect}
                                                    onClick={() => disconnectSolana()}
                                                    title="Disconnect Solana"
                                                >
                                                    <LogOut size={14} />
                                                </button>
                                            </div>
                                        ) : (
                                            <div style={{ marginTop: '6px' }}>
                                                <WalletMultiButton style={{
                                                    backgroundColor: 'rgba(255, 255, 255, 0.02)',
                                                    height: '34px',
                                                    fontSize: '12px',
                                                    padding: '0 8px',
                                                    border: '1px dashed rgba(255,255,255,0.1)',
                                                    borderRadius: '8px',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '8px',
                                                    width: '100%',
                                                    color: '#94a3b8',
                                                    fontWeight: 500
                                                }}>
                                                    Connect Solana
                                                </WalletMultiButton>
                                            </div>
                                        )}

                                        {/* Hedera Wallet */}
                                        {hederaWallet?.isConnected && hederaWallet?.accountId ? (
                                            <div className={styles.walletListItem} style={{ marginTop: '6px' }}>
                                                <div className={styles.walletListLeft}>
                                                    <div className={styles.walletDot} style={{ background: '#1c93f4', boxShadow: '0 0 8px rgba(28, 147, 244, 0.5)' }} />
                                                    <span className={styles.walletListAddress}>
                                                        {hederaWallet.accountId}
                                                    </span>
                                                </div>
                                                <button
                                                    className={styles.walletListDisconnect}
                                                    onClick={() => disconnectHedera()}
                                                    title="Disconnect Hashpack (Hedera)"
                                                >
                                                    <LogOut size={14} />
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                className={styles.walletConnectRow}
                                                style={{ marginTop: '6px' }}
                                                onClick={() => connectHedera()}
                                                disabled={hederaWallet?.isConnecting}
                                            >
                                                <Wallet size={14} />
                                                <span>{hederaWallet?.isConnecting ? 'Connecting...' : 'Connect HashPack'}</span>
                                            </button>
                                        )}
                                    </div>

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
        </header>
    );
}
