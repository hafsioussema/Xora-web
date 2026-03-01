'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ShoppingCart, Tag, ExternalLink, Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import TopBar from '@/app/components/TopBar';
import { apiService } from '@/services/api';
import { MarketplaceListing, MarketplaceOffer } from '@/types/marketplace';
import { useAuthStore } from '@/context/auth';
import styles from './nft-detail.module.css';

type DetailListing = MarketplaceListing & { offers: MarketplaceOffer[] };

function OfferStatusBadge({ status }: { status: string }) {
    const cls =
        status === 'pending' ? styles.statusPending :
            status === 'accepted' ? styles.statusAccepted :
                status === 'rejected' ? styles.statusRejected :
                    styles.statusExpired;
    return <span className={`${styles.offerStatus} ${cls}`}>{status}</span>;
}

export default function NFTDetailPage() {
    const params = useParams();
    const id = params?.id as string;
    const { user } = useAuthStore();

    const [listing, setListing] = useState<DetailListing | null>(null);
    const [loading, setLoading] = useState(true);

    const [showOfferForm, setShowOfferForm] = useState(false);
    const [offerAmount, setOfferAmount] = useState('');
    const [offerExpiry, setOfferExpiry] = useState('');
    const [submittingOffer, setSubmittingOffer] = useState(false);
    const [buying, setBuying] = useState(false);
    const [copied, setCopied] = useState(false);
    const [successMsg, setSuccessMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');

    const load = async () => {
        try {
            setLoading(true);
            const data = await apiService.getListing(id);
            setListing(data);
        } catch {
            toast.error('Listing not found');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { if (id) load(); }, [id]);

    const isSeller = user && listing && user.id === listing.sellerId;
    const isActive = listing?.status === 'active';

    // ─── Buy Now ───
    const handleBuy = async () => {
        if (!user) { toast.error('Please log in to buy NFTs'); return; }
        if (!listing) return;
        setBuying(true);
        setErrorMsg('');
        try {
            // Log a "buy" offer at asking price and immediately accept
            const offer = await apiService.createOffer({
                listingId: listing.id,
                amount: listing.price,
                currency: listing.currency,
            });
            await apiService.acceptOffer(offer.id);
            setSuccessMsg(`🎉 Purchase successful! NFT "${listing.name}" is now yours.`);
            await load();
        } catch (e: any) {
            setErrorMsg(e?.response?.data?.message || 'Purchase failed. The seller must accept your offer.');
        } finally {
            setBuying(false);
        }
    };

    // ─── Make Offer ───
    const handleOffer = async () => {
        if (!user) { toast.error('Please log in to make offers'); return; }
        if (!offerAmount || isNaN(Number(offerAmount)) || Number(offerAmount) <= 0) {
            toast.error('Please enter a valid amount'); return;
        }
        setSubmittingOffer(true);
        setErrorMsg('');
        try {
            await apiService.createOffer({
                listingId: listing!.id,
                amount: Number(offerAmount),
                currency: listing!.currency,
                expiresAt: offerExpiry || undefined,
            });
            toast.success('Offer submitted successfully!');
            setShowOfferForm(false);
            setOfferAmount('');
            setOfferExpiry('');
            await load();
        } catch (e: any) {
            setErrorMsg(e?.response?.data?.message || 'Failed to submit offer');
        } finally {
            setSubmittingOffer(false);
        }
    };

    // ─── Accept Offer ───
    const handleAccept = async (offerId: string) => {
        try {
            await apiService.acceptOffer(offerId);
            toast.success('Offer accepted! Listing marked as sold.');
            await load();
        } catch (e: any) {
            toast.error(e?.response?.data?.message || 'Failed to accept offer');
        }
    };

    // ─── Reject Offer ───
    const handleReject = async (offerId: string) => {
        try {
            await apiService.rejectOffer(offerId);
            toast.success('Offer rejected.');
            await load();
        } catch (e: any) {
            toast.error(e?.response?.data?.message || 'Failed to reject offer');
        }
    };

    // ─── Copy address ───
    const handleCopy = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const chainClass = (chain: string) =>
        ['ethereum', 'hedera', 'polygon', 'solana', 'binance'].includes(chain) ? chain : '';

    if (loading) {
        return (
            <div className={styles.page}>
                <div className={styles.bgOrb1} /><div className={styles.bgOrb2} /><div className={styles.bgGrid} />
                <TopBar />
                <div className={styles.loadingWrap}><div className={styles.spinner} /></div>
            </div>
        );
    }

    if (!listing) {
        return (
            <div className={styles.page}>
                <div className={styles.bgOrb1} /><div className={styles.bgOrb2} /><div className={styles.bgGrid} />
                <TopBar />
                <main className={styles.main}>
                    <Link href="/marketplace" className={styles.backBtn}><ArrowLeft size={16} /> Back to Marketplace</Link>
                    <p style={{ color: 'rgba(255,255,255,0.4)' }}>Listing not found.</p>
                </main>
            </div>
        );
    }

    const statusBadgeClass =
        listing.status === 'sold' ? styles.statusSold :
            listing.status === 'cancelled' ? styles.statusCancelled :
                styles.statusActive;

    return (
        <div className={styles.page}>
            <div className={styles.bgOrb1} /><div className={styles.bgOrb2} /><div className={styles.bgGrid} />
            <TopBar />

            <main className={styles.main}>
                <Link href="/marketplace" className={styles.backBtn}>
                    <ArrowLeft size={16} /> Back to Marketplace
                </Link>

                <div className={styles.layout}>
                    {/* ─── Left: Image ─── */}
                    <motion.div
                        className={styles.imageWrap}
                        initial={{ opacity: 0, scale: 0.97 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.4 }}
                    >
                        <img
                            src={listing.imageUrl}
                            alt={listing.name}
                            className={styles.nftImage}
                            onError={e => {
                                (e.target as HTMLImageElement).src =
                                    `https://ui-avatars.com/api/?name=${encodeURIComponent(listing.name)}&background=141428&color=8b5cf6&size=800`;
                            }}
                        />
                    </motion.div>

                    {/* ─── Right: Info ─── */}
                    <motion.div
                        className={styles.infoColumn}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.4 }}
                    >
                        {/* Chain + Status badges */}
                        <div className={styles.chainRow}>
                            <span className={`${styles.chainBadge} ${styles[chainClass(listing.blockchain)]}`}>
                                {listing.blockchain}
                            </span>
                            <span className={`${styles.statusBadge} ${statusBadgeClass}`}>
                                {listing.status}
                            </span>
                        </div>

                        <h1 className={styles.nftTitle}>{listing.name}</h1>
                        {listing.description && <p className={styles.nftDesc}>{listing.description}</p>}

                        {/* Messages */}
                        {successMsg && <div className={styles.successMsg}>{successMsg}</div>}
                        {errorMsg && <div className={styles.errorMsg}>{errorMsg}</div>}

                        {/* ─── Price card ─── */}
                        <div className={styles.priceCard}>
                            <div className={styles.priceLabel}>Current Price</div>
                            <div className={styles.priceValue}>
                                {listing.price}
                                <span className={styles.priceCurrency}>{listing.currency}</span>
                            </div>
                            {isActive && !isSeller && (
                                <div className={styles.actionRow}>
                                    <button className={styles.buyBtn} onClick={handleBuy} disabled={buying}>
                                        <ShoppingCart size={18} />
                                        {buying ? 'Processing...' : 'Buy Now'}
                                    </button>
                                    <button className={styles.offerToggleBtn} onClick={() => setShowOfferForm(v => !v)}>
                                        <Tag size={16} /> Offer
                                    </button>
                                </div>
                            )}
                            {isSeller && (
                                <p style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.3)', marginTop: 8 }}>
                                    This is your listing. Manage it from My NFTs.
                                </p>
                            )}
                            {!isActive && !successMsg && (
                                <p style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.35)', marginTop: 8 }}>
                                    This listing is no longer active ({listing.status}).
                                </p>
                            )}
                        </div>

                        {/* ─── Offer form ─── */}
                        <AnimatePresence>
                            {showOfferForm && isActive && !isSeller && (
                                <motion.div
                                    className={styles.offerForm}
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    transition={{ duration: 0.25 }}
                                >
                                    <div className={styles.offerFormTitle}>Make an Offer</div>
                                    <div className={styles.offerInputRow}>
                                        <input
                                            type="number"
                                            className={styles.offerInput}
                                            placeholder={`Amount in ${listing.currency}`}
                                            value={offerAmount}
                                            onChange={e => setOfferAmount(e.target.value)}
                                            min="0"
                                            step="0.001"
                                        />
                                        <button className={styles.offerSubmitBtn} onClick={handleOffer} disabled={submittingOffer}>
                                            {submittingOffer ? '...' : 'Submit'}
                                        </button>
                                    </div>
                                    <input
                                        type="datetime-local"
                                        className={styles.offerExpiry}
                                        value={offerExpiry}
                                        onChange={e => setOfferExpiry(e.target.value)}
                                        placeholder="Expiry (optional)"
                                    />
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* ─── Metadata ─── */}
                        <div className={styles.metaSection}>
                            <div className={styles.metaTitle}>Details</div>
                            <div className={styles.metaRow}>
                                <span className={styles.metaKey}>Blockchain</span>
                                <span className={styles.metaVal}>{listing.blockchain}</span>
                            </div>
                            <div className={styles.metaRow}>
                                <span className={styles.metaKey}>Currency</span>
                                <span className={styles.metaVal}>{listing.currency}</span>
                            </div>
                            {listing.contractAddress && (
                                <div className={styles.metaRow}>
                                    <span className={styles.metaKey}>Contract</span>
                                    <span className={styles.metaVal} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                        {listing.contractAddress.slice(0, 10)}...
                                        <button
                                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.4)', display: 'flex', padding: 0 }}
                                            onClick={() => handleCopy(listing.contractAddress!)}
                                        >
                                            {copied ? <Check size={13} style={{ color: '#4ade80' }} /> : <Copy size={13} />}
                                        </button>
                                    </span>
                                </div>
                            )}
                            {listing.tokenId && (
                                <div className={styles.metaRow}>
                                    <span className={styles.metaKey}>Token ID</span>
                                    <span className={styles.metaVal}>{listing.tokenId}</span>
                                </div>
                            )}
                            {listing.tokenURI && (
                                <div className={styles.metaRow}>
                                    <span className={styles.metaKey}>Metadata URI</span>
                                    <span className={styles.metaVal}>
                                        <a href={listing.tokenURI.replace('ipfs://', 'https://ipfs.io/ipfs/')} target="_blank" rel="noopener noreferrer" style={{ color: '#a78bfa', display: 'flex', alignItems: 'center', gap: 4 }}>
                                            IPFS <ExternalLink size={11} />
                                        </a>
                                    </span>
                                </div>
                            )}
                            <div className={styles.metaRow}>
                                <span className={styles.metaKey}>Listed</span>
                                <span className={styles.metaVal}>{new Date(listing.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                            </div>
                        </div>

                        {/* ─── Offers table ─── */}
                        {listing.offers && listing.offers.length > 0 && (
                            <div className={styles.offersSection}>
                                <div className={styles.offersSectionTitle}>Offers ({listing.offers.length})</div>
                                {listing.offers.map(offer => (
                                    <div key={offer.id} className={styles.offerRow}>
                                        <div>
                                            <span className={styles.offerAmount}>{offer.amount} {offer.currency}</span>
                                            {offer.expiresAt && (
                                                <span style={{ marginLeft: 8, fontSize: '0.72rem', color: 'rgba(255,255,255,0.3)' }}>
                                                    expires {new Date(offer.expiresAt).toLocaleDateString()}
                                                </span>
                                            )}
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                            <OfferStatusBadge status={offer.status} />
                                            {isSeller && offer.status === 'pending' && (
                                                <div className={styles.offerActions}>
                                                    <button className={styles.acceptBtn} onClick={() => handleAccept(offer.id)}>Accept</button>
                                                    <button className={styles.rejectBtn} onClick={() => handleReject(offer.id)}>Reject</button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </motion.div>
                </div>
            </main>
        </div>
    );
}
