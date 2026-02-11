'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { MessageSquare, Cpu, Rocket } from 'lucide-react';
import styles from './HowItWorks.module.css';

const steps = [
    {
        num: '01',
        icon: <MessageSquare size={32} />,
        title: 'Describe Your Contract',
        description:
            'Use plain language to describe what your smart contract should do. Our AI validates your intent, checks feasibility, and reformulates for precision.',
        color: '#00f0ff',
        visual: (
            <div className={styles.visual1}>
                <div className={styles.chatBubble}>
                    <span className={styles.userLabel}>You</span>
                    <p>Create an ERC20 token with a max supply of 1M, burnable, with owner-only minting</p>
                </div>
                <div className={`${styles.chatBubble} ${styles.aiBubble}`}>
                    <span className={styles.aiLabel}>PromptChain AI</span>
                    <p>✓ Intent validated • Confidence: 97% • Template: ERC20 + Burnable + Ownable</p>
                </div>
            </div>
        ),
    },
    {
        num: '02',
        icon: <Cpu size={32} />,
        title: 'AI Agents Build & Secure',
        description:
            '13 specialized AI agents collaborate to generate, test, audit, and optimize your contract. Every step is traced, every decision logged.',
        color: '#8b5cf6',
        visual: (
            <div className={styles.visual2}>
                {['Analyzer', 'Generator', 'Security', 'Tester', 'Optimizer'].map((agent, i) => (
                    <motion.div
                        key={agent}
                        className={styles.agentCard}
                        initial={{ opacity: 0, scale: 0.8 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        transition={{ delay: i * 0.1 }}
                        viewport={{ once: true }}
                    >
                        <div className={styles.agentDot} style={{ animationDelay: `${i * 0.5}s` }} />
                        <span>{agent}</span>
                    </motion.div>
                ))}
            </div>
        ),
    },
    {
        num: '03',
        icon: <Rocket size={32} />,
        title: 'Review & Deploy',
        description:
            'Review your contract with AI-powered explanations and visual diagrams. Once all security gates pass, deploy to any supported blockchain.',
        color: '#00ff87',
        visual: (
            <div className={styles.visual3}>
                <div className={styles.scoreCard}>
                    <div className={styles.scoreRing}>
                        <svg viewBox="0 0 120 120">
                            <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
                            <motion.circle
                                cx="60"
                                cy="60"
                                r="52"
                                fill="none"
                                stroke="url(#scoreGradient)"
                                strokeWidth="8"
                                strokeLinecap="round"
                                strokeDasharray="327"
                                strokeDashoffset="327"
                                initial={{ strokeDashoffset: 327 }}
                                whileInView={{ strokeDashoffset: 33 }}
                                viewport={{ once: true }}
                                transition={{ duration: 2, delay: 0.5 }}
                                transform="rotate(-90 60 60)"
                            />
                            <defs>
                                <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#00f0ff" />
                                    <stop offset="50%" stopColor="#8b5cf6" />
                                    <stop offset="100%" stopColor="#00ff87" />
                                </linearGradient>
                            </defs>
                        </svg>
                        <span className={styles.scoreValue}>98</span>
                    </div>
                    <span className={styles.scoreLabel}>Reliability Score</span>
                </div>
                <div className={styles.chains}>
                    {['Ethereum', 'Polygon', 'BSC', 'Arbitrum', 'Base'].map((chain) => (
                        <span key={chain} className={styles.chainBadge}>{chain}</span>
                    ))}
                </div>
            </div>
        ),
    },
];

export default function HowItWorks() {
    const ref = useRef(null);
    const isInView = useInView(ref, { once: true, margin: '-100px' });

    return (
        <section id="how-it-works" className={styles.section}>
            <div className={styles.container} ref={ref}>
                {/* Header */}
                <motion.div
                    className={styles.header}
                    initial={{ opacity: 0, y: 40 }}
                    animate={isInView ? { opacity: 1, y: 0 } : {}}
                    transition={{ duration: 0.8 }}
                >
                    <span className={styles.tag}>🚀 Simple, Yet Powerful</span>
                    <h2 className={styles.sectionTitle}>
                        Three Steps to
                        <br />
                        <span className={styles.titleGradient}>Production-Ready Contracts</span>
                    </h2>
                </motion.div>

                {/* Steps */}
                <div className={styles.steps}>
                    {steps.map((step, i) => (
                        <motion.div
                            key={step.num}
                            className={styles.stepRow}
                            initial={{ opacity: 0, y: 60 }}
                            animate={isInView ? { opacity: 1, y: 0 } : {}}
                            transition={{ duration: 0.7, delay: 0.2 + i * 0.15 }}
                        >
                            <div className={styles.stepContent}>
                                <div className={styles.stepNum} style={{ color: step.color }}>
                                    {step.num}
                                </div>
                                <div className={styles.stepIcon} style={{ color: step.color, borderColor: `${step.color}33` }}>
                                    {step.icon}
                                </div>
                                <h3 className={styles.stepTitle}>{step.title}</h3>
                                <p className={styles.stepDesc}>{step.description}</p>
                            </div>
                            <div className={styles.stepVisual}>
                                {step.visual}
                            </div>
                        </motion.div>
                    ))}
                </div>
            </div>
        </section>
    );
}
