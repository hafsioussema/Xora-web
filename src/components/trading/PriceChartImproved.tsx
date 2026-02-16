// src/components/trading/PriceChartImproved.tsx
/**
 * Enhanced Price Chart with:
 * - Real-time candlestick updates
 * - Volume profile
 * - Moving averages
 * - RSI indicator
 * - Educational tooltips
 */

'use client';

import { useMemo, useState } from 'react';
import { BarChart3, Info, TrendingUp, Activity } from 'lucide-react';
import dynamic from 'next/dynamic';
import styles from './trading.module.css';

// Dynamically import ChartRenderer (browser-only component)
const ChartRenderer = dynamic(() => import('./ChartRenderer'), {
  ssr: false,
  loading: () => (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '500px',
      background: 'rgba(255,255,255,0.02)',
      borderRadius: '12px',
      border: '1px dashed rgba(255,255,255,0.1)'
    }}>
      <div style={{textAlign: 'center'}}>
        <Activity size={32} style={{color: '#00ff87', animation: 'pulse 1.5s infinite'}} />
        <p style={{marginTop: '12px', color: 'rgba(255,255,255,0.5)'}}>Loading Chart...</p>
      </div>
    </div>
  ),
});

interface Candle {
    timestamp: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
    isLive?: boolean;
}

interface PriceChartImprovedProps {
    candles: Candle[];
    loading: boolean;
    symbol: string;
    showVolume?: boolean;
    showMA?: boolean;
    showRSI?: boolean;
}

