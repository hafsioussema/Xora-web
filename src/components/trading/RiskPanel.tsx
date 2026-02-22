'use client';

import { ShieldCheck, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import styles from './trading.module.css';

interface RiskPanelProps {
    riskScore: number;
    riskLevel: string;
    positionSizing: Record<string, unknown> | null;
    stopLoss: Record<string, unknown> | null;
    drawdown: Record<string, unknown> | null;
    loading: boolean;
}

export default function RiskPanel({
    riskScore,
    riskLevel,
    positionSizing,
    stopLoss,
    drawdown,
    loading,
}: RiskPanelProps) {
    const hasData = riskScore > 0 || (riskLevel && riskLevel !== 'medium');

    const levelClass =
        riskLevel === 'low' ? styles.riskLow :
            riskLevel === 'high' || riskLevel === 'critical' ? styles.riskHigh :
                styles.riskMedium;

    const barColor =
        riskLevel === 'low' ? '#00ff87' :
            riskLevel === 'high' || riskLevel === 'critical' ? '#ff006e' :
                '#ff9500';

    const formatValue = (val: unknown, fallback: string = '—') => {
        const num = Number(val);
        return isNaN(num) || num === 0 ? fallback : num;
    };

    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Risk Analysis</span>
                <div className={styles.cardIcon} style={{ background: 'rgba(0, 255, 135, 0.08)', color: '#00ff87' }}>
                    <ShieldCheck size={16} />
                </div>
            </div>

            {loading ? (
                <div className={styles.loadingPulse}>Calculating risk…</div>
            ) : !hasData ? (
                /* ── No data state ── */
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    style={{ textAlign: 'center', padding: '20px 0' }}
                >
                    <div style={{
                        width: 48, height: 48, borderRadius: 12,
                        background: 'rgba(0, 255, 135, 0.06)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        margin: '0 auto 12px',
                    }}>
                        <AlertCircle size={22} style={{ color: '#00ff87' }} />
                    </div>
                    <div style={{ color: '#9ca3af', fontSize: 13, lineHeight: 1.5 }}>
                        Risk assessment not available yet.
                    </div>
                    <div style={{ color: '#6b7280', fontSize: 11, marginTop: 6 }}>
                        Requires recent price and volatility data to calculate.
                    </div>
                </motion.div>
            ) : (
                <div className={styles.riskContent}>
                    {/* Risk Score Bar */}
                    <div>
                        <div className={styles.riskRow}>
                            <span className={styles.riskLabel}>Composite Risk</span>
                            <span className={`${styles.riskLevelBadge} ${levelClass}`}>
                                {riskLevel.toUpperCase()}
                            </span>
                        </div>
                        <div className={styles.riskBar} style={{ marginTop: 8 }}>
                            <div
                                className={styles.riskBarFill}
                                style={{
                                    width: `${Math.min(riskScore * 100, 100)}%`,
                                    background: `linear-gradient(90deg, ${barColor}, ${barColor}aa)`,
                                }}
                            />
                        </div>
                    </div>

                    {/* Educational Tooltip */}
                    <details className={styles.educationalTip} style={{ marginTop: '12px', marginBottom: '12px' }}>
                        <summary style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: '#00ff87', fontSize: '0.85rem', fontWeight: '600' }}>
                            <ShieldCheck size={14} />
                            How is risk measured?
                        </summary>
                        <div style={{ marginTop: '8px', fontSize: '0.8rem', lineHeight: '1.5', opacity: 0.8, color: '#e5e7eb' }}>
                            <p><strong>🛡️ Composite Risk:</strong> A score combining market volatility, trend strength, and your portfolio exposure.</p>
                            <p><strong>💼 Position Size:</strong> The recommended amount to invest based on current risk to protect your capital.</p>
                            <p><strong>🛑 Stop Loss:</strong> A suggested exit price to cut losses if the trade goes against the prediction.</p>
                            <p><strong>📉 Drawdown:</strong> How much your portfolio has dropped from its peak. High drawdown triggers stricter risk controls.</p>
                        </div>
                    </details>

                    {/* Position Sizing */}
                    {positionSizing && Number(positionSizing.position_size || 0) > 0 && (
                        <div className={styles.riskRow}>
                            <span className={styles.riskLabel}>Position Size</span>
                            <span className={styles.riskValue}>
                                {Number(positionSizing.position_size).toFixed(2)} units
                            </span>
                        </div>
                    )}

                    {/* Stop Loss */}
                    {stopLoss && Number(stopLoss.stop_loss_price || 0) > 0 && (
                        <div className={styles.riskRow}>
                            <span className={styles.riskLabel}>Stop Loss</span>
                            <span className={styles.riskValue}>
                                ${Number(stopLoss.stop_loss_price).toFixed(4)}
                            </span>
                        </div>
                    )}

                    {/* Drawdown */}
                    {drawdown && (
                        <>
                            {Number(drawdown.current_drawdown_pct || 0) > 0 && (
                                <div className={styles.riskRow}>
                                    <span className={styles.riskLabel}>Current Drawdown</span>
                                    <span className={styles.riskValue} style={{ color: Number(drawdown.current_drawdown_pct) > 5 ? '#ff006e' : '#00ff87' }}>
                                        {Number(drawdown.current_drawdown_pct).toFixed(1)}%
                                    </span>
                                </div>
                            )}
                            <div className={styles.riskRow}>
                                <span className={styles.riskLabel}>Max Drawdown Limit</span>
                                <span className={styles.riskValue}>
                                    {Number(drawdown.max_drawdown_pct || 10).toFixed(0)}%
                                </span>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
