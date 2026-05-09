'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Search, Database, Image as ImageIcon, Mic, User, Filter,
    Download, Star, X, Loader2, ShoppingBag, ArrowRight,
    ChevronLeft, ChevronRight, Sparkles, TrendingUp, Tag, Plus,
    Layers, Zap
} from 'lucide-react';
import { toast } from 'sonner';
import TeachableTopBar from '../TeachableTopBar';
import { teachableApi, getAuthToken } from '../services/teachableApi';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import type {
    DatasetListing, BrowseDatasetsFilters, DatasetClassPreview,
    Modality, DATASET_CATEGORIES
} from '../types';
import styles from './dataset.module.css';

// ── Categories Config ──
const CATEGORIES = [
    { value: '', label: 'All Categories', icon: '🏷️' },
    { value: 'animals', label: 'Animals', icon: '🐾' },
    { value: 'objects', label: 'Objects', icon: '📦' },
    { value: 'faces', label: 'Faces', icon: '😊' },
    { value: 'gestures', label: 'Gestures', icon: '🤚' },
    { value: 'speech', label: 'Speech', icon: '🗣️' },
    { value: 'music', label: 'Music', icon: '🎵' },
    { value: 'nature', label: 'Nature', icon: '🌿' },
    { value: 'text', label: 'Text', icon: '📝' },
    { value: 'medical', label: 'Medical', icon: '🏥' },
    { value: 'other', label: 'Other', icon: '✨' },
];

const SORTS = [
    { value: 'popular', label: 'Most Popular' },
    { value: 'newest', label: 'Newest First' },
    { value: 'rating', label: 'Highest Rated' },
    { value: 'price_asc', label: 'Price: Low → High' },
    { value: 'price_desc', label: 'Price: High → Low' },
];

// ── Star Rating Component ──
function StarRating({ rating, count, size = 14 }: { rating: number; count?: number; size?: number }) {
    return (
        <div className={styles.cardRating}>
            <div className={styles.stars}>
                {[1, 2, 3, 4, 5].map(i => (
                    <Star
                        key={i}
                        size={size}
                        className={i <= Math.round(rating) ? styles.starFilled : styles.starEmpty}
                        fill={i <= Math.round(rating) ? '#fbbf24' : 'none'}
                    />
                ))}
            </div>
            {rating > 0 && <span>{rating.toFixed(1)}</span>}
            {count !== undefined && count > 0 && (
                <span className={styles.cardRatingCount}>({count})</span>
            )}
        </div>
    );
}

// ── Interactive Star Rating ──
function InteractiveStars({ value, onChange }: { value: number; onChange: (v: number) => void }) {
    const [hover, setHover] = useState(0);
    return (
        <div className={styles.stars} style={{ cursor: 'pointer' }}>
            {[1, 2, 3, 4, 5].map(i => (
                <Star
                    key={i}
                    size={22}
                    className={`${i <= (hover || value) ? styles.starFilled : styles.starEmpty} ${styles.starClickable}`}
                    fill={i <= (hover || value) ? '#fbbf24' : 'none'}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(0)}
                    onClick={() => onChange(i)}
                />
            ))}
        </div>
    );
}

// ── Skeleton Card ──
function SkeletonCard() {
    return (
        <div className={styles.skeletonCard}>
            <div className={styles.skeletonImg} />
            <div className={styles.skeletonLine} />
            <div className={styles.skeletonLineShort} />
        </div>
    );
}

