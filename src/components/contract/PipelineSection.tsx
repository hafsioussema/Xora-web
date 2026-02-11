'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import {
    MessageSquareText, Database, BrainCircuit, PenTool,
    ShieldCheck, TestTubeDiagonal, Gauge, Lock, Rocket,
} from 'lucide-react';
import styles from './PipelineSection.module.css';

const steps = [
    { icon: <MessageSquareText size={22} />, label: 'Intent Analysis', desc: 'AI validates your request', color: '#00f0ff' },
    { icon: <Database size={22} />, label: 'Template Selection', desc: 'RAG-powered matching', color: '#8b5cf6' },
    { icon: <BrainCircuit size={22} />, label: 'Code Generation', desc: 'Multi-agent AI collaboration', color: '#00ff87' },
    { icon: <PenTool size={22} />, label: 'Visual Editing', desc: 'WASM-powered live editor', color: '#ff9500' },
    { icon: <ShieldCheck size={22} />, label: 'Security Audit', desc: 'DevSecOps vulnerability scan', color: '#ff006e' },
    { icon: <TestTubeDiagonal size={22} />, label: 'AI Testing', desc: 'Automated test generation', color: '#3b82f6' },
    { icon: <Gauge size={22} />, label: 'Optimization', desc: 'Gas & performance tuning', color: '#00f0ff' },
    { icon: <Lock size={22} />, label: 'Final Validation', desc: 'Security gates & scoring', color: '#8b5cf6' },
    { icon: <Rocket size={22} />, label: 'Deployment', desc: 'Multi-chain deploy', color: '#00ff87' },
];

export default function PipelineSection() {
    const ref = useRef(null);
    const isInView = useInView(ref, { once: true, margin: '-100px' });

    return (
        <section id="pipeline" className={styles.section}>
            <div className={styles.container} ref={ref}>
                {/* Header */}
                <motion.div
                    className={styles.header}
                    initial={{ opacity: 0, y: 40 }}
                    animate={isInView ? { opacity: 1, y: 0 } : {}}
                    transition={{ duration: 0.8 }}
                >
                    <span className={styles.tag}>⚡ Automated Pipeline</span>
                    <h2 className={styles.title}>
                        From Idea to Deployment
                        <br />
                        <span className={styles.titleGradient}>In One Seamless Flow</span>
                    </h2>
                    <p className={styles.subtitle}>
                        Nine intelligent steps transform your plain-language description into a
                        production-ready, audited smart contract.
                    </p>
                </motion.div>

                {/* Pipeline */}
                <div className={styles.pipeline}>
                    {/* Animated line */}
                    <motion.div
                        className={styles.pipelineLine}
                        initial={{ scaleX: 0 }}
                        animate={isInView ? { scaleX: 1 } : {}}
                        transition={{ duration: 2, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    />

                    {steps.map((step, i) => (
                        <motion.div
                            key={step.label}
                            className={styles.step}
                            initial={{ opacity: 0, y: 30 }}
                            animate={isInView ? { opacity: 1, y: 0 } : {}}
                            transition={{ duration: 0.5, delay: 0.3 + i * 0.12 }}
                            style={{ '--step-color': step.color } as React.CSSProperties}
                        >
                            <motion.div
                                className={styles.stepNode}
                                whileHover={{ scale: 1.15, boxShadow: `0 0 30px color-mix(in srgb, ${step.color} 40%, transparent)` }}
                                transition={{ type: 'spring', stiffness: 400 }}
                            >
                                {step.icon}
                                <div className={styles.stepPulse} />
                            </motion.div>
                            <span className={styles.stepNum}>{String(i + 1).padStart(2, '0')}</span>
                            <span className={styles.stepLabel}>{step.label}</span>
                            <span className={styles.stepDesc}>{step.desc}</span>
                        </motion.div>
                    ))}
                </div>
            </div>
        </section>
    );
}
