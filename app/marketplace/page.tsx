'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
    ShoppingCart, Plus, SlidersHorizontal, ChevronLeft, ChevronRight,
    Globe, Layers, Zap
} from 'lucide-react';
import TopBar from '@/app/components/TopBar';
import NFTImage from '@/app/components/NFTImage';
import { apiService } from '@/services/api';
import { MarketplaceListing, SupportedChain, SupportedCurrency, LiveNFTListing } from '@/types/marketplace';
import { useAuthStore } from '@/context/auth';
import styles from './marketplace.module.css';


// ─── Config ──────────────────────────────────────────────────────────────────

const CHAINS: { value: SupportedChain | ''; label: string; icon: string }[] = [
    { value: '', label: 'All Chains', icon: '🌐' },
    { value: 'ethereum', label: 'Ethereum', icon: '◆' },
    { value: 'hedera', label: 'Hedera', icon: '◉' },
    { value: 'polygon', label: 'Polygon', icon: '⬡' },
    { value: 'solana', label: 'Solana', icon: '◈' },
    { value: 'binance', label: 'BNB Chain', icon: '◎' },
];

const CURRENCIES: { value: SupportedCurrency | ''; label: string }[] = [
    { value: '', label: 'All Currencies' },
    { value: 'ETH', label: 'ETH' },
    { value: 'HBAR', label: 'HBAR' },
    { value: 'MATIC', label: 'MATIC' },
    { value: 'SOL', label: 'SOL' },
    { value: 'BNB', label: 'BNB' },
];

const SORTS = [
    { value: 'newest', label: 'Newest First' },
    { value: 'oldest', label: 'Oldest First' },
    { value: 'price_asc', label: 'Price: Low → High' },
    { value: 'price_desc', label: 'Price: High → Low' },
];

const SOURCE_LABELS: Record<string, { label: string; color: string; bg: string }> = {
    opensea: { label: 'OpenSea', color: '#2081e2', bg: 'rgba(32,129,226,0.15)' },
    magiceden: { label: 'Magic Eden', color: '#e42575', bg: 'rgba(228,37,117,0.15)' },
    hedera: { label: 'Hedera', color: '#3ec878', bg: 'rgba(62,200,120,0.15)' },
    platform: { label: 'Platform', color: '#8b5cf6', bg: 'rgba(139,92,246,0.15)' },
};

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonCard() {
    return (
        <div className={styles.skeletonCard}>
            <div className={styles.skeletonImg} />
            <div className={styles.skeletonLine} />
            <div className={styles.skeletonLineShort} />
        </div>
    );
}

// ─── Live NFT Card ────────────────────────────────────────────────────────────

