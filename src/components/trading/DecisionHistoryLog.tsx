'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { History } from 'lucide-react';
import { tradingApi, type DecisionHistoryResponse } from '@/services/tradingApi';
import styles from './trading.module.css';

type HistoryItem = DecisionHistoryResponse['items'][number];

type AccuracyVerdict = 'right' | 'wrong' | 'mixed' | 'pending';

interface DecisionHistoryLogProps {
    symbol: string;
    timeframe: string;
}

function formatAction(action: HistoryItem['user_action']): string {
    if (action === 'accepted') return 'Executed';
    if (action === 'rejected') return 'Skipped';
    if (action === 'modified') return 'Modified';
    return 'Expired';
}

function formatOutcome(outcome: HistoryItem['outcome']): string {
    if (outcome === 'profit') return 'Won';
    if (outcome === 'loss') return 'Lost';
    if (outcome === 'neutral') return 'Flat';
    return '-';
}

function extractPnlUsdt(item: HistoryItem): number | null {
    const record = item as unknown as Record<string, unknown>;
    const candidateKeys = ['pnl', 'pnl_usdt', 'realized_pnl', 'realizedPnl'];

    for (const key of candidateKeys) {
        const value = record[key];
        if (typeof value === 'number' && Number.isFinite(value)) return value;
        if (typeof value === 'string') {
            const parsed = Number(value);
            if (Number.isFinite(parsed)) return parsed;
        }
    }

    return null;
}

function formatPnl(value: number | null): string {
    if (value === null) return '-';
    const sign = value > 0 ? '+' : '';
    return `${sign}$${value.toFixed(2)}`;
}

function accuracyVerdict(item: HistoryItem): AccuracyVerdict {
    const action = item.recommendation.action;
    const outcome = item.outcome;

    if (outcome === 'pending') {
        if (action === 'wait' && (item.user_action === 'rejected' || item.user_action === 'expired')) {
            return 'right';
        }
        return 'pending';
    }

    if (action === 'buy' || action === 'sell') {
        if (outcome === 'profit') return 'right';
        if (outcome === 'loss') return 'wrong';
        return 'mixed';
    }

    // WAIT recommendation
    if (outcome === 'loss' || outcome === 'neutral') return 'right';
    if (outcome === 'profit') return 'wrong';
    return 'mixed';
}

function accuracyLabel(verdict: AccuracyVerdict): string {
    if (verdict === 'right') return 'Right';
    if (verdict === 'wrong') return 'Wrong';
    if (verdict === 'mixed') return 'Mixed';
    return '-';
}

function accuracyClass(verdict: AccuracyVerdict): string {
    if (verdict === 'right') return styles.historyBadgeRight;
    if (verdict === 'wrong') return styles.historyBadgeWrong;
    if (verdict === 'mixed') return styles.historyBadgeMixed;
    return styles.historyBadgePending;
}

function formatSignal(item: HistoryItem): string {
    const side = item.recommendation.action.toUpperCase();
    const symbol = item.recommendation.symbol.replace('/USDT', '');
    return `${side} ${symbol}`;
}

export default function DecisionHistoryLog({ symbol, timeframe }: DecisionHistoryLogProps) {
    const [items, setItems] = useState<HistoryItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const loadHistory = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await tradingApi.getDecisionHistory({ limit: 50, symbol, timeframe });
            setItems(Array.isArray(data.items) ? data.items : []);
        } catch (err) {
            console.error('Failed to load decision history:', err);
            setError('Decision history is unavailable right now.');
        } finally {
            setLoading(false);
        }
    }, [symbol, timeframe]);

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    const summary = useMemo(() => {
        const executedClosed = items.filter((item) =>
            (item.user_action === 'accepted' || item.user_action === 'modified') &&
            item.outcome !== 'pending'
        );
        const wins = executedClosed.filter((item) => item.outcome === 'profit').length;

        const resolved = items.filter((item) => item.outcome !== 'pending');
        const rightCalls = resolved.filter((item) => accuracyVerdict(item) === 'right').length;

        return {
            wins,
            executedClosedTotal: executedClosed.length,
            rightCalls,
            resolvedTotal: resolved.length,
        };
    }, [items]);

    const winRatePct = summary.executedClosedTotal > 0
        ? (summary.wins / summary.executedClosedTotal) * 100
        : null;

    const aiAccuracyPct = summary.resolvedTotal > 0
        ? (summary.rightCalls / summary.resolvedTotal) * 100
        : null;

    return (
        <motion.div className={styles.card} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Decision History Log</span>
                <button className={styles.refreshBtn} onClick={loadHistory} disabled={loading}>
                    {loading ? 'Loading...' : 'Refresh Log'}
                </button>
            </div>

            <div className={styles.historyIntro}>
                <div className={styles.historyIntroIcon}><History size={14} /></div>
                <div>
                    <div className={styles.historyIntroTitle}>Signal | Your Action | Outcome | P&L | Accuracy</div>
                    <div className={styles.historyIntroSub}>Track what the AI suggested, what you did, and what actually happened.</div>
                </div>
            </div>

            {error && <div className={styles.historyError}>{error}</div>}

            {!error && (
                <div className={styles.historyTableWrap}>
                    <table className={styles.historyTable}>
                        <thead>
                            <tr>
                                <th>Signal</th>
                                <th>Your Action</th>
                                <th>Outcome</th>
                                <th>P&amp;L</th>
                                <th>AI Accuracy</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.length === 0 && !loading && (
                                <tr>
                                    <td colSpan={5} className={styles.historyEmpty}>No decision history yet for this symbol and timeframe.</td>
                                </tr>
                            )}
                            {items.map((item) => {
                                const verdict = accuracyVerdict(item);
                                const pnl = extractPnlUsdt(item);
                                return (
                                    <tr key={`${item.recommendation.signal_id}-${item.created_at}`}>
                                        <td>{formatSignal(item)}</td>
                                        <td>{formatAction(item.user_action)}</td>
                                        <td>{formatOutcome(item.outcome)}</td>
                                        <td className={pnl !== null ? (pnl >= 0 ? styles.historyPnlPositive : styles.historyPnlNegative) : ''}>{formatPnl(pnl)}</td>
                                        <td>
                                            <span className={`${styles.historyBadge} ${accuracyClass(verdict)}`}>
                                                {accuracyLabel(verdict)}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            <div className={styles.historySummary}>
                <div className={styles.historySummaryItem}>
                    Win rate: <strong>{summary.wins}/{summary.executedClosedTotal}</strong>
                    <span>{winRatePct === null ? ' (-)' : ` (${winRatePct.toFixed(1)}%) actual`}</span>
                </div>
                <div className={styles.historySummaryItem}>
                    AI accuracy: <strong>{summary.rightCalls}/{summary.resolvedTotal}</strong>
                    <span>{aiAccuracyPct === null ? ' (-)' : ` (${aiAccuracyPct.toFixed(1)}%)`}</span>
                    <span className={styles.historySummaryTail}> Honest assessment</span>
                </div>
            </div>
        </motion.div>
    );
}
