// src/components/trading/EquityChart.tsx
'use client';

import { useEffect, useRef, useState } from 'react';

interface EquityPoint {
    timestamp: string;
    equity: number;
    drawdown_pct?: number; // Optional, might be available
}

interface EquityChartProps {
    data: EquityPoint[];
    trades?: Array<{
        entry_time?: string;
        exit_time?: string;
        pnl_pct?: number;
        entry_confidence?: number;
    }>;
    height?: number;
}

export default function EquityChart({ data, trades = [], height = 300 }: EquityChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<any>(null);
    const areaSeriesRef = useRef<any>(null);
    const drawdownSeriesRef = useRef<any>(null);
    const resizeObserverRef = useRef<ResizeObserver | null>(null);

    const [chartReady, setChartReady] = useState(false);

    // Initialize Chart
    useEffect(() => {
        if (!containerRef.current) return;

        let disposed = false;

        const initChart = async () => {
            try {
                // Dynamically import lightweight-charts
                const { createChart, ColorType, CrosshairMode, AreaSeries } = await import('lightweight-charts');

                if (disposed || !containerRef.current) return;

                const chart = createChart(containerRef.current, {
                    layout: {
                        background: { type: ColorType.Solid, color: 'transparent' },
                        textColor: '#9ca3af',
                    },
                    grid: {
                        vertLines: { color: 'rgba(255, 255, 255, 0.05)' },
                        horzLines: { color: 'rgba(255, 255, 255, 0.05)' },
                    },
                    crosshair: {
                        mode: CrosshairMode.Normal,
                    },
                    rightPriceScale: {
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        autoScale: true,
                    },
                    timeScale: {
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        timeVisible: true,
                        secondsVisible: false,
                    },
                    handleScroll: {
                        mouseWheel: true,
                        pressedMouseMove: true,
                        horzTouchDrag: true,
                        vertTouchDrag: true,
                    },
                    handleScale: {
                        axisPressedMouseMove: true,
                        mouseWheel: true,
                        pinch: true,
                    },
                });

                chartRef.current = chart;

                // Add Area Series for equity
                const areaSeries = typeof chart.addSeries === 'function' ? chart.addSeries(AreaSeries, {
                    lineColor: '#00ff87',
                    topColor: 'rgba(0, 255, 135, 0.4)',
                    bottomColor: 'rgba(0, 255, 135, 0.0)',
                    lineWidth: 2,
                    priceFormat: {
                        type: 'price',
                        precision: 2,
                        minMove: 0.01,
                    },
                }) : (chart as any).addAreaSeries({
                    lineColor: '#00ff87',
                    topColor: 'rgba(0, 255, 135, 0.4)',
                    bottomColor: 'rgba(0, 255, 135, 0.0)',
                    lineWidth: 2,
                    priceFormat: {
                        type: 'price',
                        precision: 2,
                        minMove: 0.01,
                    },
                });

                areaSeriesRef.current = areaSeries;

                const drawdownSeries = typeof chart.addSeries === 'function' ? chart.addSeries(AreaSeries, {
                    lineColor: 'rgba(239, 68, 68, 0.9)',
                    topColor: 'rgba(239, 68, 68, 0.28)',
                    bottomColor: 'rgba(239, 68, 68, 0.0)',
                    lineWidth: 1,
                    priceLineVisible: false,
                    lastValueVisible: false,
                }) : (chart as any).addAreaSeries({
                    lineColor: 'rgba(239, 68, 68, 0.9)',
                    topColor: 'rgba(239, 68, 68, 0.28)',
                    bottomColor: 'rgba(239, 68, 68, 0.0)',
                    lineWidth: 1,
                    priceLineVisible: false,
                    lastValueVisible: false,
                });

                drawdownSeriesRef.current = drawdownSeries;

                // Handle resize
                const resizeObserver = new ResizeObserver((entries) => {
                    if (entries.length === 0 || !chartRef.current || !containerRef.current) return;
                    const newRect = entries[0].contentRect;
                    chartRef.current.applyOptions({
                        width: newRect.width,
                        height: containerRef.current.clientHeight,
                    });
                });
                resizeObserver.observe(containerRef.current);
                resizeObserverRef.current = resizeObserver;

                setChartReady(true);
            } catch (err) {
                console.error("[EquityChart] Failed to initialize:", err);
            }
        };

        if (typeof window !== 'undefined') {
            initChart();
        }

        return () => {
            disposed = true;
            if (resizeObserverRef.current) {
                resizeObserverRef.current.disconnect();
            }
            if (chartRef.current) {
                chartRef.current.remove();
                chartRef.current = null;
            }
        };
    }, []);

    // Update Data
    useEffect(() => {
        if (!chartReady || !areaSeriesRef.current || !data || data.length === 0) return;

        try {
            // Deduplicate and format data — filter out nulls and invalid timestamps
            const formattedData = data
                .filter(point => point.timestamp != null)
                .map(point => {
                    const timeValue = Math.floor(new Date(point.timestamp).getTime() / 1000);
                    if (isNaN(timeValue) || timeValue <= 0) return null;
                    return {
                        time: timeValue,
                        value: point.equity
                    };
                })
                .filter(Boolean) as { time: number; value: number }[];

            // Remove duplicates by time
            const uniqueData = Array.from(
                new Map(formattedData.map(item => [item.time, item])).values() // map over array of [key, value]
            );

            // strictly sort by time
            uniqueData.sort((a, b) => (a.time as number) - (b.time as number));

            if (uniqueData.length > 0) {
                areaSeriesRef.current.setData(uniqueData);

                if (drawdownSeriesRef.current) {
                    let rollingPeak = Number.NEGATIVE_INFINITY;
                    const drawdownZones = uniqueData
                        .map((point) => {
                            rollingPeak = Math.max(rollingPeak, point.value);
                            const isDrawdown = point.value < rollingPeak;
                            if (!isDrawdown) {
                                return null;
                            }
                            return { time: point.time, value: point.value };
                        })
                        .filter((p): p is { time: number; value: number } =>
                            p !== null && Number.isFinite(p.value)
                        );
                    if (drawdownZones.length > 0) {
                        drawdownSeriesRef.current.setData(drawdownZones);
                    } else {
                        drawdownSeriesRef.current.setData([]);
                    }
                }

                if (typeof areaSeriesRef.current.setMarkers === 'function' && trades.length > 0) {
                    const markers = trades.flatMap((trade) => {
                        const entryTs = trade.entry_time ? Math.floor(new Date(trade.entry_time).getTime() / 1000) : null;
                        const exitTs = trade.exit_time ? Math.floor(new Date(trade.exit_time).getTime() / 1000) : null;

                        const entryMarker = entryTs && entryTs > 0
                            ? {
                                time: entryTs,
                                position: 'belowBar' as const,
                                color: '#3b82f6',
                                shape: 'arrowUp' as const,
                                text: `E ${((trade.entry_confidence || 0) * 100).toFixed(0)}%`,
                            }
                            : null;

                        const exitMarker = exitTs && exitTs > 0
                            ? {
                                time: exitTs,
                                position: 'aboveBar' as const,
                                color: (trade.pnl_pct || 0) >= 0 ? '#00ff87' : '#ff6b6b',
                                shape: 'arrowDown' as const,
                                text: `X ${(trade.pnl_pct || 0).toFixed(2)}%`,
                            }
                            : null;

                        return [entryMarker, exitMarker].filter(Boolean);
                    });

                    areaSeriesRef.current.setMarkers(markers);
                }

                chartRef.current?.timeScale().fitContent();
            }
        } catch (err) {
            console.error("[EquityChart] Failed to update data:", err);
        }
    }, [data, trades, chartReady]);

    return (
        <div style={{ width: '100%', height, position: 'relative' }}>
            {(!data || data.length === 0) && (
                <div style={{
                    position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#9ca3af', zIndex: 10, fontSize: '0.9rem'
                }}>
                    Not enough data points to display curve
                </div>
            )}
            <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
        </div>
    );
}
