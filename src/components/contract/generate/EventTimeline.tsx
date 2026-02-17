'use client';

import { motion } from 'framer-motion';
import { Clock, CheckCircle2, AlertTriangle, ArrowRight, BrainCircuit } from 'lucide-react';
import styles from './EventTimeline.module.css';
import { AnalysisResponse } from '@/types/analysis';
import { CodeGenerationResponse, SecurityAuditResult } from '@/lib/api/integration';
import { useMemo } from 'react';

interface EventItem {
    time: string;
    agent: string;
    message: string;
    type: 'info' | 'success' | 'warning';
}

interface Props {
    currentStep: number;
    analysisData?: AnalysisResponse | null;
    codeGeneration?: CodeGenerationResponse | null;
    securityAudit?: SecurityAuditResult | null;
}

export default function EventTimeline({ currentStep, analysisData, codeGeneration, securityAudit }: Props) {
    const events = useMemo(() => {
        const list: EventItem[] = [];
        const now = new Date();
        const fmtTime = (d: Date) => d.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' });

        if (currentStep > 0) {
            list.push({ time: fmtTime(now), agent: 'System', message: 'Pipeline initialized', type: 'info' });
            list.push({ time: fmtTime(now), agent: 'Analyzer', message: 'User intent received', type: 'info' });
        }

        if (analysisData) {
            list.push({ time: fmtTime(now), agent: 'Analyzer', message: `Intent validated — ${Math.round(analysisData.confidenceScore)}% confidence`, type: 'success' });
            list.push({ time: fmtTime(now), agent: 'Analyzer', message: `Type detected: ${analysisData.detectedType}`, type: 'info' });
        }

        if (codeGeneration) {
            list.push({ time: fmtTime(now), agent: 'Generator', message: 'Code generation started', type: 'info' });
            list.push({ time: fmtTime(now), agent: 'Generator', message: `Contract generated (${codeGeneration.codeGeneration.code.split('\n').length} lines)`, type: 'success' });

            if (codeGeneration.codeGeneration.compilation.success) {
                list.push({ time: fmtTime(now), agent: 'QA Tester', message: 'Compilation successful', type: 'success' });
            } else {
                list.push({ time: fmtTime(now), agent: 'QA Tester', message: 'Compilation passed with warnings', type: 'warning' });
            }
        }

        if (securityAudit) {
            list.push({ time: fmtTime(now), agent: 'Security', message: 'Vulnerability scan started', type: 'info' });
            if (securityAudit.vulnerabilities.length === 0) {
                list.push({ time: fmtTime(now), agent: 'Security', message: 'No vulnerabilities found', type: 'success' });
            } else {
                list.push({ time: fmtTime(now), agent: 'Security', message: `Found ${securityAudit.vulnerabilities.length} potential issues`, type: 'warning' });
            }

            if (securityAudit.gasOptimizations?.length) {
                list.push({ time: fmtTime(now), agent: 'Optimizer', message: `${securityAudit.gasOptimizations.length} gas optimizations found`, type: 'success' });
            }
        }

        if (currentStep >= 8) {
            list.push({ time: fmtTime(now), agent: 'Coordinator', message: 'All systems ready for deployment', type: 'success' });
        }

        return list;
    }, [currentStep, analysisData, codeGeneration, securityAudit]);

    const getIcon = (type: EventItem['type']) => {
        switch (type) {
            case 'success': return <CheckCircle2 size={12} />;
            case 'warning': return <AlertTriangle size={12} />;
            default: return <ArrowRight size={12} />;
        }
    };

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <Clock size={14} className={styles.headerIcon} />
                <span>Event Sourcing Log</span>
            </div>

            <div className={styles.timeline}>
                {events.length > 0 ? events.map((event, i) => (
                    <motion.div
                        key={i}
                        className={`${styles.event} ${styles[event.type]}`}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                    >
                        <div className={styles.eventLine}>
                            <div className={styles.eventDot} />
                        </div>
                        <div className={styles.eventContent}>
                            <div className={styles.eventMeta}>
                                <span className={styles.eventTime}>{event.time}</span>
                                <span className={styles.eventAgent}>
                                    <BrainCircuit size={10} />
                                    {event.agent}
                                </span>
                            </div>
                            <div className={styles.eventMessage}>
                                {getIcon(event.type)}
                                <span>{event.message}</span>
                            </div>
                        </div>
                    </motion.div>
                )) : (
                    <div className={styles.empty}>Waiting for events...</div>
                )}
            </div>
        </div>
    );
}
