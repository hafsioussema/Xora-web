// src/components/trading/ChartRenderer.tsx
/**
 * Browser-only chart renderer component
 * Dynamically imports lightweight-charts to avoid SSR issues
 */

'use client';

import { useEffect, useRef, useState } from 'react';
import type { Candle } from '@/hooks/trading/useBackendStreamData';

interface ChartRendererProps {
  candles: Candle[];
  symbol: string;
  showVolume?: boolean;
  showMA?: boolean;
  movingAverages?: { ma20: (number | null)[]; ma50: (number | null)[] };
  onHoverPrice?: (price: number | null) => void;
  onHoverTime?: (time: string | null) => void;
}

export default function ChartRenderer({
  candles,
  symbol,
  showVolume = true,
  showMA = true,
  movingAverages,
  onHoverPrice,
  onHoverTime,
}: ChartRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const candleSeriesRef = useRef<any>(null);
  const volumeSeriesRef = useRef<any>(null);
  const ma20SeriesRef = useRef<any>(null);
  const ma50SeriesRef = useRef<any>(null);
  const lastDataKeyRef = useRef<string>('');

  const [chartReady, setChartReady] = useState(false);

  const toUnixSeconds = (candle: Candle) => {
    if (typeof candle.time === 'number') return candle.time;
    if (typeof candle.timestamp === 'number') return Math.floor(candle.timestamp / 1000);
    if (typeof candle.timestamp === 'string') {
      const parsed = Date.parse(candle.timestamp);
      if (Number.isFinite(parsed)) return Math.floor(parsed / 1000);
    }
    return 0;
  };

  // Use refs for callbacks to avoid re-initializing the chart
  const onHoverPriceRef = useRef(onHoverPrice);
  const onHoverTimeRef = useRef(onHoverTime);

  useEffect(() => {
    onHoverPriceRef.current = onHoverPrice;
    onHoverTimeRef.current = onHoverTime;
  }, [onHoverPrice, onHoverTime]);

  useEffect(() => {
    // Guard: client-side only
    if (typeof window === 'undefined') {
      return;
    }

    if (!containerRef.current) return;

    const container = containerRef.current;

    const initializeChart = async () => {
      try {

        // Dynamically import lightweight-charts
        const lgHeaders = await import('lightweight-charts');
        const module = lgHeaders as any;

        // Handle different import structures (ESM vs CJS interop)
        const createChart = module.createChart || module.default?.createChart;
        const ColorType = module.ColorType || module.default?.ColorType;
        const CandlestickSeries = module.CandlestickSeries || module.default?.CandlestickSeries;
        const HistogramSeries = module.HistogramSeries || module.default?.HistogramSeries;
        const LineSeries = module.LineSeries || module.default?.LineSeries;


        // Verify imports
        if (typeof createChart !== 'function') {
          console.error('[ChartRenderer] ❌ createChart import failed - not a function');
          return;
        }

        if (!ColorType || !ColorType.Solid) {
          console.error('[ChartRenderer] ❌ ColorType import incomplete');
          return;
        }


        // Clean up existing chart
        if (chartRef.current) {
          try {
            chartRef.current.remove();
          } catch { }
          chartRef.current = null;
        }

        // Create chart
        const chartHeight = container.clientHeight || 500;
        const chart: any = createChart(container, {
          width: container.clientWidth,
          height: chartHeight,
          layout: {
            background: { type: ColorType.Solid, color: 'transparent' },
            textColor: 'rgba(240, 240, 240, 0.6)',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 11,
          },
          grid: {
            vertLines: { color: 'rgba(255, 255, 255, 0.03)' },
            horzLines: { color: 'rgba(255, 255, 255, 0.03)' },
          },
          crosshair: { mode: 'normal' as any },
          rightPriceScale: {
            borderColor: 'rgba(255, 255, 255, 0.06)',
            autoScale: true,
          },
          timeScale: {
            borderColor: 'rgba(255, 255, 255, 0.06)',
            timeVisible: true,
            secondsVisible: false,
          },
        });

        // Verify chart created successfully
        if (!chart) {
          console.error('[ChartRenderer] ❌ createChart returned null/undefined');
          return;
        }


        // Check for required methods
        const methods = ['timeScale', 'subscribeCrosshairMove', 'remove'];
        let useV5 = typeof chart.addSeries === 'function';

        const missingMethods = methods.filter(m => typeof chart[m] !== 'function');

        if (missingMethods.length > 0) {
          console.error('[ChartRenderer] ❌ Chart missing methods:', missingMethods);
          console.error('[ChartRenderer] Available methods:', Object.keys(chart).filter(k => typeof chart[k] === 'function').slice(0, 15));
          return;
        }


        // Add candlestick series
        const candleOpts = {
          upColor: '#00ff87',
          downColor: '#ff006e',
          borderUpColor: '#00ff87',
          borderDownColor: '#ff006e',
          wickUpColor: '#00ff87',
          wickDownColor: '#ff006e',
        };
        const candleSeries = useV5 ? chart.addSeries(CandlestickSeries, candleOpts) : chart.addCandlestickSeries(candleOpts);
        candleSeriesRef.current = candleSeries;

        // Add volume histogram
        if (showVolume) {
          const volOpts = {
            color: 'rgba(0, 255, 135, 0.2)',
            priceFormat: { type: 'volume' },
            priceScaleId: '',
          };
          const volumeSeries = useV5 ? chart.addSeries(HistogramSeries, volOpts) : chart.addHistogramSeries(volOpts);
          volumeSeriesRef.current = volumeSeries;
        }

        // Add moving averages
        if (showMA && movingAverages) {
          const ma20Opts = {
            color: '#00d9ff',
            lineWidth: 1,
            crosshairMarkerVisible: true,
            lastValueVisible: true,
            priceLineVisible: false,
          };
          const ma20Series = useV5 ? chart.addSeries(LineSeries, ma20Opts) : chart.addLineSeries(ma20Opts);

          const ma50Opts = {
            color: '#ff00ff',
            lineWidth: 1,
            crosshairMarkerVisible: true,
            lastValueVisible: true,
            priceLineVisible: false,
          };
          const ma50Series = useV5 ? chart.addSeries(LineSeries, ma50Opts) : chart.addLineSeries(ma50Opts);

          ma20SeriesRef.current = ma20Series;
          ma50SeriesRef.current = ma50Series;
        }

        chartRef.current = chart;

        // Set up debounced resize observer (300ms debounce)
        let resizeTimer: ReturnType<typeof setTimeout> | null = null;
        const resizeObserver = new ResizeObserver((entries) => {
          if (resizeTimer) clearTimeout(resizeTimer);
          resizeTimer = setTimeout(() => {
            for (const entry of entries) {
              if (chartRef.current && typeof chartRef.current.resize === 'function') {
                const nextHeight = entry.contentRect.height || chartHeight;
                chartRef.current.resize(entry.contentRect.width, nextHeight);
              }
            }
          }, 300);
        });
        resizeObserver.observe(container);
        resizeObserverRef.current = resizeObserver;

        // Subscribe to crosshair move
        chart.subscribeCrosshairMove((param: any) => {
          if (param?.time && param?.seriesData?.size > 0) {
            const data = param.seriesData.get(candleSeriesRef.current);
            if (data && typeof data.close === 'number') {
              onHoverPriceRef.current?.(data.close);
              onHoverTimeRef.current?.(new Date((param.time as number) * 1000).toLocaleString());
            }
          } else {
            onHoverPriceRef.current?.(null);
            onHoverTimeRef.current?.(null);
          }
        });

        setChartReady(true);
      } catch (error) {
        console.error('[ChartRenderer] ❌ Initialization failed:', error);
        if (error instanceof Error) {
          console.error('[ChartRenderer] Error stack:', error.stack);
        }
      }
    };

    initializeChart();

    // Cleanup
    return () => {
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect();
        resizeObserverRef.current = null;
      }
      if (chartRef.current) {
        try {
          chartRef.current.remove();
        } catch { }
        chartRef.current = null;
      }
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      ma20SeriesRef.current = null;
      ma50SeriesRef.current = null;
      lastDataKeyRef.current = '';
    };
  }, [symbol, showVolume, showMA]); // Intentionally omitting onHoverPrice/Time and movingAverages so it doesn't rebuild the chart on every tick!

  useEffect(() => {
    if (!chartReady || !chartRef.current || !candleSeriesRef.current || candles.length === 0) {
      return;
    }

    const firstTs = candles[0] ? toUnixSeconds(candles[0]) : 0;
    const lastTs = candles[candles.length - 1] ? toUnixSeconds(candles[candles.length - 1]) : 0;
    const dataKey = `${candles.length}:${firstTs}:${lastTs}`;

    if (dataKey === lastDataKeyRef.current) {
      return;
    }

    try {
      const uniqueTimes = new Set<number>();

      // Map all data into a single unified array before sorting and deduplicating
      const unifiedData = candles
        .map((c, i) => ({
          time: toUnixSeconds(c),
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume,
          ma20: movingAverages?.ma20?.[i],
          ma50: movingAverages?.ma50?.[i],
        }))
        .filter((d) => Number.isFinite(d.time) && d.time > 0)
        .sort((a, b) => a.time - b.time)
        .filter((d) => {
          if (uniqueTimes.has(d.time)) return false;
          uniqueTimes.add(d.time);
          return true;
        });

      // Update Candlesticks
      candleSeriesRef.current.setData(
        unifiedData.map((d) => ({
          time: d.time as any,
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
        }))
      );

      // Update Volume
      if (showVolume && volumeSeriesRef.current) {
        volumeSeriesRef.current.setData(
          unifiedData.map((d, i) => {
            const prevClose = i > 0 ? unifiedData[i - 1].close : d.close;
            return {
              time: d.time as any,
              value: d.volume,
              color: d.close >= prevClose ? 'rgba(0, 255, 135, 0.3)' : 'rgba(255, 0, 110, 0.3)',
            };
          })
        );
      } else if (volumeSeriesRef.current) {
        volumeSeriesRef.current.setData([]);
      }

      // Update Moving Averages
      if (showMA && ma20SeriesRef.current && ma50SeriesRef.current) {
        ma20SeriesRef.current.setData(
          unifiedData
            .filter((d) => d.ma20 !== undefined && d.ma20 !== null)
            .map((d) => ({ time: d.time as any, value: d.ma20 }))
        );
        ma50SeriesRef.current.setData(
          unifiedData
            .filter((d) => d.ma50 !== undefined && d.ma50 !== null)
            .map((d) => ({ time: d.time as any, value: d.ma50 }))
        );
      } else if (ma20SeriesRef.current && ma50SeriesRef.current) {
        ma20SeriesRef.current.setData([]);
        ma50SeriesRef.current.setData([]);
      }

      if (!lastDataKeyRef.current) {
        chartRef.current.timeScale().fitContent();
      }

      lastDataKeyRef.current = dataKey;
    } catch (err) {
      console.error('[ChartRenderer] ❌ Error updating chart data. Possibly duplicate timestamps or invalid data:', err);
    }
  }, [candles, movingAverages, showVolume, showMA, chartReady]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
