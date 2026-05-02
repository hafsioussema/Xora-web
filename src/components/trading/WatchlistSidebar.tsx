'use client';

import { useState, useEffect, useRef } from 'react';
import { TrendingUp, TrendingDown, Star, Activity, RefreshCw } from 'lucide-react';
import styles from './trading.module.css';
import { TradingLogger } from '@/lib/tradingLogger';

interface WatchlistItem {
    symbol: string;
    price: number;
    change24h: number;
    volume24h: number;
    loading?: boolean;
}

interface WatchlistSidebarProps {
    currentSymbol: string;
    onSelectSymbol: (symbol: string) => void;
}

const WATCH_PAIRS = ['HBAR/USDT', 'BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'XRP/USDT'];

const FALLBACK_DATA: Record<string, WatchlistItem> = {
    'HBAR/USDT': { symbol: 'HBAR/USDT', price: 0.1245, change24h: 0, volume24h: 0 },
    'BTC/USDT': { symbol: 'BTC/USDT', price: 64230, change24h: 0, volume24h: 0 },
    'ETH/USDT': { symbol: 'ETH/USDT', price: 3450, change24h: 0, volume24h: 0 },
    'SOL/USDT': { symbol: 'SOL/USDT', price: 145.8, change24h: 0, volume24h: 0 },
    'XRP/USDT': { symbol: 'XRP/USDT', price: 0.584, change24h: 0, volume24h: 0 },
};

const logger = TradingLogger.getInstance();

const parseOptionalNumber = (value: unknown): number | undefined => {
    if (value === null || value === undefined) return undefined;
    if (typeof value === 'string' && value.trim() === '') return undefined;
    const num = Number(value);
    return Number.isFinite(num) ? num : undefined;
};

export default function WatchlistSidebar({ currentSymbol, onSelectSymbol }: WatchlistSidebarProps) {
    const [items, setItems] = useState<WatchlistItem[]>(
        WATCH_PAIRS.map(s => ({ ...FALLBACK_DATA[s], loading: true }))
    );
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const intervalRef = useRef<NodeJS.Timeout>();

    const fetchPrices = async () => {
        try {
            const apiBase = process.env.NEXT_PUBLIC_TRADING_API_URL || 'http://localhost:8001';
            const token =
                localStorage.getItem('access_token') ||
                sessionStorage.getItem('access_token') ||
                localStorage.getItem('token') ||
                sessionStorage.getItem('token') ||
                '';

            const tickers = await Promise.allSettled(
                WATCH_PAIRS.map(sym => {
                    const url = new URL(`${apiBase}/api/v1/stream/price/${encodeURIComponent(sym)}`);
                    return fetch(url.toString(), {
                        headers: {
                            'Authorization': `Bearer ${token}`,
                        },
                    }).then(r => r.json());
                })
            );

            setItems(prev => prev.map((item, i) => {
                const result = tickers[i];
                if (result.status === 'fulfilled' && result.value) {
                    const t = result.value;
                    const parsedPrice = parseOptionalNumber(t.last) ?? parseOptionalNumber(t.price);
                    const parsedChange =
                        parseOptionalNumber(t.change_pct) ??
                        parseOptionalNumber(t.changePercent) ??
                        parseOptionalNumber(t.change_percentage) ??
                        parseOptionalNumber(t.percentage);
                    const parsedVolume =
                        parseOptionalNumber(t.volume) ??
                        parseOptionalNumber(t.quoteVolume) ??
                        parseOptionalNumber(t.quote_volume) ??
                        parseOptionalNumber(t.baseVolume);

                    return {
                        symbol: item.symbol,
                        price: parsedPrice ?? item.price,
                        change24h: parsedChange ?? item.change24h,
                        volume24h: parsedVolume ?? item.volume24h,
                        loading: false,
                    };
                }
                return { ...item, loading: false };
            }));
            setLastUpdated(new Date());
        } catch (err) {
            console.error('watchlist_fetch_failed', { error: String(err) });
            setItems(prev => prev.map(i => ({ ...i, loading: false })));
        }
    };

    useEffect(() => {
        fetchPrices();
        intervalRef.current = setInterval(fetchPrices, 30000);
        return () => clearInterval(intervalRef.current);
    }, []);

    const formatPrice = (price: number) => {
        if (price < 0.01) return price.toFixed(6);
        if (price < 1) return price.toFixed(4);
        if (price < 100) return price.toFixed(2);
        return price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    const formatVolume = (vol: number) => {
        if (vol >= 1e9) return (vol / 1e9).toFixed(1) + 'B';
        if (vol >= 1e6) return (vol / 1e6).toFixed(1) + 'M';
        if (vol >= 1e3) return (vol / 1e3).toFixed(1) + 'k';
        return vol > 0 ? vol.toString() : '—';
    };

    return (
        <div className={styles.watchlistSidebar}>
            <div className={styles.watchlistHeader}>
                <Star size={14} className={styles.watchlistIcon} />
                <span className={styles.watchlistTitle}>Top Pairs</span>
                <button
                    onClick={fetchPrices}
                    className={styles.watchlistRefreshBtn}
                    title="Refresh prices"
                >
                    <RefreshCw size={12} />
                </button>
            </div>

            <div className={styles.watchlistContainer}>
                <div className={styles.watchlistVerticalList}>
                    {items.map((item, idx) => {
                        const isActive = item.symbol === currentSymbol;
                        const isPositive = item.change24h >= 0;

                        return (
                            <div
                                key={item.symbol}
                                className={`${styles.watchlistItem} ${isActive ? styles.watchlistItemActive : ''}`}
                                onClick={() => onSelectSymbol(item.symbol)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => e.key === 'Enter' && onSelectSymbol(item.symbol)}
                            >
                                <div className={styles.wlLeft}>
                                    <div className={styles.wlSymbolRow}>
                                        <div className={styles.wlSymbol}>{item.symbol.replace('/USDT', '')}</div>
                                        <div className={`${styles.wlChange} ${isPositive ? styles.wlChangePos : styles.wlChangeNeg}`}>
                                            {isPositive ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                                            {item.loading ? '—' : `${Math.abs(item.change24h ?? 0).toFixed(2)}%`}
                                        </div>
                                    </div>

                                    <div className={styles.wlMiniMeta}>
                                        {item.loading ? '—' : `$${formatPrice(item.price)}`}
                                    </div>
                                </div>

                                <div className={styles.wlRight}>
                                    <div className={styles.wlVol}>
                                        {item.loading ? '...' : `Vol ${formatVolume(item.volume24h)}`}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className={styles.watchlistFooter}>
                <Activity size={11} />
                {lastUpdated
                    ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : 'Loading...'}
            </div>
        </div>
    );
}
