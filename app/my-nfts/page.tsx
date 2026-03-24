'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useAccount } from 'wagmi';
import { motion } from 'framer-motion';
import {
    Search, Loader2, Download, Plus, Box, Calendar, Tag, Hexagon, ExternalLink
} from 'lucide-react';
import ListModal from './ListModal';
import { toast } from 'sonner';
import { apiService } from '@/services/api';
import { GeneratedNFT } from '@/types/nft';
import TopBar from '@/app/components/TopBar';
import styles from './my-nfts.module.css';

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
    const [mintingId, setMintingId] = useState<string | null>(null);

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

    const handleMint = async (nft: GeneratedNFT) => {
        setMintingId(nft.id);
        try {
            const result = await apiService.mintNFT(nft.id);
            if (result.success) {
                toast.success(`Minted on Hedera! Serial #${result.serialNumber}`);
                // Refresh the list to show the minted status
                await loadData();
            }
        } catch (error: unknown) {
            const e = error as any;
            toast.error(e.response?.data?.message || 'Failed to mint NFT');
        } finally {
            setMintingId(null);
        }
    };

    const filteredNfts = nfts.filter(nft => {
        const matchesSearch = nft.prompt.toLowerCase().includes(searchQuery.toLowerCase()) ||
            nft.modelId.toLowerCase().includes(searchQuery.toLowerCase());
        if (activeTab === 'all') return matchesSearch;
        if (activeTab === 'drafts') return matchesSearch && !nft.transactionHash;
        if (activeTab === 'minted') return matchesSearch && !!nft.transactionHash;
        return matchesSearch;
    });

    const stats = {
        totalAssets: nfts.length,
        minted: nfts.filter(nft => !!nft.transactionHash).length,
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
                                    className={styles.nftCard}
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

                                        {/* Status Badge */}
                                        <div className={nft.transactionHash ? styles.statusMinted : styles.statusDraft}>
                                            <div className={nft.transactionHash ? styles.statusDotMinted : styles.statusDotDraft} />
                                            {nft.transactionHash ? 'MINTED' : 'DRAFT'}
                                        </div>

                                        {/* Hover Overlay */}
                                        <div className={styles.nftOverlay}>
                                            <button
                                                className={styles.overlayBtn}
                                                onClick={() => handleDownload(nft)}
                                                title="Download"
                                            >
                                                <Download size={18} />
                                            </button>
                                            {!nft.transactionHash ? (
                                                <button
                                                    className={styles.mintBtn}
                                                    onClick={() => handleMint(nft)}
                                                    disabled={mintingId === nft.id}
                                                >
                                                    {mintingId === nft.id ? (
                                                        <><Loader2 size={14} className="animate-spin" /> MINTING...</>
                                                    ) : (
                                                        <><Hexagon size={14} /> MINT NOW</>
                                                    )}
                                                </button>
                                            ) : (
                                                <>
                                                    {nft.hashscanUrl ? (
                                                        <a href={nft.hashscanUrl} target="_blank" rel="noopener noreferrer" className={styles.viewChainBtn}>
                                                            VIEW ON CHAIN <ExternalLink size={12} />
                                                        </a>
                                                    ) : (
                                                        <button className={styles.viewChainBtn}>
                                                            VIEW ON CHAIN
                                                        </button>
                                                    )}
                                                    <button
                                                        className={styles.mintBtn}
                                                        style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'linear-gradient(135deg,#8b5cf6,#00f0ff)', border: 'none', cursor: 'pointer' }}
                                                        onClick={() => setListingNft(nft)}
                                                    >
                                                        <Tag size={14} /> LIST
                                                    </button>
                                                </>
                                            )}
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
        </div>
    );
}