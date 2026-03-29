'use client';

import { motion } from 'framer-motion';
import type { SignalQualityReportResponse } from '@/services/tradingApi';
import styles from './trading.module.css';

interface SignalQualityReportCardProps {
    report: SignalQualityReportResponse['report'] | null;
    loading: boolean;
    error?: string;
}

function pct(v: number): string {
    return `${(v * 100).toFixed(1)}%`;
}

export default function SignalQualityReportCard({ report, loading, error }: SignalQualityReportCardProps) {
    return (
        <motion.div
            className={styles.card}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
        >
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Signal Quality Report</span>
                <span className={styles.p0KpiSource}>P1 Feedback Loop</span>
            </div>

            {loading && (
                <div style={{ color: '#9ca3af', fontSize: '0.82rem' }}>Loading signal quality metrics...</div>
            )}

            {!loading && error && (
                <div style={{ color: '#f59e0b', fontSize: '0.8rem' }}>{error}</div>
            )}

            {!loading && !error && report && (
                <>
                    <div className={styles.p0KpiGrid} style={{ marginBottom: 10 }}>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{report.total_signals}</span>
                            <span className={styles.metricLabel}>Total Signals</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{report.closed_signals}</span>
                            <span className={styles.metricLabel}>Closed Signals</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{report.wins}</span>
                            <span className={styles.metricLabel}>Wins</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{pct(report.win_rate_closed)}</span>
                            <span className={styles.metricLabel}>Win Rate (Closed)</span>
                        </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                            <thead>
                                <tr style={{ color: '#9ca3af', textAlign: 'left' }}>
                                    <th style={{ padding: '6px 8px' }}>Type</th>
                                    <th style={{ padding: '6px 8px' }}>Total</th>
                                    <th style={{ padding: '6px 8px' }}>Wins</th>
                                    <th style={{ padding: '6px 8px' }}>Losses</th>
                                    <th style={{ padding: '6px 8px' }}>Win Rate</th>
                                    <th style={{ padding: '6px 8px' }}>Avg Conf.</th>
                                </tr>
                            </thead>
                            <tbody>
                                {report.buckets.map((bucket) => (
                                    <tr key={bucket.signal_type} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                                        <td style={{ padding: '8px' }}>{bucket.signal_type.toUpperCase()}</td>
                                        <td style={{ padding: '8px' }}>{bucket.total}</td>
                                        <td style={{ padding: '8px', color: '#22c55e' }}>{bucket.wins}</td>
                                        <td style={{ padding: '8px', color: '#ef4444' }}>{bucket.losses}</td>
                                        <td style={{ padding: '8px' }}>{pct(bucket.win_rate_closed)}</td>
                                        <td style={{ padding: '8px' }}>{pct(bucket.avg_confidence)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </motion.div>
    );
}
