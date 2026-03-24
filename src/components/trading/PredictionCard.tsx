'use client';

import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, BrainCircuit, AlertCircle, Activity } from 'lucide-react';
import ConfidenceGauge from './ConfidenceGauge';
import styles from './trading.module.css';

interface PredictionCardProps {
    prediction: string | null;
    confidence: number;
    modelType: string;
    loading: boolean;
    reasons?: string[] | null;
    narrative?: string | null;
}

export default function PredictionCard({
    prediction,
    confidence,
    modelType,
    loading,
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
                        <strong>Market State (trend context):</strong> {narrative ? 'TRENDING' : 'ANALYZING'}
                    </div>

                    <div className={styles.predictionCardDisclaimer}>
                        Educational only. Not financial advice.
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
                </motion.div>
            )}
        </div>
    );
}

