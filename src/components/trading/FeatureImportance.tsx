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
