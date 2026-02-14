'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BrainCircuit, CheckCircle2, Loader2, AlertCircle, ChevronRight } from 'lucide-react';
import styles from './AgentOrchestrator.module.css';

interface Agent {
    id: string;
    name: string;
    role: string;
    status: 'idle' | 'running' | 'done' | 'error';
    progress: number;
    color: string;
    log?: string;
}

const initialAgents: Agent[] = [
    { id: 'coordinator', name: 'Coordinator', role: 'Pipeline orchestration', status: 'idle', progress: 0, color: '#00f0ff' },
    { id: 'analyzer', name: 'Analyzer', role: 'Intent analysis & validation', status: 'idle', progress: 0, color: '#8b5cf6' },
    { id: 'generator', name: 'Generator', role: 'Code generation', status: 'idle', progress: 0, color: '#00ff87' },
    { id: 'security', name: 'Security', role: 'Vulnerability scanning', status: 'idle', progress: 0, color: '#ff006e' },
    { id: 'tester', name: 'QA Tester', role: 'Automated test generation', status: 'idle', progress: 0, color: '#3b82f6' },
    { id: 'optimizer', name: 'Optimizer', role: 'Gas & performance tuning', status: 'idle', progress: 0, color: '#ff9500' },
];

interface Props {
    isActive: boolean;
}

export default function AgentOrchestrator({ isActive }: Props) {
    const [agents, setAgents] = useState<Agent[]>(initialAgents);
    const [currentMessage, setCurrentMessage] = useState('');

    useEffect(() => {
        if (!isActive) return;

        // Reset agents when a new generation starts
        setAgents(initialAgents.map(a => ({ ...a, status: 'idle', progress: 0, log: undefined })));
        setCurrentMessage('');

        const messages = [
            'Coordinator: Initiating pipeline...',
            'Analyzer: Parsing user intent...',
            'Analyzer: Intent validated with 97% confidence',
            'Generator: Selecting ERC20 + Burnable template...',
            'Generator: Generating contract code...',
            'Security: Running vulnerability scan...',
            'Security: No critical vulnerabilities found',
            'Tester: Generating test suite...',
            'Tester: 24/24 tests passed',
            'Optimizer: Analyzing gas consumption...',
            'Optimizer: Reduced gas by 15%',
            'Coordinator: All checks passed ✓',
        ];

        const sequence = [
            { agent: 'coordinator', status: 'running' as const, progress: 30, msgIdx: 0 },
            { agent: 'analyzer', status: 'running' as const, progress: 50, msgIdx: 1 },
            { agent: 'coordinator', status: 'running' as const, progress: 40, msgIdx: 0 },
            { agent: 'analyzer', status: 'done' as const, progress: 100, msgIdx: 2 },
            { agent: 'generator', status: 'running' as const, progress: 30, msgIdx: 3 },
            { agent: 'generator', status: 'running' as const, progress: 70, msgIdx: 4 },
            { agent: 'generator', status: 'done' as const, progress: 100, msgIdx: 4 },
            { agent: 'security', status: 'running' as const, progress: 60, msgIdx: 5 },
            { agent: 'security', status: 'done' as const, progress: 100, msgIdx: 6 },
            { agent: 'tester', status: 'running' as const, progress: 50, msgIdx: 7 },
            { agent: 'tester', status: 'done' as const, progress: 100, msgIdx: 8 },
            { agent: 'optimizer', status: 'running' as const, progress: 60, msgIdx: 9 },
            { agent: 'optimizer', status: 'done' as const, progress: 100, msgIdx: 10 },
            { agent: 'coordinator', status: 'done' as const, progress: 100, msgIdx: 11 },
        ];

        let step = 0;
        const interval = setInterval(() => {
            if (step >= sequence.length) {
                clearInterval(interval);
                return;
            }
            const s = sequence[step];
            setAgents((prev) =>
                prev.map((a) =>
                    a.id === s.agent ? { ...a, status: s.status, progress: s.progress, log: messages[s.msgIdx] } : a
                )
            );
            setCurrentMessage(messages[s.msgIdx]);
            step++;
        }, 1200);

        return () => clearInterval(interval);
    }, [isActive]);

    const getStatusIcon = (status: Agent['status']) => {
        switch (status) {
            case 'running': return <Loader2 size={14} className={styles.spinnerIcon} />;
            case 'done': return <CheckCircle2 size={14} />;
            case 'error': return <AlertCircle size={14} />;
            default: return <div className={styles.idleDot} />;
        }
    };

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <BrainCircuit size={16} className={styles.headerIcon} />
                <span>Multi-Agent Orchestration (A2A)</span>
                <span className={styles.protocol}>A2A Protocol</span>
            </div>

            <div className={styles.agents}>
                {agents.map((agent) => (
                    <motion.div
                        key={agent.id}
                        className={`${styles.agent} ${styles[agent.status]}`}
                        style={{ '--agent-color': agent.color } as React.CSSProperties}
                        layout
                    >
                        <div className={styles.agentHeader}>
                            <div className={styles.agentStatus}>
                                {getStatusIcon(agent.status)}
                            </div>
                            <div className={styles.agentInfo}>
                                <span className={styles.agentName}>{agent.name}</span>
                                <span className={styles.agentRole}>{agent.role}</span>
                            </div>
                            <ChevronRight size={14} className={styles.agentArrow} />
                        </div>
                        {agent.status !== 'idle' && (
                            <motion.div
                                className={styles.progressBar}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                            >
                                <motion.div
                                    className={styles.progressFill}
                                    animate={{ width: `${agent.progress}%` }}
                                    transition={{ duration: 0.5 }}
                                />
                            </motion.div>
                        )}
                        <AnimatePresence>
                            {agent.log && agent.status !== 'idle' && (
                                <motion.div
                                    className={styles.agentLog}
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                >
                                    <span>{agent.log}</span>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </motion.div>
                ))}
            </div>

            {/* Live Message */}
            <AnimatePresence mode="wait">
                {currentMessage && (
                    <motion.div
                        key={currentMessage}
                        className={styles.liveMessage}
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                    >
                        <div className={styles.liveDot} />
                        <span className={styles.liveText}>{currentMessage}</span>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
