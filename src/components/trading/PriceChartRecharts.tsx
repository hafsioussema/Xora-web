'use client';

import { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import styles from './trading.module.css';

interface Candle {
    timestamp: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

interface PriceChartProps {
    candles: Candle[];
    loading: boolean;
}

export default function PriceChartRecharts({ candles, loading }: PriceChartProps) {
    const chartData = useMemo(() => {
        return candles
            .map((c) => ({
                time: new Date(c.timestamp).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    month: 'short',
                    day: 'numeric'
                }),
                price: c.close,
                high: c.high,
                low: c.low,
                timestamp: new Date(c.timestamp).getTime()
            }))
            .sort((a, b) => a.timestamp - b.timestamp)
            .slice(-50); // Last 50 candles for readability
    }, [candles]);

    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Price Chart</span>
                <div className={styles.cardIcon}>
                    <BarChart3 size={16} />
                </div>
            </div>

            {loading || candles.length === 0 ? (
                <div className={styles.chartContainer}>
                    <div className={styles.emptyState}>
                        <BarChart3 size={32} className={styles.emptyIcon} />
                        <span>{loading ? 'Loading chart data…' : 'No market data available yet'}</span>
                    </div>
                </div>
            ) : (
                <div className={styles.chartContainer}>
                    <ResponsiveContainer width="100%" height={380}>
                        <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#00ff87" stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor="#00ff87" stopOpacity={0}/>
                                </linearGradient>
                            </defs>
                            <CartesianGrid 
                                strokeDasharray="3 3" 
                                stroke="rgba(255, 255, 255, 0.03)" 
                                vertical={false}
                            />
                            <XAxis 
                                dataKey="time" 
                                stroke="rgba(240, 240, 240, 0.3)"
                                style={{ fontSize: '10px', fontFamily: "'JetBrains Mono', monospace" }}
                                angle={-45}
                                textAnchor="end"
                                height={60}
                            />
                            <YAxis 
                                stroke="rgba(240, 240, 240, 0.3)"
                                style={{ fontSize: '10px', fontFamily: "'JetBrains Mono', monospace" }}
                                domain={['auto', 'auto']}
                                tickFormatter={(value) => `$${value.toFixed(4)}`}
                            />
                            <Tooltip 
                                contentStyle={{
                                    backgroundColor: 'rgba(0, 0, 0, 0.9)',
                                    border: '1px solid rgba(255, 255, 255, 0.1)',
                                    borderRadius: '8px',
                                    fontFamily: "'JetBrains Mono', monospace",
                                    fontSize: '11px'
                                }}
                                labelStyle={{ color: 'rgba(240, 240, 240, 0.7)' }}
                                itemStyle={{ color: '#00ff87' }}
                                formatter={(value: any) => [`$${value.toFixed(6)}`, 'Price']}
                            />
                            <Area 
                                type="monotone" 
                                dataKey="price" 
                                stroke="#00ff87" 
                                strokeWidth={2}
                                fillOpacity={1} 
                                fill="url(#priceGradient)" 
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            )}
        </div>
    );
}
