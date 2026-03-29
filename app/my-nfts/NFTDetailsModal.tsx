'use client';

import { useState } from 'react';
import { X, Plus, Trash2, Edit3 } from 'lucide-react';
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

    // Initialize form when NFT changes or editing starts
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
        <div 
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
            onClick={onClose}
        >
            <div 
                className="w-full max-w-[900px] max-h-[90vh] overflow-hidden flex flex-col"
                style={{ 
                    background: '#111116', 
                    border: '1px solid rgba(255,255,255,0.08)', 
                    borderRadius: 16,
                    boxShadow: '0 25px 80px rgba(0,0,0,0.6), 0 0 40px rgba(0,242,255,0.05)'
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div 
                    className="flex items-center justify-between px-5 py-3"
                    style={{ 
                        borderBottom: '1px solid rgba(255,255,255,0.06)',
                        background: '#15151a'
                    }}
                >
                    <div className="flex items-center gap-2.5">
                        <div 
                            className="flex items-center justify-center"
                            style={{ 
                                width: 32, 
                                height: 32, 
                                borderRadius: 8, 
                                background: 'rgba(0,242,255,0.08)'
                            }}
                        >
                            <Edit3 style={{ color: '#00f2ff' }} size={16} />
                        </div>
                        <h3 style={{ fontSize: 14, fontWeight: 600, color: '#fff', margin: 0 }}>
                            {isEditing ? 'Edit NFT' : nft.metadata?.name || 'Untitled NFT'}
                        </h3>
                    </div>
                    <div className="flex items-center gap-2">
                        {!isEditing && (
                            <button
                                onClick={startEditing}
                                className="px-3 py-1.5 text-xs font-medium rounded-md transition-colors hover:bg-cyan-400/20"
                                style={{ 
                                    background: 'rgba(0,242,255,0.1)', 
                                    color: '#00f2ff'
                                }}
                            >
                                Edit
                            </button>
                        )}
                        <button
                            onClick={onClose}
                            className="p-1.5 rounded-md transition-colors hover:bg-white/10"
                            style={{ color: '#64748b' }}
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex flex-1 overflow-hidden">
                    {/* Left - Image */}
                    <div className="w-[40%] flex-shrink-0 p-4 flex flex-col">
                        <div 
                            className="w-full aspect-square rounded-lg overflow-hidden"
                            style={{ border: '1px solid rgba(255,255,255,0.08)' }}
                        >
                            <img 
                                src={nft.imageUrl} 
                                alt={nft.metadata?.name || 'NFT'}
                                className="w-full h-full object-cover"
                            />
                        </div>
                        
                        {/* Chain Status */}
                        <div className="mt-3 flex flex-wrap gap-1.5">
                            {nft.isDeployed && (
                                <span className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-[rgba(0,255,135,0.12)] text-[#00ff87] border border-[rgba(0,255,135,0.25)]">
                                    Hedera
                                </span>
                            )}
                            {nft.web3Minted && (
                                <span className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-[rgba(59,130,246,0.12)] text-blue-400 border border-[rgba(59,130,246,0.25)]">
                                    EVM
                                </span>
                            )}
                            {nft.solanaMinted && (
                                <span className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-[rgba(168,85,247,0.12)] text-purple-400 border border-[rgba(168,85,247,0.25)]">
                                    Solana
                                </span>
                            )}
                            {!nft.isDeployed && !nft.web3Minted && !nft.solanaMinted && (
                                <span className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-[rgba(255,255,255,0.05)] text-slate-400 border border-[rgba(255,255,255,0.1)]">
                                    Draft
                                </span>
                            )}
                        </div>

                        {/* Created Date */}
                        <p className="mt-2.5 text-[11px] text-[#64748b]">
                            {new Date(nft.createdAt).toLocaleDateString('en-US', { 
                                month: 'short', 
                                day: 'numeric', 
                                year: 'numeric'
                            })}
                        </p>
                    </div>

                    {/* Right - Details */}
                    <div className="flex-1 p-4 overflow-y-auto" style={{ borderLeft: '1px solid rgba(255,255,255,0.06)' }}>
                        {isEditing ? (
                            // Edit Mode
                            <div className="space-y-5">
                                <div>
                                    <label style={{ 
                                        display: 'block', 
                                        fontSize: 12, 
                                        fontWeight: 600, 
                                        color: '#64748b', 
                                        marginBottom: 8, 
                                        textTransform: 'uppercase', 
                                        letterSpacing: '0.5px' 
                                    }}>
                                        NFT Name
                                    </label>
                                    <input
                                        type="text"
                                        value={nftName}
                                        onChange={(e) => setNftName(e.target.value)}
                                        style={{ 
                                            width: '100%', 
                                            background: '#1a1a24', 
                                            border: '1px solid rgba(255,255,255,0.08)', 
                                            borderRadius: 12, 
                                            padding: '12px 16px', 
                                            color: '#fff', 
                                            fontSize: 15, 
                                            outline: 'none'
                                        }}
                                        placeholder="Enter NFT Name"
                                    />
                                </div>

                                <div>
                                    <label style={{ 
                                        display: 'block', 
                                        fontSize: 12, 
                                        fontWeight: 600, 
                                        color: '#64748b', 
                                        marginBottom: 8, 
                                        textTransform: 'uppercase', 
                                        letterSpacing: '0.5px' 
                                    }}>
                                        Description
                                    </label>
                                    <textarea
                                        value={nftDescription}
                                        onChange={(e) => setNftDescription(e.target.value)}
                                        style={{ 
                                            width: '100%', 
                                            background: '#1a1a24', 
                                            border: '1px solid rgba(255,255,255,0.08)', 
                                            borderRadius: 12, 
                                            padding: '12px 16px', 
                                            color: '#fff', 
                                            fontSize: 15, 
                                            outline: 'none', 
                                            resize: 'none', 
                                            height: 120
                                        }}
                                        placeholder="Enter NFT Description"
                                    />
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-3">
                                        <label style={{ 
                                            fontSize: 12, 
                                            fontWeight: 600, 
                                            color: '#64748b', 
                                            textTransform: 'uppercase', 
                                            letterSpacing: '0.5px' 
                                        }}>
                                            Custom Traits
                                        </label>
                                        <button
                                            onClick={addTrait}
                                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors"
                                            style={{ 
                                                color: '#00f2ff', 
                                                background: 'rgba(0,242,255,0.08)', 
                                                border: '1px solid rgba(0,242,255,0.2)'
                                            }}
                                        >
                                            <Plus size={12} /> ADD TRAIT
                                        </button>
                                    </div>
                                    <div className="space-y-2">
                                        {nftTraits.map((trait, index) => (
                                            <div key={index} className="flex gap-2">
                                                <input
                                                    type="text"
                                                    value={trait.trait_type}
                                                    onChange={(e) => updateTrait(index, 'trait_type', e.target.value)}
                                                    style={{ 
                                                        flex: 1, 
                                                        background: '#1a1a24', 
                                                        border: '1px solid rgba(255,255,255,0.08)', 
                                                        borderRadius: 10, 
                                                        padding: '10px 14px', 
                                                        color: '#fff', 
                                                        fontSize: 14, 
                                                        outline: 'none'
                                                    }}
                                                    placeholder="e.g. Background"
                                                />
                                                <input
                                                    type="text"
                                                    value={trait.value}
                                                    onChange={(e) => updateTrait(index, 'value', e.target.value)}
                                                    style={{ 
                                                        flex: 1, 
                                                        background: '#1a1a24', 
                                                        border: '1px solid rgba(255,255,255,0.08)', 
                                                        borderRadius: 10, 
                                                        padding: '10px 14px', 
                                                        color: '#fff', 
                                                        fontSize: 14, 
                                                        outline: 'none'
                                                    }}
                                                    placeholder="e.g. Neon Purple"
                                                />
                                                <button
                                                    onClick={() => removeTrait(index)}
                                                    className="p-2.5 rounded-lg transition-colors"
                                                    style={{ 
                                                        color: '#64748b', 
                                                        background: '#1a1a24', 
                                                        border: '1px solid rgba(255,255,255,0.08)'
                                                    }}
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        ))}
                                        {nftTraits.length === 0 && (
                                            <div 
                                                className="text-center py-4 rounded-xl"
                                                style={{ 
                                                    border: '1px dashed rgba(255,255,255,0.1)', 
                                                    background: 'rgba(255,255,255,0.02)'
                                                }}
                                            >
                                                <span className="text-xs text-[#475569]">
                                                    No custom traits yet. Click 'Add Trait' to create one.
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            // View Mode
                            <div className="space-y-4">
                                {/* Name */}
                                <div>
                                    <h4 className="text-lg font-semibold text-white leading-tight">
                                        {nft.metadata?.name || 'Untitled NFT'}
                                    </h4>
                                </div>

                                {/* Description */}
                                {nft.metadata?.description && (
                                    <div>
                                        <p className="text-[13px] text-[#94a3b8] leading-relaxed">
                                            {nft.metadata.description}
                                        </p>
                                    </div>
                                )}

                                {/* Generation Prompt */}
                                <div 
                                    className="p-3 rounded-md"
                                    style={{ 
                                        background: 'rgba(255,255,255,0.02)', 
                                        border: '1px solid rgba(255,255,255,0.06)'
                                    }}
                                >
                                    <p className="text-[11px] text-[#64748b] mb-1">Generation Prompt</p>
                                    <p className="text-[13px] text-[#94a3b8] italic">
                                        "{nft.prompt}"
                                    </p>
                                </div>

                                {/* Traits */}
                                {nft.metadata?.attributes && nft.metadata.attributes.length > 0 && (
                                    <div>
                                        <p className="text-[11px] text-[#64748b] mb-2">Traits</p>
                                        <div className="grid grid-cols-2 gap-2">
                                            {nft.metadata.attributes.map((trait, index) => (
                                                <div 
                                                    key={index}
                                                    className="px-3 py-2 rounded-md"
                                                    style={{ 
                                                        background: 'rgba(255,255,255,0.03)', 
                                                        border: '1px solid rgba(255,255,255,0.06)'
                                                    }}
                                                >
                                                    <span className="block text-[11px] text-[#64748b] mb-0.5">
                                                        {trait.trait_type}
                                                    </span>
                                                    <span className="block text-[13px] font-medium text-white">
                                                        {trait.value}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Technical Details */}
                                <div className="pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
                                        <span className="text-[#64748b]">Model: <span className="text-white">{nft.modelId || 'Unknown'}</span></span>
                                        <span className="text-[#64748b]">ID: <span className="text-[#94a3b8] font-mono">{nft.id.slice(0, 8)}...</span></span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                {isEditing && (
                    <div 
                        className="flex justify-end gap-2 px-6 py-3"
                        style={{ 
                            borderTop: '1px solid rgba(255,255,255,0.06)', 
                            background: '#15151a' 
                        }}
                    >
                        <button
                            onClick={() => setIsEditing(false)}
                            className="px-4 py-2 text-sm font-medium rounded-lg transition-colors hover:bg-white/5"
                            style={{ 
                                color: '#94a3b8'
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={isSaving}
                            className="px-4 py-2 text-sm font-semibold rounded-lg transition-all disabled:opacity-50 hover:shadow-lg hover:shadow-cyan-500/20"
                            style={{ 
                                background: 'linear-gradient(135deg, #00f2ff 0%, #00c8ff 100%)',
                                color: '#000'
                            }}
                        >
                            {isSaving ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