// ── Dataset Card ──
function DatasetCard({ dataset, onClick, index }: {
    dataset: DatasetListing;
    onClick: () => void;
    index: number;
}) {
    const allPreviews = dataset.classes
        .flatMap(c => c.previewThumbnails || [])
        .slice(0, 4);

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.04, duration: 0.3 }}
        >
            <div className={styles.datasetCard} onClick={onClick}>
                {/* Preview Area */}
                <div className={styles.cardPreview}>
                    {allPreviews.length >= 4 ? (
                        <div className={styles.previewGrid}>
                            {allPreviews.map((src, i) => (
                                <img key={i} src={src} alt="" />
                            ))}
                        </div>
                    ) : allPreviews.length > 0 ? (
                        <img src={allPreviews[0]} alt={dataset.name} />
                    ) : (
                        <div className={styles.previewPlaceholder}>
                            <Database size={28} />
                            <span>{dataset.modality}</span>
                        </div>
                    )}

                    {/* Badges */}
                    <div className={styles.modalityBadge}>
                        {dataset.modality === 'image' && <ImageIcon size={10} style={{ marginRight: 3 }} />}
                        {dataset.modality === 'audio' && <Mic size={10} style={{ marginRight: 3 }} />}
                        {dataset.modality === 'pose' && <User size={10} style={{ marginRight: 3 }} />}
                        {dataset.modality}
                    </div>
                    <div className={styles.categoryBadge}>
                        {CATEGORIES.find(c => c.value === dataset.category)?.icon || '✨'} {dataset.category}
                    </div>
                    <div className={`${styles.priceBadge} ${dataset.price === 0 ? styles.priceFree : styles.pricePaid}`}>
                        {dataset.price === 0 ? 'FREE' : `${dataset.price} ${TOKEN_SYMBOL}`}
                    </div>
                </div>

                {/* Card Body */}
                <div className={styles.cardBody}>
                    <div className={styles.cardName}>{dataset.name}</div>
                    <p className={styles.cardDesc}>{dataset.description}</p>

                    <div className={styles.cardMeta}>
                        <div className={styles.cardMetaItem}>
                            <Layers size={12} /> {dataset.classes.length} classes
                        </div>
                        <div className={styles.cardMetaItem}>
                            <Database size={12} /> {dataset.totalSamples} samples
                        </div>
                        <div className={styles.cardMetaItem}>
                            <Download size={12} /> {dataset.downloads}
                        </div>
                    </div>

                    <div className={styles.cardFooter}>
                        <span className={styles.cardPublisher}>by {dataset.publisherName}</span>
                        <StarRating rating={dataset.rating} count={dataset.ratingCount} size={12} />
                    </div>
                </div>
            </div>
        </motion.div>
    );
}

