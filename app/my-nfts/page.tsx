'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useAccount } from 'wagmi';
import { motion } from 'framer-motion';
import {
    Search, Loader2, Download, Plus, Box, Calendar, Tag, Hexagon, ExternalLink, Wallet, Maximize2, X, Trash2
} from 'lucide-react';
import ListModal from './ListModal';
import { toast } from 'sonner';
import { apiService } from '@/services/api';
import { GeneratedNFT } from '@/types/nft';
import TopBar from '@/app/components/TopBar';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
import NFTDetailsModal from './NFTDetailsModal';
import styles from './my-nfts.module.css';

// Chain-specific mint costs (must match backend NFTService constants)
const MINT_PCTT_COST_EVM = 50;
const MINT_PCTT_COST_HEDERA = 2;
const MINT_PCTT_COST_SOLANA = 1;

export default function MyNFTsPage() {
    const router = useRouter();
    const { user, setUser } = useAuthStore();
    const { address } = useAccount();
    const [activeTab, setActiveTab] = useState('all');
    const [nfts, setNfts] = useState<GeneratedNFT[]>([]);
    const [userCredits, setUserCredits] = useState(0);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [listingNft, setListingNft] = useState<GeneratedNFT | null>(null);
    const [detailsNft, setDetailsNft] = useState<GeneratedNFT | null>(null);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const [mintingId, setMintingId] = useState<string | null>(null);
    const [evmMintingId, setEvmMintingId] = useState<string | null>(null);
    const [solanaMintingId, setSolanaMintingId] = useState<string | null>(null);
    const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    // Hedera Wallet
    const { wallet: hederaWallet, associateToken, connectWallet: connectHedera, deductCoins, approveTokenAllowance, getAccountBalance } = useHederaWeb3();

    // Helper to check and approve PCTT allowance before minting
    const ensurePcttAllowance = async (amount: number) => {
        if (!hederaWallet.isConnected || !hederaWallet.accountId) {
            throw new Error('Wallet not connected');
        }
        
        const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3001';
        
        // Check current allowance
        const allowanceRes = await fetch(`${API_URL}/api/exchange/allowance-status/${hederaWallet.accountId}`);
        if (!allowanceRes.ok) {
            throw new Error('Failed to check allowance status');
        }
        
        const allowanceData = await allowanceRes.json();
        const pcttDecimals = parseInt(process.env.NEXT_PUBLIC_PCTT_DECIMALS || process.env.NEXT_PUBLIC_HEDERA_TEST_TOKEN_DECIMALS || '2', 10);
        const rawAmountNeeded = Math.round(amount * Math.pow(10, pcttDecimals));
        
        if (allowanceData.allowance < rawAmountNeeded) {
            toast.loading('Approving PCTT spending allowance...', { id: 'allowance-approval' });
            
            const approved = await approveTokenAllowance(allowanceData.tokenId, allowanceData.spenderId, 100000);
            if (!approved) {
                throw new Error('Allowance approval denied by user');
            }
            
            // Wait for mirror node to reflect the new allowance
            await new Promise(resolve => setTimeout(resolve, 5000));
            
            // Verify allowance was set
            const verifyRes = await fetch(`${API_URL}/api/exchange/allowance-status/${hederaWallet.accountId}`);
            const verifyData = await verifyRes.json();
            
            if (verifyData.allowance < rawAmountNeeded) {
                throw new Error('Allowance approval did not propagate. Please try again.');
            }
            
            toast.success('Allowance approved!', { id: 'allowance-approval' });
        }
        
        return true;
    };

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const [userNfts, userData] = await Promise.all([
                apiService.getUserNFTs(),
                apiService.getCurrentUser()
            ]);
            setNfts(userNfts);
            if (userData) {
                setUser(userData);
                setUserCredits(userData.credits || 0);
            } else {
                setUserCredits(0);
            }
        } catch (error) {
            console.error('Failed to load data:', error);
            toast.error('Failed to load your collection');
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = async (nft: GeneratedNFT) => {
        try {
            const response = await fetch(nft.imageUrl);
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = `nft-${nft.id}.png`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            toast.success('NFT downloaded successfully!');
        } catch {
            toast.error('Failed to download NFT');
        }
    };

    const handleDelete = async (nft: GeneratedNFT) => {
        if (deletingId) return;
        setDeletingId(nft.id);
        try {
            await apiService.deleteNFT(nft.id);
            setNfts(prev => prev.filter(n => n.id !== nft.id));
            toast.success('NFT deleted successfully');
        } catch (error: any) {
            console.error('Delete error:', error);
            toast.error(error.response?.data?.message || 'Failed to delete NFT');
        } finally {
            setDeletingId(null);
        }
    };

    // ═══════ Hedera Mint (Server-Side) — 2 PCTT ═══════
    const handleMint = async (nft: GeneratedNFT) => {
        if (nft.isDeployed) {
            toast.info('This NFT is already minted on Hedera');
            return;
        }

        if (!hederaWallet?.isConnected) {
            toast.error('Please connect your HashPack wallet first');
            connectHedera();
            return;
        }

        setMintingId(nft.id);
        try {
            // Check/approve PCTT allowance first
            await ensurePcttAllowance(MINT_PCTT_COST_HEDERA);
            
            const accountId = hederaWallet.accountId;
            toast.loading('Minting & transferring NFT to your wallet...', { id: `hedera-mint-${nft.id}` });

            const result = await apiService.mintNFT(nft.id, accountId || undefined);
            if (result.success) {
                const pcttBalance = (result as any).pcttBalance;
                if (pcttBalance !== undefined) {
                    window.dispatchEvent(new CustomEvent('pct-balance-changed', { detail: pcttBalance }));
                }
                const wasTransferred = !!result.transferredTo;
                toast.success(
                    <div>
                        <p className="font-semibold">NFT Minted on Hedera! 🎉</p>
                        <p className="text-xs mt-1 opacity-80">Serial #{result.serialNumber}</p>
                        {wasTransferred ? (
                            <p className="text-xs mt-0.5 text-green-400">✓ Transferred to {result.transferredTo}</p>
                        ) : accountId ? (
                            <p className="text-xs mt-0.5 text-amber-400">
                                ⚠ Transfer failed — open HashPack → NFTs → Associate token {result.hederaTokenId}, then re-mint.
                            </p>
                        ) : null}
                    </div>,
                    { id: `hedera-mint-${nft.id}`, duration: 10000 }
                );
                await loadData();
            }
        } catch (error: unknown) {
            console.error('Mint error:', error);
            const msg = (error as any).response?.data?.message || 'Failed to mint NFT';
            toast.error(msg, { id: `hedera-mint-${nft.id}` });
        } finally {
            setMintingId(null);
        }
    };

    // ═══════ EVM Mint (Server-Side) — 50 PCTT ═══════
    const handleEvmMint = async (nft: GeneratedNFT) => {
        if (nft.web3Minted) {
            toast.info('This NFT is already minted on EVM');
            return;
        }

        if (!hederaWallet?.isConnected) {
            toast.error('Please connect your HashPack wallet to pay for minting');
            connectHedera();
            return;
        }

        setEvmMintingId(nft.id);
        try {
            // Check/approve PCTT allowance first
            await ensurePcttAllowance(MINT_PCTT_COST_EVM);
            
            toast.loading('Minting NFT on EVM (server-side)...', { id: `evm-mint-${nft.id}` });
            const result = await apiService.mintOnEvm(nft.id);

            if (result.success) {
                const pcttBalance = (result as any).pcttBalance;
                if (pcttBalance !== undefined) {
                    window.dispatchEvent(new CustomEvent('pct-balance-changed', { detail: pcttBalance }));
                }
                toast.success(
                    <div>
                        <p className="font-semibold">NFT Minted on EVM! 🎉</p>
                    </div>,
                    { id: `evm-mint-${nft.id}`, duration: 8000 }
                );
                await loadData();
            }
        } catch (error: unknown) {
            console.error('EVM Mint error:', error);
            const msg = (error as any).response?.data?.message || 'Failed to mint on EVM';
            toast.error(msg, { id: `evm-mint-${nft.id}` });
        } finally {
            setEvmMintingId(null);
        }
    };

    // ═══════ Solana Mint (Server-Side) — 1 PCTT ═══════
    const handleSolanaMint = async (nft: GeneratedNFT) => {
        if (nft.solanaMinted) {
            toast.info('This NFT is already minted on Solana');
            return;
        }

        if (!hederaWallet?.isConnected) {
            toast.error('Please connect your HashPack wallet to pay for minting');
            connectHedera();
            return;
        }

        setSolanaMintingId(nft.id);
        try {
            // Check/approve PCTT allowance first
            await ensurePcttAllowance(MINT_PCTT_COST_SOLANA);
            
            toast.loading('Minting NFT on Solana (server-side)...', { id: `solana-mint-${nft.id}` });
            const result = await apiService.mintOnSolanaServer(nft.id);

            if (result.success) {
                const pcttBalance = (result as any).pcttBalance;
                if (pcttBalance !== undefined) {
                    window.dispatchEvent(new CustomEvent('pct-balance-changed', { detail: pcttBalance }));
                }
                toast.success(
                    <div>
                        <p className="font-semibold">NFT Minted on Solana! 🎉</p>
                    </div>,
                    { id: `solana-mint-${nft.id}`, duration: 8000 }
                );
                await loadData();
            }
        } catch (error: unknown) {
            console.error('Solana Mint error:', error);
            const msg = (error as any).response?.data?.message || 'Failed to mint on Solana';
            toast.error(msg, { id: `solana-mint-${nft.id}` });
        } finally {
            setSolanaMintingId(null);
        }
    };

    const filteredNfts = nfts.filter(nft => {
        const matchesSearch = nft.prompt.toLowerCase().includes(searchQuery.toLowerCase()) ||
            nft.modelId.toLowerCase().includes(searchQuery.toLowerCase());
        const isMinted = !!nft.transactionHash || !!nft.isDeployed || !!nft.web3Minted || !!nft.solanaMinted;
        if (activeTab === 'all') return matchesSearch;
        if (activeTab === 'drafts') return matchesSearch && !isMinted;
        if (activeTab === 'minted') return matchesSearch && isMinted;
        return matchesSearch;
    });

    const stats = {
        totalAssets: nfts.length,
        minted: nfts.filter(nft => !!nft.transactionHash || !!nft.isDeployed || !!nft.web3Minted || !!nft.solanaMinted).length,
    };

    const tabs = [
        { key: 'all', label: 'All Items' },
        { key: 'drafts', label: 'Drafts' },
        { key: 'minted', label: 'Minted' },
    ];

    return (
        <div className={styles.page}>
            {/* ─── Shared Top Bar ─── */}
            <TopBar />

            {/* ─── Main Content ─── */}
            <div className={styles.mainContent}>
                <div className={styles.contentArea}>
                    {/* Page Header */}
                    <div className={styles.pageHeader}>
                        <div className={styles.pageTitle}>
                            <h1 className={styles.pageTitleText}>My Collection</h1>
                            <span className={styles.countBadge}>{filteredNfts.length} NFTs</span>
                        </div>
                        <Link href="/nft-generator" className={styles.createBtn}>
                            <Plus size={20} strokeWidth={2.5} />
                            Create NFT
                        </Link>
                    </div>

                    {/* Search & Filters */}
                    <div className={styles.searchSection}>
                        <div className={styles.searchBar}>
                            <Search size={18} className={styles.searchIcon} />
                            <input
                                type="text"
                                className={styles.searchInput}
                                placeholder="Search by prompt or model..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                        <div className={styles.filters}>
                            {tabs.map(tab => (
                                <button
                                    key={tab.key}
                                    className={activeTab === tab.key ? styles.filterPillActive : styles.filterPill}
                                    onClick={() => setActiveTab(tab.key)}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* NFT Grid */}
                    <div className={styles.nftGrid}>
                        {loading ? (
                            <div className={styles.loading}>
                                <Loader2 size={40} className={styles.loadingSpinner} />
                                <p className={styles.loadingText}>Loading collection...</p>
                            </div>
                        ) : filteredNfts.length === 0 ? (
                            <div className={styles.emptyState}>
                                <div className={styles.emptyIcon}>
                                    <Box size={32} />
                                </div>
                                <h3 className={styles.emptyTitle}>No NFTs Found</h3>
                                <p className={styles.emptyDesc}>
                                    {searchQuery
                                        ? "We couldn't find any NFTs matching your search."
                                        : "Your collection is empty. Create your first AI-generated NFT!"}
                                </p>
                                <Link href="/nft-generator" className={styles.emptyLink}>
                                    Start Generating →
                                </Link>
                            </div>
                        ) : (
                            filteredNfts.map((nft) => (
                                <motion.div
                                    key={nft.id}
                                    className={`${styles.nftCard} group cursor-pointer`}
                                    onClick={() => {
                                        setDetailsNft(nft);
                                        setIsDetailsOpen(true);
                                    }}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.3 }}
                                >
                                    {/* Image */}
                                    <div className={styles.nftImageWrap}>
                                        <img
                                            src={nft.imageUrl}
                                            alt={nft.prompt}
                                            className={styles.nftImage}
                                            loading="lazy"
                                        />
                                        <div className={styles.nftImageGradient} />

                                        {/* Status Badges - Chain Specific */}
                                        <div className="absolute top-3 right-3 flex flex-wrap justify-end max-w-[80%] gap-2 z-10">
                                            {/* Hedera Badge */}
                                            {nft.isDeployed && (
                                                <div className={styles.statusHedera}>
                                                    <div className={styles.statusDot} style={{ background: 'var(--neon-green)', boxShadow: '0 0 8px rgba(0,255,135,0.8)' }} />
                                                    HEDERA
                                                </div>
                                            )}
                                            {/* EVM Badge */}
                                            {nft.web3Minted && (
                                                <div className={styles.statusEvm}>
                                                    <div className={styles.statusDot} style={{ background: '#3b82f6', boxShadow: '0 0 8px rgba(59,130,246,0.8)' }} />
                                                    EVM
                                                </div>
                                            )}
                                            {/* Solana Badge */}
                                            {nft.solanaMinted && (
                                                <div className={styles.statusSolana}>
                                                    <div className={styles.statusDot} style={{ background: 'var(--neon-purple)', boxShadow: '0 0 8px rgba(168,85,247,0.8)' }} />
                                                    SOLANA
                                                </div>
                                            )}
                                            {/* Draft Badge */}
                                            {!nft.isDeployed && !nft.web3Minted && !nft.solanaMinted && (
                                                <div className={styles.statusDraft}>
                                                    <div className={styles.statusDot} />
                                                    DRAFT
                                                </div>
                                            )}
                                        </div>

                                        {/* Hover Overlay */}
                                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-[4px] opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
                                            <div className="flex gap-4 mb-8">
                                                <button
                                                    className="w-11 h-11 rounded-full bg-black/40 hover:bg-blue-500 hover:text-white border border-white/20 hover:border-blue-500 text-white flex items-center justify-center backdrop-blur-md transition-all duration-300 hover:scale-[1.15] hover:shadow-[0_0_25px_rgba(59,130,246,0.6)]"
                                                    title="Download"
                                                    onClick={(e) => { e.stopPropagation(); handleDownload(nft); }}
                                                >
                                                    <Download size={18} />
                                                </button>
                                                <button
                                                    className="w-11 h-11 rounded-full bg-black/40 hover:bg-cyan-500 hover:text-white border border-white/20 hover:border-cyan-500 text-white flex items-center justify-center backdrop-blur-md transition-all duration-300 hover:scale-[1.15] hover:shadow-[0_0_25px_rgba(0,240,255,0.6)]"
                                                    title="Fullscreen"
                                                    onClick={(e) => { e.stopPropagation(); setFullscreenImage(nft.imageUrl); }}
                                                >
                                                    <Maximize2 size={18} />
                                                </button>
                                                {/* List Button (moved next to download if minted) */}
                                                {(nft.transactionHash || nft.isDeployed) && (
                                                    <button
                                                        className="w-11 h-11 rounded-full bg-black/40 hover:bg-purple-500 hover:text-white border border-white/20 hover:border-purple-500 text-white flex items-center justify-center backdrop-blur-md transition-all duration-300 hover:scale-[1.15] hover:shadow-[0_0_25px_rgba(168,85,247,0.6)]"
                                                        title="List on Marketplace"
                                                        onClick={(e) => { e.stopPropagation(); setListingNft(nft); }}
                                                    >
                                                        <Tag size={18} />
                                                    </button>
                                                )}
                                                {!nft.isDeployed && !nft.web3Minted && !nft.solanaMinted && (
                                                <button
                                                    className="w-11 h-11 rounded-full bg-black/40 hover:bg-red-500 hover:text-white border border-white/20 hover:border-red-500 text-white flex items-center justify-center backdrop-blur-md transition-all duration-300 hover:scale-[1.15] hover:shadow-[0_0_25px_rgba(239,68,68,0.6)]"
                                                    title="Delete NFT"
                                                    onClick={(e) => { e.stopPropagation(); handleDelete(nft); }}
                                                    disabled={deletingId === nft.id}
                                                >
                                                    {deletingId === nft.id ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                                                </button>
                                                )}
                                            </div>
                                            <div className="flex flex-col gap-2.5 w-full px-6 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0">
                                                {/* EVM Mint */}
                                                {nft.web3Minted ? (
                                                    <a
                                                        href={`https://sepolia.etherscan.io/tx/${nft.web3TxHash}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="w-full h-10 rounded-xl bg-[rgba(59,130,246,0.15)] border border-[rgba(59,130,246,0.3)] text-blue-400 font-bold text-[11px] tracking-wider flex items-center justify-center gap-2 hover:bg-[rgba(59,130,246,0.25)] transition-all uppercase backdrop-blur-md"
                                                    >
                                                        <Wallet size={14} /> LINKED TO EVM <ExternalLink size={12} className="opacity-70" />
                                                    </a>
                                                ) : (
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleEvmMint(nft); }}
                                                        disabled={evmMintingId === nft.id}
                                                        className="w-full h-10 rounded-xl bg-blue-500 text-white font-bold text-[11px] tracking-wider flex items-center justify-center gap-2 hover:shadow-[0_4px_20px_rgba(59,130,246,0.5)] hover:-translate-y-0.5 transition-all disabled:opacity-50 uppercase shadow-lg border border-blue-400"
                                                    >
                                                        {evmMintingId === nft.id ? <Loader2 size={14} className="animate-spin" /> : <Wallet size={14} />} {MINT_PCTT_COST_EVM} PCTT TO EVM
                                                    </button>
                                                )}

                                                {/* Hedera Mint */}
                                                {nft.isDeployed || nft.transactionHash ? (
                                                    <a
                                                        href={nft.hashscanUrl || '#'}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="w-full h-10 rounded-xl bg-[rgba(0,255,135,0.15)] border border-[rgba(0,255,135,0.3)] text-[#00ff87] font-bold text-[11px] tracking-wider flex items-center justify-center gap-2 hover:bg-[rgba(0,255,135,0.25)] transition-all uppercase backdrop-blur-md"
                                                    >
                                                        <Hexagon size={14} /> LINKED TO HEDERA <ExternalLink size={12} className="opacity-70" />
                                                    </a>
                                                ) : (
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleMint(nft); }}
                                                        disabled={mintingId === nft.id}
                                                        className="w-full h-10 rounded-xl bg-[#00ff87] text-black font-extrabold text-[11px] tracking-wider flex items-center justify-center gap-2 hover:shadow-[0_4px_20px_rgba(0,255,135,0.5)] hover:-translate-y-0.5 transition-all disabled:opacity-50 uppercase shadow-lg border border-[#00f2ff]"
                                                    >
                                                        {mintingId === nft.id ? <Loader2 size={14} className="animate-spin" /> : <Hexagon size={14} />} {MINT_PCTT_COST_HEDERA} PCTT TO HEDERA
                                                    </button>
                                                )}

                                                {/* Solana Mint */}
                                                {nft.solanaMinted ? (
                                                    <a
                                                        href={`https://explorer.solana.com/tx/${nft.solanaTxHash}?cluster=devnet`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="w-full h-10 rounded-xl bg-[rgba(168,85,247,0.15)] border border-[rgba(168,85,247,0.3)] text-purple-400 font-bold text-[11px] tracking-wider flex items-center justify-center gap-2 hover:bg-[rgba(168,85,247,0.25)] transition-all uppercase backdrop-blur-md"
                                                    >
                                                        <Wallet size={14} /> LINKED TO SOLANA <ExternalLink size={12} className="opacity-70" />
                                                    </a>
                                                ) : (
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleSolanaMint(nft); }}
                                                        disabled={solanaMintingId === nft.id}
                                                        className="w-full h-10 rounded-xl bg-purple-600 text-white font-bold text-[11px] tracking-wider flex items-center justify-center gap-2 hover:shadow-[0_4px_20px_rgba(168,85,247,0.5)] hover:-translate-y-0.5 transition-all disabled:opacity-50 uppercase shadow-lg border border-purple-400"
                                                    >
                                                        {solanaMintingId === nft.id ? <Loader2 size={14} className="animate-spin" /> : <Wallet size={14} />} {MINT_PCTT_COST_SOLANA} PCTT TO SOLANA
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Content */}
                                    <div className={styles.nftContent}>
                                        <h3 className={styles.nftTitle}>
                                            {nft.prompt
                                                ? (nft.prompt.length > 30 ? nft.prompt.substring(0, 30) + '...' : nft.prompt)
                                                : 'Untitled NFT'}
                                        </h3>
                                        <p className={styles.nftPrompt}>{nft.prompt}</p>
                                        <div className={styles.nftMeta}>
                                            <div className={styles.nftDate}>
                                                <Calendar size={12} />
                                                {new Date(nft.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </div>
                                            <span className={styles.nftLabel}>AI GENERATED</span>
                                        </div>
                                    </div>
                                </motion.div>
                            ))
                        )}
                    </div>
                </div>

                {/* ─── Sidebar ─── */}
                <aside className={styles.sidebar}>
                    <div className={styles.sidebarCard}>
                        <h2 className={styles.sidebarTitle}>
                            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>bar_chart</span>
                            Collection Stats
                        </h2>

                        <div className={styles.statsGrid}>
                            <div className={styles.statBox}>
                                <div className={styles.statValueDefault}>{stats.totalAssets}</div>
                                <div className={styles.statLabel}>Total Items</div>
                            </div>
                            <div className={styles.statBox}>
                                <div className={styles.statValueGreen}>{stats.minted}</div>
                                <div className={styles.statLabel}>Minted</div>
                            </div>
                        </div>

                        <div>
                            <div className={styles.activityTitle}>Recent Activity</div>
                            {nfts.length > 0 ? (
                                nfts.slice(0, 3).map((nft, i) => (
                                    <div key={i} className={styles.activityItem}>
                                        <div className={styles.activityThumb}>
                                            <img src={nft.imageUrl} alt="" />
                                        </div>
                                        <div className={styles.activityInfo}>
                                            <div className={styles.activityName}>{nft.prompt}</div>
                                            <div className={styles.activityDate}>{new Date(nft.createdAt).toLocaleDateString()}</div>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className={styles.activityEmpty}>No recent activity</div>
                            )}
                        </div>
                    </div>
                </aside>
            </div>

            {/* List for Sale Modal */}
            {listingNft && (
                <ListModal
                    nft={listingNft}
                    onClose={() => setListingNft(null)}
                    onSuccess={() => setListingNft(null)}
                />
            )}

            {/* NFT Details Modal */}
            <NFTDetailsModal
                nft={detailsNft}
                isOpen={isDetailsOpen}
                onClose={() => {
                    setIsDetailsOpen(false);
                    setDetailsNft(null);
                }}
                onUpdate={(updatedNft) => {
                    setNfts(prev => prev.map(n => n.id === updatedNft.id ? updatedNft : n));
                }}
            />

            {/* Fullscreen Image Viewer */}
            {fullscreenImage && (
                <div
                    className="fixed inset-0 z-[400] flex items-center justify-center"
                    style={{ background: 'rgba(0,0,0,0.95)', backdropFilter: 'blur(10px)' }}
                    onClick={() => setFullscreenImage(null)}
                >
                    <button
                        onClick={() => setFullscreenImage(null)}
                        style={{
                            position: 'absolute',
                            top: 24,
                            right: 24,
                            background: 'rgba(255,255,255,0.1)',
                            border: '1px solid rgba(255,255,255,0.2)',
                            borderRadius: '12px',
                            padding: '12px',
                            cursor: 'pointer',
                            color: '#fff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 401,
                        }}
                    >
                        <X size={24} />
                    </button>
                    <img
                        src={fullscreenImage}
                        alt="Fullscreen NFT"
                        style={{
                            maxWidth: '90vw',
                            maxHeight: '90vh',
                            objectFit: 'contain',
                            borderRadius: '16px',
                            boxShadow: '0 0 60px rgba(0,240,255,0.2)',
                        }}
                        onClick={(e) => e.stopPropagation()}
                    />
                </div>
            )}
        </div>
    );
}