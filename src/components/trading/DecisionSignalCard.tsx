'use client';

import { motion } from 'framer-motion';
import styles from './trading.module.css';

type DecisionAction = 'buy' | 'sell' | 'wait';

type RiskGateStatus = 'pass' | 'adjusted' | 'blocked';

export interface DecisionSignalCardData {
    signal_id: string;
    symbol: string;
    timeframe: string;
    action: DecisionAction;
    confidence: number;
    position_size_pct: number;
    stop_loss?: number | null;
    take_profit?: number | null;
    reasons: string[];
    risk_gate: {
        status: RiskGateStatus;
        blocked_reasons: string[];
        adjusted_fields: Record<string, string | number>;
    };
}

interface DecisionSignalCardProps {
    recommendation: DecisionSignalCardData | null;
    loading: boolean;
    error?: string;
    onGenerate: () => Promise<void> | void;
    onMarkOutcome: (outcome: 'profit' | 'loss' | 'neutral') => Promise<void> | void;
    onExecuteSandbox: () => Promise<void> | void;
}

function actionColor(action: DecisionAction | undefined): string {
    if (action === 'buy') return '#22c55e';
    if (action === 'sell') return '#ef4444';
    if (action === 'wait') return '#f59e0b';
    return '#9ca3af';
}

function riskColor(status: RiskGateStatus | undefined): string {
    if (status === 'pass') return '#22c55e';
    if (status === 'adjusted') return '#f59e0b';
    if (status === 'blocked') return '#ef4444';
    return '#9ca3af';
}

export default function DecisionSignalCard({
    recommendation,
    loading,
    error,
    onGenerate,
    onMarkOutcome,
    onExecuteSandbox,
}: DecisionSignalCardProps) {
    return (
        <motion.div className={styles.card} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Decision API Signal Card</span>
                <button className={styles.refreshBtn} onClick={onGenerate} disabled={loading}>
                    {loading ? 'Running...' : 'Generate Recommendation'}
                </button>
            </div>

            {!recommendation && !loading && !error && (
                <div style={{ color: '#9ca3af', fontSize: '0.86rem' }}>
                    No active recommendation yet. Generate one to display action, confidence, risk and rationale.
                </div>
            )}

            {error && <div style={{ color: '#f59e0b', fontSize: '0.82rem' }}>{error}</div>}

            {recommendation && (
                <div style={{ display: 'grid', gap: 12 }}>
                    <div className={styles.p0KpiGrid}>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue} style={{ color: actionColor(recommendation.action) }}>
                                {recommendation.action.toUpperCase()}
                            </span>
                            <span className={styles.metricLabel}>Action</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{(recommendation.confidence * 100).toFixed(1)}%</span>
                            <span className={styles.metricLabel}>Confidence</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue}>{recommendation.position_size_pct.toFixed(2)}%</span>
                            <span className={styles.metricLabel}>Size</span>
                        </div>
                        <div className={styles.metricCard}>
                            <span className={styles.metricValue} style={{ color: riskColor(recommendation.risk_gate.status) }}>
                                {recommendation.risk_gate.status.toUpperCase()}
                            </span>
                            <span className={styles.metricLabel}>Risk Gate</span>
                        </div>
                    </div>

                    <div style={{ fontSize: '0.8rem', color: '#9ca3af' }}>
                        SL: {recommendation.stop_loss ?? '-'} | TP: {recommendation.take_profit ?? '-'} | Signal ID: {recommendation.signal_id}
                    </div>

                    <div>
                        <div style={{ color: '#9ca3af', fontSize: '0.72rem', marginBottom: 6 }}>RATIONALE</div>
                        <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.82rem', color: '#e5e7eb' }}>
                            {recommendation.reasons.slice(0, 6).map((reason, idx) => (
                                <li key={`${recommendation.signal_id}-reason-${idx}`}>{reason}</li>
                            ))}
                        </ul>
                    </div>

                    {recommendation.risk_gate.blocked_reasons?.length > 0 && (
                        <div style={{ color: '#fca5a5', fontSize: '0.8rem' }}>
                            Blocked reasons: {recommendation.risk_gate.blocked_reasons.join(' | ')}
                        </div>
                    )}

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button className={styles.refreshBtn} onClick={() => onMarkOutcome('profit')}>Mark Profit</button>
                        <button className={styles.refreshBtn} onClick={() => onMarkOutcome('loss')}>Mark Loss</button>
                        <button className={styles.refreshBtn} onClick={() => onMarkOutcome('neutral')}>Mark Neutral</button>
                        <button
                            className={styles.refreshBtn}
                            onClick={onExecuteSandbox}
                            disabled={recommendation.action === 'wait'}
                        >
                            Execute in Sandbox
                        </button>
                    </div>
                </div>
            )}
        </motion.div>
    );
}
