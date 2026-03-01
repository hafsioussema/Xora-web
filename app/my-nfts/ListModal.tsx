'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Tag, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiService } from '@/services/api';
import { GeneratedNFT } from '@/types/nft';
import { SupportedCurrency, SupportedChain } from '@/types/marketplace';

interface ListModalProps {
    nft: GeneratedNFT;
    onClose: () => void;
    onSuccess: () => void;
}

const CURRENCY_CHAIN_MAP: Record<SupportedCurrency, SupportedChain> = {
    ETH: 'ethereum',
    HBAR: 'hedera',
    MATIC: 'polygon',
    SOL: 'solana',
    BNB: 'binance',
};

const CURRENCIES: SupportedCurrency[] = ['ETH', 'HBAR', 'MATIC', 'SOL', 'BNB'];

export default function ListModal({ nft, onClose, onSuccess }: ListModalProps) {
    const [price, setPrice] = useState('');
    const [currency, setCurrency] = useState<SupportedCurrency>('ETH');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async () => {
        const priceNum = parseFloat(price);
        if (isNaN(priceNum) || priceNum <= 0) {
            toast.error('Please enter a valid price');
            return;
        }

        setSubmitting(true);
        try {
            await apiService.createListing({
                nftId: nft.id,
                imageUrl: nft.imageUrl,
                name: nft.prompt?.split(' ').slice(0, 5).join(' ') || 'PromptChain NFT',
                description: nft.prompt,
                price: priceNum,
                currency,
                blockchain: CURRENCY_CHAIN_MAP[currency],
                tokenId: nft.hederaSerialNumber?.toString() || undefined,
                tokenURI: nft.tokenURI || undefined,
            });
            toast.success('NFT listed for sale!');
            onSuccess();
            onClose();
        } catch (e: any) {
            toast.error(e?.response?.data?.message || 'Failed to create listing');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AnimatePresence>
            {/* Backdrop */}
            <motion.div
                key="list-modal-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
                style={{
                    position: 'fixed', inset: 0,
                    background: 'rgba(0,0,0,0.7)',
                    backdropFilter: 'blur(8px)',
                    zIndex: 200,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
            >
                {/* Modal */}
                <motion.div
                    key="list-modal-panel"
                    initial={{ opacity: 0, scale: 0.92, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.92, y: 20 }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    onClick={e => e.stopPropagation()}
                    style={{
                        background: 'linear-gradient(145deg, #0f0f1e, #14142a)',
                        border: '1px solid rgba(139,92,246,0.25)',
                        borderRadius: '24px',
                        padding: '36px',
                        width: '100%',
                        maxWidth: '480px',
                        boxShadow: '0 32px 96px rgba(0,0,0,0.6)',
                        position: 'relative',
                    }}
                >
                    {/* Header */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{
                                width: 40, height: 40, borderRadius: '10px',
                                background: 'rgba(139,92,246,0.15)',
                                border: '1px solid rgba(139,92,246,0.3)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                                <Tag size={18} style={{ color: '#a78bfa' }} />
                            </div>
                            <div>
                                <div style={{ fontFamily: 'Space Grotesk, sans-serif', fontWeight: 800, fontSize: '1.1rem', color: '#fff' }}>
                                    List for Sale
                                </div>
                                <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.35)' }}>Set your price and currency</div>
                            </div>
                        </div>
                        <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.4)', padding: 4 }}>
                            <X size={20} />
                        </button>
                    </div>

                    {/* NFT Preview */}
                    <div style={{
                        display: 'flex', gap: '14px', alignItems: 'center',
                        padding: '14px 16px',
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid rgba(255,255,255,0.06)',
                        borderRadius: '14px',
                        marginBottom: '24px',
                    }}>
                        <img
                            src={nft.imageUrl}
                            alt=""
                            style={{ width: 60, height: 60, borderRadius: '10px', objectFit: 'cover' }}
                            onError={e => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=NFT&background=141428&color=8b5cf6`; }}
                        />
                        <div>
                            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fff', marginBottom: 3 }}>
                                {nft.prompt?.slice(0, 40)}{nft.prompt && nft.prompt.length > 40 ? '...' : ''}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.35)' }}>
                                {nft.modelId} · {nft.hederaTokenId ? `Hedera #${nft.hederaSerialNumber}` : 'PromptChain NFT'}
                            </div>
                        </div>
                    </div>

                    {/* Currency Selector */}
                    <div style={{ marginBottom: '16px' }}>
                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(255,255,255,0.4)', marginBottom: '10px' }}>
                            Blockchain & Currency
                        </label>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {CURRENCIES.map(c => (
                                <button key={c} onClick={() => setCurrency(c)} style={{
                                    padding: '8px 16px',
                                    borderRadius: '8px',
                                    background: currency === c ? 'rgba(139,92,246,0.3)' : 'rgba(255,255,255,0.04)',
                                    border: currency === c ? '1px solid rgba(139,92,246,0.6)' : '1px solid rgba(255,255,255,0.1)',
                                    color: currency === c ? '#c4b5fd' : 'rgba(255,255,255,0.5)',
                                    fontWeight: 700,
                                    fontSize: '0.82rem',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s',
                                }}>
                                    {c}
                                </button>
                            ))}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.25)', marginTop: '8px' }}>
                            Network: {CURRENCY_CHAIN_MAP[currency]}
                        </div>
                    </div>

                    {/* Price Input */}
                    <div style={{ marginBottom: '28px' }}>
                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(255,255,255,0.4)', marginBottom: '10px' }}>
                            Price in {currency}
                        </label>
                        <input
                            type="number"
                            placeholder={`e.g. 0.05`}
                            value={price}
                            onChange={e => setPrice(e.target.value)}
                            min="0"
                            step="0.0001"
                            style={{
                                width: '100%',
                                background: 'rgba(255,255,255,0.05)',
                                border: '1px solid rgba(255,255,255,0.12)',
                                borderRadius: '12px',
                                padding: '14px 18px',
                                color: '#fff',
                                fontSize: '1.1rem',
                                fontWeight: 700,
                                outline: 'none',
                                boxSizing: 'border-box',
                            }}
                        />
                    </div>

                    {/* Submit */}
                    <button
                        onClick={handleSubmit}
                        disabled={submitting}
                        style={{
                            width: '100%',
                            padding: '15px',
                            borderRadius: '12px',
                            background: 'linear-gradient(135deg, #8b5cf6, #00f0ff)',
                            border: 'none',
                            color: '#fff',
                            fontWeight: 800,
                            fontSize: '0.95rem',
                            cursor: submitting ? 'not-allowed' : 'pointer',
                            opacity: submitting ? 0.6 : 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '10px',
                        }}
                    >
                        {submitting ? <><Loader2 size={18} className="animate-spin" />Listing...</> : <><Tag size={18} />List for Sale</>}
                    </button>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
}
