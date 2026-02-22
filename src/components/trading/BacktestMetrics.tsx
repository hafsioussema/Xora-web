'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Info } from 'lucide-react';
import styles from './trading.module.css';

interface MetricItem {
    label: string;
    value: string;
    positive: boolean;
}

interface BacktestMetricsProps {
    metrics: MetricItem[];
    advancedMetrics: MetricItem[];
    validationWarnings?: string[];
    activeTooltip: { label: string; x: number; y: number } | null;
    setActiveTooltip: (t: { label: string; x: number; y: number } | null) => void;
    METRIC_EXPLANATIONS: Record<string, string>;
}

export default function BacktestMetrics({
    metrics,
    advancedMetrics,
    validationWarnings,
    activeTooltip,
    setActiveTooltip,
    METRIC_EXPLANATIONS,
}: BacktestMetricsProps) {
    if (!metrics || metrics.length === 0) return null;

    return (
        <motion.div
            className={styles.card}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
        >
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Results</span>
            </div>
            <div className={styles.metricsGrid}>
                {metrics.map((m) => (
                    <div
                        key={m.label}
                        className={styles.metricCard}
                        style={{ position: 'relative', cursor: 'help' }}
                        onMouseEnter={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setActiveTooltip({ label: m.label, x: rect.left + rect.width / 2, y: rect.top });
                        }}
                        onMouseLeave={() => setActiveTooltip(null)}
                    >
                        <span className={`${styles.metricValue} ${m.positive ? styles.metricPositive : styles.metricNegative}`}>
                            {m.value}
                        </span>
                        <span className={styles.metricLabel} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            {m.label}
                            <Info size={10} style={{ opacity: 0.5 }} />
                        </span>
                    </div>
                ))}
            </div>

            {advancedMetrics.length > 0 && (
                <div style={{ marginTop: 12 }}>
                    <div style={{
                        fontSize: '0.75rem',
                        color: 'var(--semantic-neutral)',
                        marginBottom: 8,
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                        fontWeight: 700,
                    }}>
                        Advanced Metrics
                    </div>
                    <div className={styles.metricsGrid}>
                        {advancedMetrics.map((m) => (
                            <div
                                key={m.label}
                                className={styles.metricCard}
                                style={{ position: 'relative', cursor: 'help' }}
                                onMouseEnter={(e) => {
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    setActiveTooltip({ label: m.label, x: rect.left + rect.width / 2, y: rect.top });
                                }}
                                onMouseLeave={() => setActiveTooltip(null)}
                            >
                                <span className={`${styles.metricValue} ${m.positive ? styles.metricPositive : styles.metricNegative}`}>
                                    {m.value}
                                </span>
                                <span className={styles.metricLabel} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                    {m.label}
                                    <Info size={10} style={{ opacity: 0.5 }} />
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {validationWarnings && validationWarnings.length > 0 && (
                <div style={{
                    marginTop: 12,
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'rgba(245, 158, 11, 0.08)',
                    border: '1px solid rgba(245, 158, 11, 0.2)',
                    fontSize: '0.75rem',
                    color: '#fbbf24',
                    lineHeight: 1.6,
                }}>
                    <strong>⚠️ Validation Warnings</strong>
                    <div style={{ marginTop: 6 }}>
                        {validationWarnings.map((w: string, i: number) => (
                            <div key={i}>• {w}</div>
                        ))}
                    </div>
                </div>
            )}

            <AnimatePresence>
                {activeTooltip && (
                    <motion.div
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        style={{
                            position: 'fixed',
                            top: activeTooltip.y - 10,
                            left: activeTooltip.x,
                            transform: 'translate(-50%, -100%)',
                            marginBottom: 8, padding: '8px 12px',
                            background: '#1f2937', border: '1px solid rgba(255,255,255,0.1)',
                            borderRadius: 8, fontSize: 11, color: '#e5e7eb',
                            width: 200, textAlign: 'center', zIndex: 9999,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                            pointerEvents: 'none',
                        }}
                    >
                        {METRIC_EXPLANATIONS[activeTooltip.label]}
                        <div style={{
                            position: 'absolute', top: '100%', left: '50%', marginLeft: -5,
                            borderWidth: 5, borderStyle: 'solid',
                            borderColor: '#1f2937 transparent transparent transparent'
                        }} />
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}
