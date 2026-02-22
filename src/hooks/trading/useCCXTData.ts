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
  const [error, setError] = useState<string>();
  const exchangeRef = useRef<any>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout>();

  // Initialize exchange
  useEffect(() => {
    try {
      const ExchangeClass = (ccxt as any)[exchange];
      if (!ExchangeClass) {
        throw new Error(`Exchange ${exchange} not found in CCXT`);
      }
      exchangeRef.current = new ExchangeClass({
        enableRateLimit: true,
        timeout: 30000,
      });
      console.log(`✅ CCXT initialized with ${exchange}`);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to initialize CCXT';
      setError(errorMsg);
      console.error('❌ CCXT initialization error:', errorMsg);
    }
  }, [exchange]);

  // Fetch candles from exchange with retry logic
  const fetchCandles = useCallback(async () => {
    if (!exchangeRef.current) {
      console.log('⏳ Exchange not ready yet');
      return;
    }

    const maxRetries = 4;
    let retries = maxRetries;
    let delay = 1000;

    setLoading(true);
    setError(undefined);

    while (retries > 0) {
      try {

        // console.log(`📊 Fetching ${symbol} ${timeframe} candles from ${exchange}...`);

        // Fetch OHLCV data (Open, High, Low, Close, Volume)
        const ohlcv = await exchangeRef.current.fetch_ohlcv(symbol, timeframe, undefined, limit);

        // Transform to candle format
        const transformedCandles: Candle[] = ohlcv.map((candle: any[]) => ({
          timestamp: candle[0],
          time: Math.floor(candle[0] / 1000), // Convert to seconds for lightweight-charts
          open: candle[1],
          high: candle[2],
          low: candle[3],
          close: candle[4],
          volume: candle[5],
        }));

        setCandles(transformedCandles);
        setCurrentPrice(transformedCandles[transformedCandles.length - 1]?.close || 0);
        setLoading(false);

        // console.log(`✅ Loaded ${transformedCandles.length} candles`);
        return; // Success - exit loop

      } catch (err) {
        retries--;
        const errorMsg = err instanceof Error ? err.message : 'Failed to fetch candles';
        console.error(`❌ Error fetching candles (retries left: ${retries}):`, errorMsg);
        TradingLogger.logError('useCCXTData.fetchCandles', errorMsg);

        if (retries === 0) {
          setError(errorMsg);
          setLoading(false);
        } else {
          // Wait before retrying
          const jitter = Math.random() * 250;
          await new Promise(resolve => setTimeout(resolve, delay + jitter));
          delay *= 2; // Exponential backoff: 1s, 2s, 4s, 8s
        }
      }
    }
  }, [symbol, timeframe, limit, exchange]);

  // Initial fetch
  useEffect(() => {
    if (exchangeRef.current && symbol) {
      // Intentionally empty or handled by the polling effect below
      // to avoid double fetching on mount.
    }
  }, [symbol]);

  // Set up polling for updates
  useEffect(() => {
    if (!exchangeRef.current) return;

    // Fetch immediately
    fetchCandles();

    // Poll every 60 seconds (1 minute) for updates
    pollingIntervalRef.current = setInterval(() => {
      fetchCandles();
    }, 60000);

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, [fetchCandles]);

  return {
    candles,
    currentPrice,
    loading,
    wsConnected: !error, // Connected if no error
    error,
    refresh: fetchCandles,
  };
};
