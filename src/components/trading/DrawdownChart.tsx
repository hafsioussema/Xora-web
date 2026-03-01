'use client';

import { useEffect, useRef, useState } from 'react';

interface DrawdownPoint {
    timestamp: string;
    drawdown_pct?: number;
}

interface DrawdownChartProps {
    data: DrawdownPoint[];
    height?: number;
}

export default function DrawdownChart({ data, height = 220 }: DrawdownChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<any>(null);
    const areaSeriesRef = useRef<any>(null);
    const resizeObserverRef = useRef<ResizeObserver | null>(null);

    const [chartReady, setChartReady] = useState(false);

    useEffect(() => {
        if (!containerRef.current) return;

        let disposed = false;

        const initChart = async () => {
            try {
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
                });

                chartRef.current = chart;

                const areaSeries = typeof chart.addSeries === 'function' ? chart.addSeries(AreaSeries, {
                    lineColor: '#ff6b6b',
                    topColor: 'rgba(239, 68, 68, 0.35)',
                    bottomColor: 'rgba(239, 68, 68, 0.0)',
                    lineWidth: 2,
                    priceFormat: {
                        type: 'price',
                        precision: 2,
                        minMove: 0.01,
                    },
                }) : (chart as any).addAreaSeries({
                    lineColor: '#ff6b6b',
                    topColor: 'rgba(239, 68, 68, 0.35)',
                    bottomColor: 'rgba(239, 68, 68, 0.0)',
                    lineWidth: 2,
                    priceFormat: {
                        type: 'price',
                        precision: 2,
                        minMove: 0.01,
                    },
                });

                areaSeriesRef.current = areaSeries;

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
                console.error('[DrawdownChart] Failed to initialize:', err);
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

    useEffect(() => {
        if (!chartReady || !areaSeriesRef.current || !data || data.length === 0) return;

        try {
            const formattedData = data
                .filter(point => point.timestamp != null)
                .map(point => {
                    const timeValue = Math.floor(new Date(point.timestamp).getTime() / 1000);
                    if (isNaN(timeValue) || timeValue <= 0) return null;
                    return {
                        time: timeValue,
                        value: point.drawdown_pct || 0,
                    };
                })
                .filter(Boolean) as { time: number; value: number }[];

            const uniqueData = Array.from(
                new Map(formattedData.map(item => [item.time, item])).values()
            );

            uniqueData.sort((a, b) => a.time - b.time);

            if (uniqueData.length > 0) {
                areaSeriesRef.current.setData(uniqueData);
                chartRef.current?.timeScale().fitContent();
            }
        } catch (err) {
            console.error('[DrawdownChart] Failed to update data:', err);
        }
    }, [data, chartReady]);

    return (
        <div style={{ width: '100%', height, position: 'relative' }}>
            {(!data || data.length === 0) && (
                <div style={{
                    position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#9ca3af', zIndex: 10, fontSize: '0.9rem'
                }}>
                    Not enough data points to display drawdown
                </div>
            )}
            <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
        </div>
    );
}
