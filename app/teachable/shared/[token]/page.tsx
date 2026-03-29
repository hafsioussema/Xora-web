'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Loader2, BrainCircuit, Image as ImageIcon, Mic, User, Eye, Lock } from 'lucide-react';
import AnimatedBackground from '@/app/components/AnimatedBackground';
import styles from '../../teachable.module.css';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3001') + '/api';

interface SharedProject {
    name: string;
    modality: string;
    classes: { id: string; name: string; sampleCount: number }[];
    hyperparameters: { epochs: number; learningRate: number; batchSize: number };
    isPublic: boolean;
    createdAt: string;
}

export default function SharedProjectPage() {
    const params = useParams();
    const token = params?.token as string;
    const [project, setProject] = useState<SharedProject | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!token) return;
        fetch(`${API_URL}/teachable/shared/${token}`)
            .then(res => {
                if (!res.ok) throw new Error('Project not found or not shared');
                return res.json();
            })
            .then(data => setProject(data))
            .catch(err => setError(err.message))
            .finally(() => setLoading(false));
    }, [token]);

    const modalityIcon = {
        image: <ImageIcon size={18} />,
        audio: <Mic size={18} />,
        pose: <User size={18} />,
    };

    if (loading) {
        return (
            <div className={styles.page}>
                <AnimatedBackground />
                <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    minHeight: '100vh', position: 'relative', zIndex: 10
                }}>
                    <Loader2 size={40} style={{ color: '#8b5cf6', animation: 'spin 1s linear infinite' }} />
                </div>
            </div>
        );
    }

    if (error || !project) {
        return (
            <div className={styles.page}>
                <AnimatedBackground />
                <div style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    minHeight: '100vh', position: 'relative', zIndex: 10, gap: '1rem'
                }}>
                    <Lock size={48} style={{ color: '#ef4444' }} />
                    <h2 style={{ color: '#e2e8f0', fontSize: '1.5rem', fontWeight: 700 }}>
                        Project Not Found
                    </h2>
                    <p style={{ color: '#94a3b8' }}>{error || 'This shared project does not exist or has been removed.'}</p>
                    <a href="/teachable" style={{
                        color: '#00f0ff', textDecoration: 'none', fontWeight: 600,
                        padding: '0.5rem 1.5rem', borderRadius: '10px',
                        border: '1px solid rgba(0, 240, 255, 0.3)',
                        transition: 'all 0.2s',
                    }}>
                        ← Back to Teachable Machine
                    </a>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.page}>
            <AnimatedBackground />
            <main className={styles.main}>
                <header className={styles.header}>
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                        <div style={{
                            display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                            background: 'rgba(139, 92, 246, 0.1)', border: '1px solid rgba(139, 92, 246, 0.2)',
                            padding: '0.35rem 0.8rem', borderRadius: '99px', fontSize: '0.75rem',
                            fontWeight: 600, color: '#c4b5fd', marginBottom: '1rem',
                        }}>
                            <Eye size={14} /> Shared Project
                        </div>
                        <h1 className={styles.title}>{project.name}</h1>
                        <p className={styles.subtitle}>
                            {(modalityIcon as any)[project.modality]} {project.modality.charAt(0).toUpperCase() + project.modality.slice(1)} Classification
                            · {project.classes.length} classes
                        </p>
                    </motion.div>
                </header>

                <div style={{
                    display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                    gap: '1.5rem', maxWidth: '800px', margin: '0 auto',
                }}>
                    {project.classes.map((c, i) => (
                        <motion.div
                            key={c.id}
                            className={styles.classBlock}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.1 }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                <div style={{
                                    width: 32, height: 32, borderRadius: '8px',
                                    background: `hsl(${260 + i * 40}, 60%, 35%)`,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    color: 'white', fontWeight: 700, fontSize: '0.8rem',
                                }}>
                                    {i + 1}
                                </div>
                                <div>
                                    <h3 style={{ fontWeight: 700, fontSize: '1.1rem', color: '#e2e8f0' }}>{c.name}</h3>
                                    <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{c.sampleCount} samples</span>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>

                {/* Hyperparameters */}
                <div style={{
                    maxWidth: '500px', margin: '2rem auto 0',
                    background: 'rgba(30, 41, 59, 0.5)', border: '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: '16px', padding: '1.5rem', backdropFilter: 'blur(10px)',
                }}>
                    <h3 style={{ fontWeight: 600, fontSize: '0.95rem', color: '#94a3b8', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <BrainCircuit size={16} /> Training Configuration
                    </h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
                        {[
                            { label: 'Epochs', value: project.hyperparameters.epochs },
                            { label: 'Learning Rate', value: project.hyperparameters.learningRate },
                            { label: 'Batch Size', value: project.hyperparameters.batchSize },
                        ].map(hp => (
                            <div key={hp.label} style={{
                                textAlign: 'center', padding: '0.5rem',
                                background: 'rgba(255, 255, 255, 0.03)',
                                borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.05)',
                            }}>
                                <div style={{ fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.05em' }}>{hp.label}</div>
                                <div style={{ fontSize: '1rem', fontWeight: 700, color: '#c4b5fd', marginTop: '2px' }}>{hp.value}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* CTA */}
                <div style={{ textAlign: 'center', marginTop: '2rem' }}>
                    <a href="/teachable" style={{
                        display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                        padding: '0.8rem 2rem', borderRadius: '12px',
                        background: 'linear-gradient(135deg, #8b5cf6, #ec4899)',
                        color: 'white', textDecoration: 'none', fontWeight: 700,
                        fontSize: '1rem', boxShadow: '0 4px 15px rgba(139,92,246,0.3)',
                        transition: 'transform 0.2s',
                    }}>
                        <BrainCircuit size={18} /> Build Your Own Model
                    </a>
                </div>
            </main>
        </div>
    );
}
