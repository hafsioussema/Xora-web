'use client';

import { motion } from 'framer-motion';
import styles from './trading.module.css';

interface P0KpiEssentialsProps {
    winRate: number;
    maxDrawdownPct: number;
    expectancy: number;
    profitFactor: number;
    sourceLabel: string;
}

function formatPct(value: number): string {
    return `${value.toFixed(2)}%`;
}

export default function P0KpiEssentials({
    winRate,
    maxDrawdownPct,
    expectancy,
    profitFactor,
    sourceLabel,
}: P0KpiEssentialsProps) {
    const items = [
        { label: 'Win Rate', value: formatPct(winRate * 100) },
        { label: 'Max Drawdown', value: formatPct(maxDrawdownPct) },
        { label: 'Expectancy', value: formatPct(expectancy) },
        { label: 'Profit Factor', value: profitFactor.toFixed(2) },
    ];

    return (
        <motion.div
            className={styles.card}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
        >
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>P0 KPI Essentials</span>
                <span className={styles.p0KpiSource}>{sourceLabel}</span>
            </div>

            <div className={styles.p0KpiGrid}>
                {items.map((item) => (
                    <div key={item.label} className={styles.metricCard} style={{ minHeight: 78 }}>
                        <span className={styles.metricValue}>{item.value}</span>
                        <span className={styles.metricLabel}>{item.label}</span>
                    </div>
                ))}
            </div>
        </motion.div>
    );
}
