'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import {
    Workflow, BrainCircuit, MessageSquareText, Database,
    Settings2, PenTool, ShieldCheck, TestTubeDiagonal,
    Gauge, ScrollText, Lock, BarChart3, BookOpen,
} from 'lucide-react';
import styles from './FeaturesGrid.module.css';

const features = [
    {
        icon: <Workflow size={24} />,
        title: 'Intelligent Pipeline Orchestration',
        description: 'Automated step-by-step process via n8n and event-driven architecture — from analysis to deployment.',
        color: '#00f0ff',
        accent: 'rgba(0, 240, 255, 0.1)',
        span: 'wide',
    },
    {
        icon: <BrainCircuit size={24} />,
        title: 'Multi-Agent AI (A2A)',
        description: 'Specialized AI agents collaborate asynchronously under a coordinator using the A2A protocol.',
        color: '#8b5cf6',
        accent: 'rgba(139, 92, 246, 0.1)',
        span: 'normal',
    },
    {
        icon: <MessageSquareText size={24} />,
        title: 'Intent Validation',
        description: 'AI analyzes your request for coherence and feasibility with smart reformulation and confidence scoring.',
        color: '#00ff87',
        accent: 'rgba(0, 255, 135, 0.1)',
        span: 'normal',
    },
    {
        icon: <Database size={24} />,
        title: 'RAG Template Selection',
        description: 'Intelligent selection from audited, versioned templates (ERC20, DAO, Escrow...) using Retrieval Augmented Generation.',
        color: '#ff9500',
        accent: 'rgba(255, 149, 0, 0.1)',
        span: 'normal',
    },
    {
        icon: <Settings2 size={24} />,
        title: 'Flexible AI Configuration',
        description: 'Choose your AI model — cloud or self-hosted — with encrypted personal API keys or platform credits.',
        color: '#3b82f6',
        accent: 'rgba(59, 130, 246, 0.1)',
        span: 'normal',
    },
    {
        icon: <PenTool size={24} />,
        title: 'Visual AI-Assisted Editor',
        description: 'Modify contracts visually with real-time validation via WebAssembly and automatic AI code updates.',
        color: '#ff006e',
        accent: 'rgba(255, 0, 110, 0.1)',
        span: 'wide',
    },
    {
        icon: <ShieldCheck size={24} />,
        title: 'Role & Permission Management',
        description: 'Auto-defined roles (owner, admin, multisig, DAO) with DevSecOps and Solidity vulnerability detection.',
        color: '#00ff87',
        accent: 'rgba(0, 255, 135, 0.1)',
        span: 'normal',
    },
    {
        icon: <TestTubeDiagonal size={24} />,
        title: 'Automated AI Testing',
        description: 'Client-side simulation via WASM, full backend testing with Hardhat/Foundry and AI-generated test suites.',
        color: '#00f0ff',
        accent: 'rgba(0, 240, 255, 0.1)',
        span: 'normal',
    },
    {
        icon: <Gauge size={24} />,
        title: 'AI Code Optimization',
        description: 'Automated gas, performance, and readability optimization with regression testing to prevent breakage.',
        color: '#8b5cf6',
        accent: 'rgba(139, 92, 246, 0.1)',
        span: 'normal',
    },
    {
        icon: <ScrollText size={24} />,
        title: 'Event Sourcing Traceability',
        description: 'Every decision logged via event sourcing — structured, consultable, and exportable audit trail.',
        color: '#ff9500',
        accent: 'rgba(255, 149, 0, 0.1)',
        span: 'normal',
    },
    {
        icon: <Lock size={24} />,
        title: 'DevSecOps Security Gates',
        description: 'Deployment only when all AI agents approve and all DevSecOps security gates pass.',
        color: '#ff006e',
        accent: 'rgba(255, 0, 110, 0.1)',
        span: 'wide',
    },
    {
        icon: <BarChart3 size={24} />,
        title: 'Global Reliability Score',
        description: 'Composite score based on security, tests, complexity, and gas optimization — displayed in-app.',
        color: '#3b82f6',
        accent: 'rgba(59, 130, 246, 0.1)',
        span: 'normal',
    },
    {
        icon: <BookOpen size={24} />,
        title: 'Explain the Contract',
        description: 'AI-powered natural language explanations and diagrams for non-technical stakeholders.',
        color: '#00f0ff',
        accent: 'rgba(0, 240, 255, 0.1)',
        span: 'normal',
    },
];

export default function FeaturesGrid() {
    const ref = useRef(null);
    const isInView = useInView(ref, { once: true, margin: '-100px' });

    return (
        <section id="features" className={styles.section}>
            <div className={styles.container} ref={ref}>
                {/* Section Header */}
                <motion.div
                    className={styles.header}
                    initial={{ opacity: 0, y: 40 }}
                    animate={isInView ? { opacity: 1, y: 0 } : {}}
                    transition={{ duration: 0.8 }}
                >
                    <span className={styles.tag}>✦ 13 AI-Powered Features</span>
                    <h2 className={styles.title}>
                        Everything You Need to Build
                        <br />
                        <span className={styles.titleGradient}>Bulletproof Smart Contracts</span>
                    </h2>
                    <p className={styles.subtitle}>
                        From intent validation to deployment — each step is automated, secured, and
                        optimized by specialized AI agents.
                    </p>
                </motion.div>

                {/* Grid */}
                <div className={styles.grid}>
                    {features.map((feature, i) => (
                        <motion.div
                            key={feature.title}
                            className={`${styles.card} ${feature.span === 'wide' ? styles.cardWide : ''}`}
                            initial={{ opacity: 0, y: 40 }}
                            animate={isInView ? { opacity: 1, y: 0 } : {}}
                            transition={{ duration: 0.6, delay: i * 0.06 }}
                            whileHover={{ y: -6, transition: { duration: 0.3 } }}
                            style={{ '--feature-color': feature.color, '--feature-accent': feature.accent } as React.CSSProperties}
                        >
                            <div className={styles.cardInner}>
                                <div className={styles.iconWrapper}>
                                    {feature.icon}
                                    <div className={styles.iconGlow} />
                                </div>
                                <h3 className={styles.cardTitle}>{feature.title}</h3>
                                <p className={styles.cardDesc}>{feature.description}</p>
                                <div className={styles.cardLine} />
                            </div>
                            <div className={styles.cardHoverGlow} />
                        </motion.div>
                    ))}
                </div>
            </div>
        </section>
    );
}
