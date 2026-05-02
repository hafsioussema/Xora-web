'use client';

import { useState, useCallback, useMemo } from 'react';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Upload, Loader2, Tag, Coins, Database } from 'lucide-react';
import { toast } from 'sonner';
import { teachableApi, getAuthToken } from './services/teachableApi';
import type { TeachableClass, Modality, PublishDatasetPayload } from './types';
import styles from './teachable.module.css';

const CATEGORIES = [
    { value: 'animals', label: '🐾 Animals' },
    { value: 'objects', label: '📦 Objects' },
    { value: 'faces', label: '😊 Faces' },
    { value: 'gestures', label: '🤚 Gestures' },
    { value: 'speech', label: '🗣️ Speech' },
    { value: 'music', label: '🎵 Music' },
    { value: 'nature', label: '🌿 Nature' },
    { value: 'text', label: '📝 Text' },
    { value: 'medical', label: '🏥 Medical' },
    { value: 'other', label: '✨ Other' },
];

interface PublishDatasetModalProps {
    isOpen: boolean;
    onClose: () => void;
    classes: TeachableClass[];
    modality: Modality;
    projectName: string;
}

export default function PublishDatasetModal({
    isOpen,
    onClose,
    classes,
    modality,
    projectName,
}: PublishDatasetModalProps) {
    const [name, setName] = useState(projectName || 'My Dataset');
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState('other');
    const [tagsInput, setTagsInput] = useState('');
    const [price, setPrice] = useState(0);
    const [publishing, setPublishing] = useState(false);

    const totalSamples = classes.reduce((sum, c) => sum + c.count, 0);
    const classesWithData = classes.filter(c => c.count > 0);

    const handlePublish = async () => {
        if (!name.trim()) {
            toast.error('Please enter a dataset name.');
            return;
        }
        if (!description.trim()) {
            toast.error('Please enter a description.');
            return;
        }
        if (classesWithData.length === 0) {
            toast.error('You need at least one class with samples.');
            return;
        }

        const token = getAuthToken();
        if (!token) {
            toast.error('Please log in to publish datasets.');
            return;
        }

        setPublishing(true);
        try {
            const tags = tagsInput
                .split(',')
                .map(t => t.trim())
                .filter(t => t.length > 0);

            const payload: PublishDatasetPayload = {
                name: name.trim(),
                description: description.trim(),
                modality,
                category,
                tags,
                price,
                classes: classesWithData.map(c => ({
                    name: c.name,
                    sampleCount: c.count,
                    samples: c.samples, // data URLs
                    previewThumbnails: c.samples.slice(0, 4),
                })),
            };

            await teachableApi.publishDataset(payload, token);
            toast.success('Dataset published to the marketplace! 🎉');
            onClose();
        } catch (err: any) {
            toast.error('Failed to publish: ' + (err.message || 'Unknown error'));
        } finally {
            setPublishing(false);
        }
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{
                    position: 'fixed',
                    inset: 0,
                    zIndex: 1000,
                    background: 'rgba(0,0,0,0.7)',
                    backdropFilter: 'blur(8px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '2rem',
                }}
                onClick={onClose}
            >
                <motion.div
                    initial={{ opacity: 0, y: 30, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 30, scale: 0.95 }}
                    transition={{ duration: 0.25 }}
                    onClick={e => e.stopPropagation()}
                    style={{
                        background: '#0f172a',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '20px',
                        width: '100%',
                        maxWidth: '600px',
                        maxHeight: '85vh',
                        overflowY: 'auto',
                        position: 'relative',
                    }}
                >
                    {/* Close */}
                    <button
                        onClick={onClose}
                        style={{
                            position: 'absolute', top: 16, right: 16,
                            width: 36, height: 36, borderRadius: 10,
                            border: '1px solid rgba(255,255,255,0.1)',
                            background: 'rgba(255,255,255,0.05)',
                            color: '#94a3b8',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            cursor: 'pointer', zIndex: 10,
                        }}
                    >
                        <X size={18} />
                    </button>

                    {/* Header */}
                    <div style={{ padding: '2rem 2rem 1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                            <Upload size={22} style={{ color: '#8b5cf6' }} />
                            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fff', margin: 0 }}>
                                Publish to Marketplace
                            </h2>
                        </div>
                        <p style={{ fontSize: '0.82rem', color: '#64748b' }}>
                            Share your training data with the community. Others can use it to train their models.
                        </p>
                    </div>

                    {/* Form */}
                    <div style={{ padding: '0 2rem 1.5rem' }}>
                        {/* Preview */}
                        <div style={{
                            padding: '12px 16px',
                            background: 'rgba(139,92,246,0.08)',
                            border: '1px solid rgba(139,92,246,0.15)',
                            borderRadius: 12,
                            marginBottom: '1.25rem',
                            fontSize: '0.82rem',
                        }}>
                            <div style={{ display: 'flex', gap: 16 }}>
                                <div>
                                    <div style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: 600, marginBottom: 2 }}>MODALITY</div>
                                    <div style={{ color: '#c4b5fd', fontWeight: 700, textTransform: 'capitalize' }}>{modality}</div>
                                </div>
                                <div>
                                    <div style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: 600, marginBottom: 2 }}>CLASSES</div>
                                    <div style={{ color: '#c4b5fd', fontWeight: 700 }}>{classesWithData.length}</div>
                                </div>
                                <div>
                                    <div style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: 600, marginBottom: 2 }}>SAMPLES</div>
                                    <div style={{ color: '#c4b5fd', fontWeight: 700 }}>{totalSamples}</div>
                                </div>
                            </div>
                            <div style={{ marginTop: 8, fontSize: '0.72rem', color: '#64748b' }}>
                                Classes: {classesWithData.map(c => `${c.name} (${c.count})`).join(', ')}
                            </div>
                        </div>

                        {/* Name */}
                        <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#e2e8f0', display: 'block', marginBottom: 6 }}>
                            Dataset Name *
                        </label>
                        <input
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="e.g., Cat vs Dog Images"
                            style={{
                                width: '100%', padding: '10px 14px', borderRadius: 10,
                                background: 'rgba(255,255,255,0.04)',
                                border: '1px solid rgba(255,255,255,0.1)',
                                color: '#e2e8f0', fontSize: '0.85rem', outline: 'none',
                                marginBottom: '1rem', boxSizing: 'border-box',
                            }}
                        />

                        {/* Description */}
                        <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#e2e8f0', display: 'block', marginBottom: 6 }}>
                            Description *
                        </label>
                        <textarea
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            placeholder="Describe what this dataset contains, how it was collected, and what it can be used for..."
                            rows={3}
                            style={{
                                width: '100%', padding: '10px 14px', borderRadius: 10,
                                background: 'rgba(255,255,255,0.04)',
                                border: '1px solid rgba(255,255,255,0.1)',
                                color: '#e2e8f0', fontSize: '0.85rem', outline: 'none',
                                resize: 'vertical', marginBottom: '1rem', boxSizing: 'border-box',
                                fontFamily: 'inherit',
                            }}
                        />

                        {/* Category + Price Row */}
                        <div style={{ display: 'flex', gap: 12, marginBottom: '1rem' }}>
                            <div style={{ flex: 1 }}>
                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#e2e8f0', display: 'block', marginBottom: 6 }}>
                                    Category
                                </label>
                                <select
                                    value={category}
                                    onChange={e => setCategory(e.target.value)}
                                    style={{
                                        width: '100%', padding: '10px 12px', borderRadius: 10,
                                        background: 'rgba(255,255,255,0.04)',
                                        border: '1px solid rgba(255,255,255,0.1)',
                                        color: '#c4b5fd', fontSize: '0.82rem', cursor: 'pointer',
                                        outline: 'none',
                                    }}
                                >
                                    {CATEGORIES.map(c => (
                                        <option key={c.value} value={c.value} style={{ background: '#1e1b4b', color: '#e2e8f0' }}>
                                            {c.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div style={{ flex: 1 }}>
                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#e2e8f0', display: 'block', marginBottom: 6 }}>
                                    <Coins size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                                    Price (PCTT)
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    value={price}
                                    onChange={e => setPrice(Math.max(0, parseInt(e.target.value) || 0))}
                                    placeholder="0 = Free"
                                    style={{
                                        width: '100%', padding: '10px 14px', borderRadius: 10,
                                        background: 'rgba(255,255,255,0.04)',
                                        border: '1px solid rgba(255,255,255,0.1)',
                                        color: '#e2e8f0', fontSize: '0.85rem', outline: 'none',
                                        boxSizing: 'border-box',
                                    }}
                                />
                                <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: 4 }}>
                                    {price === 0 ? 'Free for everyone' : `You earn ${Math.round(price * 0.9)} ${TOKEN_SYMBOL} (10% platform fee)`}
                                </div>
                            </div>
                        </div>

                        {/* Tags */}
                        <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#e2e8f0', display: 'block', marginBottom: 6 }}>
                            <Tag size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                            Tags (comma-separated)
                        </label>
                        <input
                            value={tagsInput}
                            onChange={e => setTagsInput(e.target.value)}
                            placeholder="e.g., classification, beginner, webcam"
                            style={{
                                width: '100%', padding: '10px 14px', borderRadius: 10,
                                background: 'rgba(255,255,255,0.04)',
                                border: '1px solid rgba(255,255,255,0.1)',
                                color: '#e2e8f0', fontSize: '0.85rem', outline: 'none',
                                marginBottom: '1.5rem', boxSizing: 'border-box',
                            }}
                        />
                    </div>

                    {/* Actions */}
                    <div style={{
                        padding: '1.25rem 2rem',
                        borderTop: '1px solid rgba(255,255,255,0.06)',
                        display: 'flex',
                        gap: 12,
                    }}>
                        <button
                            onClick={onClose}
                            style={{
                                flex: 1, padding: '12px', borderRadius: 12,
                                border: '1px solid rgba(255,255,255,0.1)',
                                background: 'rgba(255,255,255,0.04)',
                                color: '#94a3b8', fontWeight: 600, fontSize: '0.85rem',
                                cursor: 'pointer',
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handlePublish}
                            disabled={publishing || !name.trim() || !description.trim() || classesWithData.length === 0}
                            style={{
                                flex: 2, padding: '12px', borderRadius: 12,
                                border: 'none',
                                background: publishing ? 'rgba(139,92,246,0.3)' : 'linear-gradient(135deg, #8b5cf6, #00f0ff)',
                                color: '#fff', fontWeight: 700, fontSize: '0.9rem',
                                cursor: publishing ? 'not-allowed' : 'pointer',
                                opacity: (!name.trim() || !description.trim() || classesWithData.length === 0) ? 0.5 : 1,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                                transition: 'all 0.2s',
                            }}
                        >
                            {publishing ? (
                                <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Publishing...</>
                            ) : (
                                <><Database size={18} /> Publish to Marketplace</>
                            )}
                        </button>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
}
