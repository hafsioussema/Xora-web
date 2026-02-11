'use client';

import { motion } from 'framer-motion';
import { ShieldCheck, Lock, Bug, TestTubeDiagonal, Gauge, FileCheck2 } from 'lucide-react';
import styles from './SecurityGates.module.css';

interface Gate {
    label: string;
    icon: React.ReactNode;
    status: 'passed' | 'running' | 'pending' | 'failed';
    detail: string;
}

interface Props {
    currentStep: number;
}

export default function SecurityGates({ currentStep }: Props) {
    const gates: Gate[] = [
        { label: 'Intent Verification', icon: <FileCheck2 size={14} />, status: currentStep > 0 ? 'passed' : 'pending', detail: '97% confidence' },
        { label: 'Vulnerability Scan', icon: <Bug size={14} />, status: currentStep > 4 ? 'passed' : currentStep === 4 ? 'running' : 'pending', detail: '0 critical, 0 high' },
        { label: 'Access Control Audit', icon: <Lock size={14} />, status: currentStep > 4 ? 'passed' : 'pending', detail: 'Ownable verified' },
        { label: 'Automated Tests', icon: <TestTubeDiagonal size={14} />, status: currentStep > 5 ? 'passed' : currentStep === 5 ? 'running' : 'pending', detail: '24/24 passed' },
        { label: 'Gas Optimization', icon: <Gauge size={14} />, status: currentStep > 6 ? 'passed' : currentStep === 6 ? 'running' : 'pending', detail: '-15% gas usage' },
        { label: 'Final Validation', icon: <ShieldCheck size={14} />, status: currentStep > 7 ? 'passed' : currentStep === 7 ? 'running' : 'pending', detail: 'All gates passed' },
    ];

    const passedCount = gates.filter((g) => g.status === 'passed').length;

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <div className={styles.headerLeft}>
                    <ShieldCheck size={14} className={styles.headerIcon} />
                    <span>Security Gates</span>
                </div>
                <span className={styles.counter}>{passedCount}/{gates.length}</span>
            </div>

            <div className={styles.gates}>
                {gates.map((gate, i) => (
                    <motion.div
                        key={gate.label}
                        className={`${styles.gate} ${styles[gate.status]}`}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                    >
                        <div className={styles.gateIcon}>{gate.icon}</div>
                        <div className={styles.gateInfo}>
                            <span className={styles.gateLabel}>{gate.label}</span>
                            <span className={styles.gateDetail}>{gate.detail}</span>
                        </div>
                        <div className={styles.gateStatus}>
                            {gate.status === 'passed' && '✓'}
                            {gate.status === 'running' && <div className={styles.runDot} />}
                            {gate.status === 'failed' && '✗'}
                            {gate.status === 'pending' && '○'}
                        </div>
                    </motion.div>
                ))}
            </div>
        </div>
    );
}
