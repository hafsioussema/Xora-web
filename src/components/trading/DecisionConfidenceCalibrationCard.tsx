'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HelpCircle, BarChart3, Activity, TrendingUp, TrendingDown, ShieldCheck, AlertTriangle } from 'lucide-react';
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

function gapColor(gap: number): string {
    if (gap > 0.08) return '#ef4444';
    if (gap > 0.04) return '#f59e0b';
    return '#22c55e';
}

function HelpButton({ helpKey, activeHelp, setActiveHelp }: { helpKey: string, activeHelp: string, setActiveHelp: (k: string) => void }) {
    return (
        <button
            onClick={() => setActiveHelp(activeHelp === helpKey ? '' : helpKey)}
            style={{
                background: activeHelp === helpKey ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.04)',
                border: `1px solid ${activeHelp === helpKey ? 'rgba(99,102,241,0.4)' : 'rgba(255,255,255,0.1)'}`,
                borderRadius: 6,
                padding: '3px 6px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                color: activeHelp === helpKey ? '#818cf8' : '#9ca3af',
                fontSize: '0.7rem',
                transition: 'all 0.2s',
            }}
        >
            <HelpCircle size={12} />
            {activeHelp === helpKey ? 'Hide' : 'Help'}
        </button>
    );
}

const HELP_TEXTS: Record<string, string> = {
    kpi: 'These KPIs summarize how well the AI\'s confidence scores match reality. "Avg Confidence" is what the model predicts, "Observed Win Rate" is what actually happened. If they\'re close, the model is well-calibrated. ECE (Expected Calibration Error) measures the gap — lower is better.',
    table: 'This table breaks down confidence into ranges (bins). For each range, you can see how many signals closed, their average confidence, and the actual win rate. The "Gap" column shows the difference — a large gap (red) means the model is overconfident or underconfident in that range.',
    drift: 'Drift monitoring compares recent performance vs. historical. If confidence, win rate, or ECE have shifted significantly, drift is "DETECTED" (yellow warning). A stable state (green) means the model is performing consistently over time.',
};

function HelpPanel({ helpKey, activeHelp }: { helpKey: string, activeHelp: string }) {
    return (
        <AnimatePresence>
            {activeHelp === helpKey && (
                <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{
                        fontSize: '0.8rem',
                        color: '#d1d5db',
                        background: 'rgba(99, 102, 241, 0.06)',
                        border: '1px solid rgba(99, 102, 241, 0.2)',
                        borderRadius: 6,
                        padding: '10px 14px',
                        marginBottom: 12,
                        lineHeight: 1.5,
                    }}
                >
                    {HELP_TEXTS[helpKey]}
                </motion.div>
            )}
        </AnimatePresence>
    );
}

function SectionHeader({ title, icon, helpKey, activeHelp, setActiveHelp }: {
    title: string, icon: React.ReactNode, helpKey: string, activeHelp: string, setActiveHelp: (k: string) => void
}) {
    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#9ca3af', fontSize: '0.75rem', letterSpacing: '0.05em', fontWeight: 700 }}>
                {icon}
                {title.toUpperCase()}
            </div>
            <HelpButton helpKey={helpKey} activeHelp={activeHelp} setActiveHelp={setActiveHelp} />
        </div>
    );
}