function LiveCard({ item, i }: { item: LiveNFTListing; i: number }) {
    const router = useRouter();
    const srcInfo = SOURCE_LABELS[item.source] || SOURCE_LABELS.platform;
    const chainClass = ['ethereum', 'hedera', 'polygon', 'solana', 'binance'].includes(item.blockchain)
        ? item.blockchain : '';

    // Build internal navigation URL
    const internalUrl = `/marketplace/live/${item.source}?contract=${encodeURIComponent(item.contractAddress || item.tokenId || '')}&tokenId=${encodeURIComponent(item.tokenId || '')}&chain=${item.blockchain}&name=${encodeURIComponent(item.name)}&image=${encodeURIComponent(item.imageUrl)}&price=${item.price}&currency=${item.currency}`;

    return (
        <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03, duration: 0.3 }}
        >
            <div className={styles.nftCard} onClick={() => router.push(internalUrl)} style={{ cursor: 'pointer' }}>
                <div className={styles.nftImageWrap}>
                    <NFTImage
                        src={item.imageUrl}
                        alt={item.name}
                        className={styles.nftImage}
                    />
                    <div className={`${styles.chainBadgeCard} ${chainClass ? styles[chainClass] : ''}`}>
                        {item.blockchain}
                    </div>
                    {/* Source badge */}
                    <div style={{
                        position: 'absolute', bottom: 10, left: 10,
                        padding: '3px 9px', borderRadius: 999,
                        fontSize: '0.65rem', fontWeight: 700,
                        background: srcInfo.bg,
                        color: srcInfo.color,
                        border: `1px solid ${srcInfo.color}40`,
                        backdropFilter: 'blur(8px)',
                    }}>
                        {srcInfo.label}
                    </div>
                </div>
                <div className={styles.nftBody}>
                    <div className={styles.nftCollectionLabel}>{item.blockchain.toUpperCase()}</div>
                    <div className={styles.nftName}>{item.name}</div>
                    {item.description && <p className={styles.nftDesc}>{item.description}</p>}
                    <div className={styles.nftFooter}>
                        <div>
                            <div className={styles.priceLabel}>Price</div>
                            <div className={styles.priceValue}>
                                {item.price > 0 ? item.price : '—'}
                                <span className={styles.priceCurrency}>{item.currency}</span>
                            </div>
                        </div>
                        <div style={{
                            padding: '7px 14px', borderRadius: 8,
                            background: 'rgba(139,92,246,0.15)',
                            border: '1px solid rgba(139,92,246,0.3)',
                            color: '#c4b5fd', fontWeight: 700,
                            fontSize: '0.75rem', textTransform: 'uppercase',
                        }}>
                            View →
                        </div>
                    </div>
                </div>
            </div>
        </motion.div>
    );
}

// ─── Platform NFT Card ────────────────────────────────────────────────────────

function PlatformCard({ listing, i, onBuy }: { listing: MarketplaceListing; i: number; onBuy: (id: string) => void }) {
    const router = useRouter();
    const chainClass = ['ethereum', 'hedera', 'polygon', 'solana', 'binance'].includes(listing.blockchain)
        ? listing.blockchain : '';
    const statusClass =
        listing.status === 'sold' ? styles.statusSold :
            listing.status === 'cancelled' ? styles.statusCancelled :
                styles.statusActive;

    return (
        <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03, duration: 0.3 }}
        >
            <Link href={`/marketplace/${listing.id}`} className={styles.nftCard}>
                <div className={styles.nftImageWrap}>
                    <NFTImage
                        src={listing.imageUrl}
                        alt={listing.name}
                        className={styles.nftImage}
                    />
                    <div className={`${styles.chainBadgeCard} ${chainClass ? styles[chainClass] : ''}`}>
                        {listing.blockchain}
                    </div>
                    <div className={`${styles.statusBadge} ${statusClass}`}>{listing.status}</div>
                </div>
                <div className={styles.nftBody}>
                    <div className={styles.nftCollectionLabel}>PromptChain NFT</div>
                    <div className={styles.nftName}>{listing.name}</div>
                    {listing.description && <p className={styles.nftDesc}>{listing.description}</p>}
                    <div className={styles.nftFooter}>
                        <div>
                            <div className={styles.priceLabel}>Price</div>
                            <div className={styles.priceValue}>
                                {listing.price}
                                <span className={styles.priceCurrency}>{listing.currency}</span>
                            </div>
                        </div>
                        <button
                            className={styles.buyBtn}
                            onClick={e => { e.preventDefault(); router.push(`/marketplace/${listing.id}`); }}
                        >
                            Buy Now
                        </button>
                    </div>
                </div>
            </Link>
        </motion.div>
    );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

type Tab = 'live' | 'platform';

