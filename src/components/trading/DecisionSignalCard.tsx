'use client';

import { motion } from 'framer-motion';
import { useState } from 'react';
import { CheckCircle2, XCircle, MinusCircle, History, PlaySquare, AlertTriangle, Info } from 'lucide-react';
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
    historicalWinRate: number | null;
    loading: boolean;
    error?: string;
    portfolioValue?: number;
    onGenerate: () => Promise<void> | void;
    onMarkOutcome: (outcome: 'profit' | 'loss' | 'neutral') => Promise<void> | void;
    onCheckOutcomes?: () => Promise<void> | void;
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

const TERMS: Array<{ key: string; tooltip: string }> = [
    { key: 'drawdown', tooltip: 'Drawdown: drop from previous portfolio peak.' },
    { key: 'risk score', tooltip: 'Risk Score: synthetic score of market and exposure risk.' },
    { key: 'position size', tooltip: 'Position Size: share of portfolio allocated to this trade.' },
    { key: 'volatility', tooltip: 'Volatility: speed and amplitude of price changes.' },
];

function reasonTooltip(reason: string): string | null {
    const lowered = reason.toLowerCase();
    const match = TERMS.find((term) => lowered.includes(term.key));
    return match?.tooltip || null;
}

export default function DecisionSignalCard({
    recommendation,
    historicalWinRate,
    loading,
    error,
    portfolioValue,
    onGenerate,
    onMarkOutcome,
    onCheckOutcomes,
    onExecuteSandbox,
}: DecisionSignalCardProps) {
    const [actionLoading, setActionLoading] = useState<string | null>(null);

    const handleAction = async (actionName: string, actionFn: () => Promise<void> | void) => {
        setActionLoading(actionName);
        try {
            await actionFn();
        } finally {
            setActionLoading(null);
        }
    };

    return (
        <motion.div className={styles.card} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Decision API Signal Card</span>
                <button className={styles.refreshBtn} onClick={onGenerate} disabled={loading}>
                    {loading ? 'Running...' : 'Generate Signal'}
                </button>
            </div>

            {!recommendation && !loading && !error && (
                <div style={{ color: '#9ca3af', fontSize: '0.86rem', padding: '16px 0', textAlign: 'center' }}>
                    <div style={{ marginBottom: 12, opacity: 0.6 }}>
                        <Info size={32} style={{ margin: '0 auto' }} />
                    </div>
                    No active recommendation yet. Click Generate to analyze current market conditions.
                </div>
            )}

            {error && <div style={{ color: '#f59e0b', fontSize: '0.82rem', padding: '12px', background: 'rgba(245, 158, 11, 0.1)', borderRadius: 8 }}>{error}</div>}

            {recommendation && (
                <div style={{ display: 'grid', gap: 16 }}>
                    {Number.isFinite(portfolioValue) && (portfolioValue || 0) > 0 && (
                        <div style={{ fontSize: '0.78rem', color: '#93c5fd', background: 'rgba(147, 197, 253, 0.1)', padding: '6px 12px', borderRadius: 999, display: 'inline-block', width: 'fit-content' }}>
                            Portfolio: ${Number(portfolioValue).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                        </div>
                    )}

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

                    <div>
                        <div style={{ color: '#9ca3af', fontSize: '0.72rem', marginBottom: 8, letterSpacing: '0.05em' }}>TOP REASON</div>
                        <div style={{ display: 'grid', gap: 8 }}>
                            {recommendation.reasons.slice(0, 1).map((reason, idx) => {
                                const tltp = reasonTooltip(reason);
                                return (
                                    <div key={`${recommendation.signal_id}-reason-${idx}`} style={{
                                        background: 'rgba(255,255,255,0.03)',
                                        border: '1px solid rgba(255,255,255,0.06)',
                                        padding: '8px 12px',
                                        borderRadius: 6,
                                        fontSize: '0.82rem',
                                        color: '#e5e7eb',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 8
                                    }}>
                                        <Info size={14} style={{ color: '#9ca3af', flexShrink: 0 }} />
                                        {tltp ? (
                                            <span
                                                title={tltp}
                                                style={{ cursor: 'help', borderBottom: '1px dashed rgba(147,197,253,0.5)' }}
                                            >
                                                {reason}
                                            </span>
                                        ) : reason}
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    <div style={{ fontSize: '0.75rem', color: '#9ca3af', display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 }}>
                        <div style={{ display: 'flex', gap: 12 }}>
                            <div><strong>SL:</strong> {recommendation.stop_loss ?? '-'}</div>
                            <div><strong>TP:</strong> {recommendation.take_profit ?? '-'}</div>
                        </div>
                        <div style={{ opacity: 0.6 }}>ID: {recommendation.signal_id.slice(-6)}</div>
                    </div>

                    {recommendation.risk_gate.blocked_reasons?.length > 0 && (
                        <div style={{ color: '#fca5a5', fontSize: '0.8rem', background: 'rgba(239, 68, 68, 0.1)', padding: '10px 12px', borderRadius: 6, display: 'flex', gap: 8 }}>
                            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                            <div>
                                <div style={{ fontWeight: 600, marginBottom: 4 }}>Risk Blockers Present:</div>
                                {recommendation.risk_gate.blocked_reasons.join(' | ')}
                            </div>
                        </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                        <div style={{ color: '#9ca3af', fontSize: '0.72rem', letterSpacing: '0.05em', marginBottom: 4 }}>ACTIONS</div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button className={styles.refreshBtn} style={{ borderColor: '#22c55e', color: '#22c55e', background: 'rgba(34, 197, 94, 0.05)', fontSize: '0.75rem', padding: '4px 10px' }} onClick={() => handleAction('profit', () => onMarkOutcome('profit'))} disabled={!!actionLoading} title="Mark as profitable trade">
                                {actionLoading === 'profit' ? '...' : <CheckCircle2 size={12} />} Profit
                            </button>
                            <button className={styles.refreshBtn} style={{ borderColor: '#ef4444', color: '#ef4444', background: 'rgba(239, 68, 68, 0.05)', fontSize: '0.75rem', padding: '4px 10px' }} onClick={() => handleAction('loss', () => onMarkOutcome('loss'))} disabled={!!actionLoading} title="Mark as losing trade">
                                {actionLoading === 'loss' ? '...' : <XCircle size={12} />} Loss
                            </button>
                            <button className={styles.refreshBtn} style={{ borderColor: '#f59e0b', color: '#f59e0b', background: 'rgba(245, 158, 11, 0.05)', fontSize: '0.75rem', padding: '4px 10px' }} onClick={() => handleAction('neutral', () => onMarkOutcome('neutral'))} disabled={!!actionLoading} title="Mark as neutral outcome">
                                {actionLoading === 'neutral' ? '...' : <MinusCircle size={12} />} Neutral
                            </button>
                            <button className={styles.refreshBtn} style={{ fontSize: '0.75rem', padding: '4px 10px', marginLeft: 'auto' }} onClick={() => handleAction('outcomes', () => onCheckOutcomes && onCheckOutcomes())} disabled={!!actionLoading || !onCheckOutcomes} title="Auto-check outcomes database">
                                {actionLoading === 'outcomes' ? 'Checking...' : <History size={12} />} Check
                            </button>
                            <button
                                className={styles.refreshBtn}
                                style={{ background: 'rgba(139, 92, 246, 0.1)', color: '#c4b5fd', borderColor: 'rgba(139, 92, 246, 0.3)', fontSize: '0.75rem', padding: '4px 10px' }}
                                onClick={() => handleAction('sandbox', () => onExecuteSandbox())}
                                disabled={!!actionLoading || recommendation.action === 'wait'}
                                title="Test this trade in Sandbox"
                            >
                                {actionLoading === 'sandbox' ? '...' : <PlaySquare size={12} />} Sandbox
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </motion.div>
    );
}
