'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Play, CheckCircle2, AlertCircle, RefreshCw, XCircle } from 'lucide-react';
import styles from './SimulationPanel.module.css';

interface Scenario {
    id: string;
    name: string;
    status: 'pending' | 'running' | 'success' | 'failure';
    gasUsed?: string;
    error?: string;
}

export default function SimulationPanel() {
    const [scenarios, setScenarios] = useState<Scenario[]>([
        { id: 'mint', name: 'Mint 1000 Tokens', status: 'pending' },
        { id: 'transfer', name: 'Transfer to Alice', status: 'pending' },
        { id: 'burn', name: 'Burn exceeds balance', status: 'pending' },
        { id: 'pause', name: 'Pause transfer (Owner)', status: 'pending' },
    ]);
    const [isRunning, setIsRunning] = useState(false);

    const runSimulation = () => {
        setIsRunning(true);
        setScenarios(s => s.map(sc => ({ ...sc, status: 'pending', gasUsed: undefined, error: undefined })));

        scenarios.forEach((sc, i) => {
            setTimeout(() => {
                setScenarios(prev => prev.map(s => {
                    if (s.id !== sc.id) return s;
                    if (s.id === 'burn') return { ...s, status: 'success', error: 'Reverted as expected: "Burn exceeds balance"' };
                    return { ...s, status: 'success', gasUsed: `${(45000 + Math.random() * 10000).toFixed(0)}` };
                }));
                if (i === scenarios.length - 1) setIsRunning(false);
            }, (i + 1) * 1200);
        });
    };

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <div className={styles.titleGroup}>
                    <Play size={14} className={styles.headerIcon} />
                    <span>Simulation Runner</span>
                </div>
                <button
                    className={styles.runBtn}
                    onClick={runSimulation}
                    disabled={isRunning}
                >
                    {isRunning ? <RefreshCw size={12} className={styles.spin} /> : <Play size={12} />}
                    {isRunning ? 'Running...' : 'Run All'}
                </button>
            </div>

            <div className={styles.scenarios}>
                {scenarios.map((sc) => (
                    <div key={sc.id} className={`${styles.scenario} ${styles[sc.status]}`}>
                        <div className={styles.statusIcon}>
                            {sc.status === 'pending' && <div className={styles.dot} />}
                            {sc.status === 'running' && <RefreshCw size={14} className={styles.spin} />}
                            {sc.status === 'success' && <CheckCircle2 size={14} />}
                            {sc.status === 'failure' && <XCircle size={14} />}
                        </div>

                        <div className={styles.info}>
                            <span className={styles.name}>{sc.name}</span>
                            {sc.gasUsed && <span className={styles.gas}>Gas: {sc.gasUsed}</span>}
                            {sc.error && <span className={styles.error}>{sc.error}</span>}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
