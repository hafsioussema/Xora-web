// src/hooks/trading/useRealtimeMarketData.ts
/**
 * Real-time Market Data Hook
 * - WebSocket connection for live candle updates
 * - Fallback to polling if WebSocket fails
 * - Auto-reconnect on disconnect
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { tradingApi } from '@/services/tradingApi';

export interface LiveCandle {
    timestamp: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
    isLive: boolean; // True if from WebSocket
}

interface UseRealtimeMarketDataOptions {
    symbol: string;
    timeframe: string;
    onCandleUpdate?: (candle: LiveCandle) => void;
    wsUrl?: string;
    pollIntervalMs?: number;
}

export function useRealtimeMarketData({
    symbol,
    timeframe,
    onCandleUpdate,
    wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8001/ws/market',
    pollIntervalMs = 5000, // 5 seconds fallback
}: UseRealtimeMarketDataOptions) {
    const [candles, setCandles] = useState<LiveCandle[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [wsConnected, setWsConnected] = useState(false);
    const [currentPrice, setCurrentPrice] = useState(0);

    const wsRef = useRef<WebSocket | null>(null);
    const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const candleBufferRef = useRef<Map<string, LiveCandle>>(new Map());

    // ========== WEBSOCKET SETUP ==========
    const connectWebSocket = useCallback(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) return;

        try {
            console.log(`[WS] Connecting to ${wsUrl}...`);
            const ws = new WebSocket(`${wsUrl}?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}`);

            ws.onopen = () => {
                console.log('[WS] ✅ Connected');
                setWsConnected(true);
                setError(null);
                // Send subscription message
                ws.send(JSON.stringify({
                    action: 'subscribe',
                    symbol,
                    timeframe,
                }));
            };

            ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);

                    if (data.type === 'candle_update') {
                        const candleData: LiveCandle = {
                            timestamp: data.timestamp,
                            open: data.open,
                            high: data.high,
                            low: data.low,
                            close: data.close,
                            volume: data.volume,
                            isLive: true,
                        };

                        // Update candle buffer
                        candleBufferRef.current.set(data.timestamp, candleData);
                        setCurrentPrice(candleData.close);

                        // Callback if provided
                        onCandleUpdate?.(candleData);

                        // Update state - keep last 200 candles
                        setCandles((prev) => {
                            const updated = [...prev];
                            const existingIdx = updated.findIndex((c) => c.timestamp === candleData.timestamp);
                            if (existingIdx >= 0) {
                                updated[existingIdx] = candleData;
                            } else {
                                updated.push(candleData);
                            }
                            return updated.slice(-200);
                        });

                        console.log(`[WS] 📊 ${symbol} ${timeframe}: ${candleData.close.toFixed(6)}`);
                    } else if (data.type === 'heartbeat') {
                        console.log('[WS] 💓 Heartbeat');
                    } else if (data.type === 'error') {
                        console.error('[WS] ❌ Server error:', data.message);
                        setError(data.message);
                    }
                } catch (parseErr) {
                    console.error('[WS] Failed to parse message:', parseErr);
                }
            };

            ws.onerror = (event) => {
                console.error('[WS] ❌ WebSocket error:', event);
                setError('WebSocket connection failed');
                setWsConnected(false);
            };

            ws.onclose = () => {
                console.warn('[WS] ⚠️  Disconnected, attempting reconnect...');
                setWsConnected(false);
                wsRef.current = null;

                // Auto-reconnect after 3 seconds
                reconnectTimeoutRef.current = setTimeout(() => {
                    connectWebSocket();
                }, 3000);
            };

            wsRef.current = ws;
        } catch (err) {
            console.error('[WS] Failed to create WebSocket:', err);
            setError('Failed to establish WebSocket connection');
            // Fallback to polling
            startPolling();
        }
    }, [symbol, timeframe, wsUrl, onCandleUpdate]);

    // ========== FALLBACK POLLING ==========
    const startPolling = useCallback(() => {
        if (pollIntervalRef.current) return;

        const poll = async () => {
            try {
                const newCandles = await tradingApi.getCandles(symbol, timeframe, 200);
                if (newCandles && newCandles.length > 0) {
                    const formattedCandles = newCandles.map((c: any) => ({
                        ...c,
                        isLive: false,
                    }));
                    setCandles(formattedCandles);
                    setCurrentPrice(formattedCandles[formattedCandles.length - 1].close);
                    setLoading(false);
                }
            } catch (err) {
                console.error('[Polling] Failed to fetch candles:', err);
                setError('Failed to fetch market data');
            }
        };

        // Initial fetch
        poll();

        // Set up interval
        pollIntervalRef.current = setInterval(poll, pollIntervalMs);
    }, [symbol, timeframe, pollIntervalMs]);

    // ========== INITIAL SETUP & CLEANUP ==========
    useEffect(() => {
        setLoading(true);

        // Try WebSocket first
        connectWebSocket();

        // But also start polling as fallback after 3 seconds
        const fallbackTimer = setTimeout(() => {
            if (!wsConnected && !candles.length) {
                console.log('[Setup] WebSocket not connected, starting polling fallback...');
                startPolling();
            }
        }, 3000);

        return () => {
            clearTimeout(fallbackTimer);
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
            if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
            if (wsRef.current) {
                wsRef.current.close();
                wsRef.current = null;
            }
        };
    }, [symbol, timeframe, connectWebSocket, startPolling, wsConnected]);

    // ========== PUBLIC API ==========
    const refresh = useCallback(() => {
        setLoading(true);
        startPolling();
    }, [startPolling]);

    return {
        candles,
        currentPrice,
        loading,
        error,
        wsConnected,
        refresh,
    };
}
