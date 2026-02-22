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
    reasons?: string[];
}

export default function PredictionCard({
    prediction,
    confidence,
    modelType,
    loading,
    indicators,
    reasons,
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
                    className={styles.predictionContent}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    style={{ textAlign: 'center', padding: '20px 0' }}
                >
                    <div style={{
                        width: 48, height: 48, borderRadius: 12,
                        background: 'rgba(139, 92, 246, 0.08)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        margin: '0 auto 12px',
                    }}>
                        <AlertCircle size={22} style={{ color: '#8b5cf6' }} />
                    </div>
                    <div style={{ color: '#9ca3af', fontSize: 13, lineHeight: 1.5 }}>
                        Waiting for enough data to generate a prediction.
                    </div>
                    <div style={{ color: '#6b7280', fontSize: 11, marginTop: 6 }}>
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

                    {modelType && (
                        <span className={styles.modelLabel}>
                            {modelType === 'indicators' ? (
                                <><Activity size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />Technical Indicators</>
                            ) : (
                                <>Model: {modelType.toUpperCase()}</>
                            )}
                        </span>
                    )}

                    {/* Educational Tooltip */}
                    <details className={styles.educationalTip} style={{ marginTop: '12px', marginBottom: '8px' }}>
                        <summary style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: '#8b5cf6', fontSize: '0.85rem', fontWeight: '600' }}>
                            <AlertCircle size={14} />
                            How to read this prediction?
                        </summary>
                        <div style={{ marginTop: '8px', fontSize: '0.8rem', lineHeight: '1.5', opacity: 0.8, color: '#e5e7eb' }}>
                            <p><strong>🧠 AI Model:</strong> The AI combines multiple signals to predict the next short-term trend.</p>
                            <p><strong>📊 MACD:</strong> Measures trend momentum. Divergences indicate potential reversals.</p>
                            <p><strong>📈 BB %B:</strong> Bollinger Bands. Measures where price is relative to its recent range (0 = at bottom band, 1 = at top band).</p>
                            <p><strong>🔊 Vol Ratio:</strong> Current volume vs average volume. High ratio means strong market participation.</p>
                        </div>
                    </details>

                    {/* ── Indicator Details ── */}
                    {indicators && (
                        <div style={{
                            marginTop: 12,
                            padding: '10px 12px',
                            borderRadius: 8,
                            background: 'rgba(139, 92, 246, 0.04)',
                            border: '1px solid rgba(139, 92, 246, 0.08)',
                            fontSize: 12,
                        }}>
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 1fr',
                                gap: '6px 16px',
                            }}>
                                {indicators.rsi != null && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ color: '#9ca3af' }}>RSI</span>
                                        <span style={{
                                            color: rsiColor(indicators.rsi),
                                            fontWeight: 600,
                                            fontVariantNumeric: 'tabular-nums',
                                        }}>
                                            {indicators.rsi.toFixed(1)}
                                        </span>
                                    </div>
                                )}
                                {indicators.macd_histogram != null && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ color: '#9ca3af' }}>MACD</span>
                                        <span style={{
                                            color: indicators.macd_histogram > 0 ? '#10b981' : '#ef4444',
                                            fontWeight: 600,
                                            fontVariantNumeric: 'tabular-nums',
                                        }}>
                                            {indicators.macd_histogram > 0 ? '▲' : '▼'}
                                        </span>
                                    </div>
                                )}
                                {indicators.macd_line != null && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ color: '#9ca3af' }}>MACD Line</span>
                                        <span style={{
                                            color: '#e5e7eb',
                                            fontWeight: 600,
                                            fontVariantNumeric: 'tabular-nums',
                                        }}>
                                            {indicators.macd_line.toFixed(6)}
                                        </span>
                                    </div>
                                )}
                                {indicators.macd_signal != null && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ color: '#9ca3af' }}>MACD Signal</span>
                                        <span style={{
                                            color: '#e5e7eb',
                                            fontWeight: 600,
                                            fontVariantNumeric: 'tabular-nums',
                                        }}>
                                            {indicators.macd_signal.toFixed(6)}
                                        </span>
                                    </div>
                                )}
                                {indicators.bb_percent_b != null && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ color: '#9ca3af' }}>BB %B</span>
                                        <span style={{
                                            color: indicators.bb_percent_b < 0.2 ? '#10b981' : indicators.bb_percent_b > 0.8 ? '#ef4444' : '#9ca3af',
                                            fontWeight: 600,
                                            fontVariantNumeric: 'tabular-nums',
                                        }}>
                                            {indicators.bb_percent_b.toFixed(2)}
                                        </span>
                                    </div>
                                )}
                                {indicators.volume_ratio != null && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ color: '#9ca3af' }}>Vol</span>
                                        <span style={{
                                            color: indicators.volume_ratio > 1.5 ? '#f59e0b' : '#9ca3af',
                                            fontWeight: 600,
                                            fontVariantNumeric: 'tabular-nums',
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
                        <div style={{
                            marginTop: 8,
                            fontSize: 11,
                            color: '#6b7280',
                            lineHeight: 1.6,
                        }}>
                            {reasons.slice(0, 3).map((r, i) => (
                                <div key={i} style={{ display: 'flex', gap: 4, alignItems: 'baseline' }}>
                                    <span style={{ color: '#8b5cf6', flexShrink: 0 }}>•</span>
                                    <span>{r}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </motion.div>
            )
            }
        </div >
    );
}

