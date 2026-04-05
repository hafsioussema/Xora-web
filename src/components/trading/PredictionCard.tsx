'use client';

import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, BrainCircuit, AlertCircle, Activity } from 'lucide-react';
import ConfidenceGauge from './ConfidenceGauge';
import styles from './trading.module.css';

interface PredictionCardProps {
    prediction: string | null;
    confidence: number;
    historicalWinRate: number | null;
    indicators: Record<string, unknown> | null;
    timeframe: string;
    modelType: string;
    loading: boolean;
    reasons?: string[] | null;
    narrative?: string | null;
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

export default function PredictionCard({
    prediction,
    confidence,
    historicalWinRate,
    indicators,
    timeframe,
    modelType,
    loading,
    reasons,
    narrative,
    computedAt,
}: PredictionCardProps) {
    const hasData = prediction && confidence > 0;
    const computedAtLabel = formatComputedAt(computedAt);
    const visibleReasons = Array.isArray(reasons)
        ? reasons.filter((reason): reason is string => typeof reason === 'string' && reason.trim().length > 0).slice(0, 3)
        : [];

    const directionClass =
        prediction === 'bullish' ? styles.bullish :
            prediction === 'bearish' ? styles.bearish :
                styles.neutral;

    const directionIcon =
        prediction === 'bullish' ? <TrendingUp size={20} /> :
            prediction === 'bearish' ? <TrendingDown size={20} /> :
                <Minus size={20} />;

    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>AI Prediction</span>
                <div className={styles.cardIcon} style={{ background: 'rgba(139, 92, 246, 0.08)', color: '#8b5cf6' }}>
                    <BrainCircuit size={16} />
                </div>
            </div>

            {loading ? (
                <div className={styles.loadingPulse}>Analyzing market data…</div>
            ) : !hasData ? (
                /* ── No data state — beginner-friendly ── */
                <motion.div
                    className={styles.predictionCardEmpty}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                >
                    <div className={styles.predictionCardEmptyIcon}>
                        <AlertCircle size={22} />
                    </div>
                    <div className={styles.predictionCardEmptyText}>
                        Waiting for enough data to generate a prediction.
                    </div>
                    <div className={styles.predictionCardEmptySubtext}>
                        The model needs recent market data to be collected first.
                    </div>
                </motion.div>
            ) : (
                <motion.div
                    className={styles.predictionContent}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5 }}
                >
                    <div className={`${styles.directionBadge} ${directionClass}`}>
                        {directionIcon}
                        {prediction}
                    </div>

                    <ConfidenceGauge value={confidence} direction={prediction || 'neutral'} />

                    <div className={styles.regimeBadge}>
                        <strong>Win Rate:</strong> {historicalWinRate !== null && Number.isFinite(historicalWinRate) ? `${historicalWinRate.toFixed(1)}%` : 'N/A'}
                    </div>

                    <div className={styles.regimeBadge}>
                        <strong>Market State (trend context):</strong> {narrative ? 'TRENDING' : 'ANALYZING'}
                    </div>

                    {modelType && (
                        <span className={styles.modelLabel}>
                            {modelType === 'indicators' ? (
                                <><Activity size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />Technical Indicators</>
                            ) : (
                                <>Model: {modelType.toUpperCase()}</>
                            )}
                        </span>
                    )}

                    {computedAtLabel && (
                        <span className={styles.modelLabel}>{computedAtLabel}</span>
                    )}

                    {visibleReasons.length > 0 && (
                        <div className={styles.predictionCardReasons}>
                            {visibleReasons.slice(0, 1).map((reason, index) => (
                                <div key={`${reason}-${index}`} className={styles.predictionCardReasonItem}>
                                    <span className={styles.predictionCardReasonBullet}>•</span>
                                    <span>{reason}</span>
                                </div>
                            ))}
                        </div>
                    )}

                </motion.div>
            )}
        </div>
    );
}

