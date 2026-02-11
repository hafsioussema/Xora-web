'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import styles from './ReliabilityScore.module.css';

interface Props {
    currentStep: number;
}

export default function ReliabilityScore({ currentStep }: Props) {
    const [score, setScore] = useState(0);
    const targetScore = Math.min(12 * currentStep, 98);

    useEffect(() => {
        const duration = 1000;
        const start = score;
        const diff = targetScore - start;
        const startTime = Date.now();

        const animate = () => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setScore(Math.round(start + diff * eased));
            if (progress < 1) requestAnimationFrame(animate);
        };
        requestAnimationFrame(animate);
    }, [targetScore]);

    const circumference = 2 * Math.PI * 54;
    const offset = circumference - (score / 100) * circumference;

    const getColor = () => {
        if (score >= 90) return '#00ff87';
        if (score >= 70) return '#00f0ff';
        if (score >= 50) return '#ff9500';
        return '#ff006e';
    };

    const metrics = [
        { label: 'Security', value: currentStep > 4 ? 98 : 0 },
        { label: 'Tests', value: currentStep > 5 ? 100 : 0 },
        { label: 'Complexity', value: currentStep > 2 ? 85 : 0 },
        { label: 'Gas', value: currentStep > 6 ? 92 : 0 },
    ];

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <Trophy size={14} className={styles.headerIcon} />
                <span>Reliability Score</span>
            </div>

            {/* Ring */}
            <div className={styles.ringContainer}>
                <svg className={styles.ring} viewBox="0 0 120 120">
                    <circle
                        className={styles.ringBg}
                        cx="60" cy="60" r="54"
                        fill="none"
                        stroke="rgba(255,255,255,0.04)"
                        strokeWidth="6"
                    />
                    <motion.circle
                        className={styles.ringFill}
                        cx="60" cy="60" r="54"
                        fill="none"
                        stroke={getColor()}
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={offset}
                        transform="rotate(-90 60 60)"
                        style={{ filter: `drop-shadow(0 0 8px ${getColor()})` }}
                    />
                </svg>
                <div className={styles.ringCenter}>
                    <span className={styles.scoreValue} style={{ color: getColor() }}>
                        {score}
                    </span>
                    <span className={styles.scoreLabel}>/ 100</span>
                </div>
            </div>

            {/* Metrics */}
            <div className={styles.metrics}>
                {metrics.map((m) => (
                    <div key={m.label} className={styles.metric}>
                        <span className={styles.metricLabel}>{m.label}</span>
                        <div className={styles.metricBar}>
                            <motion.div
                                className={styles.metricFill}
                                animate={{ width: `${m.value}%` }}
                                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                                style={{ background: m.value >= 90 ? 'var(--neon-green)' : m.value >= 50 ? 'var(--neon-cyan)' : 'var(--text-tertiary)' }}
                            />
                        </div>
                        <span className={styles.metricValue}>{m.value}%</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
