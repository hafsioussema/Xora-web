'use client';

import { useEffect, useMemo, useState } from 'react';
import { ActivitySquare, Gauge, Timer } from 'lucide-react';
import { tradingApi, type DecisionHistoryResponse } from '@/services/tradingApi';
import styles from './trading.module.css';

type HistoryItem = DecisionHistoryResponse['items'][number];
type WindowDays = 30 | 90 | 180;
type Verdict = 'right' | 'wrong' | 'mixed' | 'pending';

interface LivePerformanceDashboardProps {
    symbol: string;
    timeframe: string;
}

interface WindowStats {
    days: WindowDays;
    resolved: number;
    executedClosed: number;
    wins: number;
    losses: number;
    rightCalls: number;
    accuracyPct: number | null;
    winRatePct: number | null;
}

function verdictForItem(item: HistoryItem): Verdict {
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

    if (outcome === 'loss' || outcome === 'neutral') return 'right';
    if (outcome === 'profit') return 'wrong';
    return 'mixed';
}

function computeWindowStats(items: HistoryItem[], days: WindowDays): WindowStats {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;

    const inWindow = items.filter((item) => {
        const created = new Date(item.created_at).getTime();
        return Number.isFinite(created) && created >= cutoff;
    });

    const resolved = inWindow.filter((item) => item.outcome !== 'pending');
    const executedClosed = inWindow.filter((item) =>
        (item.user_action === 'accepted' || item.user_action === 'modified') &&
        item.outcome !== 'pending'
    );

    const wins = executedClosed.filter((item) => item.outcome === 'profit').length;
    const losses = executedClosed.filter((item) => item.outcome === 'loss').length;
    const rightCalls = resolved.filter((item) => verdictForItem(item) === 'right').length;

    return {
        days,
        resolved: resolved.length,
        executedClosed: executedClosed.length,
        wins,
        losses,
        rightCalls,
        accuracyPct: resolved.length > 0 ? (rightCalls / resolved.length) * 100 : null,
        winRatePct: executedClosed.length > 0 ? (wins / executedClosed.length) * 100 : null,
    };
}

function formatPct(value: number | null): string {
    if (value === null) return '-';
    return `${value.toFixed(1)}%`;
}

export default function LivePerformanceDashboard({ symbol, timeframe }: LivePerformanceDashboardProps) {
    const [items, setItems] = useState<HistoryItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            setError('');
            try {
                const data = await tradingApi.getDecisionHistory({ symbol, timeframe, limit: 500 });
                setItems(Array.isArray(data.items) ? data.items : []);
            } catch (err) {
                console.error('Live performance dashboard failed to load history:', err);
                setError('Unable to load live performance windows right now.');
            } finally {
                setLoading(false);
            }
        };

        load();
    }, [symbol, timeframe]);

    const windows = useMemo(() => {
        return [30, 90, 180].map((days) => computeWindowStats(items, days as WindowDays));
    }, [items]);

    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Live Performance Dashboard</span>
                <span className={styles.p0KpiSource}>30 / 90 / 180 day accuracy</span>
            </div>

            <div className={styles.livePerfIntro}>
                <ActivitySquare size={14} />
                <span>Forward-looking, real outcomes from your decision history (not backtest projections).</span>
            </div>

            {loading && <div className={styles.livePerfLoading}>Loading live performance windows...</div>}
            {error && !loading && <div className={styles.livePerfError}>{error}</div>}

            {!loading && !error && (
                <div className={styles.livePerfGrid}>
                    {windows.map((window) => (
                        <div key={window.days} className={styles.livePerfCard}>
                            <div className={styles.livePerfCardHeader}>
                                <Timer size={13} />
                                <span>{window.days} Days</span>
                            </div>

                            <div className={styles.livePerfKpiRow}>
                                <span className={styles.livePerfKpiLabel}>AI Accuracy</span>
                                <strong className={styles.livePerfKpiValue}>{formatPct(window.accuracyPct)}</strong>
                            </div>

                            <div className={styles.livePerfKpiRow}>
                                <span className={styles.livePerfKpiLabel}>Executed Win Rate</span>
                                <strong className={styles.livePerfKpiValue}>{formatPct(window.winRatePct)}</strong>
                            </div>

                            <div className={styles.livePerfMeta}>
                                <div>Samples: {window.resolved}</div>
                                <div>Wins/Losses: {window.wins}/{window.losses}</div>
                                <div>Right Calls: {window.rightCalls}/{window.resolved}</div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {!loading && !error && (
                <div className={styles.livePerfFootnote}>
                    <Gauge size={13} />
                    <span>Use larger windows for stability and 30-day window for recent regime changes.</span>
                </div>
            )}
        </div>
    );
}
