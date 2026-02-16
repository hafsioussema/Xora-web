'use client';

import styles from './trading.module.css';

interface ConfidenceGaugeProps {
    value: number; // 0-1
    direction: string;
}

export default function ConfidenceGauge({ value, direction }: ConfidenceGaugeProps) {
    const pct = Math.round(value * 100);
    const radius = 54;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (value * circumference);

    const color =
        direction === 'bullish' ? '#00ff87' :
            direction === 'bearish' ? '#ff006e' :
                '#ff9500';

    return (
        <div className={styles.gaugeWrapper}>
            <svg
                viewBox="0 0 128 128"
                className={styles.gaugeCircle}
                width={140}
                height={140}
            >
                <circle cx="64" cy="64" r={radius} className={styles.gaugeTrack} />
                <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    className={styles.gaugeFill}
                    stroke={color}
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    style={{ filter: `drop-shadow(0 0 6px ${color})` }}
                />
            </svg>
            <div className={styles.gaugeCenter}>
                <span className={styles.gaugeValue} style={{ color }}>{pct}%</span>
                <span className={styles.gaugeLabel}>Confidence</span>
            </div>
        </div>
    );
}
