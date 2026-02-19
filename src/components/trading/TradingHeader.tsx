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
            {/* Symbol & Timeframe dropdowns removed - now only in BacktestView form */}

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
