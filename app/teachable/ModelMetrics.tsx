'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, BarChart3, GitBranch, Target } from 'lucide-react';
import styles from './teachable.module.css';

interface ClassMetrics {
    classIndex: number;
    precision: number;
    recall: number;
    f1: number;
    support: number;
}

interface ModelMetricsProps {
    confusionMatrix: number[][];
    perClassMetrics: ClassMetrics[];
    classNames: string[];
    finalAccuracy: number;
    finalValAccuracy: number;
    finalLoss: number;
    finalValLoss: number | null;
}

export default function ModelMetrics({
    confusionMatrix,
    perClassMetrics,
    classNames,
    finalAccuracy,
    finalValAccuracy,
    finalLoss,
    finalValLoss
}: ModelMetricsProps) {
    const [activeTab, setActiveTab] = useState<'overview' | 'confusion' | 'details'>('overview');

    const formatPercent = (v: number) => `${(v * 100).toFixed(1)}%`;
    
    const macroAvg = {
        precision: perClassMetrics.reduce((a, b) => a + b.precision, 0) / perClassMetrics.length,
        recall: perClassMetrics.reduce((a, b) => a + b.recall, 0) / perClassMetrics.length,
        f1: perClassMetrics.reduce((a, b) => a + b.f1, 0) / perClassMetrics.length,
    };

    const weightedAvg = {
        precision: perClassMetrics.reduce((a, b) => a + b.precision * b.support, 0) / 
                   perClassMetrics.reduce((a, b) => a + b.support, 0),
        recall: perClassMetrics.reduce((a, b) => a + b.recall * b.support, 0) / 
                perClassMetrics.reduce((a, b) => a + b.support, 0),
        f1: perClassMetrics.reduce((a, b) => a + b.f1 * b.support, 0) / 
            perClassMetrics.reduce((a, b) => a + b.support, 0),
    };

    const getMatrixColor = (value: number, max: number) => {
        const intensity = value / max;
        return `rgba(0, 240, 255, ${0.1 + intensity * 0.9})`;
    };

    const maxConfusion = Math.max(...confusionMatrix.flat());

    return (
        <div className={styles.metricsContainer}>
            <div className={styles.metricsTabs}>
                <button 
                    className={`${styles.metricsTab} ${activeTab === 'overview' ? styles.active : ''}`}
                    onClick={() => setActiveTab('overview')}
                >
                    <BarChart3 size={14} />
                    Overview
                </button>
                <button 
                    className={`${styles.metricsTab} ${activeTab === 'confusion' ? styles.active : ''}`}
                    onClick={() => setActiveTab('confusion')}
                >
                    <GitBranch size={14} />
                    Confusion Matrix
                </button>
                <button 
                    className={`${styles.metricsTab} ${activeTab === 'details' ? styles.active : ''}`}
                    onClick={() => setActiveTab('details')}
                >
                    <Target size={14} />
                    Per-Class Metrics
                </button>
            </div>

            {activeTab === 'overview' && (
                <motion.div 
                    className={styles.metricsOverview}
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }}
                >
                    <div className={styles.metricsCards}>
                        <div className={styles.metricCard}>
                            <span className={styles.metricLabel}>Training Accuracy</span>
                            <span className={styles.metricValue}>{formatPercent(finalAccuracy)}</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricLabel}>Validation Accuracy</span>
                            <span className={`${styles.metricValue} ${finalValAccuracy > finalAccuracy - 0.1 ? styles.good : styles.warning}`}>
                                {formatPercent(finalValAccuracy)}
                            </span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricLabel}>Final Loss</span>
                            <span className={styles.metricValue}>{finalLoss.toFixed(4)}</span>
                        </div>
                        {finalValLoss !== null && (
                            <div className={styles.metricCard}>
                                <span className={styles.metricLabel}>Validation Loss</span>
                                <span className={styles.metricValue}>{finalValLoss.toFixed(4)}</span>
                            </div>
                        )}
                    </div>

                    <div className={styles.metricsSummary}>
                        <h4><Activity size={14} /> Overall Performance</h4>
                        <div className={styles.metricsTable}>
                            <div className={styles.tableHeader}>
                                <span>Metric</span>
                                <span>Macro Avg</span>
                                <span>Weighted Avg</span>
                            </div>
                            <div className={styles.tableRow}>
                                <span>Precision</span>
                                <span>{formatPercent(macroAvg.precision)}</span>
                                <span>{formatPercent(weightedAvg.precision)}</span>
                            </div>
                            <div className={styles.tableRow}>
                                <span>Recall</span>
                                <span>{formatPercent(macroAvg.recall)}</span>
                                <span>{formatPercent(weightedAvg.recall)}</span>
                            </div>
                            <div className={styles.tableRow}>
                                <span>F1-Score</span>
                                <span>{formatPercent(macroAvg.f1)}</span>
                                <span>{formatPercent(weightedAvg.f1)}</span>
                            </div>
                        </div>
                    </div>
                </motion.div>
            )}

            {activeTab === 'confusion' && (
                <motion.div 
                    className={styles.confusionMatrix}
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }}
                >
                    <div className={styles.matrixHeader}>
                        <span className={styles.matrixEmpty}></span>
                        {classNames.map((name, i) => (
                            <span key={i} className={styles.matrixLabel} title={name}>
                                {name.slice(0, 8)}{name.length > 8 ? '...' : ''}
                            </span>
                        ))}
                        <span className={styles.matrixLabel}>Predicted →</span>
                    </div>
                    {confusionMatrix.map((row, i) => (
                        <div key={i} className={styles.matrixRow}>
                            <span className={styles.matrixRowLabel} title={classNames[i]}>
                                {classNames[i].slice(0, 8)}{classNames[i].length > 8 ? '...' : ''}
                            </span>
                            {row.map((val, j) => (
                                <div 
                                    key={j} 
                                    className={styles.matrixCell}
                                    style={{ backgroundColor: getMatrixColor(val, maxConfusion) }}
                                    title={`True: ${classNames[i]}, Pred: ${classNames[j]}, Count: ${val}`}
                                >
                                    {val}
                                </div>
                            ))}
                        </div>
                    ))}
                    <div className={styles.matrixFooter}>Actual ↓</div>
                </motion.div>
            )}

            {activeTab === 'details' && (
                <motion.div 
                    className={styles.perClassMetrics}
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }}
                >
                    <div className={styles.metricsTable}>
                        <div className={styles.tableHeader5}>
                            <span>Class</span>
                            <span>Precision</span>
                            <span>Recall</span>
                            <span>F1-Score</span>
                            <span>Support</span>
                        </div>
                        {perClassMetrics.map((m, i) => (
                            <div key={i} className={styles.tableRow5}>
                                <span className={styles.className}>{classNames[i] || `Class ${i}`}</span>
                                <span className={m.precision > 0.8 ? styles.good : m.precision > 0.5 ? styles.ok : styles.poor}>
                                    {formatPercent(m.precision)}
                                </span>
                                <span className={m.recall > 0.8 ? styles.good : m.recall > 0.5 ? styles.ok : styles.poor}>
                                    {formatPercent(m.recall)}
                                </span>
                                <span className={m.f1 > 0.8 ? styles.good : m.f1 > 0.5 ? styles.ok : styles.poor}>
                                    {formatPercent(m.f1)}
                                </span>
                                <span>{m.support}</span>
                            </div>
                        ))}
                        <div className={styles.tableFooter5}>
                            <span>Macro Avg</span>
                            <span>{formatPercent(macroAvg.precision)}</span>
                            <span>{formatPercent(macroAvg.recall)}</span>
                            <span>{formatPercent(macroAvg.f1)}</span>
                            <span>-</span>
                        </div>
                        <div className={styles.tableFooter5}>
                            <span>Weighted Avg</span>
                            <span>{formatPercent(weightedAvg.precision)}</span>
                            <span>{formatPercent(weightedAvg.recall)}</span>
                            <span>{formatPercent(weightedAvg.f1)}</span>
                            <span>-</span>
                        </div>
                    </div>
                </motion.div>
            )}
        </div>
    );
}
