'use client';

import { RefreshCw } from 'lucide-react';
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
}

const SYMBOLS = ['HBAR/USDT', 'BTC/USDT', 'ETH/USDT', 'SOL/USDT'];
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
}: TradingHeaderProps) {
    return (
        <div className={styles.tradingHeader}>
            <div className={styles.symbolSelect}>
                <select
                    value={symbol}
                    onChange={(e) => onSymbolChange(e.target.value)}
                    className={styles.formInput}
                    style={{ fontWeight: 800, fontSize: '1.2rem', width: 'auto', border: 'none', background: 'transparent' }}
                >
                    {SYMBOLS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <select
                    value={timeframe}
                    onChange={(e) => onTimeframeChange(e.target.value)}
                    className={styles.timeframeSelect}
                >
                    {TIMEFRAMES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
            </div>

            <div className={styles.headerRight}>
                <div
                    className={`${styles.statusDot} ${backendOnline ? styles.statusDotOnline : styles.statusDotOffline}`}
                />
                <span className={styles.statusText}>
                    {backendOnline ? 'ENGINE ONLINE' : 'ENGINE OFFLINE'}
                </span>

                {lastUpdated && (
                    <span className={styles.statusText}>
                        {lastUpdated.toLocaleTimeString()}
                    </span>
                )}

                <button onClick={onRefresh} className={styles.refreshBtn} disabled={loading}>
                    <RefreshCw size={14} className={loading ? 'spinning' : ''} />
                    Refresh
                </button>
            </div>
        </div>
    );
}
