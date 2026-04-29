'use client';

import { useCallback, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { tradingApi } from '@/services/tradingApi';
import type { TradingApiFailure } from '@/services/tradingApi';
import { TradingLogger } from '@/lib/tradingLogger';

import { Candle } from './useBackendStreamData';

export interface IndicatorData {
    rsi?: number;
    macd?: { histogram?: number, macd?: number, signal?: number } | number;
    bollinger?: { upper?: number, lower?: number, middle?: number } | number;
    [key: string]: any;
}

export interface FeatureImportance {
    feature_name: string;
    importance: number;
    direction: 'positive' | 'negative' | 'neutral';
    interpretation?: string;
}

export interface Factor {
    name?: string;
    feature_name?: string;
    value?: number | string;
    interpretation?: string;
}

export interface Alert {
    id?: string;
    message: string;
    level?: string;
    timestamp?: string | number;
    [key: string]: any;
}

export interface TradingData {
    prediction: string | null;
    confidence: number;
    historicalWinRate: number | null;
    modelType: string;
    indicators: IndicatorData | null;
    reasons: string[];
    riskScore: number;
    riskLevel: string;
    positionSizing: Record<string, unknown> | null;
    stopLoss: Record<string, unknown> | null;
    allocation: Record<string, unknown> | null;
    drawdown: Record<string, unknown> | null;
    featureImportances: FeatureImportance[];
    factors: Factor[];
    narrative: string;
    candles: Candle[];
    alerts: Alert[];
    lastUpdated: Date | null;
    predictionGeneratedAt: Date | null;
    riskGeneratedAt: Date | null;
    explanationGeneratedAt: Date | null;
    backendOnline: boolean;
    degradation: TradingApiFailure | null;
}

const POLL_INTERVAL = 60_000;
const STORAGE_PREFIX = 'tradingDataSnapshot';

function hasClientAccessToken(): boolean {
    // Cookie-based auth may be HttpOnly and not readable in JS.
    return typeof window !== 'undefined';
}

function parseTimestamp(...values: unknown[]): Date | null {
    for (const value of values) {
        if (!value || typeof value !== 'string') continue;
        const parsed = new Date(value);
        if (!Number.isNaN(parsed.getTime())) {
            return parsed;
        }
    }
    return null;
}

function normalizeFeatureImportanceDirection(value: unknown): 'positive' | 'negative' | 'neutral' {
    if (typeof value !== 'string') return 'neutral';
    const normalized = value.toLowerCase();
    if (normalized.includes('bull') || normalized.includes('positive') || normalized.includes('buy')) return 'positive';
    if (normalized.includes('bear') || normalized.includes('negative') || normalized.includes('sell')) return 'negative';
    return 'neutral';
}

function buildFallbackFeatureImportances(factors: Factor[] | undefined): FeatureImportance[] {
    if (!Array.isArray(factors) || factors.length === 0) return [];

    return factors
        .filter((factor) => factor && typeof factor === 'object')
        .slice(0, 6)
        .map((factor, index) => {
            const label = typeof factor.name === 'string' && factor.name.trim().length > 0
                ? factor.name
                : typeof factor.feature_name === 'string' && factor.feature_name.trim().length > 0
                    ? factor.feature_name
                    : `Factor ${index + 1}`;
            const interpretation = typeof factor.interpretation === 'string' ? factor.interpretation : '';
            const direction = normalizeFeatureImportanceDirection(interpretation);
            return {
                feature_name: label,
                importance: Number.isFinite(Number(factor.value)) ? Math.max(1, Math.abs(Number(factor.value))) : (6 - index),
                direction,
                interpretation: interpretation || (direction === 'positive' ? 'Bullish factor' : direction === 'negative' ? 'Bearish factor' : 'Relevant factor'),
            };
        });
}

function getStorageKey(symbol: string, timeframe: string): string {
    return `${STORAGE_PREFIX}:${symbol}:${timeframe}`;
}

export function evictStaleTradingData() {
    if (typeof window === 'undefined') return;
    try {
        const now = Date.now();
        const maxAge = 24 * 60 * 60 * 1000; // 24 hours
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key?.startsWith(STORAGE_PREFIX)) {
                const raw = localStorage.getItem(key);
                if (raw) {
                    try {
                        const parsed = JSON.parse(raw);
                        const lastUpdated = parseTimestamp(parsed.lastUpdated)?.getTime() || 0;
                        if (now - lastUpdated > maxAge) {
                            keysToRemove.push(key);
                        }
                    } catch {
                        keysToRemove.push(key);
                    }
                }
            }
        }
        keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {}
}

