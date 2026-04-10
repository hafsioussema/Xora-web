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

                    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 16 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 8px rgba(34,197,94,0.6)' }} />
                                <span style={{ color: '#e5e7eb', fontSize: '0.9rem', fontWeight: 600 }}>Top Performing Patterns</span>
                            </div>
                            
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                {(dashboard.worked_patterns || []).slice(0, 2).map((item) => (
                                    <div key={`w-${item.pattern}`} style={{ 
                                        background: 'linear-gradient(145deg, rgba(34,197,94,0.08) 0%, rgba(255,255,255,0.02) 100%)', 
                                        border: '1px solid rgba(34,197,94,0.15)', 
                                        borderRadius: '8px', 
                                        padding: '12px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '10px'
                                    }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                            <span style={{ color: '#e5e7eb', fontSize: '0.85rem', fontWeight: 600, lineHeight: 1.3 }}>{item.pattern}</span>
                                            <span style={{ background: 'rgba(255,255,255,0.1)', color: '#d1d5db', padding: '2px 8px', borderRadius: '12px', fontSize: '0.7rem', fontWeight: 500, whiteSpace: 'nowrap', marginLeft: 8 }}>
                                                {item.occurrences} Trades
                                            </span>
                                        </div>
                                        
                                        <div style={{ display: 'flex', gap: '20px' }}>
                                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                <span style={{ fontSize: '0.65rem', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Win Rate</span>
                                                <span style={{ fontSize: '1.1rem', color: '#22c55e', fontWeight: 700 }}>{pct(item.win_rate_closed)}</span>
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                <span style={{ fontSize: '0.65rem', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Avg Conf</span>
                                                <span style={{ fontSize: '1.1rem', color: '#e5e7eb', fontWeight: 700 }}>{pct(item.avg_confidence)}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {(!dashboard.worked_patterns || dashboard.worked_patterns.length === 0) && (
                                    <div style={{ color: '#9ca3af', fontSize: '0.8rem', padding: '12px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px dashed rgba(255,255,255,0.1)' }}>
                                        No recurring winning patterns found.
                                    </div>
                                )}
                            </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444', boxShadow: '0 0 8px rgba(239,68,68,0.6)' }} />
                                <span style={{ color: '#e5e7eb', fontSize: '0.9rem', fontWeight: 600 }}>Underperforming Patterns</span>
                            </div>
                            
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                {(dashboard.failed_patterns || []).slice(0, 2).map((item) => (
                                    <div key={`f-${item.pattern}`} style={{ 
                                        background: 'linear-gradient(145deg, rgba(239,68,68,0.08) 0%, rgba(255,255,255,0.02) 100%)', 
                                        border: '1px solid rgba(239,68,68,0.15)', 
                                        borderRadius: '8px', 
                                        padding: '12px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '10px'
                                    }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                            <span style={{ color: '#e5e7eb', fontSize: '0.85rem', fontWeight: 600, lineHeight: 1.3 }}>{item.pattern}</span>
                                            <span style={{ background: 'rgba(255,255,255,0.1)', color: '#d1d5db', padding: '2px 8px', borderRadius: '12px', fontSize: '0.7rem', fontWeight: 500, whiteSpace: 'nowrap', marginLeft: 8 }}>
                                                {item.occurrences} Trades
                                            </span>
                                        </div>
                                        
                                        <div style={{ display: 'flex', gap: '20px' }}>
                                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                <span style={{ fontSize: '0.65rem', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Win Rate</span>
                                                <span style={{ fontSize: '1.1rem', color: '#ef4444', fontWeight: 700 }}>{pct(item.win_rate_closed)}</span>
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                <span style={{ fontSize: '0.65rem', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Avg Conf</span>
                                                <span style={{ fontSize: '1.1rem', color: '#e5e7eb', fontWeight: 700 }}>{pct(item.avg_confidence)}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {(!dashboard.failed_patterns || dashboard.failed_patterns.length === 0) && (
                                    <div style={{ color: '#9ca3af', fontSize: '0.8rem', padding: '12px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px dashed rgba(255,255,255,0.1)' }}>
                                        No recurring losing patterns found.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                </>
            )}
        </motion.div>
    );
}