export default function DecisionConfidenceCalibrationCard({
    loading,
    error,
    calibration,
    drift,
    onRefresh,
}: DecisionConfidenceCalibrationCardProps) {
    const [activeHelp, setActiveHelp] = useState('');

    return (
        <motion.div className={styles.card} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Confidence Calibration & Drift</span>
                <button className={styles.refreshBtn} onClick={onRefresh} disabled={loading}>Refresh</button>
            </div>

            {loading && <div style={{ color: '#9ca3af', fontSize: '0.82rem' }}>Loading calibration metrics...</div>}
            {!loading && error && <div style={{ color: '#f59e0b', fontSize: '0.8rem', padding: '12px', background: 'rgba(245, 158, 11, 0.1)', borderRadius: 8 }}>{error}</div>}

            {!loading && calibration && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {/* KPI Summary Section */}
                    <div style={{
                        background: 'rgba(255,255,255,0.02)',
                        border: '1px solid rgba(255,255,255,0.05)',
                        borderRadius: 8,
                        padding: 14
                    }}>
                        <SectionHeader title="Summary Metrics" icon={<BarChart3 size={14} />} helpKey="kpi" activeHelp={activeHelp} setActiveHelp={setActiveHelp} />
                        <HelpPanel helpKey="kpi" activeHelp={activeHelp} />

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                            <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '12px 10px', textAlign: 'center' }}>
                                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#e5e7eb' }}>{calibration.report.total_closed_signals}</div>
                                <div style={{ fontSize: '0.7rem', color: '#9ca3af', marginTop: 4 }}>Closed Signals</div>
                            </div>
                            <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '12px 10px', textAlign: 'center' }}>
                                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#93c5fd' }}>{pct(calibration.report.avg_confidence)}</div>
                                <div style={{ fontSize: '0.7rem', color: '#9ca3af', marginTop: 4 }}>Avg Confidence</div>
                            </div>
                            <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '12px 10px', textAlign: 'center' }}>
                                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#34d399' }}>{pct(calibration.report.observed_win_rate)}</div>
                                <div style={{ fontSize: '0.7rem', color: '#9ca3af', marginTop: 4 }}>Observed Win Rate</div>
                            </div>
                            <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '12px 10px', textAlign: 'center' }}>
                                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: gapColor(calibration.report.expected_calibration_error) }}>{pct(calibration.report.expected_calibration_error)}</div>
                                <div style={{ fontSize: '0.7rem', color: '#9ca3af', marginTop: 4 }}>ECE</div>
                            </div>
                        </div>
                    </div>

                    {/* Calibration Table Section */}
                    <div style={{
                        background: 'rgba(255,255,255,0.02)',
                        border: '1px solid rgba(255,255,255,0.05)',
                        borderRadius: 8,
                        padding: 14
                    }}>
                        <SectionHeader title="Calibration by Confidence Range" icon={<TrendingUp size={14} />} helpKey="table" activeHelp={activeHelp} setActiveHelp={setActiveHelp} />
                        <HelpPanel helpKey="table" activeHelp={activeHelp} />

                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                                <thead>
                                    <tr style={{ borderBottom: '2px solid rgba(255,255,255,0.08)' }}>
                                        <th style={{ padding: '8px 10px', color: '#9ca3af', textAlign: 'left', fontSize: '0.72rem', letterSpacing: '0.04em' }}>RANGE</th>
                                        <th style={{ padding: '8px 10px', color: '#9ca3af', textAlign: 'center', fontSize: '0.72rem' }}>CLOSED</th>
                                        <th style={{ padding: '8px 10px', color: '#9ca3af', textAlign: 'center', fontSize: '0.72rem' }}>AVG CONF.</th>
                                        <th style={{ padding: '8px 10px', color: '#9ca3af', textAlign: 'center', fontSize: '0.72rem' }}>WIN RATE</th>
                                        <th style={{ padding: '8px 10px', color: '#9ca3af', textAlign: 'center', fontSize: '0.72rem' }}>GAP</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {calibration.report.bins.filter(b => b.closed > 0).map((bin) => (
                                        <tr key={bin.confidence_range} style={{ borderTop: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s' }}>
                                            <td style={{ padding: '10px', color: '#e5e7eb', fontWeight: 600 }}>{bin.confidence_range}</td>
                                            <td style={{ padding: '10px', color: '#d1d5db', textAlign: 'center' }}>{bin.closed}</td>
                                            <td style={{ padding: '10px', color: '#93c5fd', textAlign: 'center' }}>{pct(bin.avg_confidence)}</td>
                                            <td style={{ padding: '10px', color: '#34d399', textAlign: 'center' }}>{pct(bin.observed_win_rate)}</td>
                                            <td style={{ padding: '10px', textAlign: 'center' }}>
                                                <span style={{
                                                    color: gapColor(bin.calibration_gap),
                                                    background: `${gapColor(bin.calibration_gap)}15`,
                                                    padding: '2px 8px',
                                                    borderRadius: 12,
                                                    fontWeight: 600,
                                                    fontSize: '0.78rem',
                                                }}>
                                                    {pct(bin.calibration_gap)}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Drift Monitor Section */}
            {!loading && drift && (
                <div style={{
                    marginTop: 16,
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid rgba(255,255,255,0.05)',
                    borderRadius: 8,
                    padding: 14
                }}>
                    <SectionHeader title="Drift Monitor" icon={<Activity size={14} />} helpKey="drift" activeHelp={activeHelp} setActiveHelp={setActiveHelp} />
                    <HelpPanel helpKey="drift" activeHelp={activeHelp} />

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '10px 12px' }}>
                            <TrendingUp size={16} color="#93c5fd" />
                            <div>
                                <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>Confidence Shift</div>
                                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#e5e7eb' }}>{pct(drift.monitor.confidence_shift)}</div>
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '10px 12px' }}>
                            <TrendingDown size={16} color="#34d399" />
                            <div>
                                <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>Win Rate Shift</div>
                                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#e5e7eb' }}>{pct(drift.monitor.win_rate_shift)}</div>
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '10px 12px' }}>
                            <BarChart3 size={16} color="#f59e0b" />
                            <div>
                                <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>ECE Shift</div>
                                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#e5e7eb' }}>{pct(drift.monitor.ece_shift)}</div>
                            </div>
                        </div>
                        <div style={{
                            display: 'flex', alignItems: 'center', gap: 10,
                            background: drift.monitor.drift_detected ? 'rgba(245, 158, 11, 0.08)' : 'rgba(34, 197, 94, 0.08)',
                            border: `1px solid ${drift.monitor.drift_detected ? 'rgba(245, 158, 11, 0.3)' : 'rgba(34, 197, 94, 0.3)'}`,
                            borderRadius: 8, padding: '10px 12px'
                        }}>
                            {drift.monitor.drift_detected
                                ? <AlertTriangle size={16} color="#f59e0b" />
                                : <ShieldCheck size={16} color="#22c55e" />
                            }
                            <div>
                                <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>Status</div>
                                <div style={{
                                    fontSize: '0.9rem', fontWeight: 700,
                                    color: drift.monitor.drift_detected ? '#f59e0b' : '#22c55e'
                                }}>
                                    {drift.monitor.drift_detected ? 'DRIFT DETECTED' : 'STABLE'}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </motion.div>
    );
}