if (typeof window !== 'undefined') {
    // We wrap in requestAnimationFrame to wait for idle
    requestAnimationFrame(() => evictStaleTradingData());
}

function readCachedTradingData(symbol: string, timeframe: string): TradingData | null {
    if (typeof window === 'undefined') return null;

    try {
        const raw = localStorage.getItem(getStorageKey(symbol, timeframe));
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return {
            prediction: parsed?.prediction || null,
            confidence: typeof parsed?.confidence === 'number' ? parsed.confidence : 0,
            historicalWinRate: typeof parsed?.historicalWinRate === 'number' ? parsed.historicalWinRate : null,
            modelType: parsed?.modelType || '',
            indicators: parsed?.indicators || null,
            reasons: Array.isArray(parsed?.reasons) ? parsed.reasons : [],
            riskScore: typeof parsed?.riskScore === 'number' ? parsed.riskScore : 0,
            riskLevel: parsed?.riskLevel || 'unknown',
            positionSizing: parsed?.positionSizing || null,
            stopLoss: parsed?.stopLoss || null,
            allocation: parsed?.allocation || null,
            drawdown: parsed?.drawdown || null,
            featureImportances: Array.isArray(parsed?.featureImportances) ? parsed.featureImportances : [],
            factors: Array.isArray(parsed?.factors) ? parsed.factors : [],
            narrative: parsed?.narrative || '',
            candles: Array.isArray(parsed?.candles) ? parsed.candles : [],
            alerts: Array.isArray(parsed?.alerts) ? parsed.alerts : [],
            lastUpdated: parseTimestamp(parsed?.lastUpdated),
            predictionGeneratedAt: parseTimestamp(parsed?.predictionGeneratedAt),
            riskGeneratedAt: parseTimestamp(parsed?.riskGeneratedAt),
            explanationGeneratedAt: parseTimestamp(parsed?.explanationGeneratedAt),
            backendOnline: Boolean(parsed?.backendOnline),
        };
    } catch {
        return null;
    }
}

function persistTradingData(symbol: string, timeframe: string, data: TradingData): void {
    if (typeof window === 'undefined') return;

    const hasMeaningfulData =
        !!data.prediction ||
        data.confidence > 0 ||
        data.riskScore > 0 ||
        data.featureImportances.length > 0 ||
        data.candles.length > 0 ||
        data.alerts.length > 0;

    if (!hasMeaningfulData) return;

    try {
        localStorage.setItem(getStorageKey(symbol, timeframe), JSON.stringify(data));
    } catch {
        // Ignore storage issues.
    }
}

