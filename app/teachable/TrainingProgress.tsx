'use client';

import { useMemo } from 'react';
import { BrainCircuit, Square, TrendingDown, Target } from 'lucide-react';
import styles from './teachable.module.css';

export interface TrainingLog {
    epoch: number;
    loss: number;
    accuracy: number;
}

interface TrainingProgressProps {
    currentEpoch: number;
    totalEpochs: number;
    logs: TrainingLog[];
    isTraining: boolean;
    onStop: () => void;
}

export default function TrainingProgress({ currentEpoch, totalEpochs, logs, isTraining, onStop }: TrainingProgressProps) {
    const progress = totalEpochs > 0 ? (currentEpoch / totalEpochs) * 100 : 0;
    const latestLog = logs[logs.length - 1];

    // Compute chart data (last 50 epochs for display)
    const chartLogs = useMemo(() => logs.slice(-50), [logs]);
    const maxLoss = useMemo(() => Math.max(...chartLogs.map(l => l.loss), 0.01), [chartLogs]);

    return (
        <div className={styles.trainingPanel}>
            <div className={styles.trainingHeader}>
                <div className={styles.trainingTitle}>
                    <BrainCircuit size={18} className={isTraining ? styles.pulseIcon : ''} />
                    <span>{isTraining ? 'Training in Progress...' : 'Training Complete'}</span>
                </div>
                {isTraining && (
                    <button className={styles.stopBtn} onClick={onStop}>
                        <Square size={14} /> Stop
                    </button>
                )}
            </div>

            {/* Progress Bar */}
            <div className={styles.progressBarContainer}>
                <div className={styles.progressBarFill} style={{ width: `${progress}%` }} />
            </div>
            <div className={styles.progressStats}>
                <span>Epoch {currentEpoch} / {totalEpochs}</span>
                <span>{progress.toFixed(0)}%</span>
            </div>

            {/* Stats Cards */}
            {latestLog && (
                <div className={styles.statsGrid}>
                    <div className={styles.statCard}>
                        <div className={styles.statIcon}><TrendingDown size={14} /></div>
                        <div className={styles.statInfo}>
                            <span className={styles.statLabel}>Loss</span>
                            <span className={styles.statValue}>{latestLog.loss.toFixed(4)}</span>
                        </div>
                    </div>
                    <div className={styles.statCard}>
                        <div className={styles.statIcon}><Target size={14} /></div>
                        <div className={styles.statInfo}>
                            <span className={styles.statLabel}>Accuracy</span>
                            <span className={styles.statValue}>{(latestLog.accuracy * 100).toFixed(1)}%</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Mini Chart (SVG sparkline of loss) */}
            {chartLogs.length > 1 && (
                <div className={styles.miniChart}>
                    <svg viewBox={`0 0 ${chartLogs.length * 4} 40`} className={styles.sparkline} preserveAspectRatio="none">
                        {/* Loss line */}
                        <polyline
                            fill="none"
                            stroke="#8b5cf6"
                            strokeWidth="1.5"
                            points={chartLogs.map((l, i) =>
                                `${i * 4},${40 - (l.loss / maxLoss) * 36}`
                            ).join(' ')}
                        />
                        {/* Accuracy line */}
                        <polyline
                            fill="none"
                            stroke="#00f0ff"
                            strokeWidth="1.5"
                            points={chartLogs.map((l, i) =>
                                `${i * 4},${40 - l.accuracy * 36}`
                            ).join(' ')}
                        />
                    </svg>
                    <div className={styles.chartLegend}>
                        <span><span className={styles.legendDot} style={{ background: '#8b5cf6' }} /> Loss</span>
                        <span><span className={styles.legendDot} style={{ background: '#00f0ff' }} /> Accuracy</span>
                    </div>
                </div>
            )}
        </div>
    );
}
