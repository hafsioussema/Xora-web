'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BrainCircuit, CheckCircle2, Loader2, AlertCircle, ChevronRight } from 'lucide-react';
import styles from './AgentOrchestrator.module.css';
import { AnalysisResponse } from '@/types/analysis';
import { CodeGenerationResponse, SecurityAuditResult } from '@/lib/api/integration';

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
    currentStep: number;
    analysisData?: AnalysisResponse | null;
    codeGeneration?: CodeGenerationResponse | null;
    securityAudit?: SecurityAuditResult | null;
}

export default function AgentOrchestrator({ currentStep, analysisData, codeGeneration, securityAudit }: Props) {
    const [agents, setAgents] = useState<Agent[]>(initialAgents);
    const [currentMessage, setCurrentMessage] = useState('');

    useEffect(() => {
        // Derive agent states from real props
        setAgents(prev => prev.map(agent => {
            let status: Agent['status'] = 'idle';
            let progress = 0;
            let log = undefined;

            switch (agent.id) {
                case 'coordinator':
                    // Always active if started, done if complete
                    if (currentStep > 0 && currentStep < 8) {
                        status = 'running';
                        progress = (currentStep / 8) * 100;
                        log = `Orchestrating step ${currentStep}/8...`;
                    } else if (currentStep >= 8) {
                        status = 'done';
                        progress = 100;
                        log = 'Pipeline completed successfully';
                    }
                    break;

                case 'analyzer':
                    if (currentStep === 1) {
                        status = 'running';
                        progress = 60;
                        log = 'Analyzing prompt intent...';
                    } else if (currentStep > 1 || analysisData) {
                        status = 'done';
                        progress = 100;
                        log = analysisData ? `Intent: ${analysisData.detectedType} (${Math.round(analysisData.confidenceScore)}%)` : 'Analysis complete';
                    }
                    break;

                case 'generator':
                    // Typically step 2 (Template) and 3 (Generation)
                    if (currentStep === 2) {
                        status = 'idle'; // Waiting for template selection
                        log = 'Waiting for template selection...';
                    } else if (currentStep === 3) {
                        status = 'running';
                        progress = 50;
                        log = 'Generating Solidity code...';
                    } else if (currentStep > 3 || codeGeneration) {
                        status = 'done';
                        progress = 100;
                        log = codeGeneration ? `Generated ${codeGeneration.codeGeneration.code.split('\n').length} lines` : 'Code generated';
                    }
                    break;

                case 'security':
                    // Analysis done after generation? In existing flow, maybe step 4
                    if (currentStep === 4) {
                        status = 'running';
                        progress = 40;
                        log = 'Scanning for vulnerabilities...';
                    } else if (currentStep > 4 || securityAudit) {
                        status = 'done';
                        progress = 100;
                        log = securityAudit ? `Found ${securityAudit.vulnerabilities.length} issues` : 'Scan complete';
                    }
                    break;

                case 'tester':
                    // Usually compile check
                    if (currentStep === 5) {
                        status = 'running';
                        progress = 80;
                        log = 'Compiling and verifying...';
                    } else if (currentStep > 5 || (codeGeneration?.codeGeneration?.compilation?.success)) {
                        status = 'done';
                        progress = 100;
                        log = 'Compilation successful';
                    }
                    break;

                case 'optimizer':
                    if (currentStep === 6) {
                        status = 'running';
                        progress = 70;
                        log = 'Optimizing gas usage...';
                    } else if (currentStep > 6 || (securityAudit?.gasOptimizations)) {
                        status = 'done';
                        progress = 100;
                        log = securityAudit?.gasOptimizations ? `${securityAudit.gasOptimizations.length} optimizations found` : 'Optimization complete';
                    }
                    break;
            }

            // Keep 'idle' if step is 0
            if (currentStep === 0) {
                status = 'idle';
                progress = 0;
                log = undefined;
            }

            return { ...agent, status, progress, log };
        }));

        // Update main message
        if (currentStep === 1) setCurrentMessage('Analyzer: Processing user requirement...');
        else if (currentStep === 3) setCurrentMessage('Generator: Writing smart contract code...');
        else if (currentStep === 4) setCurrentMessage('Security: Auditing contract safety...');
        else if (currentStep === 8) setCurrentMessage('Coordinator: All systems go. Ready to deploy.');

    }, [currentStep, analysisData, codeGeneration, securityAudit]);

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
