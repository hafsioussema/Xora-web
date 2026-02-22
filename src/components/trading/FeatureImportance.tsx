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
}

export default function FeatureImportance({
    features,
    narrative,
    loading,
}: FeatureImportanceProps) {
    const maxImportance = features.length > 0
        ? Math.max(...features.map((f) => f.importance))
        : 1;

    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Feature Importance (SHAP)</span>
                <div className={styles.cardIcon} style={{ background: 'rgba(255, 149, 0, 0.08)', color: '#ff9500' }}>
                    <Sparkles size={16} />
                </div>
            </div>

            {/* Educational Tooltip */}
            <details className={styles.educationalTip} style={{ padding: '0 16px', marginBottom: '12px' }}>
                <summary style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: '#ff9500', fontSize: '0.85rem', fontWeight: '600' }}>
                    <Sparkles size={14} />
                    Understand Feature Importance
                </summary>
                <div style={{ marginTop: '8px', fontSize: '0.8rem', lineHeight: '1.5', opacity: 0.8, color: '#e5e7eb' }}>
                    <p><strong>🔍 SHAP Values:</strong> Explains inside the AI's "black box". Shows exactly which market indicators influenced the current prediction the most.</p>
                    <p><strong>▲ Green Bars:</strong> These features pushed the prediction higher (Bullish).</p>
                    <p><strong>▼ Red Bars:</strong> These features pushed the prediction lower (Bearish).</p>
                    <p>The wider the bar, the stronger the impact of that specific metric on the AI's decision.</p>
                </div>
            </details>

            {loading ? (
                <div className={styles.loadingPulse}>Computing importances…</div>
            ) : features.length === 0 ? (
                <div className={styles.emptyState}>
                    <Sparkles size={24} className={styles.emptyIcon} />
                    <span>No feature analysis available yet</span>
                </div>
            ) : (
                <>
                    <div className={styles.featureList}>
                        {features.slice(0, 8).map((f, i) => {
                            const barPct = (f.importance / maxImportance) * 100;
                            const color = f.direction === 'positive' ? '#00ff87' : '#ff006e';

                            return (
                                <motion.div
                                    key={f.feature_name}
                                    className={styles.featureRow}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.3, delay: i * 0.05 }}
                                >
                                    <div className={styles.featureTop}>
                                        <span className={styles.featureName}>{f.feature_name}</span>
                                        <span
                                            className={`${styles.featureValue} ${f.direction === 'positive' ? styles.featurePositive : styles.featureNegative
                                                }`}
                                        >
                                            {f.direction === 'positive' ? '▲' : '▼'} {(f.importance * 100).toFixed(1)}%
                                        </span>
                                    </div>
                                    <div className={styles.featureBar}>
                                        <div
                                            className={styles.featureBarFill}
                                            style={{
                                                width: `${barPct}%`,
                                                background: `linear-gradient(90deg, ${color}, ${color}88)`,
                                            }}
                                        />
                                    </div>
                                    {f.interpretation && (
                                        <span className={styles.featureInterpretation}>
                                            {f.interpretation}
                                        </span>
                                    )}
                                </motion.div>
                            );
                        })}
                    </div>

                    {narrative && (
                        <div className={styles.narrative}>
                            {narrative}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
