'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { ChevronUp } from 'lucide-react';
import { useAuthStore } from '@/context/auth';
import { useRouter } from 'next/navigation';
import { OpenSeaNftModel, TopCollectionModel } from '@/types/opensea';
import { openSeaService } from '@/services/opensea';
import { motion } from 'framer-motion';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import TopBar from '@/app/components/TopBar';
import styles from './explore.module.css';

const Lottie = dynamic(() => import('lottie-react'), { ssr: false });

function shuffleArray<T>(arr: T[]): T[] {
    const shuffled = [...arr];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

const RENDER_BATCH = 20;        // NFTs revealed per scroll tick
const FETCH_BATCH = 5;          // Collections fetched per scroll batch

export default function ExplorePage() {
    const router = useRouter();
    const { user } = useAuthStore();

    const [allNfts, setAllNfts] = useState<OpenSeaNftModel[]>([]);
    const [visibleCount, setVisibleCount] = useState(RENDER_BATCH);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [topCollections, setTopCollections] = useState<TopCollectionModel[]>([]);
    const [collectionsLoading, setCollectionsLoading] = useState(true);
    const [robotAnimation, setRobotAnimation] = useState<any>(null);

    // Track which collections have been fetched
    const [fetchedIndex, setFetchedIndex] = useState(0);
    const loadingRef = useRef(false);
    const sentinelRef = useRef<HTMLDivElement>(null);
    const [showScrollTop, setShowScrollTop] = useState(false);

    // Show scroll-to-top button after scrolling 600px
    useEffect(() => {
        const onScroll = () => setShowScrollTop(window.scrollY > 600);
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    // Load robot animation
    useEffect(() => {
        fetch('/animations/robot.json')
            .then(res => res.json())
            .then(data => setRobotAnimation(data))
            .catch(() => { });
    }, []);

    // Fetch ALL available collections from OpenSea (50)
    useEffect(() => {
        const fetchCollections = async () => {
            setCollectionsLoading(true);
            const [collections] = await Promise.all([
                openSeaService.fetchTopCollections(50),
                new Promise(r => setTimeout(r, 1500)),
            ]);
            setTopCollections(collections);
            setCollectionsLoading(false);
        };
        fetchCollections();
    }, []);

    // Fetch NFTs from a batch of collections
    const fetchNextCollections = useCallback(async (startIndex: number, isInitial = false) => {
        if (loadingRef.current || startIndex >= topCollections.length) return;
        loadingRef.current = true;

        if (isInitial) {
            setLoading(true);
        } else {
            setLoadingMore(true);
        }

        try {
            const batch = topCollections.slice(startIndex, startIndex + FETCH_BATCH);
            const results = await Promise.all(
                batch.map(col =>
                    openSeaService.fetchNFTs(undefined, col.contract || undefined)
                        .catch(() => ({ nfts: [], nextCursor: undefined }))
                )
            );

            const newNfts = shuffleArray(results.flatMap(r => r.nfts));
            setAllNfts(prev => [...prev, ...newNfts]);
            setFetchedIndex(startIndex + batch.length);
        } catch (error) {
            console.error('Failed to load NFTs:', error);
        } finally {
            setLoading(false);
            setLoadingMore(false);
            loadingRef.current = false;
        }
    }, [topCollections]);

    // Initial load — fetch first batch of collections
    useEffect(() => {
        if (collectionsLoading || topCollections.length === 0) return;
        fetchNextCollections(0, true);
    }, [collectionsLoading, topCollections]);

    // Computed
    const visibleNfts = allNfts.slice(0, visibleCount);
    const hasMoreToRender = visibleCount < allNfts.length;
    const hasMoreToFetch = fetchedIndex < topCollections.length;
    const hasMore = hasMoreToRender || hasMoreToFetch;

    // IntersectionObserver — reveal more NFTs or fetch from next collections
    useEffect(() => {
        if (!sentinelRef.current || loading) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (!entries[0].isIntersecting) return;

                if (hasMoreToRender) {
                    // Still have fetched NFTs to show
                    setVisibleCount(prev => Math.min(prev + RENDER_BATCH, allNfts.length));
                } else if (hasMoreToFetch && !loadingRef.current) {
                    // Need to fetch more collections
                    fetchNextCollections(fetchedIndex);
                    // Also increase visible count to show the new ones
                    setVisibleCount(prev => prev + RENDER_BATCH);
                }
            },
            { rootMargin: '600px' }
        );

        observer.observe(sentinelRef.current);
        return () => observer.disconnect();
    }, [hasMoreToRender, hasMoreToFetch, loading, allNfts.length, fetchedIndex, fetchNextCollections]);

    return (
        <div className={styles.explore}>
            {/* ─── Ambient Background ─── */}
            <div className={styles.bgOrb1} />
            <div className={styles.bgOrb2} />
            <div className={styles.bgGrid} />

            {/* ─── Shared Top Bar ─── */}
            <TopBar />

            {/* ─── Main Content ─── */}
            <main className={styles.main}>

                {/* Collections List — show first 10 in the horizontal row */}
                <section className={styles.collectionsSection}>
                    <h2 className={styles.sectionTitle}>Top Collections</h2>
                    <div className={styles.collectionList}>
                        {collectionsLoading ? (
                            Array.from({ length: 8 }).map((_, i) => (
                                <div key={i} className={styles.collectionCard} style={{ opacity: 0.3 }}>
                                    <div className={styles.collectionImage} style={{ background: '#1a1a2e', borderRadius: '50%' }} />
                                    <span className={styles.collectionName}>Loading...</span>
                                </div>
                            ))
                        ) : (
                            topCollections.slice(0, 10).map((collection) => (
                                <Link
                                    key={collection.slug}
                                    href={`/explore/collection/${collection.slug}`}
                                    style={{ textDecoration: 'none' }}
                                >
                                    <motion.div
                                        className={styles.collectionCard}
                                        whileHover={{ scale: 1.05 }}
                                        whileTap={{ scale: 0.95 }}
                                    >
                                        <img
                                            src={collection.image}
                                            alt={collection.name}
                                            className={styles.collectionImage}
                                            onError={(e) => {
                                                (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(collection.name)}&background=random`;
                                            }}
                                        />
                                        <span className={styles.collectionName}>{collection.name}</span>
                                    </motion.div>
                                </Link>
                            ))
                        )}
                    </div>
                </section>

                {/* NFT Grid — All NFTs randomly, infinite scroll */}
                <section>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                        <h2 className={styles.sectionTitle}>ALL NFTs</h2>
                        {allNfts.length > 0 && (
                            <span style={{ color: '#666', fontSize: '0.85rem' }}>
                                {visibleNfts.length} / {allNfts.length} items · {fetchedIndex}/{topCollections.length} collections
                            </span>
                        )}
                    </div>

                    {loading ? (
                        <div className={styles.loadingContainer}>
                            {robotAnimation && <Lottie animationData={robotAnimation} loop style={{ width: 300, height: 300 }} />}
                        </div>
                    ) : (
                        <>
                            <motion.div
                                className={styles.nftGrid}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.5 }}
                            >
                                {visibleNfts.map((nft, index) => (
                                    <motion.div
                                        key={`${nft.collectionName}-${nft.name}-${index}`}
                                        className={styles.nftCard}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: Math.min((index % RENDER_BATCH) * 0.03, 0.6) }}
                                    >
                                        <div className={styles.nftImageContainer}>
                                            <img src={nft.imageUrl} alt={nft.name} className={styles.nftImage} loading="lazy" />
                                        </div>
                                        <div className={styles.nftInfo}>
                                            <div className={styles.nftCollection}>{nft.collectionName}</div>
                                            <div className={styles.nftName}>{nft.name}</div>
                                            <p className={styles.nftDesc}>{nft.description}</p>
                                        </div>
                                    </motion.div>
                                ))}
                            </motion.div>

                            {/* Loading more indicator */}
                            {loadingMore && (
                                <div className={styles.loadingMore}>
                                    <div className={styles.spinner} />
                                    <span>Loading more NFTs...</span>
                                </div>
                            )}

                            {/* Sentinel for infinite scroll */}
                            {hasMore && <div ref={sentinelRef} style={{ height: 1 }} />}

                            {!hasMore && allNfts.length > 0 && (
                                <div className={styles.endMessage}>
                                    You've explored all {allNfts.length} NFTs from {topCollections.length} collections
                                </div>
                            )}
                        </>
                    )}
                </section>
            </main>

            {/* Scroll to Top */}
            {showScrollTop && (
                <motion.button
                    className={styles.scrollTopBtn}
                    onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.5 }}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    aria-label="Scroll to top"
                >
                    <ChevronUp size={22} />
                </motion.button>
            )}
        </div>
    );
}