export default function PriceChartImproved({
    candles,
    loading,
    symbol,
    showVolume = true,
    showMA = true,
    showRSI = true,
}: PriceChartImprovedProps) {
    const [hoveredPrice, setHoveredPrice] = useState<number | null>(null);
    const [hoveredTime, setHoveredTime] = useState<string | null>(null);

    // Calculate MA20 and MA50
    const movingAverages = useMemo(() => {
        if (candles.length === 0) return { ma20: [], ma50: [] };

        const prices = candles.map((c) => c.close);

        const calculateMA = (period: number) => {
            return prices.map((_, i) => {
                if (i < period - 1) return null;
                const sum = prices.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
                return sum / period;
            });
        };

        return {
            ma20: calculateMA(20),
            ma50: calculateMA(50),
        };
    }, [candles]);

    // Calculate RSI
    const rsi = useMemo(() => {
        if (candles.length < 14) return [];

        const prices = candles.map((c) => c.close);
        const deltas = prices.slice(1).map((p, i) => p - prices[i]);

        const gains = deltas.map((d) => (d > 0 ? d : 0));
        const losses = deltas.map((d) => (d < 0 ? -d : 0));

        let avgGain = gains.slice(0, 14).reduce(((a, b) => a + b), 0) / 14;
        let avgLoss = losses.slice(0, 14).reduce(((a, b) => a + b), 0) / 14;

        const rsiValues: (number | null)[] = Array(14).fill(null);

        for (let i = 14; i < prices.length; i++) {
            avgGain = (avgGain * 13 + gains[i]) / 14;
            avgLoss = (avgLoss * 13 + losses[i]) / 14;
            const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
            rsiValues.push(100 - 100 / (1 + rs));
        }

        return rsiValues;
    }, [candles]);

    const lastCandle = candles[candles.length - 1];
    const priceChange = lastCandle && candles.length > 1
        ? lastCandle.close - candles[candles.length - 2].close
        : 0;
    const percentChange = lastCandle && candles.length > 1
        ? ((priceChange / candles[candles.length - 2].close) * 100).toFixed(2)
        : '0.00';

    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <div className={styles.chartTitleSection}>
                    <span className={styles.cardTitle}>Price Chart</span>
                    <div className={styles.liveIndicator} style={{
                        opacity: candles[candles.length - 1]?.isLive ? 1 : 0.5,
                    }}>
                        <span className={styles.liveDot} />
                        {candles[candles.length - 1]?.isLive ? 'LIVE' : 'CACHED'}
                    </div>
                </div>
                <div className={styles.priceDisplay}>
                    <span className={styles.currentPrice}>
                        {lastCandle?.close.toFixed(8) || '-'}
                    </span>
                    <span className={`${styles.priceChange} ${priceChange >= 0 ? styles.positive : styles.negative}`}>
                        {priceChange >= 0 ? '📈' : '📉'} {Math.abs(parseFloat(percentChange))}%
                    </span>
                </div>
            </div>

            {/* Educational Tooltip */}
            <details className={styles.educationalTip} style={{ marginBottom: '12px' }}>
                <summary style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: '#00d9ff', fontSize: '0.85rem', fontWeight: '600' }}>
                    <Info size={14} />
                    What am I looking at?
                </summary>
                <div style={{ marginTop: '8px', fontSize: '0.8rem', lineHeight: '1.5', opacity: 0.8 }}>
                    <p><strong>🕯️ Candlesticks:</strong> Green = price up, Red = price down. Top/bottom = high/low of period.</p>
                    <p><strong>📊 Volume:</strong> Bars below = trading volume. Bigger bars = more activity = stronger signal.</p>
                    <p><strong>📈 MA20/MA50:</strong> Moving averages. Cyan (20-period) reacts faster. Magenta (50-period) shows longer trend.</p>
                    <p><strong>⚡ RSI:</strong> Relative Strength Index. Above 70 = overbought (consider selling). Below 30 = oversold (consider buying).</p>
                </div>
            </details>

            {loading || candles.length === 0 ? (
                <div className={styles.chartContainer}>
                    <div className={styles.emptyState}>
                        <BarChart3 size={32} className={styles.emptyIcon} />
                        <span>{loading ? 'Loading real-time data…' : 'No market data available yet'}</span>
                    </div>
                </div>
            ) : (
                <>
                    <div className={styles.chartContainer} style={{ minHeight: '500px', position: 'relative' }}>
                        <ChartRenderer 
                            candles={candles}
                            symbol={symbol}
                            showVolume={showVolume}
                            showMA={showMA}
                            movingAverages={movingAverages}
                            onHoverPrice={setHoveredPrice}
                            onHoverTime={setHoveredTime}
                        />
                        
                        {/* Hover overlay */}
                        {hoveredPrice && (
                            <div style={{
                                position: 'absolute',
                                top: '10px',
                                right: '10px',
                                background: 'rgba(0, 0, 0, 0.85)',
                                padding: '8px 12px',
                                borderRadius: '6px',
                                fontSize: '0.85rem',
                                fontFamily: "'JetBrains Mono', monospace",
                                border: '1px solid rgba(0, 255, 135, 0.3)',
                                pointerEvents: 'none',
                            }}>
                                <div style={{ color: '#00ff87', fontWeight: '600' }}>
                                    ${hoveredPrice.toFixed(8)}
                                </div>
                                <div style={{ color: 'rgba(255, 255, 255, 0.6)', fontSize: '0.75rem' }}>
                                    {hoveredTime}
                                </div>
                            </div>
                        )}
                    </div>
                    
                    {/* Quick Stats */}
                    <div style={{ 
                        display: 'grid', 
                        gridTemplateColumns: 'repeat(4, 1fr)', 
                        gap: '8px', 
                        padding: '12px 0',
                        borderTop: '1px solid rgba(255, 255, 255, 0.08)'
                    }}>
                        <div style={{ textAlign: 'center', fontSize: '0.8rem' }}>
                            <p style={{ opacity: 0.6, margin: 0 }}>24h High</p>
                            <p style={{ fontFamily: "'JetBrains Mono'", fontWeight: '600', margin: 0 }}>
                                ${Math.max(...candles.slice(-24).map(c => c.high)).toFixed(8)}
                            </p>
                        </div>
                        <div style={{ textAlign: 'center', fontSize: '0.8rem' }}>
                            <p style={{ opacity: 0.6, margin: 0 }}>24h Low</p>
                            <p style={{ fontFamily: "'JetBrains Mono'", fontWeight: '600', margin: 0 }}>
                                ${Math.min(...candles.slice(-24).map(c => c.low)).toFixed(8)}
                            </p>
                        </div>
                        <div style={{ textAlign: 'center', fontSize: '0.8rem' }}>
                            <p style={{ opacity: 0.6, margin: 0 }}>Avg Volume</p>
                            <p style={{ fontFamily: "'JetBrains Mono'", fontWeight: '600', margin: 0 }}>
                                {(candles.slice(-24).reduce((a, c) => a + c.volume, 0) / 24 / 1e6).toFixed(1)}M
                            </p>
                        </div>
                        <div style={{ textAlign: 'center', fontSize: '0.8rem' }}>
                            <p style={{ opacity: 0.6, margin: 0 }}>Volatility</p>
                            <p style={{ fontFamily: "'JetBrains Mono'", fontWeight: '600', margin: 0 }}>
                                {(((Math.max(...candles.slice(-24).map(c => c.high)) - Math.min(...candles.slice(-24).map(c => c.low))) / candles[candles.length - 1].close) * 100).toFixed(2)}%
                            </p>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
