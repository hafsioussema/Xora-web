'use client';

import { RefreshCw, TrendingUp, TrendingDown, Activity } from 'lucide-react';
import styles from './trading.module.css';

interface TradingHeaderProps {
    symbol: string;
    timeframe: string;
    onSymbolChange: (s: string) => void;
    onTimeframeChange: (t: string) => void;
    onRefresh: () => void;
    backendOnline: boolean;
    lastUpdated: Date | null;
    loading: boolean;
    currentPrice: number;
    change24h: number;
    volume24h: number;
}

const SYMBOL_GROUPS = [
    { label: '🏆 Top Coins', symbols: ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT', 'XRP/USDT', 'ADA/USDT'] },
    { label: '🔗 DeFi', symbols: ['AAVE/USDT', 'UNI/USDT', 'LINK/USDT', 'MKR/USDT', 'CRV/USDT'] },
    { label: '⚡ Layer 2', symbols: ['MATIC/USDT', 'ARB/USDT', 'OP/USDT', 'IMX/USDT'] },
    { label: '🐕 Meme', symbols: ['DOGE/USDT', 'SHIB/USDT', 'PEPE/USDT', 'FLOKI/USDT'] },
    { label: '🌐 Other', symbols: ['HBAR/USDT', 'AVAX/USDT', 'DOT/USDT', 'NEAR/USDT', 'ATOM/USDT', 'FTM/USDT', 'ALGO/USDT'] },
];
const TIMEFRAMES = ['5m', '15m', '1h', '4h', '1d'];

export default function TradingHeader({
    symbol,
    timeframe,
    onSymbolChange,
    onTimeframeChange,
    onRefresh,
    backendOnline,
    lastUpdated,
    loading,
    currentPrice,
    change24h,
    volume24h,
}: TradingHeaderProps) {
    const isPositive = change24h >= 0;
    const nowMs = Date.now();
    const updatedMs = lastUpdated ? lastUpdated.getTime() : 0;
    const ageMs = updatedMs > 0 ? Math.max(0, nowMs - updatedMs) : Number.POSITIVE_INFINITY;
    const isFresh = backendOnline && ageMs <= 90_000;
    const freshnessLabel = !lastUpdated
        ? 'no data'
        : isFresh
            ? 'fresh'
            : 'stale';

    const formatAge = (ms: number) => {
        if (!Number.isFinite(ms)) return 'n/a';
        const seconds = Math.floor(ms / 1000);
        if (seconds < 60) return `${seconds}s ago`;
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        return `${hours}h ago`;
    };

    const formatPrice = (price: number) => {
        if (price < 1) return price.toFixed(4);
        if (price < 100) return price.toFixed(2);
        return price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    const formatVolume = (vol: number) => {
        if (vol >= 1e9) return (vol / 1e9).toFixed(1) + 'B';
        if (vol >= 1e6) return (vol / 1e6).toFixed(1) + 'M';
        if (vol >= 1e3) return (vol / 1e3).toFixed(1) + 'k';
        return vol.toString();
    };

    return (
        <div className={styles.tradingHeader}>
            {/* Left Box: Symbol & Timeframe Selectors */}
            <div className={styles.symbolSelectGroup}>
                <select
                    value={symbol}
                    onChange={(e) => onSymbolChange(e.target.value)}
                    className={styles.tickerSymbolSelect}
                >
                    {SYMBOL_GROUPS.map(group => (
                        <optgroup key={group.label} label={group.label}>
                            {group.symbols.map(s => <option key={s} value={s}>{s.replace('/USDT', '')} / USDT</option>)}
                        </optgroup>
                    ))}
                </select>
                <select
                    value={timeframe}
                    onChange={(e) => onTimeframeChange(e.target.value)}
                    className={styles.tickerTimeframeSelect}
                >
                    {TIMEFRAMES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
            </div>

            {/* Middle Strip: Financial Metrics */}
            <div className={styles.tickerMetrics}>
                <div className={styles.tickerPrice}>
                    ${formatPrice(currentPrice)}
                </div>

                <div className={`${styles.tickerChange} ${isPositive ? styles.tickerChangePos : styles.tickerChangeNeg}`}>
                    {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    {Math.abs(change24h).toFixed(2)}%
                </div>

                <div className={styles.tickerVolume}>
                    <Activity size={14} style={{ opacity: 0.5 }} />
                    Vol {formatVolume(volume24h)}
                </div>
            </div>

            {/* Right Box: Status & Controls */}
            <div className={styles.headerRight}>

                <button onClick={onRefresh} className={styles.refreshBtn} disabled={loading} title="Force Refresh">
                    <RefreshCw size={14} className={loading ? 'spinning' : ''} />
                </button>
            </div>
        </div>
    );
}
