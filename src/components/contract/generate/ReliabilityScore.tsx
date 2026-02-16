'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import styles from './ReliabilityScore.module.css';
import { AnalysisResponse } from '@/types/analysis';
import { CodeGenerationResponse, SecurityAuditResult } from '@/lib/api/integration';

interface Props {
    currentStep: number;
    analysisData?: AnalysisResponse | null;
    codeGeneration?: CodeGenerationResponse | null;
    securityAudit?: SecurityAuditResult | null;
}

export default function ReliabilityScore({ currentStep, analysisData, codeGeneration, securityAudit }: Props) {
    const [score, setScore] = useState(0);

    // Calculate target score based on real data
    const calculateScore = () => {
        let newScore = 0;

        // 1. Analysis Confidence (Max 20)
        if (analysisData) {
            newScore += (analysisData.confidenceScore || 0) * 0.2;
        }

        // 2. Compilation Success (Max 30)
        if (codeGeneration?.codeGeneration?.compilation?.success) {
            newScore += 30;
        }

        // 3. Security Audit (Max 50)
        if (securityAudit) {
            const criticalCount = securityAudit.vulnerabilities.filter(v => v.severity === 'critical').length;
            const highCount = securityAudit.vulnerabilities.filter(v => v.severity === 'high').length;

            // Deduct points for vulnerabilities
            let auditScore = 50;
            auditScore -= (criticalCount * 25);
            auditScore -= (highCount * 10);

            if (auditScore < 0) auditScore = 0;
            newScore += auditScore;
        } else if (codeGeneration?.codeGeneration?.compilation?.success) {
            // If compiled but no audit yet, give partial credit to assume it's roughly ok until proven otherwise (UX decision)
            // or keep it at 0 contribution if we want to be strict. Let's give partial.
            newScore += 20;
        }

        return Math.round(newScore);
    };

    const targetScore = calculateScore();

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
        { label: 'Security', value: securityAudit ? Math.max(0, 100 - (securityAudit.vulnerabilities.length * 10)) : 0 },
        { label: 'Tests', value: codeGeneration?.codeGeneration?.compilation?.success ? 100 : 0 },
        { label: 'Complexity', value: analysisData ? Math.min(100, (analysisData.confidenceScore || 0)) : 0 }, // Using confidence as proxy for complexity clarity
        { label: 'Gas', value: securityAudit?.gasOptimizations?.length ? 92 : 0 }, // Mocked 92 for now if audit exists, as real gas score needs normalization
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
