'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, Trash2, Edit3, Check } from 'lucide-react';
import { GeneratedNFT } from '@/types/nft';
import { apiService } from '@/services/api';
import { toast } from 'sonner';

interface NFTDetailsModalProps {
    nft: GeneratedNFT | null;
    isOpen: boolean;
    onClose: () => void;
    onUpdate?: (updatedNft: GeneratedNFT) => void;
}

export default function NFTDetailsModal({ nft, isOpen, onClose, onUpdate }: NFTDetailsModalProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [nftName, setNftName] = useState('');
    const [nftDescription, setNftDescription] = useState('');
    const [nftTraits, setNftTraits] = useState<{ trait_type: string; value: string }[]>([]);
    const [isSaving, setIsSaving] = useState(false);

    const startEditing = () => {
        if (nft) {
            setNftName(nft.metadata?.name || '');
            setNftDescription(nft.metadata?.description || '');
            setNftTraits(nft.metadata?.attributes || []);
        }
        setIsEditing(true);
    };

    const handleSave = async () => {
        if (!nft) return;
        
        setIsSaving(true);
        try {
            await apiService.updateNFTMetadata(nft.id, {
                name: nftName,
                description: nftDescription,
                attributes: nftTraits,
            });
            
            const updatedNft: GeneratedNFT = {
                ...nft,
                metadata: {
                    ...nft.metadata,
                    name: nftName,
                    description: nftDescription,
                    attributes: nftTraits,
                    supply: nft.metadata?.supply || 1,
                    styles: nft.metadata?.styles || []
                }
            };
            
            onUpdate?.(updatedNft);
            setIsEditing(false);
            toast.success('Metadata saved successfully!');
        } catch (error) {
            console.error('Failed to save metadata:', error);
            toast.error('Failed to save metadata');
        } finally {
            setIsSaving(false);
        }
    };

    const addTrait = () => {
        setNftTraits([...nftTraits, { trait_type: '', value: '' }]);
    };

    const removeTrait = (index: number) => {
        const newTraits = [...nftTraits];
        newTraits.splice(index, 1);
        setNftTraits(newTraits);
    };

    const updateTrait = (index: number, field: 'trait_type' | 'value', value: string) => {
        const newTraits = [...nftTraits];
        newTraits[index][field] = value;
        setNftTraits(newTraits);
    };

    if (!isOpen || !nft) return null;

    return (
        <AnimatePresence>
            <motion.div
                key="details-modal-backdrop"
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
                <motion.div
                    key="details-modal-panel"
                    initial={{ opacity: 0, scale: 0.92, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.92, y: 20 }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    onClick={e => e.stopPropagation()}
                    style={{
                        background: 'linear-gradient(145deg, #0f0f1e, #14142a)',
                        border: '1px solid rgba(139,92,246,0.25)',
                        borderRadius: '24px',
                        width: '100%',
                        maxWidth: '520px',
                        maxHeight: '90vh',
                        overflow: 'hidden',
                        boxShadow: '0 32px 96px rgba(0,0,0,0.6)',
                        position: 'relative',
                        display: 'flex',
                        flexDirection: 'column',
                    }}
                >
                    {/* Header */}
                    <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'space-between', 
                        padding: '24px 28px',
                        borderBottom: '1px solid rgba(255,255,255,0.06)'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{
                                width: 40, height: 40, borderRadius: '10px',
                                background: 'rgba(139,92,246,0.15)',
                                border: '1px solid rgba(139,92,246,0.3)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                                <Edit3 size={18} style={{ color: '#a78bfa' }} />
                            </div>
                            <div>
                                <div style={{ fontFamily: 'Space Grotesk, sans-serif', fontWeight: 800, fontSize: '1.1rem', color: '#fff' }}>
                                    {isEditing ? 'Edit NFT' : (nft.metadata?.name || 'Untitled NFT')}
                                </div>
                                <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.35)' }}>
                                    {isEditing ? 'Update metadata and traits' : 'View details and properties'}
                                </div>
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {!isEditing && (
                                <button
                                    onClick={startEditing}
                                    style={{
                                        padding: '8px 14px',
                                        borderRadius: '8px',
                                        background: 'rgba(139,92,246,0.15)',
                                        border: '1px solid rgba(139,92,246,0.3)',
                                        color: '#c4b5fd',
                                        fontSize: '0.78rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                    }}
                                >
                                    <Edit3 size={14} />
                                    Edit
                                </button>
                            )}
                            <button 
                                onClick={onClose} 
                                style={{ 
                                    background: 'none', 
                                    border: 'none', 
                                    cursor: 'pointer', 
                                    color: 'rgba(255,255,255,0.4)', 
                                    padding: 8,
                                    borderRadius: '8px',
                                }}
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>

                    {/* Content */}
                    <div style={{ 
                        padding: '24px 28px', 
                        overflowY: 'auto',
                        flex: 1,
                    }}>
                        {/* NFT Preview Card */}
                        <div style={{
                            display: 'flex',
                            gap: '14px',
                            alignItems: 'center',
                            padding: '14px 16px',
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid rgba(255,255,255,0.06)',
                            borderRadius: '14px',
                            marginBottom: '24px',
                        }}>
                            <img
                                src={nft.imageUrl}
                                alt={nft.metadata?.name || 'NFT'}
                                style={{ width: 64, height: 64, borderRadius: '10px', objectFit: 'cover' }}
                                onError={e => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=NFT&background=141428&color=8b5cf6`; }}
                            />
                            <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#fff', marginBottom: 4 }}>
                                    {nft.metadata?.name || 'Untitled NFT'}
                                </div>
                                <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.35)' }}>
                                    {nft.modelId} · {nft.hederaTokenId ? `Hedera #${nft.hederaSerialNumber}` : 'PromptChain NFT'}
                                </div>
                                {/* Chain Badges */}
                                <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
                                    {nft.isDeployed && (
                                        <span style={{
                                            padding: '3px 8px',
                                            borderRadius: '6px',
                                            background: 'rgba(0,255,135,0.12)',
                                            color: '#00ff87',
                                            fontSize: '0.65rem',
                                            fontWeight: 700,
                                            border: '1px solid rgba(0,255,135,0.25)',
                                        }}>Hedera</span>
                                    )}
                                    {nft.web3Minted && (
                                        <span style={{
                                            padding: '3px 8px',
                                            borderRadius: '6px',
                                            background: 'rgba(59,130,246,0.12)',
                                            color: '#60a5fa',
                                            fontSize: '0.65rem',
                                            fontWeight: 700,
                                            border: '1px solid rgba(59,130,246,0.25)',
                                        }}>EVM</span>
                                    )}
                                    {nft.solanaMinted && (
                                        <span style={{
                                            padding: '3px 8px',
                                            borderRadius: '6px',
                                            background: 'rgba(168,85,247,0.12)',
                                            color: '#a78bfa',
                                            fontSize: '0.65rem',
                                            fontWeight: 700,
                                            border: '1px solid rgba(168,85,247,0.25)',
                                        }}>Solana</span>
                                    )}
                                    {!nft.isDeployed && !nft.web3Minted && !nft.solanaMinted && (
                                        <span style={{
                                            padding: '3px 8px',
                                            borderRadius: '6px',
                                            background: 'rgba(255,255,255,0.05)',
                                            color: 'rgba(255,255,255,0.4)',
                                            fontSize: '0.65rem',
                                            fontWeight: 700,
                                            border: '1px solid rgba(255,255,255,0.1)',
                                        }}>Draft</span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {isEditing ? (
                            // Edit Mode
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                <div>
                                    <label style={{
                                        display: 'block',
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.08em',
                                        color: 'rgba(255,255,255,0.4)',
                                        marginBottom: '10px',
                                    }}>
                                        NFT Name
                                    </label>
                                    <input
                                        type="text"
                                        value={nftName}
                                        onChange={(e) => setNftName(e.target.value)}
                                        style={{
                                            width: '100%',
                                            background: 'rgba(255,255,255,0.05)',
                                            border: '1px solid rgba(255,255,255,0.12)',
                                            borderRadius: '12px',
                                            padding: '14px 18px',
                                            color: '#fff',
                                            fontSize: '1rem',
                                            outline: 'none',
                                            boxSizing: 'border-box',
                                        }}
                                        placeholder="Enter NFT Name"
                                    />
                                </div>

                                <div>
                                    <label style={{
                                        display: 'block',
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.08em',
                                        color: 'rgba(255,255,255,0.4)',
                                        marginBottom: '10px',
                                    }}>
                                        Description
                                    </label>
                                    <textarea
                                        value={nftDescription}
                                        onChange={(e) => setNftDescription(e.target.value)}
                                        style={{
                                            width: '100%',
                                            background: 'rgba(255,255,255,0.05)',
                                            border: '1px solid rgba(255,255,255,0.12)',
                                            borderRadius: '12px',
                                            padding: '14px 18px',
                                            color: '#fff',
                                            fontSize: '1rem',
                                            outline: 'none',
                                            resize: 'none',
                                            height: 100,
                                            boxSizing: 'border-box',
                                        }}
                                        placeholder="Enter NFT Description"
                                    />
                                </div>

                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                                        <label style={{
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.08em',
                                            color: 'rgba(255,255,255,0.4)',
                                        }}>
                                            Custom Traits
                                        </label>
                                        <button
                                            onClick={addTrait}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '6px',
                                                padding: '8px 14px',
                                                borderRadius: '8px',
                                                background: 'rgba(139,92,246,0.15)',
                                                border: '1px solid rgba(139,92,246,0.3)',
                                                color: '#c4b5fd',
                                                fontSize: '0.72rem',
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            <Plus size={14} />
                                            ADD TRAIT
                                        </button>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                        {nftTraits.map((trait, index) => (
                                            <div key={index} style={{ display: 'flex', gap: '10px' }}>
                                                <input
                                                    type="text"
                                                    value={trait.trait_type}
                                                    onChange={(e) => updateTrait(index, 'trait_type', e.target.value)}
                                                    style={{
                                                        flex: 1,
                                                        background: 'rgba(255,255,255,0.05)',
                                                        border: '1px solid rgba(255,255,255,0.12)',
                                                        borderRadius: '10px',
                                                        padding: '12px 14px',
                                                        color: '#fff',
                                                        fontSize: '0.9rem',
                                                        outline: 'none',
                                                    }}
                                                    placeholder="e.g. Background"
                                                />
                                                <input
                                                    type="text"
                                                    value={trait.value}
                                                    onChange={(e) => updateTrait(index, 'value', e.target.value)}
                                                    style={{
                                                        flex: 1,
                                                        background: 'rgba(255,255,255,0.05)',
                                                        border: '1px solid rgba(255,255,255,0.12)',
                                                        borderRadius: '10px',
                                                        padding: '12px 14px',
                                                        color: '#fff',
                                                        fontSize: '0.9rem',
                                                        outline: 'none',
                                                    }}
                                                    placeholder="e.g. Neon Purple"
                                                />
                                                <button
                                                    onClick={() => removeTrait(index)}
                                                    style={{
                                                        padding: '12px',
                                                        color: 'rgba(255,255,255,0.4)',
                                                        background: 'rgba(255,255,255,0.05)',
                                                        border: '1px solid rgba(255,255,255,0.12)',
                                                        borderRadius: '10px',
                                                        cursor: 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                    }}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        ))}
                                        {nftTraits.length === 0 && (
                                            <div style={{
                                                textAlign: 'center',
                                                padding: '24px',
                                                border: '1px dashed rgba(255,255,255,0.1)',
                                                borderRadius: '12px',
                                                background: 'rgba(255,255,255,0.02)',
                                            }}>
                                                <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.3)' }}>
                                                    No custom traits yet. Click &apos;Add Trait&apos; to create one.
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            // View Mode
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                {/* Description */}
                                {nft.metadata?.description && (
                                    <div>
                                        <label style={{
                                            display: 'block',
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.08em',
                                            color: 'rgba(255,255,255,0.4)',
                                            marginBottom: '10px',
                                        }}>
                                            Description
                                        </label>
                                        <p style={{ fontSize: '0.95rem', color: 'rgba(255,255,255,0.7)', lineHeight: 1.6 }}>
                                            {nft.metadata.description}
                                        </p>
                                    </div>
                                )}

                                {/* Generation Prompt */}
                                <div>
                                    <label style={{
                                        display: 'block',
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.08em',
                                        color: 'rgba(255,255,255,0.4)',
                                        marginBottom: '10px',
                                    }}>
                                        Generation Prompt
                                    </label>
                                    <div style={{
                                        padding: '14px 16px',
                                        background: 'rgba(255,255,255,0.03)',
                                        border: '1px solid rgba(255,255,255,0.06)',
                                        borderRadius: '10px',
                                    }}>
                                        <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.5)', fontStyle: 'italic' }}>
                                            &ldquo;{nft.prompt}&rdquo;
                                        </p>
                                    </div>
                                </div>

                                {/* Traits */}
                                {nft.metadata?.attributes && nft.metadata.attributes.length > 0 && (
                                    <div>
                                        <label style={{
                                            display: 'block',
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.08em',
                                            color: 'rgba(255,255,255,0.4)',
                                            marginBottom: '10px',
                                        }}>
                                            Traits
                                        </label>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                                            {nft.metadata.attributes.map((trait, index) => (
                                                <div
                                                    key={index}
                                                    style={{
                                                        padding: '12px 14px',
                                                        background: 'rgba(255,255,255,0.03)',
                                                        border: '1px solid rgba(255,255,255,0.06)',
                                                        borderRadius: '10px',
                                                    }}
                                                >
                                                    <span style={{ display: 'block', fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', marginBottom: '4px', textTransform: 'uppercase' }}>
                                                        {trait.trait_type}
                                                    </span>
                                                    <span style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, color: '#fff' }}>
                                                        {trait.value}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Technical Details */}
                                <div style={{ paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
                                        <div>
                                            <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase' }}>Model</span>
                                            <p style={{ fontSize: '0.85rem', color: '#fff', fontWeight: 600, marginTop: '2px' }}>{nft.modelId || 'Unknown'}</p>
                                        </div>
                                        <div>
                                            <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase' }}>ID</span>
                                            <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)', fontFamily: 'monospace', marginTop: '2px' }}>{nft.id.slice(0, 8)}...</p>
                                        </div>
                                        <div>
                                            <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase' }}>Created</span>
                                            <p style={{ fontSize: '0.85rem', color: '#fff', fontWeight: 600, marginTop: '2px' }}>
                                                {new Date(nft.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    {isEditing && (
                        <div style={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: '12px',
                            padding: '20px 28px',
                            borderTop: '1px solid rgba(255,255,255,0.06)',
                            background: 'rgba(0,0,0,0.2)',
                        }}>
                            <button
                                onClick={() => setIsEditing(false)}
                                style={{
                                    padding: '12px 20px',
                                    borderRadius: '10px',
                                    background: 'rgba(255,255,255,0.05)',
                                    border: '1px solid rgba(255,255,255,0.1)',
                                    color: 'rgba(255,255,255,0.6)',
                                    fontSize: '0.85rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={isSaving}
                                style={{
                                    padding: '12px 24px',
                                    borderRadius: '10px',
                                    background: 'linear-gradient(135deg, #8b5cf6, #00f0ff)',
                                    border: 'none',
                                    color: '#fff',
                                    fontSize: '0.85rem',
                                    fontWeight: 700,
                                    cursor: isSaving ? 'not-allowed' : 'pointer',
                                    opacity: isSaving ? 0.6 : 1,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                }}
                            >
                                {isSaving ? 'Saving...' : <><Check size={16} />Save Changes</>}
                            </button>
                        </div>
                    )}
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
}
