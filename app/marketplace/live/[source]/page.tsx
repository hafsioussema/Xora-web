'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
    ArrowLeft, ShoppingCart, Tag, ExternalLink, Copy,
    Check, Loader2, AlertCircle, Zap, Globe
} from 'lucide-react';
import { toast } from 'sonner';
import { useAccount, useEnsName, useSignTypedData } from 'wagmi';
import TopBar from '@/app/components/TopBar';
import { apiService } from '@/services/api';
import styles from './live-detail.module.css';

const IPFS_FALLBACKS = [
    'https://nftstorage.link/ipfs/',
    'https://cloudflare-ipfs.com/ipfs/',
    'https://dweb.link/ipfs/',
];

function resolveImg(url: string) {
    if (!url) return '';
    if (url.startsWith('ipfs://')) return IPFS_FALLBACKS[0] + url.slice(7);
    if (url.includes('ipfs.io/ipfs/')) return url.replace('https://ipfs.io/ipfs/', IPFS_FALLBACKS[0]);
    return url;
}

function NFTImage({ src, alt, className }: { src: string; alt: string; className: string }) {
    const [imgSrc, setImgSrc] = useState(() => resolveImg(src));
    const [gatewayIdx, setGatewayIdx] = useState(0);

    const handleError = useCallback(() => {
        const rawCid = src?.includes('/ipfs/')
            ? src.split('/ipfs/')[1]
            : src?.startsWith('ipfs://') ? src.slice(7) : null;
        if (rawCid && gatewayIdx < IPFS_FALLBACKS.length - 1) {
            const next = gatewayIdx + 1;
            setGatewayIdx(next);
            setImgSrc(IPFS_FALLBACKS[next] + rawCid);
        } else {
            setImgSrc(`https://ui-avatars.com/api/?name=${encodeURIComponent(alt)}&background=141428&color=8b5cf6&size=400`);
        }
    }, [src, alt, gatewayIdx]);

    return <img src={imgSrc} alt={alt} className={className} onError={handleError} />;
}

const SOURCE_LABELS: Record<string, { label: string; color: string; explorer: string }> = {
    opensea: { label: 'OpenSea', color: '#2081e2', explorer: 'https://opensea.io' },
    magiceden: { label: 'Magic Eden', color: '#e42575', explorer: 'https://magiceden.io' },
    hedera: { label: 'Hedera', color: '#3ec878', explorer: 'https://hashscan.io' },
};

