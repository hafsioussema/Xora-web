'use client';

import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, BrainCircuit, AlertCircle, Activity } from 'lucide-react';
import ConfidenceGauge from './ConfidenceGauge';
import styles from './trading.module.css';

interface IndicatorData {
    rsi?: number | null;
    macd_line?: number | null;
    macd_signal?: number | null;
    macd_histogram?: number | null;
    bb_percent_b?: number | null;
    bb_width?: number | null;
    volume_ratio?: number | null;
}

interface PredictionCardProps {
    prediction: string | null;
    confidence: number;
    modelType: string;
    loading: boolean;
    indicators?: IndicatorData | null;
    reasons?: string[] | null;
    narrative?: string | null;
}

export default function PredictionCard({
    prediction,
    confidence,
    modelType,
    loading,
    indicators,
    reasons,
    narrative,
}: PredictionCardProps) {
    const hasData = prediction && confidence > 0;

    const directionClass =
        prediction === 'bullish' ? styles.bullish :
            prediction === 'bearish' ? styles.bearish :
                styles.neutral;

    const directionIcon =
        prediction === 'bullish' ? <TrendingUp size={20} /> :
            prediction === 'bearish' ? <TrendingDown size={20} /> :
                <Minus size={20} />;

    const rsiColor = (rsi: number) => {
        if (rsi < 30) return '#10b981';
        if (rsi > 70) return '#ef4444';
        return '#9ca3af';
    };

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
                        <strong>Market Regime:</strong> {narrative ? 'TRENDING' : 'ANALYZING'}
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



                    {/* ── Indicator Details ── */}
                    {indicators && (
                        <div className={styles.predictionCardIndicators}>
                            <div className={styles.predictionCardIndicatorsGrid}>
                                {indicators.rsi != null && (
                                    <div className={styles.predictionCardIndicatorItem}>
                                        <span className={styles.predictionCardIndicatorLabel}>RSI</span>
                                        <span className={styles.predictionCardIndicatorValue} style={{ color: rsiColor(indicators.rsi) }}>
                                            {indicators.rsi.toFixed(1)}
                                        </span>
                                    </div>
                                )}
                                {indicators.macd_histogram != null && (
                                    <div className={styles.predictionCardMacdHistContainer}>
                                        <div className={styles.predictionCardMacdHistHeader}>
                                            <span>MACD Histogram</span>
                                            <span style={{ color: indicators.macd_histogram > 0 ? 'var(--semantic-success)' : 'var(--semantic-error)' }}>
                                                {indicators.macd_histogram > 0 ? 'BULLISH CROSS' : 'BEARISH CROSS'}
                                            </span>
                                        </div>
                                        <div className={styles.predictionCardMacdHistTrack}>
                                            <div className={styles.predictionCardMacdHistBar} style={{
                                                width: `${Math.min(Math.abs(indicators.macd_histogram) * 50, 50)}%`,
                                                background: indicators.macd_histogram > 0 ? 'var(--semantic-success)' : 'var(--semantic-error)',
                                                transform: indicators.macd_histogram > 0 ? 'translateX(0)' : 'translateX(-100%)',
                                                transformOrigin: indicators.macd_histogram > 0 ? 'left' : 'right'
                                            }} />
                                            <div className={styles.predictionCardMacdHistCenter} />
                                        </div>
                                    </div>
                                )}
                                {indicators.bb_percent_b != null && (
                                    <div className={styles.predictionCardIndicatorItem}>
                                        <span className={styles.predictionCardIndicatorLabel}>BB %B</span>
                                        <span className={styles.predictionCardIndicatorValue} style={{
                                            color: indicators.bb_percent_b < 0.2 ? 'var(--semantic-success)' : indicators.bb_percent_b > 0.8 ? 'var(--semantic-error)' : 'var(--semantic-neutral)',
                                        }}>
                                            {indicators.bb_percent_b.toFixed(2)}
                                        </span>
                                    </div>
                                )}
                                {indicators.volume_ratio != null && (
                                    <div className={styles.predictionCardIndicatorItem}>
                                        <span className={styles.predictionCardIndicatorLabel}>Vol</span>
                                        <span className={styles.predictionCardIndicatorValue} style={{
                                            color: indicators.volume_ratio > 1.5 ? 'var(--semantic-warning)' : 'var(--semantic-neutral)',
                                        }}>
                                            {indicators.volume_ratio.toFixed(2)}×
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ── Reasons ── */}
                    {reasons && reasons.length > 0 && (
                        <div className={styles.predictionCardReasons}>
                            {reasons.slice(0, 3).map((r, i) => (
                                <div key={i} className={styles.predictionCardReasonItem}>
                                    <span className={styles.predictionCardReasonBullet}>•</span>
                                    <span>{r}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </motion.div>
            )}
        </div>
    );
}

