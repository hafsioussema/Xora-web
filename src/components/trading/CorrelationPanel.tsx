'use client';

import { useState, useEffect, useCallback } from 'react';
import { GitFork, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import styles from './trading.module.css';

interface CorrelationPanelProps {
    symbol: string;
}

interface CorrelationItem {
    symbol: string;
    correlation: number;        // -1 to 1
    loading: boolean;
}

const REFERENCE_PAIRS = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'XRP/USDT'];
const CANDLE_LIMIT = 50;

/**
 * Pearson correlation between two same-length arrays
 */
function pearsonCorrelation(x: number[], y: number[]): number {
    const n = Math.min(x.length, y.length);
    if (n < 2) return 0;
    const meanX = x.slice(0, n).reduce((a, b) => a + b, 0) / n;
    const meanY = y.slice(0, n).reduce((a, b) => a + b, 0) / n;
    let num = 0, denX = 0, denY = 0;
    for (let i = 0; i < n; i++) {
        const dx = x[i] - meanX;
        const dy = y[i] - meanY;
        num += dx * dy;
        denX += dx * dx;
        denY += dy * dy;
    }
    if (denX === 0 || denY === 0) return 0;
    return num / Math.sqrt(denX * denY);
}

export default function CorrelationPanel({ symbol }: CorrelationPanelProps) {
    const [items, setItems] = useState<CorrelationItem[]>(
        REFERENCE_PAIRS
            .filter(p => p !== symbol)
            .map(s => ({ symbol: s, correlation: 0, loading: true }))
    );
    const [isExpanded, setIsExpanded] = useState(false);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

    const fetchCorrelations = useCallback(async () => {
        const pairs = REFERENCE_PAIRS.filter(p => p !== symbol);
        setItems(pairs.map(s => ({ symbol: s, correlation: 0, loading: true })));

        try {
            const apiBase = process.env.NEXT_PUBLIC_TRADING_API_URL || 'http://localhost:8001';
            const token = localStorage.getItem('token') || '';

            // Fetch base symbol candles from backend API
            const baseResponse = await fetch(
                `${apiBase}/api/v1/data/candles/${encodeURIComponent(symbol)}?timeframe=1h&limit=${CANDLE_LIMIT}`,
                { headers: { 'Authorization': `Bearer ${token}` } }
            );
            if (!baseResponse.ok) throw new Error('Failed to fetch base candles');
            
            const baseData = await baseResponse.json();
            const baseOHLCV = baseData.candles?.map((c: any) => [
                new Date(c.time).getTime(),
                c.open,
                c.high,
                c.low,
                c.close,
                c.volume,
            ]) || [];

            const baseReturns = baseOHLCV.slice(1).map((c: number[], i: number) =>
                ((c[4] - baseOHLCV[i][4]) / baseOHLCV[i][4])
            );

            const corrs = await Promise.allSettled(
                pairs.map(async (pair) => {
                    const response = await fetch(
                        `${apiBase}/api/v1/data/candles/${encodeURIComponent(pair)}?timeframe=1h&limit=${CANDLE_LIMIT}`,
                        { headers: { 'Authorization': `Bearer ${token}` } }
                    );
                    if (!response.ok) return 0;
                    
                    const pairData = await response.json();
                    const ohlcv = pairData.candles?.map((c: any) => [
                        new Date(c.time).getTime(),
                        c.open,
                        c.high,
                        c.low,
                        c.close,
                        c.volume,
                    ]) || [];

                    const returns = ohlcv.slice(1).map((c: number[], i: number) =>
                        ((c[4] - ohlcv[i][4]) / ohlcv[i][4])
                    );
                    return pearsonCorrelation(baseReturns, returns);
                })
            );

            setItems(pairs.map((pair, i) => ({
                symbol: pair,
                correlation: corrs[i].status === 'fulfilled' ? (corrs[i] as any).value : 0,
                loading: false,
            })));
            setLastUpdated(new Date());
        } catch {
            setItems(pairs.map(s => ({ symbol: s, correlation: 0, loading: false })));
        }
    }, [symbol]);

    useEffect(() => {
        fetchCorrelations();
    }, [fetchCorrelations]);

    const getColor = (corr: number) => {
        if (corr >= 0.6) return '#00ff87';
        if (corr >= 0.2) return '#10b981';
        if (corr <= -0.6) return '#ff006e';
        if (corr <= -0.2) return '#f59e0b';
        return '#9ca3af';
    };

    const formatCorr = (corr: number) => {
        const sign = corr > 0 ? '+' : '';
        return `${sign}${corr.toFixed(2)}`;
    };

    const getBarWidth = (corr: number) => `${Math.abs(corr) * 100}%`;
    const getLabel = (corr: number) => {
        if (corr >= 0.7) return 'Strong +';
        if (corr >= 0.3) return 'Moderate +';
        if (corr <= -0.7) return 'Strong −';
        if (corr <= -0.3) return 'Moderate −';
        return 'Weak';
    };

    return (
        <div className={styles.corrCard}>
            <div className={styles.corrHeader} onClick={() => setIsExpanded(v => !v)}>
                <div className={styles.corrHeaderLeft}>
                    <GitFork size={14} className={styles.corrIcon} />
                    <span className={styles.corrTitle}>Correlation Snapshot</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                        onClick={(e) => { e.stopPropagation(); fetchCorrelations(); }}
                        className={styles.watchlistRefreshBtn}
                        title="Refresh correlations"
                    >
                        <RefreshCw size={12} />
                    </button>
                    <span className={styles.corrChevron}>{isExpanded ? '▲' : '▼'}</span>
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
                        <div className={styles.corrGrid}>
                            {items.map((item) => (
                                <div key={item.symbol} className={styles.corrItem}>
                                    <div className={styles.corrItemHeader}>
                                        <span className={styles.corrSymbol}>
                                            {item.symbol.replace('/USDT', '')} vs {symbol.replace('/USDT', '')}
                                        </span>
                                        <span
                                            className={styles.corrValue}
                                            style={{ color: item.loading ? '#9ca3af' : getColor(item.correlation) }}
                                        >
                                            {item.loading ? '...' : `${formatCorr(item.correlation)} (${getLabel(item.correlation)})`}
                                        </span>
                                    </div>
                                    <div className={styles.corrBar}>
                                        {!item.loading && (
                                            <div
                                                className={styles.corrBarFill}
                                                style={{
                                                    width: getBarWidth(item.correlation),
                                                    background: getColor(item.correlation),
                                                    opacity: 0.7,
                                                }}
                                            />
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className={styles.corrFooter}>
                            Browser-side market data only, not an AI signal.{' '}
                            Based on 50 × 1h returns • {lastUpdated
                                ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                                : 'Loading...'}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
