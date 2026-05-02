'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { TradingLogger } from '@/lib/tradingLogger';
import { resolveTradingApiBase } from '@/services/tradingApi';

export interface Candle {
  time?: number;
  timestamp?: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  isLive?: boolean;
}

export interface UseBackendStreamDataReturn {
  candles: Candle[];
  currentPrice: number;
  quoteVolume24h: number;
  loading: boolean;
  wsConnected: boolean;
  reconnectAttempts: number;
  error?: string;
  refresh: () => Promise<void>;
}

interface UseBackendStreamDataOptions {
  symbol?: string;
  timeframe?: string;
  limit?: number;
}

/**
 * Backend-driven real-time data hook.
 * Replaces browser-side CCXT with backend websocket streaming.
 * Reduces bundle by 3MB and improves latency significantly.
 */
export const useBackendStreamData = ({
  symbol = 'BTC/USDT',
  timeframe = '5m',
  limit = 100,
}: UseBackendStreamDataOptions = {}): UseBackendStreamDataReturn => {
  const [candles, setCandles] = useState<Candle[]>([]);
  const [currentPrice, setCurrentPrice] = useState(0);
  const [quoteVolume24h, setQuoteVolume24h] = useState(0);
  const [loading, setLoading] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [error, setError] = useState<string>();

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const isUnmountedRef = useRef(false);
  const subscriptionRef = useRef<Set<string>>(new Set());

  const getAccessToken = useCallback((): string => {
    if (typeof window === 'undefined') return '';
    return (
      localStorage.getItem('access_token') ||
      sessionStorage.getItem('access_token') ||
      localStorage.getItem('token') ||
      ''
    );
  }, []);

  useEffect(() => {
    isUnmountedRef.current = false;
    return () => {
      isUnmountedRef.current = true;
    };
  }, []);

  // Fetch historical candles from backend REST API
  const fetchHistoricalCandles = useCallback(async () => {
    if (!isUnmountedRef.current) setLoading(true);

    try {
      const apiBase = resolveTradingApiBase();
      const url = new URL(`${apiBase}/api/v1/data/market/${encodeURIComponent(symbol)}`);
      url.searchParams.set('timeframe', timeframe);
      url.searchParams.set('limit', String(limit));

      console.debug(`[useBackendStreamData] Fetching candles: ${url.toString()}`);
     
     // First, check if API is reachable
     try {
       const healthResponse = await fetch(`${apiBase}/`, {
         method: 'GET',
         headers: { 'Content-Type': 'application/json' },
       });
       if (!healthResponse.ok) {
         throw new Error(`API health check returned ${healthResponse.status}: ${healthResponse.statusText}`);
       }
       console.debug(`[useBackendStreamData] API health check passed (${healthResponse.status})`);
     } catch (healthError) {
       console.warn(`[useBackendStreamData] API health check failed:`, healthError);
       TradingLogger.logEvent(
         'api_health_check_failed',
         {
           symbol,
           apiBase,
           error: healthError instanceof Error ? healthError.message : String(healthError),
         },
         'warn'
       );
     }

      const token = getAccessToken();
      if (!token) {
        if (!isUnmountedRef.current) {
          setError('Authentication required for market data');
        }
        TradingLogger.logEvent('candles_fetch_skipped_no_auth', { symbol, timeframe }, 'warn');
        return;
      }
      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      console.debug(`[useBackendStreamData] Received ${Array.isArray(data) ? data.length : data.candles?.length || 0} candles`);
      // Backend returns array directly, not wrapped in object
      const rows = Array.isArray(data) ? data : (data.candles || []);

      const transformed: Candle[] = rows.map((c: any) => ({
        timestamp: typeof c.timestamp === 'number' ? c.timestamp : new Date(c.timestamp).getTime(),
        time: Math.floor((typeof c.timestamp === 'number' ? c.timestamp : new Date(c.timestamp).getTime()) / 1000),
        open: Number(c.open),
        high: Number(c.high),
        low: Number(c.low),
        close: Number(c.close),
        volume: Number(c.volume),
        isLive: false,
      }));

      if (isUnmountedRef.current) return;
      setCandles(transformed);
      if (transformed.length > 0) {
        setCurrentPrice(transformed[transformed.length - 1].close);
      }

      // Fetch backend ticker snapshot and prefer quote volume over candle aggregation.
      try {
        const tickerUrl = `${apiBase}/api/v1/stream/price/${encodeURIComponent(symbol)}`;
        const tickerResponse = await fetch(tickerUrl, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        if (tickerResponse.ok) {
          const ticker = await tickerResponse.json();
          const quoteVol = Number(
            ticker.quoteVolume ?? ticker.quote_volume ?? ticker.volume ?? 0
          );
          if (Number.isFinite(quoteVol) && quoteVol > 0) {
            setQuoteVolume24h(quoteVol);
          }
        }
      } catch {
        // Keep last known volume when ticker endpoint is unavailable.
      }

      setError(undefined);
    } catch (err) {
      if (!isUnmountedRef.current) {
        const errorMsg = err instanceof Error ? err.message : String(err || 'Failed to fetch candles');
        setError(errorMsg);
        TradingLogger.logEvent(
          'candles_fetch_failed',
          { symbol, timeframe, error: errorMsg, timestamp: new Date().toISOString() },
          'warn'
        );
      }
    } finally {
      if (!isUnmountedRef.current) setLoading(false);
    }
  }, [symbol, timeframe, limit, getAccessToken]);

  // Resolve websocket URL
  const resolveWsUrl = useCallback((nextSymbol: string) => {
    const encodedSymbol = encodeURIComponent(nextSymbol);
    const envBase = process.env.NEXT_PUBLIC_TRADING_WS_URL;
    if (envBase) {
      const normalized = envBase.replace(/\/$/, '');
      return `${normalized}/api/v1/stream/ws/price/${encodedSymbol}`;
    }

    const apiBase = process.env.NEXT_PUBLIC_TRADING_API_URL;
    if (apiBase) {
      const normalizedApi = apiBase.replace(/\/$/, '');
      const wsBase = normalizedApi
        .replace(/^http:\/\//i, 'ws://')
        .replace(/^https:\/\//i, 'wss://');
      return `${wsBase}/api/v1/stream/ws/price/${encodedSymbol}`;
    }

    if (typeof window !== 'undefined') {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${proto}//${window.location.hostname}:8001/api/v1/stream/ws/price/${encodedSymbol}`;
    }

    return `ws://127.0.0.1:8001/api/v1/stream/ws/price/${encodedSymbol}`;
  }, []);

  // Close websocket connection
  const closeSocket = useCallback(() => {
    const current = wsRef.current;
    if (!current) return;
    try {
      if (current.readyState === WebSocket.OPEN) {
        current.send(JSON.stringify({ action: 'stop' }));
      }
      current.close();
    } catch {
      // no-op
    }
    wsRef.current = null;
  }, []);

  // WebSocket Connection and streaming
  useEffect(() => {
    fetchHistoricalCandles();

    let disposed = false;

    const connect = async () => {
      if (disposed || wsRef.current) return;

      const wsUrl = resolveWsUrl(symbol);
      const token = getAccessToken();

      try {
        const fullWsUrl = wsUrl;
        console.debug(`[useBackendStreamData] Connecting WebSocket: ${fullWsUrl}`);
        const ws = new WebSocket(fullWsUrl);

        ws.onopen = () => {
          if (disposed) {
            ws.close();
            return;
          }
          ws.send(JSON.stringify({ type: 'auth', token }));
          setWsConnected(true);
          reconnectAttemptsRef.current = 0;
          setReconnectAttempts(0);
          TradingLogger.logEvent('backend_stream_connected', { symbol });
        };

        ws.onmessage = (event) => {
          if (disposed) return;

          try {
            const message = JSON.parse(event.data);

            if (message.type === 'price_update') {
              setCurrentPrice(Number(message.last) || 0);
              const liveQuoteVol = Number(
                message.quoteVolume ?? message.quote_volume ?? message.volume ?? 0
              );
              if (Number.isFinite(liveQuoteVol) && liveQuoteVol > 0) {
                setQuoteVolume24h(liveQuoteVol);
              }

              // Optionally update last candle if within same timeframe
              setCandles((prev) => {
                if (prev.length === 0) return prev;
                const last = prev[prev.length - 1];
                return [
                  ...prev.slice(0, -1),
                  {
                    ...last,
                    close: Number(message.last),
                    high: Math.max(last.high, Number(message.last)),
                    low: Math.min(last.low, Number(message.last)),
                    isLive: true,
                  },
                ];
              });
            }
          } catch (err) {
            TradingLogger.logEvent('backend_stream_parse_error', { error: String(err) });
          }
        };

        ws.onerror = (event) => {
          if (!disposed) {
            setError('WebSocket connection error');
            const errorDetail = event instanceof Event 
              ? `WebSocket error: ${event.type}` 
              : String(event);
            TradingLogger.logEvent(
              'backend_stream_error',
              { symbol, error: errorDetail, wsUrl: wsUrl },
              'warn'
            );
          }
        };

        ws.onclose = () => {
          if (disposed) return;
          setWsConnected(false);

          // Attempt reconnect with exponential backoff
          if (reconnectAttemptsRef.current < 5) {
            const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30000);
            reconnectAttemptsRef.current++;
            setReconnectAttempts(reconnectAttemptsRef.current);

            reconnectTimeoutRef.current = setTimeout(() => {
              if (!disposed) {
                TradingLogger.logEvent('backend_stream_reconnecting', { symbol, attempt: reconnectAttemptsRef.current });
                connect();
              }
            }, delay);
          } else {
            setError('WebSocket connection failed after max retries');
          }
        };

        wsRef.current = ws;
        subscriptionRef.current.add(symbol);
      } catch (err) {
        if (!disposed) {
          setError(err instanceof Error ? err.message : 'WebSocket connection failed');
          TradingLogger.logEvent('backend_stream_connect_failed', { symbol, error: String(err) }, 'warn');
        }
      }
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      closeSocket();
      subscriptionRef.current.clear();
    };
  }, [symbol, resolveWsUrl, closeSocket, fetchHistoricalCandles, getAccessToken]);

  return {
    candles,
    currentPrice,
    quoteVolume24h,
    loading,
    wsConnected,
    reconnectAttempts,
    error,
    refresh: fetchHistoricalCandles,
  };
};
