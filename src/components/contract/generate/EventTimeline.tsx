'use client';

import { motion } from 'framer-motion';
import { Clock, CheckCircle2, AlertTriangle, ArrowRight, BrainCircuit } from 'lucide-react';
import styles from './EventTimeline.module.css';

interface EventItem {
    time: string;
    agent: string;
    message: string;
    type: 'info' | 'success' | 'warning';
}

interface Props {
    currentStep: number;
}

export default function EventTimeline({ currentStep }: Props) {
    const events: EventItem[] = [
        { time: '00:00', agent: 'System', message: 'Pipeline initialized', type: 'info' },
        { time: '00:01', agent: 'Analyzer', message: 'User intent received', type: 'info' },
        { time: '00:03', agent: 'Analyzer', message: 'Intent validated — 97% confidence', type: 'success' },
        { time: '00:05', agent: 'RAG Engine', message: 'Template matched: ERC20+Burnable+Ownable', type: 'info' },
        { time: '00:08', agent: 'Generator', message: 'Code generation started', type: 'info' },
        { time: '00:14', agent: 'Generator', message: 'Contract generated (48 lines)', type: 'success' },
        { time: '00:16', agent: 'Security', message: 'Vulnerability scan started', type: 'info' },
        { time: '00:21', agent: 'Security', message: 'No vulnerabilities found', type: 'success' },
        { time: '00:23', agent: 'QA Tester', message: 'Test suite generated (24 tests)', type: 'info' },
        { time: '00:28', agent: 'QA Tester', message: 'All 24 tests passed ✓', type: 'success' },
        { time: '00:30', agent: 'Optimizer', message: 'Gas reduced by 15%', type: 'success' },
        { time: '00:32', agent: 'Coordinator', message: 'All gates passed — ready to deploy', type: 'success' },
    ];

    const visibleEvents = events.slice(0, Math.min(currentStep * 2 + 2, events.length));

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
                {visibleEvents.map((event, i) => (
                    <motion.div
                        key={i}
                        className={`${styles.event} ${styles[event.type]}`}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.03 }}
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
                ))}
            </div>
        </div>
    );
}
