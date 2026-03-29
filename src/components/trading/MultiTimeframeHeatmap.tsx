'use client';

import { useState, useEffect, useCallback } from 'react';
import { Layers, RefreshCw, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { tradingApi } from '@/services/tradingApi';
import styles from './trading.module.css';

type SignalDirection = 'bullish' | 'bearish' | 'neutral' | null;

interface TimeframeSignal {
    timeframe: string;
    direction: SignalDirection;
    confidence: number;
    loading: boolean;
    error?: boolean;
}

interface MultiTimeframeHeatmapProps {
    symbol: string;
}

const TIMEFRAMES = ['5m', '15m', '1h', '4h', '1d'];

const DIRECTION_STYLES = {
    bullish: { bg: 'rgba(0,255,135,0.15)', border: 'rgba(0,255,135,0.4)', color: '#00ff87' },
    bearish: { bg: 'rgba(255,0,110,0.15)', border: 'rgba(255,0,110,0.4)', color: '#ff006e' },
    neutral: { bg: 'rgba(255,255,255,0.05)', border: 'rgba(255,255,255,0.12)', color: '#9ca3af' },
};

export default function MultiTimeframeHeatmap({ symbol }: MultiTimeframeHeatmapProps) {
    const [signals, setSignals] = useState<TimeframeSignal[]>(
        TIMEFRAMES.map(tf => ({ timeframe: tf, direction: null, confidence: 0, loading: true }))
    );
    const [confluence, setConfluence] = useState<SignalDirection>(null);
    const [isExpanded, setIsExpanded] = useState(false);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

    const fetchSignals = useCallback(async () => {
        setSignals(prev => prev.map(s => ({ ...s, loading: true })));

        const health = await tradingApi.healthCheck();
        if (!health) {
            setSignals(TIMEFRAMES.map(tf => ({
                timeframe: tf,
                direction: 'neutral',
                confidence: 0,
                loading: false,
                error: true,
            })));
            setConfluence('neutral');
            return;
        }

        // Fetch sequentially with short individual timeouts to avoid
        // hammering the backend with 5 parallel ML requests on startup
        const updated: TimeframeSignal[] = [];
        for (const tf of TIMEFRAMES) {
            try {
                const pred = await tradingApi.getLatestPrediction(symbol, tf);
                if (pred && pred.prediction) {
                    updated.push({
                        timeframe: tf,
                        direction: (pred.prediction || 'neutral') as SignalDirection,
                        confidence: Math.round((pred.confidence || 0) * 100),
                        loading: false,
                    });
                } else {
                    updated.push({ timeframe: tf, direction: 'neutral', confidence: 0, loading: false, error: true });
                }
            } catch {
                updated.push({ timeframe: tf, direction: 'neutral', confidence: 0, loading: false, error: true });
            }
            // Update UI progressively as each timeframe resolves
            setSignals([...updated, ...TIMEFRAMES.slice(updated.length).map(t => ({ timeframe: t, direction: null as SignalDirection, confidence: 0, loading: true }))]);
        }

        setSignals(updated);
        setLastUpdated(new Date());

        // Calculate confluence — majority vote
        const votes: Record<string, number> = { bullish: 0, bearish: 0, neutral: 0 };
        updated.forEach(s => { if (s.direction) votes[s.direction]++; });
        const top = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
        setConfluence(top[1] > 1 ? top[0] as SignalDirection : 'neutral');
    }, [symbol]);

    useEffect(() => {
        fetchSignals();
    }, [fetchSignals]);

    const getStyle = (dir: SignalDirection) => DIRECTION_STYLES[dir ?? 'neutral'];
    const DirectionIcon = ({ dir }: { dir: SignalDirection }) =>
        dir === 'bullish' ? <TrendingUp size={12} /> :
            dir === 'bearish' ? <TrendingDown size={12} /> :
                <Minus size={12} />;

    return (
        <div className={styles.mthCard}>
            <div className={styles.mthHeader} onClick={() => setIsExpanded(v => !v)}>
                <div className={styles.mthHeaderLeft}>
                    <Layers size={14} className={styles.mthIcon} />
                    <span className={styles.mthTitle}>Multi-Timeframe Confluence</span>
                    {confluence && (
                        <div
                            className={styles.mthConfluenceBadge}
                            style={{
                                background: getStyle(confluence).bg,
                                border: `1px solid ${getStyle(confluence).border}`,
                                color: getStyle(confluence).color,
                            }}
                        >
                            <DirectionIcon dir={confluence} />
                            {confluence.toUpperCase()}
                        </div>
                    )}
                </div>
                <div className={styles.mthHeaderRight}>
                    <button
                        onClick={(e) => { e.stopPropagation(); fetchSignals(); }}
                        className={styles.mthRefreshBtn}
                        title="Refresh signals"
                    >
                        <RefreshCw size={12} />
                    </button>
                    <span className={styles.mthChevron}>{isExpanded ? '▲' : '▼'}</span>
                </div>
            </div>

            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        style={{ overflow: 'hidden' }}
                    >
                        <div className={styles.mthGrid}>
                            {signals.map((sig) => {
                                const s = getStyle(sig.direction);
                                return (
                                    <div
                                        key={sig.timeframe}
                                        className={styles.mthCell}
                                        style={{
                                            background: sig.loading ? 'rgba(255,255,255,0.03)' : s.bg,
                                            border: `1px solid ${sig.loading ? 'rgba(255,255,255,0.06)' : s.border}`,
                                        }}
                                    >
                                        <div className={styles.mthCellTf}>{sig.timeframe}</div>
                                        {sig.loading ? (
                                            <div className={styles.mthCellLoading} />
                                        ) : (
                                            <>
                                                <div className={styles.mthCellDir} style={{ color: s.color }}>
                                                    <DirectionIcon dir={sig.direction} />
                                                </div>
                                                <div className={styles.mthCellConf} style={{ color: s.color }}>
                                                    {sig.error ? '—' : `${sig.confidence}%`}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                        {lastUpdated && (
                            <div className={styles.mthFooter}>
                                Updated {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
