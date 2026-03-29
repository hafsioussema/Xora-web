'use client';

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import type { AdaptiveDecisionWeights, WhatWorkedFailedResponse } from '@/services/tradingApi';
import styles from './trading.module.css';

interface DecisionWhatWorkedFailedCardProps {
    loading: boolean;
    error?: string;
    days: number;
    onChangeDays: (days: number) => void;
    onRefresh: () => void;
    onRecalibrate: () => void;
    dashboard: WhatWorkedFailedResponse | null;
    adaptiveWeights: AdaptiveDecisionWeights | null;
    recalibrating: boolean;
}

function pct(v: number): string {
    return `${(v * 100).toFixed(1)}%`;
}

export default function DecisionWhatWorkedFailedCard({
    loading,
    error,
    days,
    onChangeDays,
    onRefresh,
    onRecalibrate,
    dashboard,
    adaptiveWeights,
    recalibrating,
}: DecisionWhatWorkedFailedCardProps) {
    const periodLabel = useMemo(() => {
        if (!dashboard?.period) return `${days}d`;
        const from = new Date(dashboard.period.from).toLocaleDateString();
        const to = new Date(dashboard.period.to).toLocaleDateString();
        return `${from} -> ${to}`;
    }, [dashboard, days]);

    return (
        <motion.div className={styles.card} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>What Worked / Failed</span>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <select
                        className={styles.formInput}
                        value={String(days)}
                        onChange={(e) => onChangeDays(Number(e.target.value))}
                        style={{ width: 90, height: 32 }}
                    >
                        <option value="7">7d</option>
                        <option value="14">14d</option>
                        <option value="30">30d</option>
                        <option value="60">60d</option>
                        <option value="90">90d</option>
                    </select>
                    <button className={styles.refreshBtn} onClick={onRefresh} disabled={loading}>
                        Refresh
                    </button>
                    <button className={styles.refreshBtn} onClick={onRecalibrate} disabled={recalibrating}>
                        {recalibrating ? 'Recalibrating...' : 'Recalibrate Weights'}
                    </button>
                </div>
            </div>

            {error && <div style={{ color: '#f59e0b', fontSize: '0.8rem', marginBottom: 8 }}>{error}</div>}
            {loading && <div style={{ color: '#9ca3af', fontSize: '0.82rem' }}>Loading worked/failed patterns...</div>}

            {!loading && dashboard && (
                <>
                    <div style={{ fontSize: '0.72rem', color: '#9ca3af', marginBottom: 8 }}>
                        Period: {periodLabel}
                    </div>

                    <div className={styles.p0KpiGrid} style={{ marginBottom: 12 }}>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{dashboard.summary.total_closed_signals}</span>
                            <span className={styles.metricLabel}>Closed Signals</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{dashboard.summary.wins}</span>
                            <span className={styles.metricLabel}>Wins</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{dashboard.summary.losses}</span>
                            <span className={styles.metricLabel}>Losses</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{pct(dashboard.summary.win_rate_closed)}</span>
                            <span className={styles.metricLabel}>Closed Win Rate</span>
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div style={{ border: '1px solid rgba(34,197,94,0.22)', borderRadius: 8, padding: 8 }}>
                            <div style={{ color: '#22c55e', fontSize: '0.76rem', fontWeight: 700, marginBottom: 6 }}>
                                Patterns That Worked
                            </div>
                            {(dashboard.worked_patterns || []).slice(0, 8).map((item) => (
                                <div key={`w-${item.pattern}`} style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '6px 0' }}>
                                    <div style={{ color: '#e5e7eb', fontSize: '0.74rem', fontWeight: 600 }}>{item.pattern}</div>
                                    <div style={{ color: '#9ca3af', fontSize: '0.7rem' }}>
                                        n={item.occurrences} | WR {pct(item.win_rate_closed)} | Avg conf {pct(item.avg_confidence)}
                                    </div>
                                </div>
                            ))}
                            {(!dashboard.worked_patterns || dashboard.worked_patterns.length === 0) && (
                                <div style={{ color: '#9ca3af', fontSize: '0.76rem' }}>No recurring winning patterns found.</div>
                            )}
                        </div>

                        <div style={{ border: '1px solid rgba(239,68,68,0.22)', borderRadius: 8, padding: 8 }}>
                            <div style={{ color: '#ef4444', fontSize: '0.76rem', fontWeight: 700, marginBottom: 6 }}>
                                Patterns That Failed
                            </div>
                            {(dashboard.failed_patterns || []).slice(0, 8).map((item) => (
                                <div key={`f-${item.pattern}`} style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '6px 0' }}>
                                    <div style={{ color: '#e5e7eb', fontSize: '0.74rem', fontWeight: 600 }}>{item.pattern}</div>
                                    <div style={{ color: '#9ca3af', fontSize: '0.7rem' }}>
                                        n={item.occurrences} | WR {pct(item.win_rate_closed)} | Avg conf {pct(item.avg_confidence)}
                                    </div>
                                </div>
                            ))}
                            {(!dashboard.failed_patterns || dashboard.failed_patterns.length === 0) && (
                                <div style={{ color: '#9ca3af', fontSize: '0.76rem' }}>No recurring losing patterns found.</div>
                            )}
                        </div>
                    </div>

                    <div style={{ marginTop: 12, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 10 }}>
                        <div style={{ fontSize: '0.74rem', color: '#9ca3af', marginBottom: 5 }}>Adaptive Heuristic Weights</div>
                        {adaptiveWeights ? (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                                <div style={{ fontSize: '0.74rem', color: '#e5e7eb' }}>
                                    Pred: {adaptiveWeights.prediction_weight.toFixed(2)}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: '#e5e7eb' }}>
                                    Risk: {adaptiveWeights.risk_weight.toFixed(2)}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: '#e5e7eb' }}>
                                    Threshold: {adaptiveWeights.buy_sell_confidence_threshold.toFixed(2)}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: '#93c5fd' }}>
                                    Size x{adaptiveWeights.position_size_multiplier.toFixed(2)}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: '#93c5fd' }}>
                                    Buy x{adaptiveWeights.per_action_multiplier.buy.toFixed(2)}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: '#93c5fd' }}>
                                    Sell x{adaptiveWeights.per_action_multiplier.sell.toFixed(2)}
                                </div>
                            </div>
                        ) : (
                            <div style={{ color: '#9ca3af', fontSize: '0.72rem' }}>No adaptive profile yet.</div>
                        )}
                    </div>
                </>
            )}
        </motion.div>
    );
}
