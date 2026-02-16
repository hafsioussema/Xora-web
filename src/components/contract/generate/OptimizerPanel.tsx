'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, ArrowRight, Check } from 'lucide-react';
import styles from './OptimizerPanel.module.css';
import { SecurityAuditResult } from '@/lib/api/integration';

interface Optimization {
    id: string;
    title: string;
    impact: 'High' | 'Medium' | 'Low';
    gasSaved: string;
    applied: boolean;
}

interface Props {
    securityAudit?: SecurityAuditResult | null;
}

export default function OptimizerPanel({ securityAudit }: Props) {
    const [optimizations, setOptimizations] = useState<Optimization[]>([]);

    useEffect(() => {
        if (securityAudit?.gasOptimizations) {
            // Map real optimizations or use mock if string array doesn't match structure (assuming string[] derived from api for now, let's map it simpler)
            // If gasOptimizations is just strings, we map them to objects. 
            // NOTE: The previous type in integration.ts was string[].

            const realOpts: Optimization[] = securityAudit.gasOptimizations.map((opt, i) => ({
                id: `opt-${i}`,
                title: opt || 'Gas optimization found',
                impact: 'Medium', // Defaulting since simple string doesn't have impact
                gasSaved: 'Unknown',
                applied: false
            }));
            setOptimizations(realOpts);
        }
    }, [securityAudit]);

    const applyOpt = (id: string) => {
        setOptimizations(prev => prev.map(o => o.id === id ? { ...o, applied: true } : o));
    };

    if (!securityAudit || optimizations.length === 0) {
        return (
            <div className={styles.container}>
                <div className={styles.header}>
                    <Zap size={14} className={styles.headerIcon} />
                    <span>AI Optimizer</span>
                </div>
                <div className={styles.empty}>No optimizations available yet.</div>
            </div>
        );
    }

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <Zap size={14} className={styles.headerIcon} />
                <span>AI Optimizer</span>
                <span className={styles.badge}>{optimizations.length} suggestions</span>
            </div>

            <div className={styles.list}>
                <AnimatePresence>
                    {optimizations.map((opt) => (
                        <motion.div
                            key={opt.id}
                            className={`${styles.item} ${opt.applied ? styles.applied : ''}`}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            layout
                        >
                            <div className={styles.itemHeader}>
                                <span className={styles.title}>{opt.title}</span>
                                <span className={`${styles.tag} ${styles[opt.impact.toLowerCase()]}`}>{opt.impact}</span>
                            </div>

                            <div className={styles.itemFooter}>
                                <span className={styles.gas}>-{opt.gasSaved} gas</span>
                                {opt.applied ? (
                                    <span className={styles.appliedLabel}>
                                        <Check size={12} /> Applied
                                    </span>
                                ) : (
                                    <button className={styles.applyBtn} onClick={() => applyOpt(opt.id)}>
                                        Apply <ArrowRight size={10} />
                                    </button>
                                )}
                            </div>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </div>
    );
}