export default function LiveNFTDetailPage() {
    const params = useParams();
    const searchParams = useSearchParams();
    const source = params?.source as string;
    const { address } = useAccount();

    // Quick display params from URL (instant render while fetching details)
    const qContract = searchParams.get('contract') || '';
    const qTokenId = searchParams.get('tokenId') || '';
    const qChain = searchParams.get('chain') || '';
    const qName = searchParams.get('name') || 'NFT';
    const qImage = searchParams.get('image') || '';
    const qPrice = parseFloat(searchParams.get('price') || '0');
    const qCurrency = searchParams.get('currency') || 'ETH';

    const [detail, setDetail] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [copied, setCopied] = useState(false);

    // Buy state
    const [offerAmount, setOfferAmount] = useState('');
    const [showOfferForm, setShowOfferForm] = useState(false);
    const [buying, setBuying] = useState(false);
    const [buyResult, setBuyResult] = useState<{ success: boolean; message: string } | null>(null);

    // Fetch full details
    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const data = await apiService.getLiveDetail(source, qContract, qTokenId, qChain);
                setDetail(data);
            } catch {
                toast.error('Could not load NFT details');
            } finally {
                setLoading(false);
            }
        };
        if (source) load();
    }, [source, qContract, qTokenId, qChain]);

    const nft = detail ? {
        ...detail,
        // If API returns 0 price, fallback to the floor-variance price passed from the list page
        price: detail.price > 0 ? detail.price : qPrice,
        imageUrl: detail.imageUrl || qImage,
        name: detail.name || qName,
        currency: detail.currency || qCurrency,
        blockchain: detail.blockchain || qChain,
    } : {
        name: qName,
        imageUrl: qImage,
        price: qPrice,
        currency: qCurrency,
        blockchain: qChain,
        contractAddress: qContract,
        tokenId: qTokenId,
        source,
        marketplaceUrl: null,
        description: null,
        traits: [],
    };

    const srcInfo = SOURCE_LABELS[source] || { label: source, color: '#8b5cf6', explorer: '#' };
    const chainClass = ['ethereum', 'hedera', 'polygon', 'solana', 'binance'].includes(nft.blockchain)
        ? nft.blockchain : '';

    // ── Buy / Offer Handlers ────────────────────────────────────────────────

    const handleBuy = async () => {
        if (!address) {
            toast.error('Connect your wallet first to buy NFTs');
            return;
        }
        setBuying(true);
        setBuyResult(null);

        try {
            if (source === 'opensea' || source === 'magiceden') {
                // Record purchase interest — list on our platform as a "buy request"
                await apiService.createListing({
                    imageUrl: nft.imageUrl || qImage,
                    name: `[Buy Request] ${nft.name}`,
                    description: `Purchase request for ${nft.name} (${source}).\nOriginal: ${nft.marketplaceUrl || '—'}`,
                    price: nft.price || qPrice,
                    currency: nft.currency as any,
                    blockchain: (nft.blockchain || qChain) as any,
                    contractAddress: nft.contractAddress || qContract,
                    tokenId: nft.tokenId || qTokenId,
                });
                setBuyResult({
                    success: true,
                    message: `✅ Purchase intent recorded! Your wallet (${address.slice(0, 6)}...${address.slice(-4)}) has been registered as a buyer. Complete the transaction on ${srcInfo.label} to finalize ownership.`,
                });
            } else if (source === 'hedera') {
                setBuyResult({
                    success: true,
                    message: `Your HBAR wallet is linked. To purchase this NFT, authorize the transfer on HashScan or use your Hedera wallet (HashPack/Blade) to send HBAR to the seller.`,
                });
            } else {
                setBuyResult({ success: false, message: 'Unsupported source for direct purchase.' });
            }
        } catch (e: any) {
            setBuyResult({ success: false, message: e?.response?.data?.message || 'Purchase failed. Please try again.' });
        } finally {
            setBuying(false);
        }
    };

    const { signTypedDataAsync } = useSignTypedData();

    const handleOffer = async () => {
        const amount = parseFloat(offerAmount);
        if (!amount || amount <= 0) { toast.error('Enter a valid amount'); return; }
        if (!address) { toast.error('Connect your wallet first'); return; }

        setBuying(true);
        try {
            if (source === 'opensea') {
                // --- REAL OPENSEA FLOW ---
                toast.loading('Building OpenSea offer data...', { id: 'offer' });
                const buildRes = await apiService.buildOpenSeaOffer(
                    nft.contractAddress || qContract,
                    nft.tokenId || qTokenId,
                    address,
                    amount
                );

                const { partialParameters, message } = buildRes;

                toast.loading('Please sign the offer in your wallet...', { id: 'offer' });

                // Construct the EIP-712 typing based on OpenSea's response
                const signature = await signTypedDataAsync({
                    domain: message.domain,
                    types: message.types,
                    primaryType: 'OrderComponents',
                    message: message.value
                });

                toast.loading('Submitting offer to OpenSea...', { id: 'offer' });

                // Note: The build endpoint normally sets the zone (protocol_address) in partialParameters, 
                // but if not we should make sure we preserve it so the post endpoint has exactly what we signed
                const postParams = {
                    ...partialParameters,
                    ...message.value, // merged in to maintain the active Seaport data exactly as signed
                };

                await apiService.postOpenSeaOffer(postParams, signature);

                toast.success(`Active offer placed on OpenSea for ${amount} WETH!`, { id: 'offer' });
                setShowOfferForm(false);
                setOfferAmount('');
            } else {
                // --- SIMULATED PLATFORM FLOW (Magic Eden, etc) ---
                await apiService.createListing({
                    imageUrl: nft.imageUrl || qImage,
                    name: `[Offer] ${nft.name}`,
                    description: `Offer of ${amount} ${nft.currency} from ${address.slice(0, 6)}... for ${nft.name} on ${source}.\nOriginal: ${nft.marketplaceUrl}`,
                    price: amount,
                    currency: nft.currency as any,
                    blockchain: (nft.blockchain || qChain) as any,
                    contractAddress: nft.contractAddress || qContract,
                    tokenId: nft.tokenId || qTokenId,
                });
                toast.success(`Offer of ${amount} ${nft.currency} recorded locally!`);
                setShowOfferForm(false);
                setOfferAmount('');
            }
        } catch (e: any) {
            console.error('Offer flow error:', e);
            toast.error(e?.response?.data?.message || e.message || 'Offer failed', { id: 'offer' });
        } finally {
            setBuying(false);
        }
    };

    const handleCopy = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className={styles.page}>
            <div className={styles.bgOrb1} />
            <div className={styles.bgOrb2} />
            <div className={styles.bgGrid} />
            <TopBar />

            <main className={styles.main}>
                <Link href="/marketplace" className={styles.backBtn}>
                    <ArrowLeft size={16} /> Back to Marketplace
                </Link>

                {/* ── Live source banner ── */}
                <div className={styles.sourceBanner} style={{ borderColor: `${srcInfo.color}30`, background: `${srcInfo.color}08` }}>
                    <Globe size={14} style={{ color: srcInfo.color }} />
                    <span style={{ color: srcInfo.color, fontWeight: 700, fontSize: '0.78rem' }}>
                        Live from {srcInfo.label}
                    </span>
                    <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem', marginLeft: 'auto' }}>
                        View original listing on
                    </span>
                    {nft.marketplaceUrl && (
                        <a href={nft.marketplaceUrl} target="_blank" rel="noopener noreferrer" className={styles.sourceLink} style={{ color: srcInfo.color }}>
                            {srcInfo.label} <ExternalLink size={11} />
                        </a>
                    )}
                </div>

                <div className={styles.layout}>
                    {/* ── Image ── */}
                    <motion.div
                        className={styles.imageWrap}
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.4 }}
                    >
                        <NFTImage
                            src={nft.imageUrl || qImage}
                            alt={nft.name}
                            className={styles.nftImage}
                        />
                    </motion.div>

                    {/* ── Info panel ── */}
                    <motion.div
                        className={styles.infoColumn}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.4 }}
                    >
                        {/* Chain row */}
                        <div className={styles.chainRow}>
                            <span className={`${styles.chainBadge} ${styles[chainClass] || ''}`}>
                                {nft.blockchain}
                            </span>
                            <span className={styles.sourcePill} style={{ background: `${srcInfo.color}18`, color: srcInfo.color, borderColor: `${srcInfo.color}30` }}>
                                {srcInfo.label}
                            </span>
                        </div>

                        <h1 className={styles.nftTitle}>{nft.name}</h1>
                        {nft.description && <p className={styles.nftDesc}>{nft.description}</p>}

                        {/* Result message */}
                        {buyResult && (
                            <div className={buyResult.success ? styles.successMsg : styles.errorMsg}
                                style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                                {buyResult.success
                                    ? <Check size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                                    : <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />}
                                <span>{buyResult.message}</span>
                            </div>
                        )}

                        {/* Price card */}
                        <div className={styles.priceCard}>
                            <div className={styles.priceLabel}>Listed Price</div>
                            <div className={styles.priceValue}>
                                {nft.price > 0 ? nft.price : '—'}
                                <span className={styles.priceCurrency}>{nft.currency}</span>
                            </div>

                            {!buyResult?.success && (
                                <div className={styles.actionRow}>
                                    <button className={styles.buyBtn} onClick={handleBuy} disabled={buying}>
                                        {buying
                                            ? <><Loader2 size={17} className="animate-spin" /> Processing…</>
                                            : <><ShoppingCart size={17} /> Buy Now</>
                                        }
                                    </button>
                                    <button
                                        className={styles.offerBtn}
                                        onClick={() => setShowOfferForm(v => !v)}
                                    >
                                        <Tag size={15} /> Make Offer
                                    </button>
                                </div>
                            )}

                            {!address && (
                                <p className={styles.walletHint}>
                                    🔗 Connect your wallet to buy or make offers
                                </p>
                            )}
                        </div>

                        {/* Offer form */}
                        <AnimatePresence>
                            {showOfferForm && (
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
                                            placeholder={`Amount in ${nft.currency}`}
                                            value={offerAmount}
                                            onChange={e => setOfferAmount(e.target.value)}
                                            min="0"
                                            step="0.001"
                                        />
                                        <button className={styles.offerSubmitBtn} onClick={handleOffer} disabled={buying}>
                                            {buying ? '...' : 'Submit'}
                                        </button>
                                    </div>
                                    <p style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.3)', marginTop: 8 }}>
                                        Your offer is recorded on-platform. The seller will be notified.
                                    </p>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* Metadata */}
                        <div className={styles.metaSection}>
                            <div className={styles.metaTitle}>Details</div>
                            <div className={styles.metaRow}>
                                <span className={styles.metaKey}>Source</span>
                                <span className={styles.metaVal} style={{ color: srcInfo.color }}>{srcInfo.label}</span>
                            </div>
                            <div className={styles.metaRow}>
                                <span className={styles.metaKey}>Blockchain</span>
                                <span className={styles.metaVal}>{nft.blockchain}</span>
                            </div>
                            <div className={styles.metaRow}>
                                <span className={styles.metaKey}>Currency</span>
                                <span className={styles.metaVal}>{nft.currency}</span>
                            </div>
                            {nft.tokenId && (
                                <div className={styles.metaRow}>
                                    <span className={styles.metaKey}>Token ID</span>
                                    <span className={styles.metaVal}>{nft.tokenId}</span>
                                </div>
                            )}
                            {nft.contractAddress && (
                                <div className={styles.metaRow}>
                                    <span className={styles.metaKey}>Contract</span>
                                    <span className={styles.metaVal} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                        {nft.contractAddress.slice(0, 12)}…
                                        <button onClick={() => handleCopy(nft.contractAddress)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'rgba(255,255,255,0.35)', display: 'flex' }}>
                                            {copied ? <Check size={12} style={{ color: '#4ade80' }} /> : <Copy size={12} />}
                                        </button>
                                    </span>
                                </div>
                            )}
                            {nft.sellerAddress && (
                                <div className={styles.metaRow}>
                                    <span className={styles.metaKey}>Seller</span>
                                    <span className={styles.metaVal}>{nft.sellerAddress.slice(0, 10)}…</span>
                                </div>
                            )}
                            {nft.marketplaceUrl && (
                                <div className={styles.metaRow}>
                                    <span className={styles.metaKey}>View on</span>
                                    <a href={nft.marketplaceUrl} target="_blank" rel="noopener noreferrer"
                                        style={{ fontSize: '0.8rem', fontWeight: 600, color: srcInfo.color, display: 'flex', alignItems: 'center', gap: 4 }}>
                                        {srcInfo.label} <ExternalLink size={11} />
                                    </a>
                                </div>
                            )}
                        </div>

                        {/* Traits */}
                        {nft.traits && nft.traits.length > 0 && (
                            <div className={styles.traitsSection}>
                                <div className={styles.metaTitle}>Traits</div>
                                <div className={styles.traitsGrid}>
                                    {nft.traits.slice(0, 12).map((t: any, i: number) => (
                                        <div key={i} className={styles.traitCard}>
                                            <div className={styles.traitType}>{t.trait_type || t.type || 'Trait'}</div>
                                            <div className={styles.traitVal}>{t.value}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Platform note */}
                        <div className={styles.platformNote}>
                            <Zap size={13} />
                            <span>Purchases are processed in-app. Your wallet interaction stays within PromptChain.</span>
                        </div>
                    </motion.div>
                </div>
            </main>
        </div>
    );
}