export default function MarketplacePage() {
    const { user } = useAuthStore();

    // Tab state
    const [tab, setTab] = useState<Tab>('live');

    // ── Live listings — infinite scroll ─────────────────────────────────────
    const [liveListings, setLiveListings] = useState<LiveNFTListing[]>([]);
    const [liveLoading, setLiveLoading] = useState(false);      // initial load
    const [liveLoadingMore, setLiveLoadingMore] = useState(false); // append load
    const [liveTotal, setLiveTotal] = useState(0);
    const [liveChain, setLiveChain] = useState<string>('');
    const [liveFetched, setLiveFetched] = useState(false);
    const [livePage, setLivePage] = useState(1);
    const sentinelRef = useRef<HTMLDivElement>(null);
    const isFetchingRef = useRef(false); // prevent concurrent fetches

    // Platform listings state
    const [platformListings, setPlatformListings] = useState<MarketplaceListing[]>([]);
    const [platformLoading, setPlatformLoading] = useState(false);
    const [platformTotal, setPlatformTotal] = useState(0);
    const [platformPage, setPlatformPage] = useState(1);
    const [platformPages, setPlatformPages] = useState(1);
    const [blockchain, setBlockchain] = useState<SupportedChain | ''>('');
    const [currency, setCurrency] = useState<SupportedCurrency | ''>('');
    const [sort, setSort] = useState<'newest' | 'oldest' | 'price_asc' | 'price_desc'>('newest');

    // ── Initial live fetch (replaces all) ───────────────────────────────────
    const fetchLive = useCallback(async (chain = liveChain) => {
        if (isFetchingRef.current) return;
        isFetchingRef.current = true;
        setLiveLoading(true);
        setLiveListings([]);
        setLivePage(1);
        try {
            const data = await apiService.getLiveListings(chain || undefined, 24, 1);
            setLiveListings(data.listings);
            setLiveTotal(data.total);
            setLiveFetched(true);
            setLivePage(2);
        } catch (e) {
            console.error('Failed to load live listings', e);
        } finally {
            setLiveLoading(false);
            isFetchingRef.current = false;
        }
    }, [liveChain]);

    // ── Append more NFTs (infinite scroll) ──────────────────────────────────
    const fetchLiveMore = useCallback(async () => {
        if (isFetchingRef.current || !liveFetched) return;
        isFetchingRef.current = true;
        setLiveLoadingMore(true);
        try {
            const data = await apiService.getLiveListings(liveChain || undefined, 24, livePage);
            if (data.listings.length > 0) {
                setLiveListings(prev => {
                    const existingIds = new Set(prev.map(n => n.id));
                    const fresh = data.listings.filter(n => !existingIds.has(n.id));
                    return [...prev, ...fresh];
                });
                setLivePage(p => p + 1);
            }
        } catch (e) {
            console.error('Failed to load more live listings', e);
        } finally {
            setLiveLoadingMore(false);
            isFetchingRef.current = false;
        }
    }, [liveChain, livePage, liveFetched]);

    // ── IntersectionObserver — fires fetchLiveMore when sentinel is visible ─
    useEffect(() => {
        if (tab !== 'live') return;
        const el = sentinelRef.current;
        if (!el) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && !isFetchingRef.current) {
                    fetchLiveMore();
                }
            },
            { rootMargin: '300px' } // start fetching 300px before hitting the bottom
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, [tab, fetchLiveMore]);

    // ── Fetch platform ──────────────────────────────────────────────────────
    const fetchPlatform = useCallback(async (pg = 1) => {
        setPlatformLoading(true);
        try {
            const data = await apiService.getListings({
                ...(blockchain ? { blockchain } : {}),
                ...(currency ? { currency } : {}),
                sort, page: pg, limit: 20,
            });
            setPlatformListings(data.listings);
            setPlatformTotal(data.total);
            setPlatformPage(data.page);
            setPlatformPages(data.pages);
        } catch (e) {
            console.error('Failed to load platform listings', e);
        } finally {
            setPlatformLoading(false);
        }
    }, [blockchain, currency, sort]);

    // Auto-load on tab switch
    useEffect(() => {
        if (tab === 'live' && !liveFetched) fetchLive();
        if (tab === 'platform') fetchPlatform(1);
    }, [tab]);

    useEffect(() => {
        if (tab === 'platform') fetchPlatform(1);
    }, [blockchain, currency, sort]);

    const handleLiveChainChange = (chain: string) => {
        setLiveChain(chain);
        setLiveFetched(false);
        fetchLive(chain);
    };

    return (
        <div className={styles.page}>
            {/* Background */}
            <div className={styles.bgOrb1} />
            <div className={styles.bgOrb2} />
            <div className={styles.bgGrid} />

            <TopBar />

            {/* ─── Hero ─── */}
            <div className={styles.hero}>
                <div className={styles.heroText}>
                    <div className={styles.heroEyebrow}>
                        <ShoppingCart size={12} /> Multi-Chain NFT Marketplace
                    </div>
                    <h1 className={styles.heroTitle}>
                        Real NFTs.<br />
                        <span className={styles.heroGradient}>Real Markets.</span>
                    </h1>
                    <p className={styles.heroSub}>
                        Browse live listings from OpenSea, Magic Eden, and Hedera — or list your own PromptChain NFTs for sale.
                    </p>
                    <div className={styles.heroChains}>
                        {[
                            { key: 'ethereum', label: 'Ethereum', src: 'opensea' },
                            { key: 'polygon', label: 'Polygon', src: 'opensea' },
                            { key: 'solana', label: 'Solana', src: 'magic eden' },
                            { key: 'hedera', label: 'Hedera', src: 'mirror node' },
                        ].map(c => (
                            <div key={c.key} className={`${styles.chainBadge} ${styles[c.key] || ''}`}>
                                <div className={styles.chainDot} />
                                {c.label}
                            </div>
                        ))}
                    </div>
                </div>
                <div className={styles.heroStats}>
                    <div className={styles.heroStat}>
                        <span className={styles.heroStatVal}>{tab === 'live' ? liveTotal : platformTotal}</span>
                        <span className={styles.heroStatLabel}>{tab === 'live' ? 'Live NFTs' : 'Platform Listings'}</span>
                    </div>
                    <div className={styles.heroStat}>
                        <span className={styles.heroStatVal}>4</span>
                        <span className={styles.heroStatLabel}>Blockchains</span>
                    </div>
                </div>
            </div>

            {/* ─── Tab switcher ─── */}
            <div className={styles.filterBar}>
                <div style={{ display: 'flex', gap: 6, background: 'rgba(255,255,255,0.04)', borderRadius: 12, padding: 4, border: '1px solid rgba(255,255,255,0.07)' }}>
                    <button
                        onClick={() => setTab('live')}
                        style={{
                            display: 'flex', alignItems: 'center', gap: 7,
                            padding: '9px 18px', borderRadius: 9, border: 'none',
                            background: tab === 'live' ? 'linear-gradient(135deg, #8b5cf6, #00f0ff)' : 'transparent',
                            color: tab === 'live' ? '#fff' : 'rgba(255,255,255,0.4)',
                            fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer',
                            transition: 'all 0.2s',
                        }}
                    >
                        <Globe size={14} /> Live Market
                        <span style={{
                            padding: '1px 7px', borderRadius: 999,
                            background: tab === 'live' ? 'rgba(255,255,255,0.2)' : 'rgba(0,240,255,0.15)',
                            color: tab === 'live' ? '#fff' : '#00f0ff',
                            fontSize: '0.68rem',
                        }}>
                            <Zap size={9} style={{ verticalAlign: 'middle' }} /> LIVE
                        </span>
                    </button>
                    <button
                        onClick={() => setTab('platform')}
                        style={{
                            display: 'flex', alignItems: 'center', gap: 7,
                            padding: '9px 18px', borderRadius: 9, border: 'none',
                            background: tab === 'platform' ? 'rgba(139,92,246,0.25)' : 'transparent',
                            color: tab === 'platform' ? '#c4b5fd' : 'rgba(255,255,255,0.4)',
                            fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer',
                            transition: 'all 0.2s',
                        }}
                    >
                        <Layers size={14} /> Platform
                    </button>
                </div>

                <div className={styles.filterSeparator} />

                {/* ── Live tab filters ── */}
                {tab === 'live' && (
                    <>
                        <SlidersHorizontal size={14} style={{ color: 'rgba(255,255,255,0.35)' }} />
                        {CHAINS.slice(0, 5).map(c => (
                            <button
                                key={c.value}
                                onClick={() => handleLiveChainChange(c.value)}
                                style={{
                                    padding: '8px 14px', borderRadius: 8,
                                    background: liveChain === c.value ? 'rgba(139,92,246,0.25)' : 'rgba(255,255,255,0.04)',
                                    border: liveChain === c.value ? '1px solid rgba(139,92,246,0.5)' : '1px solid rgba(255,255,255,0.08)',
                                    color: liveChain === c.value ? '#c4b5fd' : 'rgba(255,255,255,0.5)',
                                    fontWeight: 600, fontSize: '0.78rem', cursor: 'pointer',
                                    transition: 'all 0.15s',
                                }}
                            >
                                {c.icon} {c.label}
                            </button>
                        ))}
                        <button
                            onClick={() => fetchLive(liveChain)}
                            style={{
                                marginLeft: 'auto', padding: '8px 16px', borderRadius: 8,
                                background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.2)',
                                color: '#00f0ff', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer',
                                display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.2s',
                            }}
                        >
                            <Zap size={13} /> Refresh
                        </button>
                    </>
                )}

                {/* ── Platform tab filters ── */}
                {tab === 'platform' && (
                    <>
                        <SlidersHorizontal size={14} style={{ color: 'rgba(255,255,255,0.35)' }} />
                        <select className={styles.filterSelect} value={blockchain} onChange={e => setBlockchain(e.target.value as SupportedChain | '')}>
                            {CHAINS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                        </select>
                        <select className={styles.filterSelect} value={currency} onChange={e => setCurrency(e.target.value as SupportedCurrency | '')}>
                            {CURRENCIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                        </select>
                        <div className={styles.filterSeparator} />
                        <select className={styles.filterSelect} value={sort} onChange={e => setSort(e.target.value as typeof sort)}>
                            {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                        </select>
                        {user && (
                            <Link href="/my-nfts" className={styles.listNftBtn}>
                                <Plus size={15} /> List Your NFT
                            </Link>
                        )}
                    </>
                )}
            </div>

            {/* ─── Grid ─── */}
            <main className={styles.main}>
                <div className={styles.gridHeader}>
                    <h2 className={styles.gridTitle}>
                        {tab === 'live' ? '🔴 Live Market Listings' : '✦ PromptChain Platform'}
                    </h2>
                    {!(tab === 'live' ? liveLoading : platformLoading) && (
                        <span className={styles.resultCount}>
                            {tab === 'live' ? liveTotal : platformTotal} NFT{(tab === 'live' ? liveTotal : platformTotal) !== 1 ? 's' : ''}
                        </span>
                    )}
                </div>

                <AnimatePresence mode="wait">
                    {/* ── Live tab ── */}
                    {tab === 'live' && (
                        <motion.div key="live" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                            {liveLoading ? (
                                <div className={styles.loadingGrid}>
                                    {Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)}
                                </div>
                            ) : !liveFetched ? (
                                <div className={styles.emptyState}>
                                    <div className={styles.emptyIcon}>🌐</div>
                                    <h3 className={styles.emptyTitle}>Load Live NFTs</h3>
                                    <p className={styles.emptyDesc}>Fetch real NFTs currently on sale from OpenSea, Magic Eden, and Hedera.</p>
                                    <button onClick={() => fetchLive('')} className={styles.emptyLink} style={{ border: 'none', cursor: 'pointer' }}>
                                        <Zap size={16} /> Load Live Listings
                                    </button>
                                </div>
                            ) : liveListings.length === 0 ? (
                                <div className={styles.emptyState}>
                                    <div className={styles.emptyIcon}>😔</div>
                                    <h3 className={styles.emptyTitle}>No results</h3>
                                    <p className={styles.emptyDesc}>External APIs may be rate-limited. Try a different chain or refresh.</p>
                                    <button onClick={() => fetchLive(liveChain)} className={styles.emptyLink} style={{ border: 'none', cursor: 'pointer' }}>
                                        <Zap size={16} /> Try Again
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <div className={styles.nftGrid}>
                                        {liveListings.map((item, i) => (
                                            <LiveCard key={item.id} item={item} i={i % 24} />
                                        ))}
                                    </div>

                                    {/* Loading-more skeletons — shown while appending */}
                                    {liveLoadingMore && (
                                        <div className={styles.loadingGrid} style={{ marginTop: 8 }}>
                                            {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}
                                        </div>
                                    )}

                                    {/* Sentinel — IntersectionObserver watches this element */}
                                    <div ref={sentinelRef} style={{ height: 1 }} />

                                    {/* Loaded count footer */}
                                    {!liveLoadingMore && liveListings.length > 0 && (
                                        <div style={{
                                            textAlign: 'center', padding: '24px 0 8px',
                                            fontSize: '0.75rem', color: 'rgba(255,255,255,0.2)',
                                            letterSpacing: '0.06em',
                                        }}>
                                            {liveListings.length} NFTs loaded · scroll for more
                                        </div>
                                    )}
                                </>
                            )}
                        </motion.div>
                    )}


                    {/* ── Platform tab ── */}
                    {tab === 'platform' && (
                        <motion.div key="platform" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                            {platformLoading ? (
                                <div className={styles.loadingGrid}>
                                    {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}
                                </div>
                            ) : platformListings.length === 0 ? (
                                <div className={styles.emptyState}>
                                    <div className={styles.emptyIcon}>🛒</div>
                                    <h3 className={styles.emptyTitle}>No platform listings yet</h3>
                                    <p className={styles.emptyDesc}>Be the first to list a PromptChain NFT for sale.</p>
                                    <Link href="/my-nfts" className={styles.emptyLink}>
                                        <Plus size={16} /> List Your NFT
                                    </Link>
                                </div>
                            ) : (
                                <>
                                    <div className={styles.nftGrid}>
                                        {platformListings.map((listing, i) => (
                                            <PlatformCard
                                                key={listing.id}
                                                listing={listing}
                                                i={i}
                                                onBuy={() => { }}
                                            />
                                        ))}
                                    </div>

                                    {/* Pagination */}
                                    {platformPages > 1 && (
                                        <div className={styles.pagination}>
                                            <button className={styles.pageBtn} disabled={platformPage <= 1} onClick={() => fetchPlatform(platformPage - 1)}>
                                                <ChevronLeft size={16} />
                                            </button>
                                            {Array.from({ length: Math.min(platformPages, 7) }, (_, i) => i + 1).map(p => (
                                                <button
                                                    key={p}
                                                    className={`${styles.pageBtn} ${p === platformPage ? styles.pageBtnActive : ''}`}
                                                    onClick={() => fetchPlatform(p)}
                                                >
                                                    {p}
                                                </button>
                                            ))}
                                            <button className={styles.pageBtn} disabled={platformPage >= platformPages} onClick={() => fetchPlatform(platformPage + 1)}>
                                                <ChevronRight size={16} />
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Source legend */}
                {tab === 'live' && liveFetched && liveListings.length > 0 && (
                    <div style={{
                        marginTop: 40, display: 'flex', gap: 16, flexWrap: 'wrap',
                        padding: '16px 20px', borderRadius: 14,
                        background: 'rgba(255,255,255,0.02)',
                        border: '1px solid rgba(255,255,255,0.05)',
                    }}>
                        <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', alignSelf: 'center' }}>
                            Sources:
                        </span>
                        {Object.entries(SOURCE_LABELS).filter(([k]) => k !== 'platform').map(([key, info]) => (
                            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', fontWeight: 600, color: info.color }}>
                                <div style={{ width: 8, height: 8, borderRadius: '50%', background: info.color }} />
                                {info.label}
                            </div>
                        ))}
                        <span style={{ marginLeft: 'auto', fontSize: '0.72rem', color: 'rgba(255,255,255,0.2)' }}>
                            Clicking opens the original marketplace
                        </span>
                    </div>
                )}
            </main>
        </div>
    );
}