export function useTradingData(symbol: string = 'HBAR/USDT', timeframe: string = '1h') {
    const queryClient = useQueryClient();
    const lastPredictionRef = useRef<string>('');

    const { data, isLoading, error, refetch } = useQuery<TradingData>({
        queryKey: ['tradingData', symbol, timeframe],
        queryFn: async () => {
            const cached = readCachedTradingData(symbol, timeframe);
            if (!hasClientAccessToken()) {
                return {
                    prediction: cached?.prediction || null,
                    confidence: cached?.confidence || 0,
                    historicalWinRate: cached?.historicalWinRate ?? null,
                    modelType: cached?.modelType || '',
                    indicators: cached?.indicators || null,
                    reasons: cached?.reasons || [],
                    riskScore: cached?.riskScore || 0,
                    riskLevel: cached?.riskLevel || 'unknown',
                    positionSizing: cached?.positionSizing || null,
                    stopLoss: cached?.stopLoss || null,
                    allocation: cached?.allocation || null,
                    drawdown: cached?.drawdown || null,
                    featureImportances: cached?.featureImportances || [],
                    factors: cached?.factors || [],
                    narrative: cached?.narrative || '',
                    candles: cached?.candles || [],
                    alerts: cached?.alerts || [],
                    lastUpdated: cached?.lastUpdated || null,
                    predictionGeneratedAt: cached?.predictionGeneratedAt || null,
                    riskGeneratedAt: cached?.riskGeneratedAt || null,
                    explanationGeneratedAt: cached?.explanationGeneratedAt || null,
                    backendOnline: false,
                    degradation: {
                        severity: 'degraded',
                        operation: 'auth',
                        message: 'Authentication required to load trading data',
                        code: 'AUTH_REQUIRED',
                        status: 401,
                    },
                };
            }

            const health = await tradingApi.healthCheck();
            const backendOnline = health !== null;

            if (!backendOnline) {
                return {
                    prediction: cached?.prediction || null,
                    confidence: cached?.confidence || 0,
                    historicalWinRate: cached?.historicalWinRate ?? null,
                    modelType: cached?.modelType || '',
                    indicators: cached?.indicators || null,
                    reasons: cached?.reasons || [],
                    riskScore: cached?.riskScore || 0,
                    riskLevel: cached?.riskLevel || 'unknown',
                    positionSizing: cached?.positionSizing || null,
                    stopLoss: cached?.stopLoss || null,
                    allocation: cached?.allocation || null,
                    drawdown: cached?.drawdown || null,
                    featureImportances: cached?.featureImportances || [],
                    factors: cached?.factors || [],
                    narrative: cached?.narrative || '',
                    candles: cached?.candles || [],
                    alerts: cached?.alerts || [],
                    lastUpdated: cached?.lastUpdated || null,
                    predictionGeneratedAt: cached?.predictionGeneratedAt || null,
                    riskGeneratedAt: cached?.riskGeneratedAt || null,
                    explanationGeneratedAt: cached?.explanationGeneratedAt || null,
                    backendOnline: false,
                    degradation: tradingApi.getLatestFailure() ?? {
                        severity: 'retryable',
                        operation: 'healthCheck',
                        message: 'Trading backend unavailable',
                        code: 'BACKEND_UNAVAILABLE',
                    },
                };
            }

            const [predResult, riskResult, explainResult, candlesResult, alertsResult, qualityResult] =
                await Promise.allSettled([
                    tradingApi.getLatestPrediction(symbol, timeframe),
                    tradingApi.getRiskAssessment(symbol, timeframe),
                    tradingApi.getLatestExplanation(symbol, timeframe),
                    tradingApi.getCandles(symbol, timeframe, 200),
                    tradingApi.getAlerts(20),
                    tradingApi.getSignalQualityReport({ symbol, timeframe }),
                ]);

            const pred = predResult.status === 'fulfilled' ? predResult.value : null;
            const risk = riskResult.status === 'fulfilled' ? riskResult.value : null;
            const explain = explainResult.status === 'fulfilled' ? explainResult.value : null;
            const primaryCandles = candlesResult.status === 'fulfilled' ? candlesResult.value : [];
            const alerts = alertsResult.status === 'fulfilled' ? alertsResult.value : cached?.alerts || [];
            const quality = qualityResult.status === 'fulfilled' ? qualityResult.value : null;
            const fallbackCandles =
                Array.isArray(primaryCandles) && primaryCandles.length > 0
                    ? []
                    : await tradingApi.getCandles(symbol, timeframe, 100);

            let candles = Array.isArray(primaryCandles) && primaryCandles.length > 0
                ? primaryCandles
                : Array.isArray(fallbackCandles) && fallbackCandles.length > 0
                    ? fallbackCandles
                    : cached?.candles || [];

            if (!Array.isArray(candles)) candles = cached?.candles || [];

            const chartCandles = candles.map((c: any) => ({
                timestamp: c.timestamp || '',
                open: typeof c.open === 'number' ? c.open : 0,
                high: typeof c.high === 'number' ? c.high : 0,
                low: typeof c.low === 'number' ? c.low : 0,
                close: typeof c.close === 'number' ? c.close : 0,
                volume: typeof c.volume === 'number' ? c.volume : 0,
            }));
            const normalizedSymbol = symbol.toUpperCase();
            const scopedAlerts = Array.isArray(alerts)
                ? alerts.filter((alert: any) => String(alert?.symbol || '').toUpperCase() === normalizedSymbol)
                : cached?.alerts || [];

            if (pred?.prediction) {
                const key = `${pred.prediction}:${pred.confidence}:${pred.model_type || ''}`;
                if (key !== lastPredictionRef.current) {
                    lastPredictionRef.current = key;
                    TradingLogger.logPrediction(pred.prediction, pred.confidence || 0, pred.model_type || 'unknown');
                }
            }

            const predictionGeneratedAt =
                parseTimestamp(pred?.created_at, pred?.timestamp, pred?.generated_at) ?? (pred ? (cached?.predictionGeneratedAt ?? null) : null);
            const riskGeneratedAt =
                parseTimestamp(risk?.created_at, risk?.timestamp, risk?.generated_at) ?? (risk ? (cached?.riskGeneratedAt ?? null) : null);
            const explanationGeneratedAt =
                parseTimestamp(explain?.created_at, explain?.timestamp, explain?.generated_at) ?? (explain ? (cached?.explanationGeneratedAt ?? null) : null);
            const explainFeatureImportances = Array.isArray(explain?.feature_importances) && explain.feature_importances.length > 0
                ? explain.feature_importances
                : buildFallbackFeatureImportances(explain?.factors || cached?.factors || []);
            const signalTimestamps = [predictionGeneratedAt, riskGeneratedAt, explanationGeneratedAt]
                .filter((value): value is Date => value instanceof Date)
                .sort((a, b) => a.getTime() - b.getTime());
            const latestSignalTimestamp = signalTimestamps[signalTimestamps.length - 1] ?? cached?.lastUpdated ?? null;

            const merged: TradingData = {
                prediction: pred?.prediction || cached?.prediction || null,
                confidence: typeof pred?.confidence === 'number' ? pred.confidence : (cached?.confidence || 0),
                historicalWinRate: typeof quality?.report?.win_rate_closed === 'number'
                    ? quality.report.win_rate_closed * 100
                    : cached?.historicalWinRate ?? null,
                modelType: pred?.model_type || cached?.modelType || '',
                indicators: pred?.indicators || cached?.indicators || null,
                reasons: pred?.reasons || cached?.reasons || [],
                riskScore: typeof risk?.risk_score === 'number' ? risk.risk_score : (cached?.riskScore || 0),
                riskLevel: risk?.risk_level || cached?.riskLevel || 'unknown',
                positionSizing: risk?.position_sizing || cached?.positionSizing || null,
                stopLoss: risk?.stop_loss || cached?.stopLoss || null,
                allocation: risk?.allocation || cached?.allocation || null,
                drawdown: risk?.drawdown || cached?.drawdown || null,
                featureImportances: explainFeatureImportances.length > 0
                    ? explainFeatureImportances
                    : cached?.featureImportances || [],
                factors: explain?.factors || cached?.factors || [],
                narrative: explain?.narrative || cached?.narrative || '',
                candles: chartCandles,
                alerts: scopedAlerts,
                lastUpdated: latestSignalTimestamp,
                predictionGeneratedAt,
                riskGeneratedAt,
                explanationGeneratedAt,
                backendOnline,
                degradation: tradingApi.getLatestFailure(),
            };

            persistTradingData(symbol, timeframe, merged);
            return merged;
        },
        initialData: () => readCachedTradingData(symbol, timeframe) ?? undefined,
        placeholderData: (previousData) => previousData,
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
        historicalWinRate: null,
        riskScore: 0, riskLevel: 'unknown', positionSizing: null, stopLoss: null,
        allocation: null, drawdown: null, featureImportances: [], factors: [],
        narrative: '', candles: [], alerts: [], backendOnline: false, lastUpdated: null,
        predictionGeneratedAt: null, riskGeneratedAt: null, explanationGeneratedAt: null,
        degradation: null,
    };

    return { ...safeData, loading: isLoading, error: error ? (error as Error).message : null, refresh: refetch, acknowledgeAlert };
}
