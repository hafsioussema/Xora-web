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
}

export interface UseCCXTDataReturn {
  candles: Candle[];
  currentPrice: number;
  loading: boolean;
  wsConnected: boolean;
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
  const [error, setError] = useState<string>();

  const exchangeRef = useRef<any>(null);
  const wsRef = useRef<WebSocket | null>(null);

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

  // Initial historical data fetch
  const fetchHistoricalCandles = useCallback(async () => {
    if (!exchangeRef.current) return;
    setLoading(true);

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
      }));
      setCandles(transformed);
      if (transformed.length > 0) {
        setCurrentPrice(transformed[transformed.length - 1].close);
      }
      setError(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch history');
    } finally {
      setLoading(false);
    }
  }, [symbol, timeframe, limit]);

  // WebSocket Connection
  useEffect(() => {
    fetchHistoricalCandles();

    // Connect to FastAPI WebSocket Router
    const encodedSymbol = encodeURIComponent(symbol);
    const wsUrl = `ws://localhost:8001/api/v1/stream/ws/price/${encodedSymbol}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      setError(undefined);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'price_update' && data.last) {
          const price = data.last;
          const vol = data.volume;
          setCurrentPrice(price);

          setCandles((prev) => {
            if (prev.length === 0) return prev;

            const newCandles = [...prev];
            const lastCandle = newCandles[newCandles.length - 1];

            // Simple logic: update the current latest candle's close, high, low, volume
            // Realistically you'd check timestamp against timeframe boundaries.
            lastCandle.close = price;
            lastCandle.high = Math.max(lastCandle.high, price);
            lastCandle.low = Math.min(lastCandle.low, price);
            // Rough volume accumulator 
            lastCandle.volume = vol;

            return newCandles;
          });
        }
      } catch (err) {
        console.error('WS parse error:', err);
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    ws.onerror = () => {
      setError('WebSocket connection error');
    };

    return () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ action: 'stop' }));
        ws.close();
      }
    };
  }, [symbol, fetchHistoricalCandles]);

  return {
    candles,
    currentPrice,
    loading,
    wsConnected,
    error,
    refresh: fetchHistoricalCandles,
  };
};
