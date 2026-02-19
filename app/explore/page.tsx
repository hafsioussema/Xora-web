'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/context/auth';
import { useRouter } from 'next/navigation';
import { OpenSeaNftModel, TopCollectionModel } from '@/types/opensea';
import { openSeaService } from '@/services/opensea';
import { motion } from 'framer-motion';
import dynamic from 'next/dynamic';
import TopBar from '@/app/components/TopBar';
import styles from './explore.module.css';

const Lottie = dynamic(() => import('lottie-react'), { ssr: false });

export default function ExplorePage() {
    const router = useRouter();
    const { user } = useAuthStore();
    const [nfts, setNfts] = useState<OpenSeaNftModel[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [selectedCollection, setSelectedCollection] = useState<string | null>(null);
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [topCollections, setTopCollections] = useState<TopCollectionModel[]>([]);
    const [collectionsLoading, setCollectionsLoading] = useState(true);
    const [robotAnimation, setRobotAnimation] = useState<any>(null);

    // Load robot animation
    useEffect(() => {
        fetch('/animations/robot.json')
            .then(res => res.json())
            .then(data => setRobotAnimation(data))
            .catch(() => { });
    }, []);

    // Fetch top collections from OpenSea
    useEffect(() => {
        const fetchCollections = async () => {
            setCollectionsLoading(true);
            const [collections] = await Promise.all([
                openSeaService.fetchTopCollections(10),
                new Promise(r => setTimeout(r, 1500)), // minimum animation time
            ]);
            setTopCollections(collections);
            setCollectionsLoading(false);
        };
        fetchCollections();
    }, []);

    // Initial load of NFTs
    useEffect(() => {
        if (!collectionsLoading) {
            loadNFTs(true);
        }
    }, [selectedCollection, collectionsLoading]);

    // Load NFTs function
    const loadNFTs = async (reset = false) => {
        if (reset) {
            setLoading(true);
            setNfts([]);
            setNextCursor(null);
        } else {
            setLoadingMore(true);
        }

        try {
            // Get the contract address for the selected collection
            const collection = topCollections.find(c => c.slug === selectedCollection) || topCollections[0];
            const contractAddress = collection?.contract || '';

            const [result] = await Promise.all([
                openSeaService.fetchNFTs(
                    undefined, // wallet
                    contractAddress || undefined,
                    reset ? undefined : (nextCursor || undefined)
                ),
                new Promise(r => setTimeout(r, 1500)), // minimum animation time
            ]);

            if (reset) {
                setNfts(result.nfts);
            } else {
                setNfts(prev => [...prev, ...result.nfts]);
            }
            setNextCursor(result.nextCursor || null);
        } catch (error) {
            console.error('Failed to load NFTs', error);
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    };

    const handleCollectionSelect = (slug: string) => {
        if (selectedCollection === slug) return;
        setSelectedCollection(slug);
    };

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

                {/* Collections List */}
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
                            topCollections.map((collection) => (
                                <motion.div
                                    key={collection.slug}
                                    className={`${styles.collectionCard} ${selectedCollection === collection.slug ? styles.collectionActive : ''}`}
                                    onClick={() => handleCollectionSelect(collection.slug)}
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
                            ))
                        )}
                    </div>
                </section>

                {/* NFT Grid */}
                <section>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                        <h2 className={styles.sectionTitle}>
                            {selectedCollection ? topCollections.find(c => c.slug === selectedCollection)?.name : 'Trending NFTs'}
                        </h2>
                        {/* Search could go here */}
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
                                {nfts.map((nft, index) => (
                                    <motion.div
                                        key={`${nft.collectionName}-${nft.name}-${index}`}
                                        className={styles.nftCard}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: index * 0.05 }}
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

                            {/* Load More Button */}
                            <button
                                className={styles.loadMoreBtn}
                                onClick={() => loadNFTs()}
                                disabled={loadingMore}
                            >
                                {loadingMore ? 'Loading...' : 'Load More'}
                            </button>
                        </>
                    )}
                </section>
            </main>
        </div>
    );
}
