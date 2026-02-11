'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, ArrowRight, Check } from 'lucide-react';
import styles from './OptimizerPanel.module.css';

interface Optimization {
    id: string;
    title: string;
    impact: 'High' | 'Medium' | 'Low';
    gasSaved: string;
    applied: boolean;
}

export default function OptimizerPanel() {
    const [optimizations, setOptimizations] = useState<Optimization[]>([
        { id: '1', title: 'Pack storage variables', impact: 'High', gasSaved: '~15k', applied: false },
        { id: '2', title: 'Use custom errors instead of strings', impact: 'Medium', gasSaved: '~8k', applied: false },
        { id: '3', title: 'Optimize loop increment (unchecked)', impact: 'Low', gasSaved: '~2k', applied: false },
    ]);

    const applyOpt = (id: string) => {
        setOptimizations(prev => prev.map(o => o.id === id ? { ...o, applied: true } : o));
    };

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <Zap size={14} className={styles.headerIcon} />
                <span>AI Optimizer</span>
                <span className={styles.badge}>3 suggestions</span>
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
