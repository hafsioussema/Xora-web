'use client';

import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import styles from './trading.module.css';

interface FeatureImportanceItem {
    feature_name: string;
    importance: number;
    direction: string;
    interpretation: string;
}

interface FeatureImportanceProps {
    features: FeatureImportanceItem[];
    narrative: string;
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

// Map raw ML feature names to human-readable trader terminology
const FEATURE_LABELS: Record<string, string> = {
    rsi_14: 'RSI (14 Period)',
    macd_line: 'MACD Line',
    macd_signal: 'MACD Signal',
    macd_histogram: 'MACD Momentum',
    bb_upper: 'Bollinger Band (Upper)',
    bb_middle: 'Bollinger Band (Middle)',
    bb_lower: 'Bollinger Band (Lower)',
    bb_width: 'Bollinger Band Width',
    bb_percent_b: 'Price vs Bollinger Bands',
    volatility_20: 'Market Volatility (20H)',
    volume_ratio: 'Relative Volume',
    volume_sma: 'Volume Trend (SMA)',
    volume_zscore: 'Volume Spike Score',
    return_1: '1-Hour Price Trend',
    return_3: '3-Hour Price Trend',
    return_7: '7-Hour Price Trend',
    close_lag_1: 'Previous Hour Price Action',
    close_lag_3: 'Previous 3-Hour Price Action',
    hour_sin: 'Time of Day Cyclicity',
    hour_cos: 'Time of Day Cyclicity',
    dow_sin: 'Day of Week Seasonality',
    dow_cos: 'Day of Week Seasonality',
    is_weekend: 'Weekend Trading Physics',
    sentiment_score: 'News Sentiment Score',
    sentiment_volume: 'News Coverage Volume',
    onchain_supply: 'On-Chain Token Supply',
    onchain_activity: 'On-Chain Network Activity'
};

const getFeatureLabel = (rawName: string) => {
    if (FEATURE_LABELS[rawName]) return FEATURE_LABELS[rawName];
    // Fallback: title case snake_case strings
    return rawName.replace(/_/g, ' ').replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
};

export default function FeatureImportance({
    features,
    narrative,
    loading,
    computedAt,
}: FeatureImportanceProps) {
    const maxImportance = features.length > 0
        ? Math.max(...features.map((f) => f.importance))
        : 1;
    const computedAtLabel = formatComputedAt(computedAt);

    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Key Market Drivers</span>
                <div className={styles.cardIcon} style={{ background: 'rgba(255, 149, 0, 0.08)', color: '#ff9500' }}>
                    <Sparkles size={16} />
                </div>
            </div>

            {loading ? (
                <div className={styles.loadingPulse}>Analyzing market drivers…</div>
            ) : features.length === 0 ? (
                <div className={styles.emptyState}>
                    <Sparkles size={24} className={styles.emptyIcon} />
                    <span>No market analysis available yet</span>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

                    {narrative && (
                        <div style={{
                            padding: '12px 16px',
                            background: 'rgba(255, 149, 0, 0.04)',
                            borderRadius: '8px',
                            borderLeft: '3px solid rgba(255, 149, 0, 0.6)',
                            fontSize: '0.82rem',
                            color: '#d1d5db',
                            lineHeight: 1.5
                        }}>
                            <div style={{ fontWeight: 700, color: '#ff9500', marginBottom: '6px', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                Model Summary
                            </div>
                            {narrative}
                            <div style={{ marginTop: '8px', fontSize: '0.72rem', color: '#9ca3af' }}>
                                Generated from stored model explanations and feature analysis, not from the chat assistant.
                            </div>
                            {computedAtLabel && (
                                <div style={{ marginTop: '8px', fontSize: '0.72rem', color: '#9ca3af' }}>
                                    {computedAtLabel}
                                </div>
                            )}
                        </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {features.slice(0, 6).map((f, i) => {
                            const barPct = (f.importance / maxImportance) * 100;
                            const isBullish = f.direction === 'positive';
                            const color = isBullish ? '#00ff87' : '#ff006e';
                            const impactLabel = isBullish ? 'Bullish Factor' : 'Bearish Factor';
                            const displayLabel = getFeatureLabel(f.feature_name);

                            return (
                                <motion.div
                                    key={f.feature_name}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.3, delay: i * 0.05 }}
                                    style={{
                                        background: 'rgba(255,255,255,0.01)',
                                        borderRadius: '6px',
                                        padding: '10px 12px',
                                        border: '1px solid rgba(255,255,255,0.03)'
                                    }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#f3f4f6' }}>
                                            {displayLabel}
                                        </span>
                                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                            {isBullish ? '▲' : '▼'} {impactLabel}
                                        </span>
                                    </div>

                                    <div style={{ height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px', overflow: 'hidden', marginBottom: '8px' }}>
                                        <div style={{
                                            width: `${Math.max(barPct, 2)}%`,
                                            height: '100%',
                                            background: `linear-gradient(90deg, ${color}33, ${color})`,
                                            borderRadius: '2px',
                                            transition: 'width 0.5s ease-out'
                                        }} />
                                    </div>

                                    {f.interpretation && (
                                        <div style={{ fontSize: '0.75rem', color: '#9ca3af', lineHeight: 1.4 }}>
                                            {f.interpretation}
                                        </div>
                                    )}
                                </motion.div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