// ── Detail Modal ──
function DatasetDetailModal({ dataset, onClose, onUse }: {
    dataset: DatasetListing;
    onClose: () => void;
    onUse: () => void;
}) {
    const [userRating, setUserRating] = useState(0);
    const [ratingLoading, setRatingLoading] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleRate = async (score: number) => {
        setUserRating(score);
        const token = getAuthToken();
        if (!token) {
            toast.error('Please log in to rate datasets.');
            return;
        }
        setRatingLoading(true);
        try {
            await teachableApi.rateDataset(dataset._id, score, undefined, token);
            toast.success('Rating submitted!');
        } catch {
            toast.error('Failed to submit rating.');
        } finally {
            setRatingLoading(false);
        }
    };

    return (
        <motion.div
            className={styles.modalOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
        >
            <motion.div
                className={styles.modalContent}
                initial={{ opacity: 0, y: 30, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 30, scale: 0.95 }}
                transition={{ duration: 0.25 }}
                onClick={e => e.stopPropagation()}
            >
                <button className={styles.modalClose} onClick={onClose}>
                    <X size={18} />
                </button>

                {/* Header */}
                <div className={styles.modalHeader}>
                    <div className={styles.modalTitle}>{dataset.name}</div>
                    <div className={styles.modalSubtitle}>
                        by {dataset.publisherName} • {new Date(dataset.createdAt).toLocaleDateString()}
                    </div>
                    <div className={styles.modalBadges}>
                        <span className={styles.modalBadge}>
                            {dataset.modality === 'image' && <ImageIcon size={10} />}
                            {dataset.modality === 'audio' && <Mic size={10} />}
                            {dataset.modality === 'pose' && <User size={10} />}
                            {' '}{dataset.modality}
                        </span>
                        <span className={styles.modalBadge}>
                            {CATEGORIES.find(c => c.value === dataset.category)?.icon} {dataset.category}
                        </span>
                        {dataset.tags?.map(tag => (
                            <span key={tag} className={styles.modalBadge} style={{ background: 'rgba(0,240,255,0.1)', color: '#00f0ff', borderColor: 'rgba(0,240,255,0.2)' }}>
                                <Tag size={9} /> {tag}
                            </span>
                        ))}
                        {dataset.isCurated && (
                            <span className={styles.modalBadge} style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981', borderColor: 'rgba(16,185,129,0.2)' }}>
                                <Sparkles size={10} /> Curated
                            </span>
                        )}
                    </div>
                </div>

                <div className={styles.modalBody}>
                    {/* Description */}
                    <div className={styles.modalSection}>
                        <div className={styles.modalSectionTitle}>Description</div>
                        <p className={styles.modalDescription}>{dataset.description}</p>
                    </div>

                    {/* Stats */}
                    <div className={styles.modalSection}>
                        <div className={styles.modalSectionTitle}>Stats</div>
                        <div className={styles.modalStats}>
                            <div className={styles.modalStatItem}>
                                <div className={styles.modalStatValue}>{dataset.classes.length}</div>
                                <div className={styles.modalStatLabel}>Classes</div>
                            </div>
                            <div className={styles.modalStatItem}>
                                <div className={styles.modalStatValue}>{dataset.totalSamples}</div>
                                <div className={styles.modalStatLabel}>Total Samples</div>
                            </div>
                            <div className={styles.modalStatItem}>
                                <div className={styles.modalStatValue}>{dataset.downloads}</div>
                                <div className={styles.modalStatLabel}>Downloads</div>
                            </div>
                            <div className={styles.modalStatItem}>
                                <div className={styles.modalStatValue}>
                                    {dataset.price === 0 ? 'FREE' : `${dataset.price} PCTT`}
                                </div>
                                <div className={styles.modalStatLabel}>Price</div>
                            </div>
                        </div>
                    </div>

                    {/* Class Previews */}
                    <div className={styles.modalSection}>
                        <div className={styles.modalSectionTitle}>Classes ({dataset.classes.length})</div>
                        <div className={styles.classPreviewRow}>
                            {dataset.classes.map((cls, i) => (
                                <div key={i} className={styles.classPreviewCard}>
                                    <div className={styles.classPreviewName}>{cls.name}</div>
                                    <div className={styles.classPreviewCount}>{cls.sampleCount} samples</div>
                                    {cls.previewThumbnails && cls.previewThumbnails.length > 0 && (
                                        <div className={styles.classPreviewImages}>
                                            {cls.previewThumbnails.slice(0, 4).map((src, j) => (
                                                <img key={j} src={src} alt={`${cls.name} sample ${j + 1}`} />
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Rating */}
                    <div className={styles.modalSection}>
                        <div className={styles.modalSectionTitle}>Rating</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            <StarRating rating={dataset.rating} count={dataset.ratingCount} size={18} />
                            <div style={{ color: '#64748b', fontSize: '0.78rem' }}>|</div>
                            <div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '4px' }}>Your rating:</div>
                                <InteractiveStars value={userRating} onChange={handleRate} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Actions */}
                <div className={styles.modalActions}>
                    <button className={styles.useBtn} onClick={onUse} disabled={loading}>
                        {loading ? (
                            <><Loader2 size={18} className="spin" /> Loading...</>
                        ) : (
                            <>
                                <ArrowRight size={18} />
                                {dataset.price === 0 ? 'Use in Builder' : `Purchase & Use (${dataset.price} ${TOKEN_SYMBOL})`}
                            </>
                        )}
                    </button>
                </div>
            </motion.div>
        </motion.div>
    );
}

// ════════════════════════════════════════════════════════════════════════════
// Main Dataset Marketplace Page
// ════════════════════════════════════════════════════════════════════════════

type Tab = 'browse' | 'my';

export default function DatasetMarketplacePage() {
    const router = useRouter();
    const { deductCoins } = useHederaWeb3();
    const [showBuyModal, setShowBuyModal] = useState(false);

    // Tab state
    const [tab, setTab] = useState<Tab>('browse');

    // Browse state
    const [datasets, setDatasets] = useState<DatasetListing[]>([]);
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [pages, setPages] = useState(1);

    // Filters
    const [search, setSearch] = useState('');
    const [modality, setModality] = useState<string>('');
    const [category, setCategory] = useState('');
    const [sort, setSort] = useState('popular');

    // Detail modal
    const [selectedDataset, setSelectedDataset] = useState<DatasetListing | null>(null);

    // My datasets
    const [myDatasets, setMyDatasets] = useState<DatasetListing[]>([]);
    const [myLoading, setMyLoading] = useState(false);
    
    // Delete Modal State
    const [datasetToDelete, setDatasetToDelete] = useState<string | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    // ── Browse Datasets ──
    const fetchDatasets = useCallback(async (pg = 1) => {
        setLoading(true);
        try {
            const filters: BrowseDatasetsFilters = {
                page: pg,
                limit: 20,
                sort: sort as BrowseDatasetsFilters['sort'],
            };
            if (search.trim()) filters.search = search.trim();
            if (modality) filters.modality = modality as Modality;
            if (category) filters.category = category;

            const data = await teachableApi.browseDatasets(filters);
            setDatasets(data.datasets);
            setTotal(data.total);
            setPage(data.page);
            setPages(data.pages);
        } catch (err) {
            console.error('Failed to browse datasets:', err);
            toast.error('Failed to load datasets.');
        } finally {
            setLoading(false);
        }
    }, [search, modality, category, sort]);

    // Initial load + filter changes
    useEffect(() => {
        if (tab === 'browse') fetchDatasets(1);
    }, [tab, modality, category, sort]);

    // Search debounce
    useEffect(() => {
        if (tab !== 'browse') return;
        const timer = setTimeout(() => fetchDatasets(1), 400);
        return () => clearTimeout(timer);
    }, [search]);

    // ── My Datasets ──
    const fetchMyDatasets = useCallback(async () => {
        const token = getAuthToken();
        if (!token) return;
        setMyLoading(true);
        try {
            const data = await teachableApi.getMyDatasets(token);
            setMyDatasets(data);
        } catch (err) {
            console.error('Failed to load my datasets:', err);
        } finally {
            setMyLoading(false);
        }
    }, []);

    useEffect(() => {
        if (tab === 'my') fetchMyDatasets();
    }, [tab]);

    // ── Use Dataset ──
    const handleUseDataset = async (dataset: DatasetListing) => {
        const token = getAuthToken();
        if (!token) {
            toast.error('Please log in to use datasets.');
            return;
        }

        try {
            // Step 1: Try to use (checks if free or already purchased)
            const result = await teachableApi.useDataset(dataset._id, token);

            if (result.requiresPayment) {
                // Payment logic is now securely handled on the backend during confirm purchase
                let confirmed;
                try {
                    confirmed = await teachableApi.confirmDatasetPurchase(dataset._id, token);
                } catch (err: any) {
                    toast.error(err.response?.data?.message || err.message || 'Payment failed. Insufficient PCTT?');
                    setShowBuyModal(true);
                    return;
                }

                const confirmedPctBalance = (confirmed as any).pcttBalance;
                if (confirmedPctBalance !== undefined) {
                    window.dispatchEvent(new CustomEvent('pctt-balance-changed', { detail: confirmedPctBalance }));
                }

                if (confirmed.classes) {
                    // Navigate to builder with dataset ID (avoids 5MB sessionStorage limit)
                    toast.success(`Purchased "${dataset.name}"! Loading into builder...`);
                    setSelectedDataset(null);
                    router.push(`/teachable?import_dataset=${confirmed.datasetId}`);
                }
            } else if (result.classes) {
                // Free or already purchased — load via URL param (avoids 5MB sessionStorage limit)
                toast.success(`Loading "${dataset.name}" into builder...`);
                setSelectedDataset(null);
                router.push(`/teachable?import_dataset=${result.datasetId}`);
            }
        } catch (err: any) {
            toast.error('Failed to load dataset: ' + (err.message || 'Unknown error'));
        }
    };

    // ── Delete My Dataset ──
    const handleDeleteDataset = (datasetId: string) => {
        setDatasetToDelete(datasetId);
    };

    const confirmDelete = async () => {
        if (!datasetToDelete) return;
        const token = getAuthToken();
        if (!token) return;

        setDeleteLoading(true);
        try {
            await teachableApi.deleteDataset(datasetToDelete, token);
            toast.success('Dataset deleted.');
            fetchMyDatasets();
        } catch {
            toast.error('Failed to delete dataset.');
        } finally {
            setDeleteLoading(false);
            setDatasetToDelete(null);
        }
    };

    return (
        <div className={styles.page}>
            {/* Background */}
            <div className={styles.bgOrb1} />
            <div className={styles.bgOrb2} />

            <TeachableTopBar />

            {/* ── Hero ── */}
            <div className={styles.hero}>
                <div className={styles.heroText}>
                    <div className={styles.heroEyebrow}>
                        <ShoppingBag size={12} /> Dataset Marketplace
                    </div>
                    <h1 className={styles.heroTitle}>
                        Find Datasets.<br />
                        <span className={styles.heroGradient}>Train Smarter.</span>
                    </h1>
                    <p className={styles.heroSub}>
                        Browse community datasets, use them to train your models instantly,
                        or publish your own datasets and earn {TOKEN_SYMBOL} coins.
                    </p>
                </div>
                <div className={styles.heroStats}>
                    <div className={styles.heroStat}>
                        <span className={styles.heroStatVal}>{total}</span>
                        <span className={styles.heroStatLabel}>Datasets</span>
                    </div>
                    <div className={styles.heroStat}>
                        <span className={styles.heroStatVal}>3</span>
                        <span className={styles.heroStatLabel}>Modalities</span>
                    </div>
                </div>
            </div>

            {/* ── Tab + Filter Bar ── */}
            <div className={styles.filterBar}>
                {/* Tabs */}
                <div className={styles.tabGroup}>
                    <button
                        className={`${styles.tabBtn} ${tab === 'browse' ? styles.tabBtnActive : ''}`}
                        onClick={() => setTab('browse')}
                    >
                        <TrendingUp size={14} /> Browse
                    </button>
                    <button
                        className={`${styles.tabBtn} ${tab === 'my' ? styles.tabBtnActive : ''}`}
                        onClick={() => setTab('my')}
                    >
                        <Database size={14} /> My Datasets
                    </button>
                </div>

                {tab === 'browse' && (
                    <>
                        <div className={styles.filterSeparator} />

                        {/* Search */}
                        <div className={styles.searchWrap}>
                            <Search size={14} className={styles.searchIcon} />
                            <input
                                className={styles.searchInput}
                                placeholder="Search datasets..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>

                        {/* Modality Chips */}
                        <button
                            className={`${styles.modalityChip} ${!modality ? styles.modalityChipActive : ''}`}
                            onClick={() => setModality('')}
                        >
                            All
                        </button>
                        <button
                            className={`${styles.modalityChip} ${modality === 'image' ? styles.modalityChipActive : ''}`}
                            onClick={() => setModality(modality === 'image' ? '' : 'image')}
                        >
                            <ImageIcon size={13} /> Image
                        </button>
                        <button
                            className={`${styles.modalityChip} ${modality === 'audio' ? styles.modalityChipActive : ''}`}
                            onClick={() => setModality(modality === 'audio' ? '' : 'audio')}
                        >
                            <Mic size={13} /> Audio
                        </button>
                        <button
                            className={`${styles.modalityChip} ${modality === 'pose' ? styles.modalityChipActive : ''}`}
                            onClick={() => setModality(modality === 'pose' ? '' : 'pose')}
                        >
                            <User size={13} /> Pose
                        </button>

                        <div className={styles.filterSeparator} />

                        {/* Category */}
                        <select
                            className={styles.filterSelect}
                            value={category}
                            onChange={e => setCategory(e.target.value)}
                        >
                            {CATEGORIES.map(c => (
                                <option key={c.value} value={c.value}>{c.icon} {c.label}</option>
                            ))}
                        </select>

                        {/* Sort */}
                        <select
                            className={styles.filterSelect}
                            value={sort}
                            onChange={e => setSort(e.target.value)}
                        >
                            {SORTS.map(s => (
                                <option key={s.value} value={s.value}>{s.label}</option>
                            ))}
                        </select>

                        {/* Publish Button */}
                        <button
                            className={styles.publishBtn}
                            onClick={() => router.push('/teachable')}
                            title="Collect samples in the Builder, then publish as a dataset"
                        >
                            <Plus size={15} /> Publish Dataset
                        </button>
                    </>
                )}
            </div>

            {/* ── Main Grid ── */}
            <main className={styles.main}>
                <AnimatePresence mode="wait">
                    {/* ── Browse Tab ── */}
                    {tab === 'browse' && (
                        <motion.div key="browse" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                            <div className={styles.gridHeader}>
                                <h2 className={styles.gridTitle}>
                                    {search ? `Search: "${search}"` : '🔥 Explore Datasets'}
                                </h2>
                                {!loading && (
                                    <span className={styles.resultCount}>
                                        {total} dataset{total !== 1 ? 's' : ''}
                                    </span>
                                )}
                            </div>

                            {loading ? (
                                <div className={styles.loadingGrid}>
                                    {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}
                                </div>
                            ) : datasets.length === 0 ? (
                                <div className={styles.emptyState}>
                                    <div className={styles.emptyIcon}>📦</div>
                                    <h3 className={styles.emptyTitle}>No datasets found</h3>
                                    <p className={styles.emptyDesc}>
                                        {search ? 'Try a different search term or clear filters.' : 'Be the first to publish a dataset! Collect samples in the Builder and share them with the community.'}
                                    </p>
                                </div>
                            ) : (
                                <>
                                    <div className={styles.datasetGrid}>
                                        {datasets.map((ds, i) => (
                                            <DatasetCard
                                                key={ds._id}
                                                dataset={ds}
                                                index={i}
                                                onClick={() => setSelectedDataset(ds)}
                                            />
                                        ))}
                                    </div>

                                    {/* Pagination */}
                                    {pages > 1 && (
                                        <div className={styles.pagination}>
                                            <button
                                                className={styles.pageBtn}
                                                disabled={page <= 1}
                                                onClick={() => fetchDatasets(page - 1)}
                                            >
                                                <ChevronLeft size={16} />
                                            </button>
                                            {Array.from({ length: Math.min(pages, 7) }, (_, i) => i + 1).map(p => (
                                                <button
                                                    key={p}
                                                    className={`${styles.pageBtn} ${p === page ? styles.pageBtnActive : ''}`}
                                                    onClick={() => fetchDatasets(p)}
                                                >
                                                    {p}
                                                </button>
                                            ))}
                                            <button
                                                className={styles.pageBtn}
                                                disabled={page >= pages}
                                                onClick={() => fetchDatasets(page + 1)}
                                            >
                                                <ChevronRight size={16} />
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}
                        </motion.div>
                    )}

                    {/* ── My Datasets Tab ── */}
                    {tab === 'my' && (
                        <motion.div key="my" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                            <div className={styles.gridHeader}>
                                <h2 className={styles.gridTitle}>📁 My Published Datasets</h2>
                                <span className={styles.resultCount}>
                                    {myDatasets.length} dataset{myDatasets.length !== 1 ? 's' : ''}
                                </span>
                            </div>

                            {myLoading ? (
                                <div className={styles.loadingGrid}>
                                    {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
                                </div>
                            ) : myDatasets.length === 0 ? (
                                <div className={styles.emptyState}>
                                    <div className={styles.emptyIcon}>📤</div>
                                    <h3 className={styles.emptyTitle}>No published datasets yet</h3>
                                    <p className={styles.emptyDesc}>
                                        Collect samples in the Builder, then publish them as a dataset
                                        for the community to use.
                                    </p>
                                </div>
                            ) : (
                                <div className={styles.datasetGrid}>
                                    {myDatasets.map((ds, i) => (
                                        <div key={ds._id}>
                                            <DatasetCard
                                                dataset={ds}
                                                index={i}
                                                onClick={() => setSelectedDataset(ds)}
                                            />
                                            <div className={styles.myDatasetActions}>
                                                <button
                                                    className={styles.myDatasetBtnDanger}
                                                    onClick={() => handleDeleteDataset(ds._id)}
                                                >
                                                    <X size={12} /> Delete
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </main>

            {/* ── Detail Modal ── */}
            <AnimatePresence>
                {selectedDataset && (
                    <DatasetDetailModal
                        dataset={selectedDataset}
                        onClose={() => setSelectedDataset(null)}
                        onUse={() => handleUseDataset(selectedDataset)}
                    />
                )}
                {datasetToDelete && (
                    <motion.div
                        className={styles.modalOverlay}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => !deleteLoading && setDatasetToDelete(null)}
                    >
                        <motion.div
                            className={styles.modalContent}
                            style={{ maxWidth: '400px' }}
                            initial={{ opacity: 0, y: 30, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 30, scale: 0.95 }}
                            transition={{ duration: 0.25 }}
                            onClick={e => e.stopPropagation()}
                        >
                            <div className={styles.modalHeader} style={{ paddingBottom: '0' }}>
                                <div className={styles.modalTitle} style={{ fontSize: '1.2rem' }}>Delete Dataset?</div>
                            </div>
                            <div className={styles.modalBody} style={{ paddingBottom: '1rem' }}>
                                <p className={styles.modalDescription}>
                                    Are you sure you want to delete this dataset? This action cannot be undone.
                                </p>
                            </div>
                            <div className={styles.modalActions}>
                                <button
                                    className={styles.rateBtn}
                                    style={{ flex: 1, textAlign: 'center' }}
                                    onClick={() => setDatasetToDelete(null)}
                                    disabled={deleteLoading}
                                >
                                    Cancel
                                </button>
                                <button
                                    className={styles.useBtn}
                                    style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)', boxShadow: 'none' }}
                                    onClick={confirmDelete}
                                    disabled={deleteLoading}
                                >
                                    {deleteLoading ? <Loader2 size={16} className="animate-spin" /> : 'Delete'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <BuyCoinsModal
                isOpen={showBuyModal}
                onClose={() => setShowBuyModal(false)}
                onPurchaseComplete={() => {
                    setShowBuyModal(false);
                    toast.success('Purchase complete. You can retry the dataset purchase now.');
                    window.dispatchEvent(new CustomEvent('pctt-balance-changed', { detail: null }));
                }}
            />
        </div>
    );
}
