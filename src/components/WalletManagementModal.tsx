'use client';

import { useEffect, useState, useMemo } from 'react';
import { X, Loader2, Plus, Star, AlertTriangle, Trash2, Edit2, Check, Copy } from 'lucide-react';
import { apiService } from '@/services/api';
import { useAuthStore } from '@/context/auth';
import { useWeb3Account, useWeb3ModalOpen, useWeb3Sign } from '@/context/web3';
import { ChainType, WalletResponse, WalletsListResponse } from '@/types/wallets';
import { detectWalletProviders, getAvailableChains, getHederaAccountId, signHederaMessage } from '@/utils/walletDetection';

interface WalletManagementModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const chainLabels: Record<ChainType, string> = {
    ethereum: 'Ethereum',
    hedera: 'Hedera',
    polygon: 'Polygon',
    bsc: 'BSC',
};

export function WalletManagementModal({ isOpen, onClose }: WalletManagementModalProps) {
    const { connectWallet } = useAuthStore();
    const { address, isConnected } = useWeb3Account();
    const { open } = useWeb3ModalOpen();
    const { signMessage } = useWeb3Sign();

    const [wallets, setWallets] = useState<WalletResponse[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [labelDrafts, setLabelDrafts] = useState<Record<string, string>>({});
    const [editingId, setEditingId] = useState<string | null>(null);
    const [isAdding, setIsAdding] = useState(false); // Toggle between list and add view

    const [providerStatus, setProviderStatus] = useState({ hasEthereum: false, hasHedera: false });

    useEffect(() => {
        const checkProviders = () => {
            setProviderStatus(detectWalletProviders());
        };

        checkProviders();
        // Poll for a few seconds to catch late injections
        const interval = setInterval(checkProviders, 500);
        const timeout = setTimeout(() => clearInterval(interval), 3000);

        return () => {
            clearInterval(interval);
            clearTimeout(timeout);
        };
    }, []);

    const [pendingChain, setPendingChain] = useState<ChainType | null>(null);

    const loadWallets = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const data: WalletsListResponse = await apiService.getWallets();
            setWallets(data.wallets || []);
        } catch (err: any) {
            setError(err?.message || 'Failed to load wallets');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (isOpen) {
            loadWallets();
            setIsAdding(false);
            setError(null);
            setPendingChain(null);
        }
    }, [isOpen]);

    // Watch for Ethereum connection completion
    useEffect(() => {
        const linkEthereum = async () => {
            if (pendingChain === 'ethereum' && isConnected && address) {
                try {
                    setError(null);
                    await connectWallet(address, 'ethereum');
                    setPendingChain(null);
                    await loadWallets();
                    setIsAdding(false);
                } catch (err: any) {
                    setError(err?.message || 'Failed to link Ethereum wallet');
                    setPendingChain(null);
                }
            }
        };
        linkEthereum();
    }, [pendingChain, isConnected, address, connectWallet]);

    const handleSetPrimary = async (walletId: string) => {
        try {
            await apiService.setPrimaryWallet(walletId);
            await loadWallets();
        } catch (err: any) {
            setError(err?.message || 'Failed to set primary wallet');
        }
    };

    const [walletToUnlink, setWalletToUnlink] = useState<string | null>(null);

    const handleDisconnect = (walletId: string) => {
        setWalletToUnlink(walletId);
    };

    const confirmUnlink = async () => {
        if (!walletToUnlink) return;
        try {
            await apiService.disconnectWalletById(walletToUnlink);
            setWalletToUnlink(null);
            await loadWallets();
        } catch (err: any) {
            setError(err?.message || 'Failed to remove wallet');
            setWalletToUnlink(null);
        }
    };

    const handleLabelSave = async (walletId: string) => {
        const label = labelDrafts[walletId];
        if (!label) return setEditingId(null);

        try {
            await apiService.updateWalletLabel(walletId, label);
            await loadWallets();
            setEditingId(null);
        } catch (err: any) {
            setError(err?.message || 'Failed to update label');
        }
    };

    const handleConnectChain = async (chainType: ChainType) => {
        try {
            setError(null);
            if (chainType === 'hedera') {
                // Hedera flow (explicit await)
                const { walletManager } = await import('@/services/wallet/WalletManager');
                await walletManager.connect('hashpack');
                const conn = walletManager.getConnection();

                if (!conn || !conn.address) throw new Error('Hedera wallet connection failed');

                await connectWallet(conn.address, 'hedera');
                await loadWallets();
                setIsAdding(false);
            } else {
                // Ethereum flow (async wait for wagmi)
                if (isConnected && address) {
                    // Already connected, just link
                    await connectWallet(address, 'ethereum');
                    await loadWallets();
                    setIsAdding(false);
                } else {
                    // Need to connect first
                    setPendingChain('ethereum');
                    await open(); // Opens Web3Modal
                }
            }
        } catch (err: any) {
            console.error('Connection error:', err);
            setError(err?.message || 'Failed to connect wallet');
            setPendingChain(null);
        }
    };

    const formatAddress = (addr: string) => {
        if (addr.includes('.')) return addr;
        return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
    };

    if (!isOpen) return null;

    return (
        <div style={{
            position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center',
            animation: 'fadeIn 0.2s ease-out'
        }}>
            {/* Backdrop */}
            <div onClick={onClose} style={{
                position: 'absolute', inset: 0, background: 'rgba(5, 5, 16, 0.85)', backdropFilter: 'blur(8px)',
            }} />

            {/* Modal Card */}
            <div style={{
                position: 'relative', width: '100%', maxWidth: '500px', background: 'rgba(15, 15, 30, 0.6)',
                border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '24px', padding: '32px',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', backdropFilter: 'blur(20px)',
                animation: 'slideUp 0.3s ease-out', display: 'flex', flexDirection: 'column', gap: '24px', maxHeight: '85vh', overflowY: 'auto'
            }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h2 style={{
                            fontSize: '1.5rem', fontWeight: 700, color: '#fff', marginBottom: '4px', fontFamily: "'Space Grotesk', sans-serif"
                        }}>
                            {isAdding ? 'Add New Wallet' : 'My Wallets'}
                        </h2>
                        <p style={{ color: 'rgba(255, 255, 255, 0.5)', fontSize: '0.9rem' }}>
                            {isAdding ? 'Select a network to connect' : 'Manage your connected accounts'}
                        </p>
                    </div>
                    <button onClick={onClose} className="close-btn" style={{
                        background: 'transparent', border: 'none', color: 'rgba(255, 255, 255, 0.4)', cursor: 'pointer', padding: '8px', borderRadius: '50%'
                    }}>
                        <X size={20} />
                    </button>
                </div>

                {/* Error Display */}
                {error && (
                    <div style={{
                        padding: '12px 16px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)',
                        borderRadius: '12px', display: 'flex', gap: '12px', alignItems: 'center'
                    }}>
                        <AlertTriangle size={16} color="#ef4444" />
                        <p style={{ color: '#ef4444', fontSize: '0.85rem', margin: 0 }}>{error}</p>
                    </div>
                )}

                {/* Content */}
                {walletToUnlink ? (
                    // CONFIRMATION VIEW
                    <div style={{ textAlign: 'center', padding: '20px 0', animation: 'fadeIn 0.2s' }}>
                        <div style={{
                            width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(239, 68, 68, 0.1)',
                            color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px'
                        }}>
                            <Trash2 size={28} />
                        </div>
                        <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: '#fff', marginBottom: '8px' }}>Unlink Wallet?</h3>
                        <p style={{ color: 'rgba(255, 255, 255, 0.6)', fontSize: '0.9rem', marginBottom: '24px', lineHeight: '1.5' }}>
                            Are you sure you want to remove this wallet from your account? <br />
                            <span style={{ color: '#ef4444' }}>This action cannot be undone.</span>
                        </p>

                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button
                                onClick={() => setWalletToUnlink(null)}
                                style={{
                                    flex: 1, padding: '12px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.1)',
                                    background: 'transparent', color: '#fff', cursor: 'pointer', fontWeight: 500
                                }}
                                className="hover-btn"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmUnlink}
                                style={{
                                    flex: 1, padding: '12px', borderRadius: '12px', border: 'none',
                                    background: '#ef4444', color: '#fff', cursor: 'pointer', fontWeight: 600,
                                    boxShadow: '0 4px 12px rgba(239, 68, 68, 0.3)'
                                }}
                            >
                                Unlink
                            </button>
                        </div>
                    </div>
                ) : isAdding ? (
                    // ADD WALLET VIEW
                    <div style={{ display: 'grid', gap: '12px' }}>
                        {(['ethereum', 'hedera'] as ChainType[]).map((chain) => {
                            const isDetected = chain === 'ethereum' ? providerStatus.hasEthereum : providerStatus.hasHedera;
                            const color = chain === 'ethereum' ? 'var(--neon-cyan)' : 'var(--neon-purple, #C084FC)';

                            // Always allow clicking (fallback to WalletConnect)
                            const canConnect = true;

                            return (
                                <button
                                    key={chain}
                                    onClick={() => handleConnectChain(chain)}
                                    style={{
                                        padding: '16px', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)',
                                        background: 'rgba(255, 255, 255, 0.03)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                        cursor: 'pointer', transition: 'all 0.2s'
                                    }}
                                    className="hover-card"
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <div style={{ fontSize: '20px' }}>{chain === 'ethereum' ? '⚡' : '🟣'}</div>
                                        <div style={{ textAlign: 'left' }}>
                                            <div style={{ fontWeight: 600 }}>{chainLabels[chain]}</div>
                                            <div style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                                                {isDetected ? 'Extension Detected' : 'Connect via App / QR'}
                                            </div>
                                        </div>
                                    </div>
                                    <Plus size={16} style={{ color: color }} />
                                </button>
                            );
                        })}
                        <button
                            onClick={() => setIsAdding(false)}
                            style={{ marginTop: '12px', padding: '10px', background: 'transparent', border: 'none', color: 'rgba(255, 255, 255, 0.5)', cursor: 'pointer' }}
                        >
                            Cancel
                        </button>
                    </div>
                ) : (
                    // WALLET LIST VIEW
                    <>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            {isLoading && wallets.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '20px', color: 'rgba(255, 255, 255, 0.5)' }}>
                                    <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 8px' }} />
                                    Loading...
                                </div>
                            ) : wallets.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '20px', color: 'rgba(255, 255, 255, 0.5)' }}>
                                    No wallets connected.
                                </div>
                            ) : (
                                wallets.map((wallet) => {
                                    const isPrimary = wallet.isPrimary;
                                    const isEditing = editingId === wallet.id;
                                    const accent = wallet.chainType === 'hedera' ? '#C084FC' : '#00f0ff';

                                    return (
                                        <div key={wallet.id} style={{
                                            padding: '16px', borderRadius: '16px', border: `1px solid ${isPrimary ? accent : 'rgba(255, 255, 255, 0.08)'}`,
                                            background: isPrimary ? `${accent}08` : 'rgba(255, 255, 255, 0.03)', position: 'relative'
                                        }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    {isEditing ? (
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                            <input
                                                                autoFocus
                                                                value={labelDrafts[wallet.id] ?? wallet.label ?? ''}
                                                                onChange={(e) => setLabelDrafts({ ...labelDrafts, [wallet.id]: e.target.value })}
                                                                placeholder="Wallet Label"
                                                                style={{
                                                                    background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff',
                                                                    borderRadius: '4px', padding: '2px 6px', fontSize: '0.9rem', outline: 'none'
                                                                }}
                                                            />
                                                            <button onClick={() => handleLabelSave(wallet.id)} style={{ background: 'none', border: 'none', color: '#4ade80', cursor: 'pointer' }}><Check size={14} /></button>
                                                        </div>
                                                    ) : (
                                                        <span style={{ fontWeight: 600, color: '#fff', fontSize: '0.95rem' }}>
                                                            {wallet.label || `${chainLabels[wallet.chainType]} Wallet`}
                                                        </span>
                                                    )}
                                                    {!isEditing && (
                                                        <button onClick={() => { setEditingId(wallet.id); setLabelDrafts({ ...labelDrafts, [wallet.id]: wallet.label || '' }); }}
                                                            style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.3)', cursor: 'pointer', padding: 0 }}>
                                                            <Edit2 size={12} />
                                                        </button>
                                                    )}
                                                </div>
                                                <div style={{ display: 'flex', gap: '6px' }}>
                                                    <span style={{
                                                        fontSize: '0.65rem', padding: '2px 8px', borderRadius: '10px',
                                                        background: `${accent}15`, color: accent, border: `1px solid ${accent}30`, fontWeight: 700, textTransform: 'uppercase'
                                                    }}>
                                                        {wallet.chainType}
                                                    </span>
                                                    {isPrimary && (
                                                        <span style={{
                                                            fontSize: '0.65rem', padding: '2px 8px', borderRadius: '10px',
                                                            background: 'rgba(255, 215, 0, 0.15)', color: '#ffd700', border: '1px solid rgba(255, 215, 0, 0.3)', fontWeight: 700, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '3px'
                                                        }}>
                                                            <Star size={8} fill="#ffd700" /> Primary
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div style={{
                                                    fontFamily: 'monospace', color: 'rgba(255, 255, 255, 0.5)', fontSize: '0.85rem', background: 'rgba(0,0,0,0.2)',
                                                    padding: '4px 8px', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px'
                                                }} title={wallet.address} onClick={() => navigator.clipboard.writeText(wallet.address)}>
                                                    {formatAddress(wallet.address)}
                                                    {address?.toLowerCase() === wallet.address.toLowerCase() && isConnected && (
                                                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ade80', boxShadow: '0 0 8px #4ade80' }} title="Active Session" />
                                                    )}
                                                </div>

                                                <div style={{ display: 'flex', gap: '8px' }}>
                                                    {!isPrimary && (
                                                        <button onClick={() => handleSetPrimary(wallet.id)} style={{
                                                            background: 'transparent', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '6px',
                                                            color: 'rgba(255, 255, 255, 0.6)', fontSize: '0.75rem', padding: '4px 8px', cursor: 'pointer'
                                                        }} className="hover-btn">
                                                            Make Primary
                                                        </button>
                                                    )}

                                                    {/* Unlink Button (Trash) */}
                                                    <button
                                                        onClick={() => handleDisconnect(wallet.id)}
                                                        title="Unlink Wallet"
                                                        style={{
                                                            background: 'transparent',
                                                            border: '1px solid rgba(239, 68, 68, 0.2)',
                                                            borderRadius: '6px',
                                                            color: '#ef4444',
                                                            fontSize: '0.75rem',
                                                            padding: '4px 8px',
                                                            cursor: 'pointer',
                                                            display: 'flex',
                                                            alignItems: 'center'
                                                        }}
                                                        className="hover-danger"
                                                    >
                                                        <Trash2 size={12} />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <button onClick={() => setIsAdding(true)} style={{
                            width: '100%', padding: '14px', borderRadius: '14px', border: '1px dashed rgba(255, 255, 255, 0.2)',
                            background: 'rgba(255, 255, 255, 0.02)', color: 'rgba(255, 255, 255, 0.6)', fontWeight: 500,
                            cursor: 'pointer', marginTop: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                            transition: 'all 0.2s'
                        }} className="hover-dashed">
                            <Plus size={18} /> Connect Another Wallet
                        </button>
                    </>
                )}
            </div>

            <style jsx>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        .close-btn:hover { background: rgba(255, 255, 255, 0.1) !important; color: #fff !important; }
        .hover-card:hover { background: rgba(255, 255, 255, 0.08) !important; border-color: rgba(255, 255, 255, 0.2) !important; }
        .hover-btn:hover { background: rgba(255, 255, 255, 0.05) !important; color: #fff !important; border-color: rgba(255, 255, 255, 0.3) !important; }
        .hover-danger:hover { background: rgba(239, 68, 68, 0.1) !important; border-color: #ef4444 !important; }
        .hover-dashed:hover { background: rgba(255, 255, 255, 0.05) !important; border-color: rgba(255, 255, 255, 0.4) !important; color: #fff !important; }
      `}</style>
        </div>
    );
}
