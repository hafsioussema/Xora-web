'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Layout, Sparkles, Image, Pencil, X, ArrowRight
} from 'lucide-react';
import styles from '../../workflows.module.css';

interface CreationModeModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function CreationModeModal({ isOpen, onClose }: CreationModeModalProps) {
    const router = useRouter();
    const [selectedMode, setSelectedMode] = useState<string | null>(null);

    const creationModes = [
        {
            id: 'templates',
            title: 'Templates',
            description: 'Choose from pre-built workflow templates for quick setup.',
            icon: Layout,
            color: 'var(--neon-cyan)',
            bgColor: 'rgba(0, 240, 255, 0.1)',
            route: '/dashboard/workflows/new'
        },
        {
            id: 'ai',
            title: 'AI Generation',
            description: 'Let AI generate a workflow based on your description.',
            icon: Sparkles,
            color: '#bb86fc',
            bgColor: 'rgba(187, 134, 252, 0.1)',
            route: '/dashboard/workflows/ai'
        },
        {
            id: 'screenshot-sketch',
            title: 'Screenshot/Sketch',
            description: 'Upload or draw a workflow diagram to generate n8n workflows.',
            icon: Image,
            color: '#ff6b9d',
            bgColor: 'rgba(255, 107, 157, 0.1)',
            route: '/dashboard/workflows/screenshot-sketch'
        },
        {
            id: 'manual',
            title: 'Manual',
            description: 'Manually create and configure your workflow from scratch.',
            icon: Pencil,
            color: '#ffb74d',
            bgColor: 'rgba(255, 183, 77, 0.1)',
            route: '/dashboard/workflows/new?mode=manual'
        }
    ];

    const handleModeSelect = (mode: typeof creationModes[0]) => {
        setSelectedMode(mode.id);
        // Small delay for visual feedback
        setTimeout(() => {
            router.push(mode.route);
            onClose();
        }, 200);
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        style={{
                            position: 'fixed',
                            inset: 0,
                            background: 'rgba(0, 0, 0, 0.6)',
                            backdropFilter: 'blur(4px)',
                            zIndex: 50,
                        }}
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ duration: 0.3 }}
                        style={{
                            position: 'fixed',
                            top: '50%',
                            left: '50%',
                            transform: 'translate(-50%, -50%)',
                            width: 'min(90vw, 900px)',
                            maxHeight: '90vh',
                            background: 'var(--bg-card)',
                            border: '1px solid var(--border)',
                            borderRadius: '16px',
                            boxShadow: '0 25px 50px rgba(0, 0, 0, 0.4)',
                            zIndex: 51,
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden'
                        }}
                    >
                        {/* Header */}
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '24px 32px',
                            borderBottom: '1px solid var(--border)',
                            background: 'var(--bg-subtle)'
                        }}>
                            <div>
                                <h2 style={{
                                    fontSize: '1.5rem',
                                    fontWeight: 700,
                                    color: 'var(--text)',
                                    margin: '0 0 4px 0'
                                }}>
                                    Create New Workflow
                                </h2>
                                <p style={{
                                    fontSize: '0.9rem',
                                    color: 'var(--text-secondary)',
                                    margin: 0
                                }}>
                                    Choose how you'd like to create your workflow
                                </p>
                            </div>
                            <button
                                onClick={onClose}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    color: 'var(--text-secondary)',
                                    cursor: 'pointer',
                                    padding: '8px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    borderRadius: '8px',
                                    transition: 'all 0.2s',
                                    marginLeft: '16px'
                                }}
                                onMouseEnter={(e) => {
                                    (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-subtle)';
                                    (e.currentTarget as HTMLButtonElement).style.color = 'var(--text)';
                                }}
                                onMouseLeave={(e) => {
                                    (e.currentTarget as HTMLButtonElement).style.background = 'none';
                                    (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-secondary)';
                                }}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Content */}
                        <div style={{
                            padding: '32px',
                            overflowY: 'auto',
                            flex: 1
                        }}>
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                                gap: '20px',
                                width: '100%'
                            }}>
                                {creationModes.map((mode) => {
                                    const Icon = mode.icon;
                                    const isSelected = selectedMode === mode.id;

                                    return (
                                        <motion.button
                                            key={mode.id}
                                            onClick={() => handleModeSelect(mode)}
                                            whileHover={{ y: -4 }}
                                            whileTap={{ scale: 0.98 }}
                                            style={{
                                                padding: '24px 20px',
                                                border: isSelected ? `2px solid ${mode.color}` : '1px solid var(--border)',
                                                borderRadius: '12px',
                                                background: isSelected ? mode.bgColor : 'var(--bg-subtle)',
                                                cursor: 'pointer',
                                                transition: 'all 0.3s',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                alignItems: 'center',
                                                gap: '12px',
                                                textAlign: 'center',
                                                position: 'relative',
                                                overflow: 'hidden'
                                            }}
                                            onMouseEnter={(e) => {
                                                if (!isSelected) {
                                                    (e.currentTarget as HTMLButtonElement).style.borderColor = mode.color;
                                                    (e.currentTarget as HTMLButtonElement).style.background = mode.bgColor;
                                                }
                                            }}
                                            onMouseLeave={(e) => {
                                                if (!isSelected) {
                                                    (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border)';
                                                    (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-subtle)';
                                                }
                                            }}
                                        >
                                            {/* Icon */}
                                            <div style={{
                                                width: '48px',
                                                height: '48px',
                                                borderRadius: '12px',
                                                background: mode.bgColor,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: mode.color,
                                                transition: 'all 0.3s'
                                            }}>
                                                <Icon size={24} />
                                            </div>

                                            {/* Text */}
                                            <div style={{
                                                width: '100%'
                                            }}>
                                                <h3 style={{
                                                    fontSize: '1rem',
                                                    fontWeight: 600,
                                                    color: 'var(--text)',
                                                    margin: '0 0 4px 0'
                                                }}>
                                                    {mode.title}
                                                </h3>
                                                <p style={{
                                                    fontSize: '0.8rem',
                                                    color: 'var(--text-secondary)',
                                                    margin: 0,
                                                    lineHeight: 1.4
                                                }}>
                                                    {mode.description}
                                                </p>
                                            </div>

                                            {/* Arrow indicator */}
                                            <div style={{
                                                opacity: isSelected ? 1 : 0,
                                                transition: 'opacity 0.3s',
                                                marginTop: '8px'
                                            }}>
                                                <ArrowRight size={16} color={mode.color} />
                                            </div>
                                        </motion.button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Footer */}
                        <div style={{
                            padding: '16px 32px',
                            borderTop: '1px solid var(--border)',
                            background: 'var(--bg-subtle)',
                            textAlign: 'center'
                        }}>
                            <p style={{
                                fontSize: '0.8rem',
                                color: 'var(--text-tertiary)',
                                margin: 0
                            }}>
                                You can switch modes anytime from your workflow dashboard
                            </p>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
