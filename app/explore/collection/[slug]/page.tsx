'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { OpenSeaNftModel, CollectionDetailModel } from '@/types/opensea';
import { openSeaService } from '@/services/opensea';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Globe, Diamond, Calendar, Hash } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import TopBar from '@/app/components/TopBar';
import styles from './collection.module.css';

const Lottie = dynamic(() => import('lottie-react'), { ssr: false });

function formatNumber(n: number | undefined): string {
    if (n === undefined || n === null) return '—';
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
    if (n >= 1_000) return n.toLocaleString('en-US');
    return String(n);
}

function formatETH(n: number | undefined): string {
    if (n === undefined || n === null) return '—';
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return n.toFixed(2);
}

function formatDate(iso: string): string {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export default function CollectionPage() {
    const params = useParams();
    const slug = params.slug as string;

    const [collection, setCollection] = useState<CollectionDetailModel | null>(null);
    const [nfts, setNfts] = useState<OpenSeaNftModel[]>([]);
    const [loading, setLoading] = useState(true);
    const [nftsLoading, setNftsLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState('items');
    const [robotAnimation, setRobotAnimation] = useState<any>(null);

    // Load robot animation
    useEffect(() => {
        fetch('/animations/robot.json')
            .then(res => res.json())
            .then(data => setRobotAnimation(data))
            .catch(() => { });
    }, []);

    // Fetch collection details
    useEffect(() => {
        if (!slug) return;
        const fetchDetails = async () => {
            setLoading(true);
            try {
                const details = await openSeaService.fetchCollectionDetails(slug);
                setCollection(details);
            } catch (error) {
                console.error('Failed to fetch collection details:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchDetails();
    }, [slug]);

    // Fetch NFTs for this collection
    useEffect(() => {
        if (!collection?.contract) return;
        loadNFTs(true);
    }, [collection]);

    const loadNFTs = async (reset = false) => {
        if (reset) {
            setNftsLoading(true);
            setNfts([]);
            setNextCursor(null);
        } else {
            setLoadingMore(true);
        }

        try {
            const [result] = await Promise.all([
                openSeaService.fetchNFTs(
                    undefined,
                    collection?.contract || undefined,
                    reset ? undefined : (nextCursor || undefined)
                ),
                new Promise(r => setTimeout(r, 1200)),
            ]);

            if (reset) {
                setNfts(result.nfts);
            } else {
                setNfts(prev => [...prev, ...result.nfts]);
            }
            setNextCursor(result.nextCursor || null);
        } catch (error) {
            console.error('Failed to load collection NFTs:', error);
        } finally {
            setNftsLoading(false);
            setLoadingMore(false);
        }
    };

    return (
        <div className={styles.collection}>
            {/* ─── Ambient Background ─── */}
            <div className={styles.bgOrb1} />
            <div className={styles.bgOrb2} />
            <div className={styles.bgGrid} />

            {/* ─── Top Bar ─── */}
            <TopBar />

            {/* ─── Banner ─── */}
            <div className={styles.banner}>
                {collection?.banner ? (
                    <img
                        src={collection.banner}
                        alt={`${collection.name} banner`}
                        className={styles.bannerImage}
                    />
                ) : (
                    <div className={styles.bannerGradient} />
                )}
                <div className={styles.bannerOverlay} />
            </div>

            {/* ─── Main Content ─── */}
            <main className={styles.main}>
                {/* Back Button */}
                <Link href="/explore" className={styles.backBtn}>
                    <ArrowLeft size={14} />
                    Back to Explore
                </Link>

                {loading ? (
                    <div className={styles.loadingContainer}>
                        {robotAnimation && <Lottie animationData={robotAnimation} loop style={{ width: 250, height: 250 }} />}
                    </div>
                ) : collection ? (
                    <>
                        {/* ─── Collection Header ─── */}
                        <motion.div
                            className={styles.header}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5 }}
                        >
                            <img
                                src={collection.image}
                                alt={collection.name}
                                className={styles.logo}
                                onError={(e) => {
                                    (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(collection.name)}&background=1a1a2e&color=fff&size=128`;
                                }}
                            />
                            <div className={styles.headerInfo}>
                                <h1 className={styles.collectionName}>
                                    {collection.name}
                                    <span className={styles.verifiedBadge}>
                                        <CheckCircle2 size={14} />
                                    </span>
                                </h1>
                                <div className={styles.tags}>
                                    {collection.owner && (
                                        <span className={styles.tag}>
                                            <span className={styles.tagIcon}>BY</span> {collection.owner}
                                        </span>
                                    )}
                                    <span className={styles.tag}>
                                        <Diamond size={10} className={styles.tagIcon} /> ETHEREUM
                                    </span>
                                    {collection.totalSupply > 0 && (
                                        <span className={styles.tag}>
                                            <Hash size={10} className={styles.tagIcon} /> {formatNumber(collection.totalSupply)}
                                        </span>
                                    )}
                                    {collection.createdDate && (
                                        <span className={styles.tag}>
                                            <Calendar size={10} className={styles.tagIcon} /> {formatDate(collection.createdDate)}
                                        </span>
                                    )}
                                    <span className={styles.tag}>
                                        {collection.category || 'PFPs'}
                                    </span>
                                </div>
                                {collection.description && (
                                    <p className={styles.description}>{collection.description}</p>
                                )}
                            </div>
                        </motion.div>

                        {/* ─── Stats ─── */}
                        <motion.div
                            className={styles.statsRow}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5, delay: 0.1 }}
                        >
                            <div className={styles.statCard}>
                                <span className={styles.statLabel}>Floor Price</span>
                                <span className={styles.statValue}>
                                    {formatETH(collection.floorPrice)}
                                    <span className={styles.statSuffix}>ETH</span>
                                </span>
                            </div>
                            <div className={styles.statCard}>
                                <span className={styles.statLabel}>Total Volume</span>
                                <span className={styles.statValue}>
                                    {formatETH(collection.totalVolume)}
                                    <span className={styles.statSuffix}>ETH</span>
                                </span>
                            </div>
                            <div className={styles.statCard}>
                                <span className={styles.statLabel}>Owners (Unique)</span>
                                <span className={styles.statValue}>
                                    {collection.owners ? formatNumber(collection.owners) : '—'}
                                </span>
                            </div>
                            <div className={styles.statCard}>
                                <span className={styles.statLabel}>Items</span>
                                <span className={styles.statValue}>
                                    {collection.totalSupply > 0 ? formatNumber(collection.totalSupply) : '—'}
                                </span>
                            </div>
                        </motion.div>

                        {/* ─── Tabs ─── */}
                        <div className={styles.tabs}>
                            <button
                                className={`${styles.tab} ${activeTab === 'items' ? styles.tabActive : ''}`}
                                onClick={() => setActiveTab('items')}
                            >
                                Items
                            </button>
                            <button
                                className={`${styles.tab} ${activeTab === 'about' ? styles.tabActive : ''}`}
                                onClick={() => setActiveTab('about')}
                            >
                                About
                            </button>
                        </div>

                        {/* ─── Tab Content ─── */}
                        {activeTab === 'items' && (
                            <>
                                <div className={styles.itemsHeader}>
                                    <span className={styles.itemsCount}>
                                        <span className={styles.itemsCountNum}>{nfts.length}</span> items loaded
                                    </span>
                                </div>

                                {nftsLoading ? (
                                    <div className={styles.loadingContainer}>
                                        {robotAnimation && <Lottie animationData={robotAnimation} loop style={{ width: 250, height: 250 }} />}
                                    </div>
                                ) : (
                                    <>
                                        <motion.div
                                            className={styles.nftGrid}
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            transition={{ duration: 0.4 }}
                                        >
                                            {nfts.map((nft, index) => (
                                                <motion.div
                                                    key={`${nft.name}-${index}`}
                                                    className={styles.nftCard}
                                                    initial={{ opacity: 0, y: 20 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ delay: index * 0.03 }}
                                                >
                                                    <div className={styles.nftImageContainer}>
                                                        <img
                                                            src={nft.imageUrl}
                                                            alt={nft.name}
                                                            className={styles.nftImage}
                                                            loading="lazy"
                                                        />
                                                    </div>
                                                    <div className={styles.nftInfo}>
                                                        <div className={styles.nftName}>{nft.name}</div>
                                                        {nft.description && (
                                                            <p className={styles.nftDesc}>{nft.description}</p>
                                                        )}
                                                    </div>
                                                </motion.div>
                                            ))}
                                        </motion.div>

                                        <button
                                            className={styles.loadMoreBtn}
                                            onClick={() => loadNFTs()}
                                            disabled={loadingMore}
                                        >
                                            {loadingMore ? 'Loading...' : 'Load More'}
                                        </button>
                                    </>
                                )}
                            </>
                        )}

                        {activeTab === 'about' && (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3 }}
                                style={{ maxWidth: 700, padding: '20px 0' }}
                            >
                                <p style={{ color: 'var(--text-secondary, #aaa)', lineHeight: 1.8, fontSize: '0.95rem' }}>
                                    {collection.description || 'No description available for this collection.'}
                                </p>
                                {collection.contract && (
                                    <div style={{ marginTop: 24, display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <Globe size={14} style={{ color: '#00f0ff' }} />
                                        <a
                                            href={`https://etherscan.io/address/${collection.contract}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            style={{ color: '#00f0ff', fontSize: '0.85rem' }}
                                        >
                                            View on Etherscan
                                        </a>
                                    </div>
                                )}
                                <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <Globe size={14} style={{ color: '#00f0ff' }} />
                                    <a
                                        href={`https://opensea.io/collection/${slug}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        style={{ color: '#00f0ff', fontSize: '0.85rem' }}
                                    >
                                        View on OpenSea
                                    </a>
                                </div>
                            </motion.div>
                        )}
                    </>
                ) : (
                    <div style={{ textAlign: 'center', padding: 60, color: '#666' }}>
                        <p>Collection not found.</p>
                    </div>
                )}
            </main>
        </div>
    );
}
