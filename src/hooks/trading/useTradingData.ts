/**
 * useTradingData Hook
 * Fetches all trading data from the FastAPI backend.
 * Refactored to use @tanstack/react-query for efficient caching and polling.
 */

'use client';

import { useCallback, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { tradingApi } from '@/services/tradingApi';
import { TradingLogger } from '@/lib/tradingLogger';

export interface TradingData {
    prediction: string | null;
    confidence: number;
    modelType: string;
    indicators: any;
    reasons: string[];
    riskScore: number;
    riskLevel: string;
    positionSizing: Record<string, unknown> | null;
    stopLoss: Record<string, unknown> | null;
    allocation: Record<string, unknown> | null;
    drawdown: Record<string, unknown> | null;
    featureImportances: any[];
    factors: any[];
    narrative: string;
    candles: any[];
    alerts: any[];
    lastUpdated: Date | null;
    backendOnline: boolean;
}

const POLL_INTERVAL = 60_000;

export function useTradingData(symbol: string = 'HBAR/USDT', timeframe: string = '1h') {
    const queryClient = useQueryClient();
    const lastPredictionRef = useRef<string>('');

    const { data, isLoading, error, refetch } = useQuery<TradingData>({
        queryKey: ['tradingData', symbol, timeframe],
        queryFn: async () => {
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

            if (!Array.isArray(candles)) candles = [];

            const chartCandles = candles.map((c: any) => ({
                timestamp: c.timestamp || '',
                open: typeof c.open === 'number' ? c.open : 0,
                high: typeof c.high === 'number' ? c.high : 0,
                low: typeof c.low === 'number' ? c.low : 0,
                close: typeof c.close === 'number' ? c.close : 0,
                volume: typeof c.volume === 'number' ? c.volume : 0,
            }));

            if (pred?.prediction) {
                const key = `${pred.prediction}:${pred.confidence}:${pred.model_type || ''}`;
                if (key !== lastPredictionRef.current) {
                    lastPredictionRef.current = key;
                    TradingLogger.logPrediction(pred.prediction, pred.confidence || 0, pred.model_type || 'unknown');
                }
            }

            return {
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
                lastUpdated: new Date(),
                backendOnline,
            };
        },
        refetchInterval: POLL_INTERVAL,
        staleTime: 30_000,
    });

    const acknowledgeAlert = useCallback(async (alertId: string) => {
        try {
            await tradingApi.acknowledgeAlert(alertId);
            queryClient.setQueryData(['tradingData', symbol, timeframe], (old: any) => {
                if (!old) return old;
                return {
                    ...old,
                    alerts: old.alerts.map((a: any) =>
                        a.alert_id === alertId ? { ...a, acknowledged: true } : a
                    ),
                };
            });
        } catch (err) {
            console.error('Failed to acknowledge alert:', err);
        }
    }, [queryClient, symbol, timeframe]);

    const safeData = data || {
        prediction: null, confidence: 0, modelType: '', indicators: null, reasons: [],
        riskScore: 0, riskLevel: 'unknown', positionSizing: null, stopLoss: null,
        allocation: null, drawdown: null, featureImportances: [], factors: [],
        narrative: '', candles: [], alerts: [], backendOnline: false, lastUpdated: null
    };

    return { ...safeData, loading: isLoading, error: error ? (error as Error).message : null, refresh: refetch, acknowledgeAlert };
}
