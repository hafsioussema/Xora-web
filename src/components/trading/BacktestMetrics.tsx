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
    confidenceReliability?: Array<{
        confidence_range: string;
        trades: number;
        win_rate: number;
        avg_pnl_pct: number;
        avg_confidence: number;
        calibration_gap: number;
    }>;
    activeTooltip: { label: string; x: number; y: number } | null;
    setActiveTooltip: (t: { label: string; x: number; y: number } | null) => void;
    METRIC_EXPLANATIONS: Record<string, string>;
}

export default function BacktestMetrics({
    metrics,
    advancedMetrics,
    validationWarnings,
    confidenceReliability = [],
    activeTooltip,
    setActiveTooltip,
    METRIC_EXPLANATIONS,
}: BacktestMetricsProps) {
    if (!metrics || metrics.length === 0) return null;

    const all = [...metrics, ...advancedMetrics];
    const byLabel = (label: string, fallback: string = '—') => all.find(m => m.label === label)?.value || fallback;

    const profitability = [
        { label: 'Total Return', value: byLabel('Total Return') },
        { label: 'Net Profit', value: byLabel('Net Profit') },
        { label: 'Win Rate', value: byLabel('Win Rate') },
        { label: 'Profit Factor', value: byLabel('Profit Factor') },
    ];

    const risk = [
        { label: 'Max Drawdown', value: byLabel('Max Drawdown') },
        { label: 'Sharpe Ratio', value: byLabel('Sharpe Ratio') },
        { label: 'Sortino Ratio', value: byLabel('Sortino Ratio') },
        { label: 'Annualized Return', value: byLabel('Annualized Return') },
    ];

    const totalBins = confidenceReliability.length;
    const totalBinTrades = confidenceReliability.reduce((sum, row) => sum + (row.trades || 0), 0);
    const avgAbsGap = totalBins > 0
        ? confidenceReliability.reduce((sum, row) => sum + Math.abs(row.calibration_gap || 0), 0) / totalBins
        : 0;

    const reliability = [
        { label: 'Total Trades', value: byLabel('Total Trades') },
        { label: 'Expectancy', value: byLabel('Expectancy') },
        { label: 'Confidence Bins', value: String(totalBins) },
        { label: 'Avg Calibration Gap', value: `${(avgAbsGap * 100).toFixed(1)}%` },
    ];

    const renderGroup = (title: string, items: Array<{ label: string; value: string }>) => (
        <div style={{
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid rgba(255, 255, 255, 0.06)',
            borderRadius: 10,
            padding: 12,
        }}>
            <div style={{
                fontSize: '0.72rem',
                color: 'var(--semantic-neutral)',
                marginBottom: 8,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                fontWeight: 700,
            }}>
                {title}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {items.map((m) => (
                    <div
                        key={m.label}
                        className={styles.metricCard}
                        style={{ padding: '12px 10px', minHeight: 70 }}
                        onMouseEnter={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setActiveTooltip({ label: m.label, x: rect.left + rect.width / 2, y: rect.top });
                        }}
                        onMouseLeave={() => setActiveTooltip(null)}
                    >
                        <span className={styles.metricValue} style={{ fontSize: '1.05rem' }}>{m.value}</span>
                        <span className={styles.metricLabel} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            {m.label}
                            <Info size={10} style={{ opacity: 0.5 }} />
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );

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
            <div style={{ display: 'grid', gap: 12 }}>
                {renderGroup('Profitability', profitability)}
                {renderGroup('Risk', risk)}
                {renderGroup('Reliability', reliability)}
            </div>

            {totalBins > 0 && (
                <div style={{ marginTop: 8, fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                    Reliability summary uses {totalBins} confidence bins across {totalBinTrades} executed trades.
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
