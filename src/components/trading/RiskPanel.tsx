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
    computedAt?: Date | null;
}

function formatComputedAt(value?: Date | null): string | null {
    if (!value) return null;
    const ageMs = Date.now() - value.getTime();
    if (!Number.isFinite(ageMs) || ageMs < 0) return null;
    const minutes = Math.floor(ageMs / 60_000);
    if (minutes < 1) return 'Computed just now';
    if (minutes < 60) return `Computed ${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Computed ${hours}h ago`;
    return `Computed ${value.toLocaleDateString()} ${value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

export default function RiskPanel({
    riskScore,
    riskLevel,
    positionSizing,
    stopLoss,
    drawdown,
    loading,
    computedAt,
}: RiskPanelProps) {
    const normalizedRiskScore = Number.isFinite(riskScore)
        ? Math.max(0, Math.min(100, riskScore))
        : 0;

    const positionUnits = Number(
        (positionSizing as any)?.position_units ?? (positionSizing as any)?.position_size ?? 0
    );
    const stopLossPrice = Number((stopLoss as any)?.stop_loss_price ?? 0);
    const currentDrawdownPct = Number((drawdown as any)?.drawdown_pct ?? (drawdown as any)?.current_drawdown_pct ?? 0);
    const maxDrawdownLimitPct = Number((drawdown as any)?.threshold_pct ?? (drawdown as any)?.max_drawdown_pct ?? 10);

    const hasData =
        (!!riskLevel && riskLevel.trim().length > 0) ||
        normalizedRiskScore > 0 ||
        !!positionSizing ||
        !!stopLoss ||
        !!drawdown;

    const levelClass =
        riskLevel === 'low' ? styles.riskLow :
            riskLevel === 'high' || riskLevel === 'critical' ? styles.riskHigh :
                styles.riskMedium;

    const barColor =
        riskLevel === 'low' ? '#00ff87' :
            riskLevel === 'high' || riskLevel === 'critical' ? '#ff006e' :
                '#ff9500';
    const computedAtLabel = formatComputedAt(computedAt);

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
                                    width: `${normalizedRiskScore}%`,
                                    background: `linear-gradient(90deg, ${barColor}, ${barColor}aa)`,
                                }}
                            />
                        </div>
                    </div>


                    {/* Position Sizing */}
                    {positionSizing && positionUnits > 0 && (
                        <div className={styles.riskRow}>
                            <span className={styles.riskLabel}>Position Size</span>
                            <span className={styles.riskValue}>
                                {positionUnits.toFixed(2)} units
                            </span>
                        </div>
                    )}

                    {/* Stop Loss */}
                    {stopLoss && stopLossPrice > 0 && (
                        <div className={styles.riskRow}>
                            <span className={styles.riskLabel}>Stop Loss</span>
                            <span className={styles.riskValue}>
                                ${stopLossPrice.toFixed(4)}
                            </span>
                        </div>
                    )}

                    {/* Drawdown */}
                    {drawdown && (
                        <>
                            {currentDrawdownPct > 0 && (
                                <div className={styles.riskRow}>
                                    <span className={styles.riskLabel}>Current Drawdown</span>
                                    <span className={styles.riskValue} style={{ color: currentDrawdownPct > 5 ? '#ff006e' : '#00ff87' }}>
                                        {currentDrawdownPct.toFixed(1)}%
                                    </span>
                                </div>
                            )}
                            <div className={styles.riskRow}>
                                <span className={styles.riskLabel}>Max Drawdown Limit</span>
                                <span className={styles.riskValue}>
                                    {maxDrawdownLimitPct.toFixed(0)}%
                                </span>
                            </div>
                        </>
                    )}

                    {computedAtLabel && (
                        <div style={{ marginTop: 4, fontSize: '0.72rem', color: '#9ca3af' }}>
                            {computedAtLabel}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
