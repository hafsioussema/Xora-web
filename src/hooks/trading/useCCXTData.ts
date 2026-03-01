import { useState, useEffect, useRef, useCallback } from 'react';
import ccxt from 'ccxt';
import { TradingLogger } from '@/lib/tradingLogger';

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

export interface UseCCXTDataReturn {
  candles: Candle[];
  currentPrice: number;
  loading: boolean;
  wsConnected: boolean;
  reconnectAttempts: number;
  error?: string;
  refresh: () => Promise<void>;
}

interface UseCCXTDataOptions {
  symbol?: string;
  timeframe?: string;
  limit?: number;
  exchange?: string;
}

export const useCCXTData = ({
  symbol = 'BTC/USDT',
  timeframe = '5m',
  limit = 100,
  exchange = 'binance',
}: UseCCXTDataOptions = {}): UseCCXTDataReturn => {
  const [candles, setCandles] = useState<Candle[]>([]);
  const [currentPrice, setCurrentPrice] = useState(0);
  const [loading, setLoading] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [error, setError] = useState<string>();

  const exchangeRef = useRef<any>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const isUnmountedRef = useRef(false);

  // Initialize CCXT for historical data fetch
  useEffect(() => {
    try {
      const ExchangeClass = (ccxt as any)[exchange];
      if (!ExchangeClass) throw new Error(`Exchange ${exchange} not found`);

      exchangeRef.current = new ExchangeClass({
        enableRateLimit: true,
        timeout: 30000,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CCXT init failed');
    }
  }, [exchange]);

  useEffect(() => {
    isUnmountedRef.current = false;
    return () => {
      isUnmountedRef.current = true;
    };
  }, []);

  // Initial historical data fetch
  const fetchHistoricalCandles = useCallback(async () => {
    if (!exchangeRef.current) return;
    if (!isUnmountedRef.current) setLoading(true);

    try {
      const ohlcv = await exchangeRef.current.fetch_ohlcv(symbol, timeframe, undefined, limit);
      const transformed: Candle[] = ohlcv.map((c: any[]) => ({
        timestamp: c[0],
        time: Math.floor(c[0] / 1000),
        open: c[1],
        high: c[2],
        low: c[3],
        close: c[4],
        volume: c[5],
        isLive: false,
      }));
      if (isUnmountedRef.current) return;
      setCandles(transformed);
      if (transformed.length > 0) {
        setCurrentPrice(transformed[transformed.length - 1].close);
      }
      setError(undefined);
    } catch (err) {
      if (!isUnmountedRef.current) {
        setError(err instanceof Error ? err.message : 'Failed to fetch history');
      }
    } finally {
      if (!isUnmountedRef.current) setLoading(false);
    }
  }, [symbol, timeframe, limit]);

  const resolveWsUrl = useCallback(
    (nextSymbol: string) => {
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
    },
    []
  );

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

  // WebSocket Connection
  useEffect(() => {
    fetchHistoricalCandles();

    let disposed = false;

    const connect = () => {
      if (disposed || isUnmountedRef.current) return;

      const ws = new WebSocket(resolveWsUrl(symbol));
      wsRef.current = ws;

      ws.onopen = () => {
        reconnectAttemptsRef.current = 0;
        if (!isUnmountedRef.current) {
          setReconnectAttempts(0);
          setWsConnected(true);
          setError(undefined);
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'price_update' && data.last) {
            const price = data.last;
            const vol = data.volume;
            if (!isUnmountedRef.current) {
              setCurrentPrice(price);
              setCandles((prev) => {
                if (prev.length === 0) return prev;

                const next = [...prev];
                const last = next[next.length - 1];
                next[next.length - 1] = {
                  ...last,
                  close: price,
                  high: Math.max(last.high, price),
                  low: Math.min(last.low, price),
                  volume: vol,
                  isLive: true,
                };
                return next;
              });
            }
          }
        } catch {
          // no-op
        }
      };

      ws.onerror = () => {
        if (!isUnmountedRef.current) {
          setError('WebSocket connection error');
        }
      };

      ws.onclose = () => {
        if (isUnmountedRef.current || disposed) return;
        setWsConnected(false);
        setCandles((prev) => {
          if (prev.length === 0) return prev;
          const next = [...prev];
          const last = next[next.length - 1];
          next[next.length - 1] = { ...last, isLive: false };
          return next;
        });

        const attempt = reconnectAttemptsRef.current + 1;
        reconnectAttemptsRef.current = attempt;
        setReconnectAttempts(attempt);
        const delay = Math.min(30000, 1000 * Math.pow(2, Math.min(attempt, 5)));

        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
        }
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, delay);
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      closeSocket();
    };
  }, [symbol, fetchHistoricalCandles, resolveWsUrl, closeSocket]);

  return {
    candles,
    currentPrice,
    loading,
    wsConnected,
    reconnectAttempts,
    error,
    refresh: fetchHistoricalCandles,
  };
};
