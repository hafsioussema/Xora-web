'use client';

import { useEffect, useRef } from 'react';
import { BarChart3 } from 'lucide-react';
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

export default function PriceChart({ candles, loading }: PriceChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<any>(null);

    useEffect(() => {
        if (!containerRef.current || candles.length === 0) return;

        let chart: any = null;
        let resizeObserver: ResizeObserver | null = null;

        const initChart = async () => {
            try {
                // Destructure named exports directly
                const { createChart, ColorType, CrosshairMode } = await import('lightweight-charts');
                
                console.log('Lightweight Charts loaded');
                
                // Clear previous chart
                if (chartRef.current) {
                    chartRef.current.remove();
                    chartRef.current = null;
                }

                const el = containerRef.current;
                if (!el) return;

                // Create chart using destructured function
                chart = createChart(el, {
                    width: el.clientWidth,
                    height: 380,
                    layout: {
                        background: { 
                            type: ColorType.Solid, 
                            color: 'transparent' 
                        },
                        textColor: 'rgba(240, 240, 240, 0.5)',
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 11,
                    },
                    grid: {
                        vertLines: { color: 'rgba(255, 255, 255, 0.03)' },
                        horzLines: { color: 'rgba(255, 255, 255, 0.03)' },
                    },
                    crosshair: { 
                        mode: CrosshairMode.Normal 
                    },
                    rightPriceScale: {
                        borderColor: 'rgba(255, 255, 255, 0.06)',
                    },
                    timeScale: {
                        borderColor: 'rgba(255, 255, 255, 0.06)',
                        timeVisible: true,
                    },
                });

                console.log('Chart created successfully, adding candlestick series...');

                // Add candlestick series
                const candleSeries = chart.addCandlestickSeries({
                    upColor: '#00ff87',
                    downColor: '#ff006e',
                    borderUpColor: '#00ff87',
                    borderDownColor: '#ff006e',
                    wickUpColor: '#00ff87',
                    wickDownColor: '#ff006e',
                });

                // Prepare chart data
                const chartData = candles
                    .map((c) => ({
                        time: Math.floor(new Date(c.timestamp).getTime() / 1000),
                        open: c.open,
                        high: c.high,
                        low: c.low,
                        close: c.close,
                    }))
                    .sort((a, b) => a.time - b.time);

                candleSeries.setData(chartData);
                chart.timeScale().fitContent();

                chartRef.current = chart;

                // Resize observer
                resizeObserver = new ResizeObserver((entries) => {
                    for (const entry of entries) {
                        if (chart) {
                            chart.resize(entry.contentRect.width, 380);
                        }
                    }
                });
                resizeObserver.observe(el);

            } catch (err) {
                console.error('Chart initialization failed:', err);
            }
        };

        initChart();

        return () => {
            if (resizeObserver) {
                resizeObserver.disconnect();
            }
            if (chartRef.current) {
                try {
                    chartRef.current.remove();
                } catch { /* noop */ }
                chartRef.current = null;
            }
        };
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
                <div ref={containerRef} className={styles.chartContainer} />
            )}
        </div>
    );
}
