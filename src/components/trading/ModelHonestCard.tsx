'use client';

import styles from './trading.module.css';

interface ModelHonestCardProps {
    modelConfidence: number;
    historicalWinRate: number | null;
    advice?: string;
}

function clampPercent(value: number): number {
    if (!Number.isFinite(value)) return 0;
    return Math.max(0, Math.min(100, value));
}

function formatPercent(value: number | null): string {
    if (value === null || !Number.isFinite(value)) return 'N/A';
    return `${clampPercent(value).toFixed(1)}%`;
}

export default function ModelHonestCard({
    modelConfidence,
    historicalWinRate,
    advice,
}: ModelHonestCardProps) {
    const safeConfidence = clampPercent(modelConfidence);
    const safeWinRate = historicalWinRate === null ? null : clampPercent(historicalWinRate);

    const defaultAdvice = safeWinRate === null
        ? 'Historical win rate is not available yet for this setup.'
        : `Expected win rate for this setup is ${safeWinRate.toFixed(1)}%, not ${safeConfidence.toFixed(1)}%.`;

    return (
        <div className={styles.modelHonestCard}>
            <div className={styles.modelHonestGrid}>
                <div className={styles.modelHonestMetric}>
                    <span className={styles.modelHonestLabel}>Model Confidence</span>
                    <strong className={styles.modelHonestValue}>{formatPercent(safeConfidence)}</strong>
                </div>
                <div className={styles.modelHonestMetric}>
                    <span className={styles.modelHonestLabel}>Historical Win Rate</span>
                    <strong className={styles.modelHonestValue}>{formatPercent(safeWinRate)}</strong>
                </div>
            </div>
            <p className={styles.modelHonestAdvice}>{advice || defaultAdvice}</p>
        </div>
    );
}
