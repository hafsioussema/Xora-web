'use client';

import { motion } from 'framer-motion';
import styles from './PipelineStepper.module.css';
import {
    MessageSquareText, Database, BrainCircuit, PenTool,
    ShieldCheck, TestTubeDiagonal, Gauge, Lock, Rocket, Globe,
} from 'lucide-react';

const steps = [
    { icon: <MessageSquareText size={16} />, label: 'Intent', color: '#00f0ff' },
    { icon: <Database size={16} />, label: 'Template', color: '#8b5cf6' },
    { icon: <BrainCircuit size={16} />, label: 'Generate', color: '#00ff87' },
    { icon: <PenTool size={16} />, label: 'Edit', color: '#ff9500' },
    { icon: <Globe size={16} />, label: 'Testnet', color: '#10b981' }, // New step 5 (index 4)
    { icon: <ShieldCheck size={16} />, label: 'Security', color: '#ff006e' },
    { icon: <Rocket size={16} />, label: 'Deploy', color: '#00ff87' }, // Moved to step 7 (index 6)
    { icon: <TestTubeDiagonal size={16} />, label: 'Tests', color: '#3b82f6' },
    { icon: <Gauge size={16} />, label: 'Optimize', color: '#00f0ff' },
    { icon: <Lock size={16} />, label: 'Validate', color: '#8b5cf6' },
];

interface Props {
    currentStep: number;
    onStepClick: (step: number) => void;
}

export default function PipelineStepper({ currentStep, onStepClick }: Props) {
    return (
        <div className={styles.stepper}>
            <div className={styles.track}>
                <motion.div
                    className={styles.trackFill}
                    animate={{ width: `${(currentStep / (steps.length - 1)) * 100}%` }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                />
            </div>
            <div className={styles.steps}>
                {steps.map((step, i) => {
                    const status = i < currentStep ? 'done' : i === currentStep ? 'active' : 'pending';
                    return (
                        <motion.button
                            key={step.label}
                            className={`${styles.step} ${styles[status]}`}
                            onClick={() => onStepClick(i)}
                            style={{ '--step-color': step.color } as React.CSSProperties}
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.95 }}
                        >
                            <div className={styles.stepNode}>
                                {step.icon}
                                {status === 'active' && <div className={styles.activePulse} />}
                            </div>
                            <span className={styles.stepLabel}>{step.label}</span>
                            {status === 'done' && (
                                <motion.div
                                    className={styles.checkmark}
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    transition={{ type: 'spring', stiffness: 500 }}
                                >
                                    ✓
                                </motion.div>
                            )}
                        </motion.button>
                    );
                })}
            </div>
        </div>
    );
}
