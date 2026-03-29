'use client';

import { motion } from 'framer-motion';
import type { ConfidenceCalibrationResponse, ConfidenceDriftResponse } from '@/services/tradingApi';
import styles from './trading.module.css';

interface DecisionConfidenceCalibrationCardProps {
    loading: boolean;
    error?: string;
    calibration: ConfidenceCalibrationResponse | null;
    drift: ConfidenceDriftResponse | null;
    onRefresh: () => void;
}

function pct(v: number): string {
    return `${(v * 100).toFixed(1)}%`;
}

export default function DecisionConfidenceCalibrationCard({
    loading,
    error,
    calibration,
    drift,
    onRefresh,
}: DecisionConfidenceCalibrationCardProps) {
    return (
        <motion.div className={styles.card} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Confidence Calibration & Drift</span>
                <button className={styles.refreshBtn} onClick={onRefresh} disabled={loading}>Refresh</button>
            </div>

            {loading && <div style={{ color: '#9ca3af', fontSize: '0.82rem' }}>Loading calibration metrics...</div>}
            {!loading && error && <div style={{ color: '#f59e0b', fontSize: '0.8rem' }}>{error}</div>}

            {!loading && calibration && (
                <div style={{ display: 'grid', gap: 10 }}>
                    <div className={styles.p0KpiGrid}>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{calibration.report.total_closed_signals}</span>
                            <span className={styles.metricLabel}>Closed Signals</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{pct(calibration.report.avg_confidence)}</span>
                            <span className={styles.metricLabel}>Avg Confidence</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{pct(calibration.report.observed_win_rate)}</span>
                            <span className={styles.metricLabel}>Observed Win Rate</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{pct(calibration.report.expected_calibration_error)}</span>
                            <span className={styles.metricLabel}>ECE</span>
                        </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                            <thead>
                                <tr style={{ color: '#9ca3af', textAlign: 'left' }}>
                                    <th style={{ padding: '6px 8px' }}>Range</th>
                                    <th style={{ padding: '6px 8px' }}>Closed</th>
                                    <th style={{ padding: '6px 8px' }}>Avg Conf.</th>
                                    <th style={{ padding: '6px 8px' }}>Observed WR</th>
                                    <th style={{ padding: '6px 8px' }}>Gap</th>
                                </tr>
                            </thead>
                            <tbody>
                                {calibration.report.bins.map((bin) => (
                                    <tr key={bin.confidence_range} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                                        <td style={{ padding: '8px' }}>{bin.confidence_range}</td>
                                        <td style={{ padding: '8px' }}>{bin.closed}</td>
                                        <td style={{ padding: '8px' }}>{pct(bin.avg_confidence)}</td>
                                        <td style={{ padding: '8px' }}>{pct(bin.observed_win_rate)}</td>
                                        <td style={{ padding: '8px', color: bin.calibration_gap > 0.08 ? '#ef4444' : '#22c55e' }}>
                                            {pct(bin.calibration_gap)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {!loading && drift && (
                <div style={{ marginTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 10 }}>
                    <div style={{ fontSize: '0.74rem', color: '#9ca3af', marginBottom: 6 }}>Drift Monitor</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                        <div style={{ fontSize: '0.74rem', color: '#e5e7eb' }}>Conf shift: {pct(drift.monitor.confidence_shift)}</div>
                        <div style={{ fontSize: '0.74rem', color: '#e5e7eb' }}>WR shift: {pct(drift.monitor.win_rate_shift)}</div>
                        <div style={{ fontSize: '0.74rem', color: '#e5e7eb' }}>ECE shift: {pct(drift.monitor.ece_shift)}</div>
                        <div style={{ fontSize: '0.74rem', color: drift.monitor.drift_detected ? '#f59e0b' : '#22c55e' }}>
                            Drift: {drift.monitor.drift_detected ? 'DETECTED' : 'STABLE'}
                        </div>
                    </div>
                </div>
            )}
        </motion.div>
    );
}
