/**
 * useTradingData Hook
 * Fetches all trading data from the FastAPI backend.
 * All state is local — no global providers or stores.
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { tradingApi } from '@/services/tradingApi';
import { TradingLogger } from '@/lib/tradingLogger';

export interface TradingData {
    // Prediction
    prediction: string | null;
    confidence: number;
    modelType: string;
    indicators: {
        rsi?: number | null;
        macd_line?: number | null;
        macd_signal?: number | null;
        macd_histogram?: number | null;
        bb_percent_b?: number | null;
        bb_width?: number | null;
        volume_ratio?: number | null;
    } | null;
    reasons: string[];

    // Risk
    riskScore: number;
    riskLevel: string;
    positionSizing: Record<string, unknown> | null;
    stopLoss: Record<string, unknown> | null;
    allocation: Record<string, unknown> | null;
    drawdown: Record<string, unknown> | null;

    // Explanation
    featureImportances: Array<{
        feature_name: string;
        importance: number;
        direction: string;
        interpretation: string;
    }>;
    factors: Array<{ name: string; value: number; interpretation: string }>;
    narrative: string;

    // Market
    candles: Array<{
        timestamp: string;
        open: number;
        high: number;
        low: number;
        close: number;
        volume: number;
    }>;

    // Alerts
    alerts: Array<{
        alert_id: string;
        type: string;
        severity: string;
        symbol: string;
        message: string;
        acknowledged: boolean;
        created_at: string;
    }>;

    // Status
    loading: boolean;
    error: string | null;
    lastUpdated: Date | null;
    backendOnline: boolean;
}

const POLL_INTERVAL = 60_000; // 60 seconds

export function useTradingData(symbol: string = 'HBAR/USDT', timeframe: string = '1h') {
    const [data, setData] = useState<TradingData>({
        prediction: null,
        confidence: 0,
        modelType: '',
        indicators: null,
        reasons: [],
        riskScore: 0,
        riskLevel: 'unknown',
        positionSizing: null,
        stopLoss: null,
        allocation: null,
        drawdown: null,
        featureImportances: [],
        factors: [],
        narrative: '',
        candles: [],
        alerts: [],
        loading: true,
        error: null,
        lastUpdated: null,
        backendOnline: false,
    });

    const intervalRef = useRef<NodeJS.Timeout | null>(null);
    const lastPredictionRef = useRef<string>('');

    const fetchAll = useCallback(async () => {
        try {
            // Parallel fetching — all endpoints at once
            const [health, predResult, riskResult, explainResult, candlesResult, alertsResult] =
                await Promise.allSettled([
                    tradingApi.healthCheck(),
                    tradingApi.getLatestPrediction(symbol, timeframe),
                    tradingApi.getRiskAssessment(symbol, timeframe),
                    tradingApi.getLatestExplanation(symbol, timeframe),
                    tradingApi.getCandles(symbol, timeframe, 200),
                    tradingApi.getAlerts(20),
                ]);

            const backendOnline = health.status === 'fulfilled' && health.value !== null;

            const pred = predResult.status === 'fulfilled' ? predResult.value : null;
            const risk = riskResult.status === 'fulfilled' ? riskResult.value : null;
            const explain = explainResult.status === 'fulfilled' ? explainResult.value : null;
            let candles = candlesResult.status === 'fulfilled' ? candlesResult.value : [];
            const alerts = alertsResult.status === 'fulfilled' ? alertsResult.value : [];

            // Ensure candles is an array
            if (!Array.isArray(candles)) {
                console.warn('[tradingData] Candles not an array:', candles);
                candles = [];
            }

            // Debug logging
            if (candlesResult.status === 'rejected') {
                console.error('[tradingData] Candles fetch failed:', candlesResult.reason);
            }
            if (predResult.status === 'rejected') {
                console.error('[tradingData] Prediction fetch failed:', predResult.reason);
            }

            // Ensure proper data structure for chart
            const chartCandles = candles.map((c: any) => ({
                timestamp: c.timestamp || '',
                open: typeof c.open === 'number' ? c.open : 0,
                high: typeof c.high === 'number' ? c.high : 0,
                low: typeof c.low === 'number' ? c.low : 0,
                close: typeof c.close === 'number' ? c.close : 0,
                volume: typeof c.volume === 'number' ? c.volume : 0,
            }));

            console.log(`[tradingData] Fetched ${chartCandles.length} candles, pred=${pred?.prediction}, conf=${pred?.confidence}`);

            if (pred?.prediction) {
                const key = `${pred.prediction}:${pred.confidence}:${pred.model_type || ''}`;
                if (key !== lastPredictionRef.current) {
                    lastPredictionRef.current = key;
                    TradingLogger.logPrediction(pred.prediction, pred.confidence || 0, pred.model_type || 'unknown');
                }
            }

            setData({
                prediction: pred?.prediction || null,
                confidence: pred?.confidence || 0,
                modelType: pred?.model_type || '',
                indicators: pred?.indicators || null,
                reasons: pred?.reasons || [],
                riskScore: risk?.risk_score || 0,
                riskLevel: risk?.risk_level || 'unknown',
                positionSizing: risk?.position_sizing || null,
                stopLoss: risk?.stop_loss || null,
                allocation: risk?.allocation || null,
                drawdown: risk?.drawdown || null,
                featureImportances: explain?.feature_importances || [],
                factors: explain?.factors || [],
                narrative: explain?.narrative || '',
                candles: chartCandles,
                alerts: Array.isArray(alerts) ? alerts : [],
                loading: false,
                error: null,
                lastUpdated: new Date(),
                backendOnline,
            });
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'Failed to fetch trading data';
            console.error('[tradingData] Fetch error:', message, err);
            TradingLogger.logError('useTradingData.fetchAll', message);
            setData((prev) => ({
                ...prev,
                loading: false,
                error: message,
                backendOnline: false,
            }));
        }
    }, [symbol, timeframe]);

    // Initial fetch + polling
    useEffect(() => {
        fetchAll();
        intervalRef.current = setInterval(fetchAll, POLL_INTERVAL);
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, [fetchAll]);

    const refresh = useCallback(() => {
        setData((prev) => ({ ...prev, loading: true }));
        fetchAll();
    }, [fetchAll]);

    const acknowledgeAlert = useCallback(async (alertId: string) => {
        try {
            await tradingApi.acknowledgeAlert(alertId);
            setData((prev) => ({
                ...prev,
                alerts: prev.alerts.map((a) =>
                    a.alert_id === alertId ? { ...a, acknowledged: true } : a
                ),
            }));
        } catch (err) {
            console.error('Failed to acknowledge alert:', err);
        }
    }, []);

    return { ...data, refresh, acknowledgeAlert };
}
