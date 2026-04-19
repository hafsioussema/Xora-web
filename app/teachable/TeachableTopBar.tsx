'use client';

import { useState } from 'react';
import { Coins, User, Wallet, LogOut, ChevronDown } from 'lucide-react';
import { useHederaWeb3 } from '@/context/hedera-web3';
import styles from './teachable.module.css';

interface TeachableTopBarProps {
    projectName: string;
    onProjectNameChange: (name: string) => void;
}

export default function TeachableTopBar({ projectName, onProjectNameChange }: TeachableTopBarProps) {
    const { wallet, disconnectWallet } = useHederaWeb3();
    const [showDropdown, setShowDropdown] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    return (
        <div className={styles.topBar}>
            {/* Left: Project Name */}
            <div className={styles.projectSection}>
                {isEditing ? (
                    <input
                        type="text"
                        value={projectName}
                        onChange={(e) => onProjectNameChange(e.target.value)}
                        onBlur={() => setIsEditing(false)}
                        onKeyDown={(e) => e.key === 'Enter' && setIsEditing(false)}
                        className={styles.projectInput}
                        autoFocus
                    />
                ) : (
                    <button 
                        className={styles.projectName}
                        onClick={() => setIsEditing(true)}
                        title="Click to edit"
                    >
                        <span className={styles.projectLabel}>Project:</span>
                        <span className={styles.projectValue}>{projectName}</span>
                        <ChevronDown size={14} />
                    </button>
                )}
            </div>

            {/* Center: Navigation */}
            <div className={styles.navSection}>
                <a href="/dashboard" className={styles.navLink}>Dashboard</a>
                <span className={styles.navDivider}>|</span>
                <a href="/nft-generator" className={styles.navLink}>NFT Generator</a>
                <span className={styles.navDivider}>|</span>
                <span className={styles.navLinkActive}>Teachable AI</span>
            </div>

            {/* Right: PCT Wallet */}
            <div className={styles.walletSection}>
                {wallet.isConnected ? (
                    <div className={styles.walletContainer}>
                        {/* PCT Balance */}
                        <div className={styles.pctBadge}>
                            <Coins size={16} className={styles.pctIcon} />
                            <span className={styles.pctBalance}>PCT Wallet</span>
                        </div>

                        {/* Account Dropdown */}
                        <div className={styles.accountDropdown}>
                            <button 
                                className={styles.accountButton}
                                onClick={() => setShowDropdown(!showDropdown)}
                            >
                                <Wallet size={16} />
                                <span className={styles.accountId}>
                                    {wallet.accountId ? `${wallet.accountId.slice(0, 6)}...${wallet.accountId.slice(-4)}` : 'Connected'}
                                </span>
                                <ChevronDown size={14} />
                            </button>

                            {showDropdown && (
                                <div className={styles.dropdownMenu}>
                                    <div className={styles.dropdownItem}>
                                        <User size={14} />
                                        <span>{wallet.accountId}</span>
                                    </div>
                                    <button 
                                        className={styles.dropdownItemLogout}
                                        onClick={() => {
                                            disconnectWallet();
                                            setShowDropdown(false);
                                        }}
                                    >
                                        <LogOut size={14} />
                                        <span>Disconnect</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <button className={styles.connectButton}>
                        <Wallet size={16} />
                        <span>Connect Wallet</span>
                    </button>
                )}
            </div>
        </div>
    );
}
