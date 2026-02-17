// src/components/trading/ChartRenderer.tsx
/**
 * Browser-only chart renderer component
 * Dynamically imports lightweight-charts to avoid SSR issues
 */

'use client';

import { useEffect, useRef } from 'react';

interface Candle {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  isLive?: boolean;
}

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

  useEffect(() => {
    // Guard: client-side only
    if (typeof window === 'undefined') {
      return;
    }

    if (!containerRef.current) return;

    const container = containerRef.current;

    const initializeChart = async () => {
      try {
        console.log('[ChartRenderer] Starting initialization...');

        // Dynamically import lightweight-charts
        const lgHeaders = await import('lightweight-charts');
        const module = lgHeaders as any;

        // Handle different import structures (ESM vs CJS interop)
        const createChart = module.createChart || module.default?.createChart;
        const ColorType = module.ColorType || module.default?.ColorType;

        console.log('[ChartRenderer] Module loaded:', {
          hasCreateChart: !!createChart,
          hasColorType: !!ColorType,
          moduleKeys: Object.keys(module)
        });

        // Verify imports
        console.log('[ChartRenderer] Imports loaded, verifying...');
        if (typeof createChart !== 'function') {
          console.error('[ChartRenderer] ❌ createChart import failed - not a function');
          return;
        }

        if (!ColorType || !ColorType.Solid) {
          console.error('[ChartRenderer] ❌ ColorType import incomplete');
          return;
        }

        console.log('[ChartRenderer] ✅ All imports verified');

        // Clean up existing chart
        if (chartRef.current) {
          try {
            chartRef.current.remove();
          } catch { }
          chartRef.current = null;
        }

        // Create chart
        console.log('[ChartRenderer] Creating chart instance...');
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

        console.log('[ChartRenderer] Chart object created, checking methods...');

        // Check for required methods
        const methods = ['addCandlestickSeries', 'addHistogramSeries', 'addLineSeries', 'timeScale', 'subscribeCrosshairMove', 'remove'];
        const missingMethods = methods.filter(m => typeof chart[m] !== 'function');

        if (missingMethods.length > 0) {
          console.error('[ChartRenderer] ❌ Chart missing methods:', missingMethods);
          console.error('[ChartRenderer] Available methods:', Object.keys(chart).filter(k => typeof chart[k] === 'function').slice(0, 15));
          return;
        }

        console.log('[ChartRenderer] ✅ All required methods present');

        // Add candlestick series
        console.log('[ChartRenderer] Adding candlestick series...');
        const candleSeries = chart.addCandlestickSeries({
          upColor: '#00ff87',
          downColor: '#ff006e',
          borderUpColor: '#00ff87',
          borderDownColor: '#ff006e',
          wickUpColor: '#00ff87',
          wickDownColor: '#ff006e',
        });
        candleSeriesRef.current = candleSeries;

        // Add volume histogram
        if (showVolume) {
          console.log('[ChartRenderer] Adding volume histogram...');
          const volumeSeries = chart.addHistogramSeries({
            color: 'rgba(0, 255, 135, 0.2)',
            priceFormat: { type: 'volume' },
            priceScaleId: '',
          });
          volumeSeriesRef.current = volumeSeries;
        }

        // Add moving averages
        if (showMA && movingAverages) {
          console.log('[ChartRenderer] Adding moving averages...');
          const ma20Series = chart.addLineSeries({
            color: '#00d9ff',
            lineWidth: 1,
            crosshairMarkerVisible: true,
            lastValueVisible: true,
            priceLineVisible: false,
          });

          const ma50Series = chart.addLineSeries({
            color: '#ff00ff',
            lineWidth: 1,
            crosshairMarkerVisible: true,
            lastValueVisible: true,
            priceLineVisible: false,
          });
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
              onHoverPrice?.(data.close);
              onHoverTime?.(new Date((param.time as number) * 1000).toLocaleString());
            }
          } else {
            onHoverPrice?.(null);
            onHoverTime?.(null);
          }
        });

        console.log(`[ChartRenderer] ✅ Fully initialized: ${symbol} with ${candles.length} candles`);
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
  }, [symbol, showVolume, showMA, onHoverPrice, onHoverTime]);

  useEffect(() => {
    if (!chartRef.current || !candleSeriesRef.current || candles.length === 0) {
      return;
    }

    const firstTs = candles[0]?.timestamp ?? '';
    const lastTs = candles[candles.length - 1]?.timestamp ?? '';
    const dataKey = `${candles.length}:${firstTs}:${lastTs}`;

    if (dataKey === lastDataKeyRef.current) {
      return;
    }

    const chartData = candles
      .map((c) => ({
        time: Math.floor(new Date(c.timestamp).getTime() / 1000) as any,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
      .sort((a, b) => a.time - b.time);

    candleSeriesRef.current.setData(chartData);

    if (showVolume && volumeSeriesRef.current) {
      const volumeData = candles
        .map((c, i) => ({
          time: Math.floor(new Date(c.timestamp).getTime() / 1000) as any,
          value: c.volume,
          color:
            i === 0 || c.close >= candles[i - 1].close
              ? 'rgba(0, 255, 135, 0.3)'
              : 'rgba(255, 0, 110, 0.3)',
        }))
        .sort((a, b) => a.time - b.time);
      volumeSeriesRef.current.setData(volumeData);
    } else if (volumeSeriesRef.current) {
      volumeSeriesRef.current.setData([]);
    }

    if (showMA && movingAverages && ma20SeriesRef.current && ma50SeriesRef.current) {
      const ma20Data = candles
        .map((c, i) => ({
          time: Math.floor(new Date(c.timestamp).getTime() / 1000) as any,
          value: movingAverages.ma20[i] ?? undefined,
        }))
        .filter((d) => d.value !== undefined);

      const ma50Data = candles
        .map((c, i) => ({
          time: Math.floor(new Date(c.timestamp).getTime() / 1000) as any,
          value: movingAverages.ma50[i] ?? undefined,
        }))
        .filter((d) => d.value !== undefined);

      ma20SeriesRef.current.setData(ma20Data);
      ma50SeriesRef.current.setData(ma50Data);
    } else if (ma20SeriesRef.current && ma50SeriesRef.current) {
      ma20SeriesRef.current.setData([]);
      ma50SeriesRef.current.setData([]);
    }

    if (!lastDataKeyRef.current) {
      chartRef.current.timeScale().fitContent();
    }

    lastDataKeyRef.current = dataKey;
  }, [candles, movingAverages, showVolume, showMA]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
