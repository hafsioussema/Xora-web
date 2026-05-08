/**
 * Trading API Service
 * Isolated API layer for the AI Trading Assistant FastAPI backend.
 * Does NOT modify or depend on the existing api.ts service.
 */

import axios, { AxiosError, AxiosInstance } from 'axios';
import { TradingLogger } from '@/lib/tradingLogger';

export class AppError extends Error {
    constructor(
        public message: string,
        public status?: number,
        public responseData?: any
    ) {
        super(message);
        this.name = 'AppError';
    }
}

export type TradingApiFailureSeverity = 'retryable' | 'degraded' | 'fatal';

export interface TradingApiFailure {
    severity: TradingApiFailureSeverity;
    operation: string;
    message: string;
    code?: string;
    status?: number;
}

type RetryPolicy = {
    maxRetries: number;
    baseDelayMs: number;
};

type CircuitState = 'closed' | 'open' | 'half_open';

export interface P0AnalyticsReference {
    dataset_id: string;
    schema_version: string;
    fixed_dataset: boolean;
    kpis: {
        win_rate: number;
        max_drawdown_pct: number;
        expectancy: number;
        profit_factor: number;
    };
    equity_curve: Array<{
        timestamp: string;
        equity: number;
        drawdown_pct: number;
    }>;
    validation_signature: string;
}

export interface RegimeComparisonItem {
    regime: 'trending' | 'ranging' | 'high_volatility' | 'transitional';
    count: number;
    avg_total_return_pct: number;
    avg_sharpe_ratio: number;
    avg_sortino_ratio: number;
    avg_win_rate: number;
    avg_profit_factor: number;
    avg_max_drawdown_pct: number;
}

export interface RegimeComparisonResponse {
    status: 'ok';
    count: number;
    items: RegimeComparisonItem[];
}

export interface HeatmapBucket {
    key: string | number;
    count: number;
    avg_pnl_pct: number;
}

export interface PerformanceHeatmapsResponse {
    status: 'ok';
    total_trades: number;
    hour_of_day: HeatmapBucket[];
    day_of_week: HeatmapBucket[];
    timeframe: HeatmapBucket[];
    asset: HeatmapBucket[];
}

export interface WeeklyAnalyticsReport {
    report_id: string;
    user_id: string;
    period: {
        start: string;
        end: string;
        lookback_days: number;
    };
    summary: {
        total_backtests: number;
        total_trades: number;
        avg_total_return_pct: number;
        avg_sharpe_ratio: number;
        avg_win_rate: number;
        avg_profit_factor: number;
    };
    best_backtest?: {
        backtest_id?: string;
        symbol?: string;
        timeframe?: string;
        total_return_pct: number;
    } | null;
    worst_backtest?: {
        backtest_id?: string;
        symbol?: string;
        timeframe?: string;
        total_return_pct: number;
    } | null;
    regime_comparison: RegimeComparisonItem[];
    heatmaps: {
        hour_of_day: HeatmapBucket[];
        day_of_week: HeatmapBucket[];
        timeframe: HeatmapBucket[];
        asset: HeatmapBucket[];
    };
    generated_at: string;
    trigger?: string;
}

export interface WeeklyAnalyticsReportsResponse {
    status: 'ok';
    count: number;
    items: WeeklyAnalyticsReport[];
}

export interface NLStrategyCondition {
    indicator: string;
    operator: 'lt' | 'lte' | 'gt' | 'gte' | 'crosses_above' | 'crosses_below' | string;
    value: number | null;
    period: number | null;
}

export interface NLStrategyParseResponse {
    status: 'ok' | 'error';
    parser_used?: 'llm' | 'heuristic' | 'none';
    strategy?: {
        name: string;
        description: string;
        symbol: string;
        timeframe: string;
        entry_logic: 'all' | 'any';
        entry_conditions: NLStrategyCondition[];
        exit: {
            stop_loss_pct: number;
            take_profit_pct: number;
        };
    };
    backtest_payload?: {
        strategy_name: 'nl_strategy';
        symbol: string;
        timeframe: string;
        walk_forward: boolean;
        parameters: Record<string, unknown>;
    };
    llm_error?: string;
    message?: string;
}

export interface NLStrategyParseAndRunResponse {
    status: 'ok' | 'error';
    parsed: NLStrategyParseResponse;
    backtest?: Record<string, unknown>;
}

export interface BacktestReliabilityResponse {
    symbol: string;
    timeframe: string;
    reliability: {
        score: number;
        grade: 'A' | 'B' | 'C' | 'D' | 'F';
        interpretation: string;
        components?: Record<string, unknown>;
    };
    base_metrics?: Record<string, unknown>;
    oos_report?: Record<string, unknown>;
    cost_stress?: Record<string, unknown>;
}

export interface BacktestCostStressResponse {
    symbol: string;
    timeframe: string;
    base_costs?: {
        spread_bps?: number;
        slippage_bps?: number;
        fee_bps?: number;
        total_cost_bps?: number;
    };
    fee_multipliers?: number[];
    runs?: Array<{
        fee_multiplier: number;
        fee_bps: number;
        slippage_bps: number;
        metrics: {
            total_return_pct?: number;
            sharpe_ratio?: number;
            max_drawdown_pct?: number;
        };
    }>;
    sensitivity?: {
        sharpe_delta?: number;
        return_delta_pct?: number;
        drawdown_delta_pct?: number;
    };
}

export interface DecisionOutcomeUpdatePayload {
    outcome: 'pending' | 'profit' | 'loss' | 'neutral';
    user_action?: 'accepted' | 'rejected' | 'modified' | 'expired';
}

export interface DecisionRecommendPayload {
    symbol: string;
    timeframe: string;
    portfolio_value?: number;
    current_exposure_pct?: number;
    peak_portfolio_value?: number;
    current_portfolio_value?: number;
    risk_per_trade_pct?: number;
    max_exposure_pct?: number;
    max_drawdown_pct?: number;
}

export interface SignalQualityBucket {
    signal_type: 'buy' | 'sell' | 'wait';
    total: number;
    closed: number;
    pending: number;
    wins: number;
    losses: number;
    neutral: number;
    win_rate_closed: number;
    avg_confidence: number;
    avg_position_size_pct: number;
}

export interface SignalQualityReportResponse {
    status: 'ok';
    report: {
        generated_at: string;
        total_signals: number;
        closed_signals: number;
        wins: number;
        losses: number;
        neutral: number;
        win_rate_closed: number;
        buckets: SignalQualityBucket[];
    };
}

export interface AdaptiveDecisionWeights {
    prediction_weight: number;
    risk_weight: number;
    buy_sell_confidence_threshold: number;
    wait_confidence_threshold: number;
    position_size_multiplier: number;
    per_action_multiplier: {
        buy: number;
        sell: number;
        wait: number;
    };
    sample_size_closed: number;
    updated_at: string;
}

export interface AdaptiveWeightsResponse {
    status: 'ok';
    weights: AdaptiveDecisionWeights;
}

export interface AdaptiveRecalibrationResponse {
    status: 'ok' | 'insufficient_data';
    updated_profiles?: number;
    items?: AdaptiveDecisionWeights[];
    trigger?: string;
    lookback_days?: number;
    message?: string;
}

export interface WorkedFailedPatternItem {
    pattern: string;
    occurrences: number;
    wins: number;
    losses: number;
    neutral: number;
    win_rate_closed: number;
    avg_confidence: number;
    example_decision_ids: string[];
}

export interface WhatWorkedFailedResponse {
    status: 'ok';
    period: {
        days: number;
        from: string;
        to: string;
    };
    summary: {
        total_closed_signals: number;
        wins: number;
        losses: number;
        neutral: number;
        win_rate_closed: number;
    };
    worked_patterns: WorkedFailedPatternItem[];
    failed_patterns: WorkedFailedPatternItem[];
}

export interface DecisionHistoryResponse {
    status: 'ok';
    count: number;
    items: Array<{
        user_id: string;
        recommendation: {
            signal_id: string;
            timestamp: string;
            symbol: string;
            timeframe: string;
            action: 'buy' | 'sell' | 'wait';
            confidence: number;
            position_size_pct: number;
            stop_loss?: number | null;
            take_profit?: number | null;
            reasons: string[];
            risk_gate: {
                status: 'pass' | 'adjusted' | 'blocked';
                blocked_reasons: string[];
                adjusted_fields: Record<string, string | number>;
            };
        };
        user_action: 'accepted' | 'rejected' | 'modified' | 'expired';
        outcome: 'pending' | 'profit' | 'loss' | 'neutral';
        created_at: string;
        updated_at: string;
    }>;
    next_cursor?: string | null;
    has_more?: boolean;
}

export interface DecisionExplainabilityStandard {
    decision_id: string;
    symbol: string;
    timeframe: string;
    why_now: string[];
    why_size: {
        action: string;
        position_size_pct: number;
        rationale: string[];
    };
    why_risk: {
        risk_gate_status: string;
        blocked_reasons: string[];
        adjusted_fields: Record<string, string | number>;
    };
    why_not_alternative?: string[];
    generated_at: string;
}

export interface ConfidenceAlertPreferences {
    enabled: boolean;
    threshold: number;
    comparator: 'gte' | 'lte';
    include_wait: boolean;
    symbol?: string | null;
    timeframe?: string | null;
    delivery_channels?: Array<'in_app' | 'email' | 'webhook'>;
    email?: string | null;
    webhook_url?: string | null;
}

export interface ConfidenceAlertItem {
    decision_id: string;
    symbol: string;
    timeframe: string;
    action: 'buy' | 'sell' | 'wait';
    confidence: number;
    threshold: number;
    comparator: 'gte' | 'lte';
    message: string;
    delivery?: Array<{ channel: string; status: string; reason?: string }>;
    timestamp: string;
}

export interface ConfidenceCalibrationBin {
    confidence_range: string;
    closed: number;
    wins: number;
    observed_win_rate: number;
    avg_confidence: number;
    calibration_gap: number;
}

export interface ConfidenceCalibrationResponse {
    status: 'ok';
    period: {
        days: number;
        from: string;
        to: string;
    };
    report: {
        generated_at: string;
        total_closed_signals: number;
        bins: ConfidenceCalibrationBin[];
        avg_confidence: number;
        observed_win_rate: number;
        expected_calibration_error: number;
    };
}

export interface ConfidenceDriftResponse {
    status: 'ok';
    monitor: {
        generated_at: string;
        baseline_window_days: number;
        recent_window_days: number;
        baseline_avg_confidence: number;
        recent_avg_confidence: number;
        baseline_win_rate: number;
        recent_win_rate: number;
        baseline_ece: number;
        recent_ece: number;
        confidence_shift: number;
        win_rate_shift: number;
        ece_shift: number;
        drift_detected: boolean;
    };
    baseline_report: ConfidenceCalibrationResponse['report'];
    recent_report: ConfidenceCalibrationResponse['report'];
}

export interface ConfidenceAlertDeliveryLogResponse {
    status: 'ok';
    count: number;
    items: Array<{
        alert_id: string;
        decision_id: string;
        user_id: string;
        channel: string;
        status: string;
        reason: string;
        symbol: string;
        timeframe: string;
        confidence: number;
        threshold: number;
        created_at: string;
    }>;
}

export interface SandboxOrder {
    order_id: string;
    symbol: string;
    side: 'buy' | 'sell';
    status: 'pending' | 'partial' | 'filled' | 'rejected';
    requested_amount: number;
    filled_amount: number;
    remaining_amount: number;
    price?: number | null;
    created_at?: string;
    updated_at?: string;
    reject_reason?: string;
    execution?: {
        market_price?: number;
        fill_price?: number;
        notional?: number;
        fee_bps?: number;
        fee_paid?: number;
        slippage_bps?: number;
        spread_bps?: number;
        simulated_latency_ms?: number;
    };
}

export interface SandboxOrdersResponse {
    status: 'success';
    count: number;
    items: SandboxOrder[];
    source: 'orders' | 'trades';
}

const runtimeHost =
    typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : '127.0.0.1';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0']);

function isLoopbackHost(hostname: string): boolean {
    return LOOPBACK_HOSTS.has(hostname.toLowerCase());
}

export function resolveTradingApiBase(): string {
    const configured = process.env.NEXT_PUBLIC_TRADING_API_URL;
    const runtimeDefault = `http://${runtimeHost}:8001`;

    if (typeof window === 'undefined') {
        return configured || runtimeDefault;
    }

    if (!configured) {
        return `${window.location.protocol}//${window.location.hostname}:8001`;
    }

    try {
        const parsed = new URL(configured);
        const currentHost = window.location.hostname;
        if (isLoopbackHost(parsed.hostname) && !isLoopbackHost(currentHost)) {
            // If frontend is opened on LAN/machine hostname, loopback API host is unreachable from that context.
            const nextProtocol = window.location.protocol === 'https:' ? 'https:' : parsed.protocol;
            const nextPort = parsed.port || '8001';
            return `${nextProtocol}//${currentHost}:${nextPort}`;
        }
        return configured;
    } catch {
        return configured;
    }
}

export const TRADING_API_BASE = resolveTradingApiBase();
const AUTH_API_BASE =
    (process.env.NEXT_PUBLIC_API_URL || `http://${runtimeHost}:3001`) + '/api';

class TradingApiService {
    private api: AxiosInstance;
    private accessTokenMemory: string | null;
    private refreshTokenMemory: string | null;
    private readonly baseCandidates: string[];
    private readonly retryPolicy: RetryPolicy;
    private readonly circuitFailureThreshold: number;
    private readonly circuitOpenMs: number;
    private circuitState: CircuitState;
    private circuitFailureCount: number;
    private circuitOpenedAtMs: number;
    private readonly inFlightHotRequests: Map<string, Promise<any>>;
    private latestFailure: TradingApiFailure | null;

    constructor() {
        // Ensure we use absolute URLs and don't let Next.js interfere
        this.api = axios.create({
            baseURL: TRADING_API_BASE,
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json',
            },
            withCredentials: true,
        });
        this.accessTokenMemory = null;
        this.refreshTokenMemory = null;
        this.baseCandidates = this.computeBaseCandidates(TRADING_API_BASE);
        this.retryPolicy = {
            maxRetries: 2,
            baseDelayMs: 300,
        };
        this.circuitFailureThreshold = 5;
        this.circuitOpenMs = 20_000;
        this.circuitState = 'closed';
        this.circuitFailureCount = 0;
        this.circuitOpenedAtMs = 0;
        this.inFlightHotRequests = new Map();
        this.latestFailure = null;

        this.hydrateTokensFromStorage();

        this.api.interceptors.request.use((config) => {
            const token = this.getAccessToken();
            const userId = this.getDebugUserId();
            const headers = (config.headers ?? {}) as any;

            if (token) {
                headers.Authorization = `Bearer ${token}`;
            }
            if (userId) {
                headers['x-user-id'] = userId;
            }

            config.headers = headers;
            (config.headers as any)['x-correlation-id'] = TradingLogger.getCorrelationId();
            return config;
        });

        this.api.interceptors.response.use(
            (response) => {
                // Clear stale degradation state once a real API response succeeds.
                this.clearLatestFailure();
                return response;
            },
            async (error) => {
                const status = error?.response?.status;
                const originalRequest = error?.config as (typeof error.config & { _retry?: boolean });

                const isCanceled = error?.code === 'ERR_CANCELED';
                if (!isCanceled && (!error?.response || status >= 500)) {
                    this.emitServerDown();
                }

                if (status !== 401 || !originalRequest || originalRequest._retry) {
                    let errorMessage = 'An unexpected error occurred';
                    if (axios.isAxiosError(error)) {
                        errorMessage = error.response?.data?.detail || error.response?.data?.message || error.message;
                    } else if (error instanceof Error) {
                        errorMessage = error.message;
                    }
                    return Promise.reject(new AppError(errorMessage, status, error?.response?.data));
                }

                originalRequest._retry = true;
                const refreshed = await this.refreshAuthToken();
                if (!refreshed) {
                    this.clearTokens();
                    return Promise.reject(error);
                }

                const newToken = this.getAccessToken();
                if (newToken && originalRequest.headers) {
                    originalRequest.headers.Authorization = `Bearer ${newToken}`;
                }
                this.emitServerUp();
                return this.api(originalRequest);
            }
        );

    }

    private hydrateTokensFromStorage(): void {
        if (typeof window === 'undefined') return;

        const storedAccessToken =
            localStorage.getItem('access_token') ||
            sessionStorage.getItem('access_token') ||
            localStorage.getItem('token') ||
            sessionStorage.getItem('token');

        const storedRefreshToken =
            localStorage.getItem('refresh_token') ||
            sessionStorage.getItem('refresh_token');

        if (storedAccessToken) {
            this.accessTokenMemory = storedAccessToken;
        }
        if (storedRefreshToken) {
            this.refreshTokenMemory = storedRefreshToken;
        }
    }

    getLatestFailure(): TradingApiFailure | null {
        return this.latestFailure;
    }

    clearLatestFailure(): void {
        this.latestFailure = null;
    }

    private emitServerDown(): void {
        if (typeof window !== 'undefined') {
            const event = new CustomEvent('trading-api:server-down');
            window.dispatchEvent(event);
        }
    }

    private emitServerUp(): void {
        if (typeof window !== 'undefined') {
            const event = new CustomEvent('trading-api:server-up');
            window.dispatchEvent(event);
        }
    }

    private emitForceLogout(): void {
        if (typeof window !== 'undefined') {
            const event = new CustomEvent('trading-api:force-logout');
            window.dispatchEvent(event);
        }
    }

    private classifyFailure(operation: string, error: unknown): TradingApiFailure {
        if (axios.isAxiosError(error)) {
            const status = error.response?.status;
            const detail = error.response?.data?.error || error.response?.data?.detail || error.response?.data?.message;
            const message = typeof detail === 'string' ? detail : error.message || 'Request failed';
            const code = typeof detail === 'object' && detail?.code ? String(detail.code) : undefined;
            if (!status || status === 408 || status === 429 || status >= 500) {
                return { severity: 'retryable', operation, message, code, status };
            }
            if (status === 401 || status === 403) {
                return { severity: 'degraded', operation, message, code, status };
            }
            return { severity: 'fatal', operation, message, code, status };
        }
        return {
            severity: 'fatal',
            operation,
            message: error instanceof Error ? error.message : 'Unknown failure',
        };
    }

    private recordFailure(operation: string, error: unknown): TradingApiFailure {
        const failure = this.classifyFailure(operation, error);
        this.latestFailure = failure;
        return failure;
    }

    private computeBaseCandidates(primaryBase: string): string[] {
        const unique = new Set<string>();
        const push = (value: string) => {
            const normalized = value.replace(/\/+$/, '');
            if (normalized) unique.add(normalized);
        };

        push(primaryBase);
        push('http://127.0.0.1:8001');
        push('http://localhost:8001');

        if (typeof window !== 'undefined') {
            push(`${window.location.protocol}//${window.location.hostname}:8001`);
        }

        return Array.from(unique);
    }

    private isNetworkError(error: unknown): boolean {
        return axios.isAxiosError(error) && !error.response;
    }

    private isRetryableError(error: unknown): boolean {
        if (!axios.isAxiosError(error)) return false;
        if (!error.response) return true;
        const status = error.response.status;
        return status === 408 || status === 429 || status >= 500;
    }

    private jitteredBackoffDelay(attempt: number, baseDelayMs: number): number {
        const exp = baseDelayMs * Math.pow(2, attempt - 1);
        const jitter = Math.floor(Math.random() * baseDelayMs);
        return exp + jitter;
    }

    private async sleep(ms: number): Promise<void> {
        await new Promise((resolve) => setTimeout(resolve, ms));
    }

    private isCircuitCurrentlyOpen(): boolean {
        if (this.circuitState !== 'open') return false;
        const elapsed = Date.now() - this.circuitOpenedAtMs;
        if (elapsed >= this.circuitOpenMs) {
            this.circuitState = 'half_open';
            return false;
        }
        return true;
    }

    private markCircuitSuccess(): void {
        this.circuitState = 'closed';
        this.circuitFailureCount = 0;
        this.circuitOpenedAtMs = 0;
    }

    private markCircuitFailure(): void {
        this.circuitFailureCount += 1;
        if (this.circuitFailureCount >= this.circuitFailureThreshold) {
            this.circuitState = 'open';
            this.circuitOpenedAtMs = Date.now();
        }
    }

    private async executeWithCircuitBreaker<T>(operation: () => Promise<T>): Promise<T> {
        if (this.isCircuitCurrentlyOpen()) {
            throw new Error('Trading API circuit breaker is open. Please retry shortly.');
        }

        try {
            const result = await operation();
            this.markCircuitSuccess();
            return result;
        } catch (error) {
            if (this.isRetryableError(error)) {
                this.markCircuitFailure();
            }
            throw error;
        }
    }

    private async requestWithRetry<T>(operation: () => Promise<T>, policy: RetryPolicy): Promise<T> {
        let attempt = 0;
        let lastError: unknown;
        while (attempt <= policy.maxRetries) {
            attempt += 1;
            try {
                return await operation();
            } catch (error) {
                lastError = error;
                const canRetry = attempt <= policy.maxRetries && this.isRetryableError(error);
                if (!canRetry) {
                    break;
                }
                const delayMs = this.jitteredBackoffDelay(attempt, policy.baseDelayMs);
                await this.sleep(delayMs);
            }
        }
        throw lastError;
    }

    private buildHotRequestKey(path: string, config?: Record<string, unknown>): string {
        const params = (config?.params as Record<string, unknown> | undefined) || {};
        return `${path}::${JSON.stringify(params)}`;
    }

    private async hotGetWithDedupe<T>(
        path: string,
        config?: Record<string, unknown>,
    ): Promise<T> {
        const key = this.buildHotRequestKey(path, config);
        const existing = this.inFlightHotRequests.get(key);
        if (existing) {
            return existing as Promise<T>;
        }

        const requestPromise = this.executeWithCircuitBreaker(() =>
            this.requestWithRetry(() => this.getWithFallback<T>(path, config), this.retryPolicy)
        ).finally(() => {
            this.inFlightHotRequests.delete(key);
        });

        this.inFlightHotRequests.set(key, requestPromise);
        return requestPromise as Promise<T>;
    }

    private async getWithFallback<T>(
        path: string,
        config?: Record<string, unknown>,
    ): Promise<T> {
        const primary = await this.api.get<T>(path, config);
        return primary.data;
    }

    private async getWithNetworkRetry<T>(
        path: string,
        config?: Record<string, unknown>,
    ): Promise<T> {
        return this.executeWithCircuitBreaker(() =>
            this.requestWithRetry(async () => {
                try {
                    return await this.getWithFallback<T>(path, config);
                } catch (error) {
                    if (!this.isNetworkError(error)) throw error;

                    for (const baseURL of this.baseCandidates) {
                        if (baseURL === TRADING_API_BASE) continue;
                        try {
                            const token = this.getAccessToken();
                            const userId = this.getDebugUserId();
                            const { data } = await axios.get<T>(`${baseURL}${path}`, {
                                ...config,
                                headers: {
                                    'Content-Type': 'application/json',
                                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                                    ...(userId ? { 'x-user-id': userId } : {}),
                                },
                            });
                            this.clearLatestFailure();
                            return data;
                        } catch (retryError) {
                            if (!this.isNetworkError(retryError)) throw retryError;
                        }
                    }
                    throw error;
                }
            }, this.retryPolicy)
        );
    }

    private clearTokens(): void {
        this.accessTokenMemory = null;
        this.refreshTokenMemory = null;
        if (typeof window !== 'undefined') {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            sessionStorage.removeItem('access_token');
            sessionStorage.removeItem('refresh_token');
        }
    }

    private getAccessToken(): string | null {
        let token = this.accessTokenMemory;
        if (!token && typeof window !== 'undefined') {
            token =
                localStorage.getItem('access_token') ||
                sessionStorage.getItem('access_token') ||
                localStorage.getItem('token') ||
                sessionStorage.getItem('token');
            if (token) {
                this.accessTokenMemory = token;
            }
        }
        if (!token) return null;
        return this.isJwtExpired(token) ? null : token;
    }

    private getStoredUserId(): string | null {
        if (typeof window === 'undefined') return null;

        const directCandidates = [
            localStorage.getItem('user_id'),
            sessionStorage.getItem('user_id'),
        ];

        for (const candidate of directCandidates) {
            const trimmed = candidate?.trim();
            if (trimmed) return trimmed;
        }

        const authStoreRaw = localStorage.getItem('auth-store');
        if (authStoreRaw) {
            try {
                const authStore = JSON.parse(authStoreRaw);
                const user = authStore?.state?.user || authStore?.user;
                const nestedCandidates = [
                    user?.user_id,
                    user?.userId,
                    user?.sub,
                    user?.id,
                    user?._id,
                ];
                for (const candidate of nestedCandidates) {
                    if (typeof candidate === 'string' && candidate.trim()) {
                        return candidate.trim();
                    }
                }
            } catch {
                // ignore malformed persisted auth state
            }
        }

        const token = this.accessTokenMemory || localStorage.getItem('access_token') || sessionStorage.getItem('access_token') || localStorage.getItem('token') || sessionStorage.getItem('token');
        if (!token) return null;

        try {
            const parts = token.split('.');
            if (parts.length < 2) return null;
            const payloadRaw = parts[1].replace(/-/g, '+').replace(/_/g, '/');
            const padded = payloadRaw + '='.repeat((4 - (payloadRaw.length % 4)) % 4);
            const payload = JSON.parse(atob(padded));
            const candidates = [payload?.user_id, payload?.userId, payload?.sub, payload?.id];
            for (const candidate of candidates) {
                if (typeof candidate === 'string' && candidate.trim()) {
                    return candidate.trim();
                }
            }
        } catch {
            // ignore invalid token payloads and fall through
        }

        return null;
    }

    private getDebugUserId(): string | null {
        return this.getStoredUserId();
    }

    private hasAuthToken(): boolean {
        const token = this.getAccessToken();
        // Cookie-based auth may be HttpOnly, so token is not always visible to JS.
        return (typeof token === 'string' && token.trim().length > 0) || typeof window !== 'undefined';
    }

    setSessionTokens(accessToken: string, refreshToken?: string): void {
        this.setTokens(accessToken, refreshToken);
    }

    private isJwtExpired(token: string): boolean {
        const t = (token || '').trim();
        if (!t) return true;

        try {
            const parts = t.split('.');
            if (parts.length < 2) return false;
            const payloadRaw = parts[1].replace(/-/g, '+').replace(/_/g, '/');
            const padded = payloadRaw + '='.repeat((4 - (payloadRaw.length % 4)) % 4);
            const payload = JSON.parse(atob(padded));
            const exp = Number(payload?.exp);
            if (!Number.isFinite(exp) || exp <= 0) return false;

            const nowSec = Math.floor(Date.now() / 1000);
            const isExpired = exp <= nowSec;
            if (isExpired) {
                this.clearTokens();
            }
            return isExpired;
        } catch {
            return false;
        }
    }

    private shouldSendUserId(userId?: string): boolean {
        return !!userId && userId.trim().length > 0 && userId !== 'default';
    }

    private userScopeParams(userId: string = 'default'): Record<string, string> {
        return this.shouldSendUserId(userId) ? { user_id: userId } : {};
    }

    private getRefreshToken(): string | null {
        if (!this.refreshTokenMemory && typeof window !== 'undefined') {
            this.refreshTokenMemory =
                localStorage.getItem('refresh_token') ||
                sessionStorage.getItem('refresh_token');
        }
        return this.refreshTokenMemory;
    }

    private setTokens(accessToken: string, refreshToken?: string): void {
        this.accessTokenMemory = accessToken;
        if (typeof window !== 'undefined') {
            localStorage.setItem('access_token', accessToken);
            sessionStorage.setItem('access_token', accessToken);
        }
        if (refreshToken) {
            this.refreshTokenMemory = refreshToken;
            if (typeof window !== 'undefined') {
                localStorage.setItem('refresh_token', refreshToken);
                sessionStorage.setItem('refresh_token', refreshToken);
            }
        }
    }

    private async refreshAuthToken(): Promise<boolean> {
        const refreshToken = this.getRefreshToken();
        try {
            const body = refreshToken ? { refresh_token: refreshToken } : {};
            const response = await axios.post(`${AUTH_API_BASE}/auth/refresh`, body, { withCredentials: true });
            const accessToken = response?.data?.access_token;
            const nextRefreshToken = response?.data?.refresh_token || refreshToken;
            if (!accessToken) return false;
            this.setTokens(accessToken, nextRefreshToken);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Encode symbol for path params.
     * "HBAR/USDT" â†’ "HBAR-USDT" to avoid slash issues in URL paths.
     * Backend routes accept {symbol} as path param â€” we URL-encode it.
     */
    private encSym(symbol: string): string {
        return encodeURIComponent(symbol);
    }

    // â”€â”€ Market Data â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    /** GET /api/v1/data/market/{symbol} â€” stored OHLCV candles */
    async getCandles(
        symbol: string = 'HBAR/USDT',
        timeframe: string = '1h',
        limit: number = 200
    ) {
        if (!this.hasAuthToken()) {
            this.latestFailure = {
                severity: 'degraded',
                operation: 'getCandles',
                message: 'Authentication required for market candles',
                code: 'AUTH_REQUIRED',
                status: 401,
            };
            return [];
        }
        try {
            const data = await this.hotGetWithDedupe<any[]>(`/api/v1/data/market/${this.encSym(symbol)}`, {
                params: { timeframe, limit },
                timeout: 20000, // Candles are stored data — should be fast
            });

            // Log raw response for debugging

            // Ensure we return an array
            if (!Array.isArray(data)) {
                console.warn('[tradingApi.getCandles] Response is not an array:', typeof data);
                this.latestFailure = {
                    severity: 'degraded',
                    operation: 'getCandles',
                    message: 'Unexpected candles response shape',
                    code: 'INVALID_RESPONSE_SHAPE',
                };
                return [];
            }

            return data;
        } catch (error) {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                this.recordFailure('getCandles', error);
                return [];
            }
            this.recordFailure('getCandles', error);
            console.error('[tradingApi.getCandles] Error fetching candles:', error);
            if (axios.isAxiosError(error)) {
                if (error.code === 'ECONNABORTED') {
                    console.error('  Request timeout - API took too long to respond');
                } else if (error.response) {
                    console.error('  Server error:', error.response.status, error.response.data);
                } else {
                    console.error('  Network error:', error.message);
                }
            }
            // Return empty array instead of throwing to prevent UI crash
            return [];
        }
    }

    /** POST /api/v1/data/collect/market â€” trigger market data collection */
    async collectMarketData(
        symbol: string = 'HBAR/USDT',
        timeframe: string = '1h',
        limit: number = 100
    ) {
        const { data } = await this.api.post('/api/v1/data/collect/market', null, {
            params: { symbol, timeframe, limit },
        });
        return data;
    }

    /** POST /api/v1/data/collect â€” trigger full data collection */
    async collectAllData(symbol: string = 'HBAR/USDT') {
        const { data } = await this.api.post('/api/v1/data/collect', null, {
            params: { symbol },
        });
        return data;
    }

    // â”€â”€ Predictions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    /** GET /api/v1/ml/predictions/{symbol}/latest */
    async getLatestPrediction(symbol: string = 'HBAR/USDT', timeframe: string = '1h') {
        if (!this.hasAuthToken()) {
            this.latestFailure = {
                severity: 'degraded',
                operation: 'getLatestPrediction',
                message: 'Authentication required for prediction',
                code: 'AUTH_REQUIRED',
                status: 401,
            };
            return null;
        }
        try {
            const data = await this.hotGetWithDedupe<any>(`/api/v1/ml/predictions/${this.encSym(symbol)}/latest`, {
                params: { timeframe },
                timeout: 15000, // predictions should be fast (stored-first)
            });
            return data;
        } catch (error) {
            if (axios.isAxiosError(error)) {
                if (error.code === 'ECONNABORTED') {
                    this.recordFailure('getLatestPrediction', error);
                    console.warn('[tradingApi.getLatestPrediction] Timeout — returning null');
                    return null;
                }
                if (error.response?.status === 401 || error.response?.status === 403) {
                    this.recordFailure('getLatestPrediction', error);
                    console.warn(`[tradingApi.getLatestPrediction] Unauthorized (${error.response?.status}) — returning null`);
                    return null;
                }
                if (error.response?.status === 404) {
                    this.recordFailure('getLatestPrediction', error);
                    console.warn('[tradingApi.getLatestPrediction] Not found (404) — returning null');
                    return null;
                }
                this.recordFailure('getLatestPrediction', error);
                console.warn('[tradingApi.getLatestPrediction] Request failed — returning null', {
                    status: error.response?.status,
                    code: error.code,
                });
                return null;
            }
            console.warn('[tradingApi.getLatestPrediction] Non-Axios error — returning null');
            this.recordFailure('getLatestPrediction', error);
            return null; // graceful fallback so UI stays functional
        }
    }

    /** GET /api/v1/ml/predictions/{symbol} */
    async getPredictions(symbol: string, timeframe: string = '1h', limit: number = 50) {
        const { data } = await this.api.get(`/api/v1/ml/predictions/${this.encSym(symbol)}`, {
            params: { timeframe, limit },
        });
        return data;
    }

    // â”€â”€ Explanation â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    /** POST /api/v1/explain/generate */
    async generateExplanation(
        symbol: string = 'HBAR/USDT',
        timeframe: string = '1h',
        useShap: boolean = true,
        topK: number = 10
    ) {
        const { data } = await this.api.post('/api/v1/explain/generate', {
            symbol,
            timeframe,
            use_shap: useShap,
            use_llm: false,
            top_k: topK,
        });
        return data;
    }

    /** GET /api/v1/explain/latest/{symbol} */
    async getLatestExplanation(symbol: string, timeframe: string = '1h') {
        if (!this.hasAuthToken()) {
            this.latestFailure = {
                severity: 'degraded',
                operation: 'getLatestExplanation',
                message: 'Authentication required for explanation',
                code: 'AUTH_REQUIRED',
                status: 401,
            };
            return null;
        }
        try {
            const data = await this.hotGetWithDedupe<any>(`/api/v1/explain/latest/${this.encSym(symbol)}`, {
                params: { timeframe },
                timeout: 15000,
            });
            return data;
        } catch (error) {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                this.recordFailure('getLatestExplanation', error);
                return null;
            }
            this.recordFailure('getLatestExplanation', error);
            return null;
        }
    }

    // â”€â”€ Risk Management â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    /** POST /api/v1/risk/evaluate */
    async evaluateRisk(params: {
        symbol?: string;
        timeframe?: string;
        portfolio_value?: number;
        current_exposure_pct?: number;
        peak_portfolio_value?: number;
        current_portfolio_value?: number;
        risk_per_trade_pct?: number;
        max_exposure_pct?: number;
        max_drawdown_pct?: number;
    }) {
        const { data } = await this.api.post('/api/v1/risk/evaluate', {
            symbol: 'HBAR/USDT',
            timeframe: '1h',
            portfolio_value: 10000,
            current_exposure_pct: 0,
            peak_portfolio_value: 10000,
            current_portfolio_value: 10000,
            risk_per_trade_pct: 2,
            max_exposure_pct: 25,
            max_drawdown_pct: 10,
            ...params,
        });
        return data;
    }

    /** GET /api/v1/risk/assessment/{symbol} */
    async getRiskAssessment(symbol: string, timeframe: string = '1h') {
        if (!this.hasAuthToken()) {
            this.latestFailure = {
                severity: 'degraded',
                operation: 'getRiskAssessment',
                message: 'Authentication required for risk assessment',
                code: 'AUTH_REQUIRED',
                status: 401,
            };
            return null;
        }
        try {
            const data = await this.hotGetWithDedupe<any>(`/api/v1/risk/assessment/${this.encSym(symbol)}`, {
                params: { timeframe },
                timeout: 15000,
            });
            return data;
        } catch (error) {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                this.recordFailure('getRiskAssessment', error);
                return null;
            }
            this.recordFailure('getRiskAssessment', error);
            return null;
        }
    }

    // â”€â”€ Alerts â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    /** GET /api/v1/risk/alerts */
    async getAlerts(limit: number = 20) {
        if (!this.hasAuthToken()) {
            this.latestFailure = {
                severity: 'degraded',
                operation: 'getAlerts',
                message: 'Authentication required for alerts',
                code: 'AUTH_REQUIRED',
                status: 401,
            };
            return [];
        }
        try {
            const data = await this.hotGetWithDedupe<any[]>('/api/v1/risk/alerts', {
                params: { limit },
                timeout: 10000,
            });
            return data;
        } catch (error) {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                this.recordFailure('getAlerts', error);
                return [];
            }
            this.recordFailure('getAlerts', error);
            return [];
        }
    }

    /** PATCH /api/v1/risk/alerts/{alert_id}/acknowledge */
    async acknowledgeAlert(alertId: string) {
        const { data } = await this.api.patch(`/api/v1/risk/alerts/${alertId}/acknowledge`);
        return data;
    }

    // â”€â”€ Backtesting â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    /** POST /api/v1/backtest/run */
    async runBacktest(params: {
        strategy_name?: string;
        symbol?: string;
        timeframe?: string;
        walk_forward?: boolean;
        parameters?: Record<string, unknown>;
    }) {
        const { data } = await this.api.post('/api/v1/backtest/run', {
            strategy_name: 'ml_prediction',
            symbol: 'HBAR/USDT',
            timeframe: '1h',
            walk_forward: true,
            ...params,
        });
        return data;
    }

    /** POST /api/v1/backtest/nl/parse */
    async parseNaturalLanguageStrategy(params: {
        text: string;
        symbol?: string;
        timeframe?: string;
        preferLlm?: boolean;
    }) {
        try {
            const { data } = await this.api.post<NLStrategyParseResponse>('/api/v1/backtest/nl/parse', {
                text: params.text,
                symbol: params.symbol || 'HBAR/USDT',
                timeframe: params.timeframe || '1h',
                prefer_llm: params.preferLlm ?? true,
            });
            return data;
        } catch (error) {
            if (axios.isAxiosError(error)) {
                const detail = (error.response?.data as any)?.detail;
                if (typeof detail === 'string' && detail.trim().length > 0) {
                    return {
                        status: 'error',
                        parser_used: 'none',
                        message: detail,
                    } satisfies NLStrategyParseResponse;
                }
                if (error.response?.status === 404) {
                    return {
                        status: 'error',
                        parser_used: 'none',
                        message: 'NL parser endpoint not found on backend (restart API on port 8001).',
                    } satisfies NLStrategyParseResponse;
                }
            }
            return {
                status: 'error',
                parser_used: 'none',
                message: 'Unable to parse strategy right now. Please retry.',
            } satisfies NLStrategyParseResponse;
        }
    }

    /** POST /api/v1/backtest/nl/parse-and-run */
    async parseAndRunNaturalLanguageStrategy(params: {
        text: string;
        symbol?: string;
        timeframe?: string;
        preferLlm?: boolean;
        walkForward?: boolean;
        startDate?: string;
        endDate?: string;
    }) {
        if (!this.hasAuthToken()) {
            return {
                status: 'error',
                parsed: {
                    status: 'error',
                    parser_used: 'none',
                    message: 'Session expired or missing login',
                },
            } satisfies NLStrategyParseAndRunResponse;
        }

        const { data } = await this.api.post<NLStrategyParseAndRunResponse>('/api/v1/backtest/nl/parse-and-run', {
            text: params.text,
            symbol: params.symbol || 'HBAR/USDT',
            timeframe: params.timeframe || '1h',
            prefer_llm: params.preferLlm ?? true,
            walk_forward: params.walkForward ?? true,
            start_date: params.startDate,
            end_date: params.endDate,
        });
        return data;
    }

    /** GET /api/v1/backtest/results */
    async getBacktestResults(limit: number = 20) {
        const { data } = await this.api.get('/api/v1/backtest/results', {
            params: { limit },
        });
        return data;
    }

    /** GET /api/v1/backtest/results/{id} */
    async getBacktestById(backtestId: string) {
        const { data } = await this.api.get(`/api/v1/backtest/results/${backtestId}`);
        return data;
    }

    // ── Decisions / Feedback Loop (P1) ───────────────────────

    /** PATCH /api/v1/decisions/outcome/{decision_id} */
    async submitDecisionOutcome(
        decisionId: string,
        payload: DecisionOutcomeUpdatePayload,
    ) {
        const { data } = await this.api.patch(`/api/v1/decisions/outcome/${encodeURIComponent(decisionId)}`, payload);
        return data;
    }

    /** POST /api/v1/decisions/outcomes/auto-resolve */
    async autoResolveDecisionOutcomes(params?: { limit?: number; maxAgeMinutes?: number; symbol?: string; timeframe?: string }) {
        const { data } = await this.api.post('/api/v1/decisions/outcomes/auto-resolve', {}, {
            params: {
                limit: params?.limit ?? 200,
                max_age_minutes: params?.maxAgeMinutes,
                symbol: params?.symbol,
                timeframe: params?.timeframe,
            },
        });
        return data;
    }

    /** POST /api/v1/decisions/recommend */
    async recommendDecision(payload: DecisionRecommendPayload) {
        if (!this.hasAuthToken()) {
            const unauthorizedError = {
                response: {
                    status: 401,
                    data: { detail: 'Session expired or missing login' },
                },
            };
            throw unauthorizedError;
        }
        const { data } = await this.api.post('/api/v1/decisions/recommend', {
            risk_per_trade_pct: 2,
            max_exposure_pct: 25,
            max_drawdown_pct: 10,
            ...payload,
        });
        return data;
    }

    /** GET /api/v1/decisions/signal-quality-report */
    async getSignalQualityReport(params?: { symbol?: string; timeframe?: string }) {
        if (!this.hasAuthToken()) {
            this.latestFailure = {
                severity: 'degraded',
                operation: 'getSignalQualityReport',
                message: 'Authentication required for signal quality',
                code: 'AUTH_REQUIRED',
                status: 401,
            };
            return {
                status: 'ok' as const,
                report: {
                    generated_at: new Date().toISOString(),
                    total_signals: 0,
                    closed_signals: 0,
                    wins: 0,
                    losses: 0,
                    neutral: 0,
                    win_rate_closed: 0,
                    buckets: [],
                },
            };
        }

        try {
            const { data } = await this.api.get<SignalQualityReportResponse>('/api/v1/decisions/signal-quality-report', {
                params,
            });
            return data;
        } catch (error) {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                this.recordFailure('getSignalQualityReport', error);
                console.warn('[tradingApi.getSignalQualityReport] Unauthorized — returning empty report');
                return {
                    status: 'ok' as const,
                    report: {
                        generated_at: new Date().toISOString(),
                        total_signals: 0,
                        closed_signals: 0,
                        wins: 0,
                        losses: 0,
                        neutral: 0,
                        win_rate_closed: 0,
                        buckets: [],
                    },
                };
            }
            this.recordFailure('getSignalQualityReport', error);
            throw error;
        }
    }

    /** POST /api/v1/decisions/adaptive-weights/recalibrate */
    async recalibrateAdaptiveWeights(params?: { symbol?: string; timeframe?: string; lookbackDays?: number }) {
        const { data } = await this.api.post<AdaptiveRecalibrationResponse>(
            '/api/v1/decisions/adaptive-weights/recalibrate',
            {},
            {
                params: {
                    symbol: params?.symbol,
                    timeframe: params?.timeframe,
                    lookback_days: params?.lookbackDays ?? 30,
                },
            },
        );
        return data;
    }

    /** GET /api/v1/decisions/adaptive-weights */
    async getAdaptiveWeights(params: { symbol: string; timeframe: string }) {
        const { data } = await this.api.get<AdaptiveWeightsResponse>('/api/v1/decisions/adaptive-weights', {
            params: {
                symbol: params.symbol,
                timeframe: params.timeframe,
            },
        });
        return data;
    }

    /** GET /api/v1/decisions/what-worked-failed */
    async getWhatWorkedFailed(params?: {
        days?: number;
        symbol?: string;
        timeframe?: string;
        limit?: number;
    }) {
        const { data } = await this.api.get<WhatWorkedFailedResponse>('/api/v1/decisions/what-worked-failed', {
            params: {
                days: params?.days ?? 30,
                symbol: params?.symbol,
                timeframe: params?.timeframe,
                limit: params?.limit ?? 15,
            },
        });
        return data;
    }

    /** GET /api/v1/decisions/history */
    async getDecisionHistory(params?: { limit?: number; cursor?: string; symbol?: string; timeframe?: string }) {
        if (!this.hasAuthToken()) {
            return {
                status: 'ok' as const,
                count: 0,
                items: [],
                next_cursor: null,
                has_more: false,
            };
        }

        const safeLimit = Math.max(1, Math.min(200, Number(params?.limit ?? 50)));
        const safeSymbol = typeof params?.symbol === 'string' && params.symbol.trim().length > 0
            ? params.symbol.trim().toUpperCase()
            : undefined;
        const safeTimeframe = typeof params?.timeframe === 'string' && params.timeframe.trim().length > 0
            ? params.timeframe.trim().toLowerCase()
            : undefined;

        try {
            const { data } = await this.api.get<DecisionHistoryResponse>('/api/v1/decisions/history', {
                params: {
                    limit: safeLimit,
                    cursor: params?.cursor,
                    symbol: safeSymbol,
                    timeframe: safeTimeframe,
                },
            });
            return data;
        } catch (error) {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                return {
                    status: 'ok' as const,
                    count: 0,
                    items: [],
                    next_cursor: null,
                    has_more: false,
                };
            }
            throw error;
        }
    }

    /** GET /api/v1/decisions/explainability/{decision_id} */
    async getDecisionExplainability(decisionId: string) {
        if (!this.hasAuthToken()) {
            return { status: 'unauthorized', explainability: null as unknown as DecisionExplainabilityStandard };
        }
        const { data } = await this.api.get<{ status: string; explainability: DecisionExplainabilityStandard }>(
            `/api/v1/decisions/explainability/${encodeURIComponent(decisionId)}`,
        );
        return data;
    }

    /** GET /api/v1/decisions/confidence-alerts/preferences */
    async getConfidenceAlertPreferences() {
        const { data } = await this.api.get<{ status: string; preferences: ConfidenceAlertPreferences }>(
            '/api/v1/decisions/confidence-alerts/preferences',
        );
        return data;
    }

    /** PUT /api/v1/decisions/confidence-alerts/preferences */
    async updateConfidenceAlertPreferences(payload: ConfidenceAlertPreferences) {
        const { data } = await this.api.put<{ status: string; preferences: ConfidenceAlertPreferences }>(
            '/api/v1/decisions/confidence-alerts/preferences',
            payload,
        );
        return data;
    }

    /** GET /api/v1/decisions/confidence-alerts */
    async getConfidenceAlerts(limit: number = 20) {
        const { data } = await this.api.get<{
            status: string;
            count: number;
            items: ConfidenceAlertItem[];
            preferences: ConfidenceAlertPreferences;
        }>('/api/v1/decisions/confidence-alerts', { params: { limit } });
        return data;
    }

    /** GET /api/v1/decisions/confidence-alerts/delivery-log */
    async getConfidenceAlertDeliveryLog(limit: number = 100) {
        const { data } = await this.api.get<ConfidenceAlertDeliveryLogResponse>(
            '/api/v1/decisions/confidence-alerts/delivery-log',
            { params: { limit } },
        );
        return data;
    }

    /** GET /api/v1/decisions/confidence/calibration */
    async getConfidenceCalibration(params?: { days?: number; bins?: number; symbol?: string; timeframe?: string }) {
        const { data } = await this.api.get<ConfidenceCalibrationResponse>('/api/v1/decisions/confidence/calibration', {
            params: {
                days: params?.days ?? 30,
                bins: params?.bins ?? 10,
                symbol: params?.symbol,
                timeframe: params?.timeframe,
            },
        });
        return data;
    }

    /** GET /api/v1/decisions/confidence/drift */
    async getConfidenceDrift(params?: { days?: number; bins?: number; symbol?: string; timeframe?: string }) {
        const { data } = await this.api.get<ConfidenceDriftResponse>('/api/v1/decisions/confidence/drift', {
            params: {
                days: params?.days ?? 60,
                bins: params?.bins ?? 10,
                symbol: params?.symbol,
                timeframe: params?.timeframe,
            },
        });
        return data;
    }

    /** GET /api/v1/backtest/analytics/p0-reference */
    async getBacktestP0ReferenceAnalytics() {
        const { data } = await this.api.get<P0AnalyticsReference>('/api/v1/backtest/analytics/p0-reference');
        return data;
    }

    /** GET /api/v1/backtest/analytics/regimes */
    async getBacktestRegimeComparison(params?: { symbol?: string; timeframe?: string; limit?: number }) {
        const { data } = await this.api.get<RegimeComparisonResponse>('/api/v1/backtest/analytics/regimes', {
            params: {
                symbol: params?.symbol,
                timeframe: params?.timeframe,
                limit: params?.limit ?? 300,
            },
        });
        return data;
    }

    /** GET /api/v1/backtest/analytics/heatmaps */
    async getBacktestPerformanceHeatmaps(params?: { symbol?: string; timeframe?: string; limit?: number }) {
        const { data } = await this.api.get<PerformanceHeatmapsResponse>('/api/v1/backtest/analytics/heatmaps', {
            params: {
                symbol: params?.symbol,
                timeframe: params?.timeframe,
                limit: params?.limit ?? 300,
            },
        });
        return data;
    }

    /** POST /api/v1/backtest/reliability */
    async getBacktestReliability(params?: {
        strategy_name?: string;
        symbol?: string;
        timeframe?: string;
        walk_forward?: boolean;
        parameters?: Record<string, unknown>;
    }) {
        const { data } = await this.api.post<BacktestReliabilityResponse>('/api/v1/backtest/reliability', {
            strategy_name: params?.strategy_name || 'ml_prediction',
            symbol: params?.symbol || 'HBAR/USDT',
            timeframe: params?.timeframe || '1h',
            walk_forward: params?.walk_forward ?? true,
            parameters: params?.parameters || {},
        });
        return data;
    }

    /** POST /api/v1/backtest/cost-stress */
    async runBacktestCostStress(params?: {
        strategy_name?: string;
        symbol?: string;
        timeframe?: string;
        walk_forward?: boolean;
        parameters?: Record<string, unknown>;
        fee_multipliers?: number[];
    }) {
        const { data } = await this.api.post<BacktestCostStressResponse>('/api/v1/backtest/cost-stress', {
            strategy_name: params?.strategy_name || 'ml_prediction',
            symbol: params?.symbol || 'HBAR/USDT',
            timeframe: params?.timeframe || '1h',
            walk_forward: params?.walk_forward ?? true,
            parameters: params?.parameters || {},
            fee_multipliers: params?.fee_multipliers || [1.0, 2.0, 3.0],
        });
        return data;
    }

    /** POST /api/v1/backtest/analytics/weekly-report/generate */
    async generateBacktestWeeklyReport(lookbackDays: number = 7) {
        try {
            const { data } = await this.api.post<WeeklyAnalyticsReport>(
                '/api/v1/backtest/analytics/weekly-report/generate',
                {},
                {
                    params: { lookback_days: lookbackDays },
                }
            );
            return data;
        } catch (error) {
            console.warn('[tradingApi.generateBacktestWeeklyReport] Generate endpoint unavailable, falling back to latest report.', error);

            try {
                const latest = await this.getBacktestWeeklyReports(1);
                const item = latest?.items?.[0];
                if (item) return item;
            } catch (fallbackError) {
                console.warn('[tradingApi.generateBacktestWeeklyReport] Fallback weekly reports unavailable.', fallbackError);
            }

            const now = new Date();
            const start = new Date(now);
            start.setDate(start.getDate() - lookbackDays);

            return {
                report_id: `local-fallback-${now.getTime()}`,
                user_id: 'default',
                period: {
                    start: start.toISOString(),
                    end: now.toISOString(),
                    lookback_days: lookbackDays,
                },
                summary: {
                    total_backtests: 0,
                    total_trades: 0,
                    avg_total_return_pct: 0,
                    avg_sharpe_ratio: 0,
                    avg_win_rate: 0,
                    avg_profit_factor: 0,
                },
                best_backtest: null,
                worst_backtest: null,
                regime_comparison: [],
                heatmaps: {
                    hour_of_day: [],
                    day_of_week: [],
                    timeframe: [],
                    asset: [],
                },
                generated_at: now.toISOString(),
                trigger: 'fallback',
            };
        }
    }

    /** GET /api/v1/backtest/analytics/weekly-reports */
    async getBacktestWeeklyReports(limit: number = 20) {
        const { data } = await this.api.get<WeeklyAnalyticsReportsResponse>('/api/v1/backtest/analytics/weekly-reports', {
            params: { limit },
        });
        return data;
    }

    /** DELETE /api/v1/backtest/results/{id} */
    async deleteBacktest(backtestId: string) {
        try {
            const url = `/api/v1/backtest/results/${backtestId}`;

            const { data } = await this.api.delete(url);
            return data;
        } catch (error: any) {
            console.error('[tradingApi.deleteBacktest] Error details:', {
                status: error?.response?.status,
                statusText: error?.response?.statusText,
                baseURL: TRADING_API_BASE,
                message: error.message,
                config: error?.config?.url,
            });
            throw error;
        }
    }

    /** DELETE /api/v1/backtest/results */
    async deleteBacktestHistory() {
        try {
            const url = '/api/v1/backtest/results';

            const { data } = await this.api.delete(url);
            return data;
        } catch (error: any) {
            console.error('[tradingApi.deleteBacktestHistory] Error details:', {
                status: error?.response?.status,
                message: error.message,
            });
            throw error;
        }
    }

    /** POST /api/v1/data/collect/market - Refresh market data */
    async refreshMarketData(symbol: string = 'HBAR/USDT', timeframe: string = '1h') {
        const runCollect = async (limit: number) => {
            const { data } = await this.api.post('/api/v1/data/collect/market', {}, {
                params: { symbol, timeframe, limit },
                timeout: 120000,
            });
            return data;
        };

        try {
            return await runCollect(200);
        } catch (error: any) {
            const isTimeout = error?.code === 'ECONNABORTED' || String(error?.message || '').includes('timeout');
            if (!isTimeout) throw error;

            try {
                return await runCollect(100);
            } catch (retryError: any) {
                const retryIsTimeout = retryError?.code === 'ECONNABORTED' || String(retryError?.message || '').includes('timeout');
                if (!retryIsTimeout) throw retryError;
                return await runCollect(50);
            }
        }
    }

    // â”€â”€ Chat â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    /** POST /api/v1/chat/message */
    async sendMessage(
        message: string,
        history: Array<{ role: string; content: string }> | null = [],
        userId: string = 'default',
        sessionId?: string,
        options?: { signal?: AbortSignal }
    ) {
        const payload: any = {
            message,
        };
        if (this.shouldSendUserId(userId)) payload.user_id = userId;
        if (history !== null) {
            payload.history = history;
        }
        if (sessionId) {
            payload.session_id = sessionId;
        }
        const { data } = await this.api.post(
            '/api/v1/chat/message',
            payload,
            {
                // Chat can take longer (LLM/tool calls). Avoid false "network error" on 30s timeout.
                timeout: 120000,
                signal: options?.signal,
            }
        );
        return data; // { response, tool, tool_output, thought }
    }

    /** POST /api/v1/chat/stream (NDJSON streaming) */
    async streamMessage(
        message: string,
        history: Array<{ role: string; content: string }> | null = [],
        userId: string = 'default',
        sessionId: string | undefined,
        handlers: {
            onEvent?: (event: any) => void;
            signal?: AbortSignal;
        } = {},
        hasRetried: boolean = false
    ): Promise<void> {
        const payload: any = {
            message,
        };
        if (this.shouldSendUserId(userId)) payload.user_id = userId;
        if (history !== null) payload.history = history;
        if (sessionId) payload.session_id = sessionId;

        const token = this.getAccessToken();
        const userId_ = this.getDebugUserId();
        const streamPath = '/api/v1/chat/stream';
        const streamBases = this.computeBaseCandidates(TRADING_API_BASE);
        let response: Response | null = null;
        let lastNetworkError: unknown = null;

        for (const baseURL of streamBases) {
            try {
                const headers: Record<string, string> = {
                    'Content-Type': 'application/json',
                    'x-correlation-id': TradingLogger.getCorrelationId(),
                };
                if (token) {
                    headers.Authorization = `Bearer ${token}`;
                }
                if (userId_) {
                    headers['x-user-id'] = userId_;
                }

                const attempt = await fetch(`${baseURL}${streamPath}`, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify(payload),
                    signal: handlers.signal,
                });

                response = attempt;
                if (response.ok && response.body) {
                    break;
                }
            } catch (error) {
                lastNetworkError = error;
                continue;
            }
        }

        if (!response) {
            if (lastNetworkError instanceof Error) {
                throw lastNetworkError;
            }
            throw new Error('Unable to reach backend chat stream endpoint');
        }

        if (!response.ok || !response.body) {
            const text = await response.text().catch(() => '');
            if (!hasRetried && /Invalid or expired token|Missing authentication token/i.test(text || '')) {
                const refreshed = await this.refreshAuthToken();
                if (refreshed) {
                    return this.streamMessage(
                        message,
                        history,
                        userId,
                        sessionId,
                        handlers,
                        true
                    );
                }
                this.emitForceLogout();
            }

            if (response.status >= 500) {
                this.emitServerDown();
            }

            if (response.status === 401) {
                this.emitForceLogout();
            }
            try {
                const parsed = JSON.parse(text);
                if (parsed?.detail) throw new Error(typeof parsed.detail === 'string' ? parsed.detail : JSON.stringify(parsed.detail));
            } catch {
                // ignore parse errors and fallback below
            }
            throw new Error(text || `HTTP ${response.status}`);
        }

        this.emitServerUp();

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;
                let event: any;
                try {
                    event = JSON.parse(trimmed);
                } catch {
                    // Ignore malformed chunks to keep stream resilient.
                    continue;
                }
                handlers.onEvent?.(event);
            }
        }

        const tail = buffer.trim();
        if (tail) {
            try {
                const tailEvent = JSON.parse(tail);
                handlers.onEvent?.(tailEvent);
            } catch {
                // ignore
            }
        }
    }

    /** GET /api/v1/chat/history */
    async getChatHistory(userId: string = 'default', limit: number = 50) {
        const params: any = { limit };
        if (this.shouldSendUserId(userId)) params.user_id = userId;
        const { data } = await this.api.get('/api/v1/chat/history', {
            params,
        });
        return data; // { user_id, count, items }
    }

    async listChatSessions(userId: string = 'default') {
        if (!this.hasAuthToken()) {
            return { status: 'ok', count: 0, items: [] };
        }
        const params: any = {};
        if (this.shouldSendUserId(userId)) params.user_id = userId;
        const { data } = await this.api.get('/api/v1/chat/sessions', {
            params,
        });
        return data;
    }

    async createChatSession(userId: string = 'default', title?: string) {
        if (!this.hasAuthToken()) {
            return { status: 'unauthorized', session_id: undefined };
        }
        const payload: any = { title };
        if (this.shouldSendUserId(userId)) payload.user_id = userId;
        const { data } = await this.api.post('/api/v1/chat/sessions', payload);
        return data;
    }

    async getChatSession(
        sessionId: string,
        userId: string = 'default',
        options?: { limit?: number; before?: string }
    ) {
        if (!this.hasAuthToken()) {
            return { status: 'unauthorized', session_id: sessionId, messages: [] };
        }
        const params: any = {};
        if (this.shouldSendUserId(userId)) params.user_id = userId;
        if (typeof options?.limit === 'number') params.limit = options.limit;
        if (options?.before) params.before = options.before;
        const { data } = await this.api.get(`/api/v1/chat/sessions/${sessionId}`, {
            params,
        });
        return data;
    }

    async renameChatSession(sessionId: string, title: string, userId: string = 'default') {
        const payload: any = { title };
        if (this.shouldSendUserId(userId)) payload.user_id = userId;
        const { data } = await this.api.patch(`/api/v1/chat/sessions/${sessionId}`, payload);
        return data;
    }

    async setChatSessionPinned(sessionId: string, pinned: boolean, userId: string = 'default') {
        const payload: any = { pinned };
        if (this.shouldSendUserId(userId)) payload.user_id = userId;
        const { data } = await this.api.patch(`/api/v1/chat/sessions/${sessionId}/pin`, payload);
        return data;
    }

    async deleteChatSession(sessionId: string, userId: string = 'default') {
        const params: any = {};
        if (this.shouldSendUserId(userId)) params.user_id = userId;
        const { data } = await this.api.delete(`/api/v1/chat/sessions/${sessionId}`, {
            params,
        });
        return data;
    }

    async deleteChatMessage(sessionId: string, messageId: string, userId: string = 'default') {
        const params: any = {};
        if (this.shouldSendUserId(userId)) params.user_id = userId;
        const { data } = await this.api.delete(`/api/v1/chat/sessions/${sessionId}/messages/${messageId}`, {
            params,
        });
        return data;
    }

    async updateChatMessage(sessionId: string, messageId: string, content: string, userId: string = 'default') {
        const payload: any = { content };
        if (this.shouldSendUserId(userId)) payload.user_id = userId;
        const { data } = await this.api.patch(`/api/v1/chat/sessions/${sessionId}/messages/${messageId}`, payload);
        return data;
    }

    // ── Sandbox ─────────────────────────────────────────────────

    /** GET /api/v1/sandbox/account */
    async getSandboxAccount(userId: string = 'default') {
        if (!this.hasAuthToken()) {
            return null;
        }
        try {
            const { data } = await this.api.get('/api/v1/sandbox/account', {
                params: this.userScopeParams(userId),
            });
            return data;
        } catch (error) {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                return null;
            }
            throw error;
        }
    }

    /** POST /api/v1/sandbox/order */
    async placeSandboxOrder(params: {
        symbol?: string;
        side: string;
        quantity: number;
        currentPrice?: number;
        strategyId?: string;
        signalId?: string;
        timeframe?: string;
        feeBps?: number;
        slippageBps?: number;
        spreadBps?: number;
        simulateLatencyMs?: number;
        allowPartial?: boolean;
        partialFillRatio?: number;
    }, userId: string = 'default') {
        const { data } = await this.api.post('/api/v1/sandbox/order', {
            symbol: params.symbol || 'HBAR/USDT',
            side: params.side,
            quantity: params.quantity,
            current_price: params.currentPrice,
            strategy_id: params.strategyId,
            signal_id: params.signalId,
            timeframe: params.timeframe,
            fee_bps: params.feeBps,
            slippage_bps: params.slippageBps,
            spread_bps: params.spreadBps,
            simulate_latency_ms: params.simulateLatencyMs,
            allow_partial: params.allowPartial,
            partial_fill_ratio: params.partialFillRatio,
        }, { params: this.userScopeParams(userId) });
        return data;
    }

    /** GET /api/v1/sandbox/orders */
    async getSandboxOrders(params?: {
        limit?: number;
        side?: 'buy' | 'sell';
        status?: 'pending' | 'partial' | 'filled' | 'rejected';
        symbol?: string;
        sortBy?: 'created_at' | 'updated_at' | 'price' | 'amount' | 'filled_amount';
        sortDir?: 'asc' | 'desc';
        source?: 'orders' | 'trades';
    }, userId: string = 'default'): Promise<SandboxOrdersResponse> {
        if (!this.hasAuthToken()) {
            return { status: 'success', count: 0, items: [], source: 'orders' };
        }
        try {
            const data = await this.hotGetWithDedupe<SandboxOrdersResponse>('/api/v1/sandbox/orders', {
                params: {
                    ...this.userScopeParams(userId),
                    limit: params?.limit ?? 50,
                    side: params?.side,
                    status: params?.status,
                    symbol: params?.symbol,
                    sort_by: params?.sortBy,
                    sort_dir: params?.sortDir,
                    source: params?.source,
                },
                timeout: 10000,
            });
            return data;
        } catch (error) {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                return { status: 'success', count: 0, items: [], source: 'orders' };
            }
            if (axios.isAxiosError(error) && error.code === 'ECONNABORTED') {
                console.warn('[tradingApi.getSandboxOrders] Timeout — returning empty');
            } else {
                console.error('[tradingApi.getSandboxOrders] Error:', error);
            }
            return { status: 'success', count: 0, items: [], source: 'orders' };
        }
    }

    /** POST /api/v1/sandbox/account/reset */
    async resetSandboxAccount(userId: string = 'default') {
        const { data } = await this.api.post('/api/v1/sandbox/account/reset', {}, {
            params: this.userScopeParams(userId),
        });
        return data;
    }

    // ── Strategies ──────────────────────────────────────────────

    /** GET /api/v1/strategies */
    async listStrategies(userId: string = 'default') {
        if (!this.hasAuthToken()) {
            return [];
        }
        try {
            const { data } = await this.api.get('/api/v1/strategies', {
                params: this.userScopeParams(userId),
            });
            return data;
        } catch (error) {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                return [];
            }
            throw error;
        }
    }

    /** POST /api/v1/strategies */
    async createStrategy(strategy: {
        name: string;
        symbol?: string;
        timeframe?: string;
        description?: string;
        entry_rules?: Record<string, unknown>;
        exit_rules?: Record<string, unknown>;
        position_sizing?: Record<string, unknown>;
        max_trades_per_day?: number;
    }, userId: string = 'default') {
        const { data } = await this.api.post('/api/v1/strategies', strategy, {
            params: this.userScopeParams(userId),
        });
        return data;
    }

    /** GET /api/v1/strategies/:id */
    async getStrategy(strategyId: string, userId: string = 'default') {
        const { data } = await this.api.get(`/api/v1/strategies/${strategyId}`, {
            params: this.userScopeParams(userId),
        });
        return data;
    }

    /** PUT /api/v1/strategies/:id */
    async updateStrategy(strategyId: string, updates: Record<string, unknown>, userId: string = 'default') {
        const { data } = await this.api.put(`/api/v1/strategies/${strategyId}`, updates, {
            params: this.userScopeParams(userId),
        });
        return data;
    }

    /** POST /api/v1/strategies/:id/enable */
    async enableStrategy(strategyId: string, userId: string = 'default') {
        const { data } = await this.api.post(
            `/api/v1/strategies/${strategyId}/enable`,
            {},
            { params: this.userScopeParams(userId) },
        );
        return data;
    }

    /** POST /api/v1/strategies/:id/disable */
    async disableStrategy(strategyId: string, userId: string = 'default') {
        const { data } = await this.api.post(
            `/api/v1/strategies/${strategyId}/disable`,
            {},
            { params: this.userScopeParams(userId) },
        );
        return data;
    }

    /** DELETE /api/v1/strategies/:id */
    async deleteStrategy(strategyId: string, userId: string = 'default') {
        const { data } = await this.api.delete(`/api/v1/strategies/${strategyId}`, {
            params: this.userScopeParams(userId),
        });
        return data;
    }

    /** POST /api/v1/strategies/:id/clone */
    async cloneStrategy(strategyId: string, userId: string = 'default') {
        const { data } = await this.api.post(`/api/v1/strategies/${strategyId}/clone`, {}, {
            params: this.userScopeParams(userId),
        });
        return data;
    }

    /** POST /api/v1/strategies/:id/evaluate */
    async evaluateStrategy(strategyId: string, userId: string = 'default') {
        const { data } = await this.api.post(
            `/api/v1/strategies/${strategyId}/evaluate`,
            {},
            { params: this.userScopeParams(userId) },
        );
        return data;
    }

    /** GET /api/v1/strategies/:id/signals */
    async getStrategySignals(strategyId: string, limit: number = 50, userId: string = 'default') {
        if (!this.hasAuthToken()) {
            return [];
        }
        try {
            const { data } = await this.api.get(`/api/v1/strategies/${strategyId}/signals`, {
                params: { limit, ...this.userScopeParams(userId) },
            });
            return data;
        } catch (error) {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                return [];
            }
            throw error;
        }
    }

    /** POST /api/v1/strategies/signals/:id/confirm */
    async confirmSignal(signalId: string, confirm: boolean = true, userId: string = 'default') {
        const { data } = await this.api.post(`/api/v1/strategies/signals/${signalId}/confirm`, {}, {
            params: { confirm, ...this.userScopeParams(userId) },
        });
        return data;
    }


    // ── Health ────────────────────────────────────────────────────

    async healthCheck() {
        try {
            const data = await this.hotGetWithDedupe<any>('/', { timeout: 5000 });
            return data;
        } catch (error) {
            this.recordFailure('healthCheck', error);
            return null;
        }
    }

    // ── Monte Carlo ───────────────────────────────────────────────

    /**
     * POST /api/v1/backtest/monte-carlo
     * Run Monte Carlo permutation test on an existing saved backtest.
     */
    async runMonteCarlo(
        backtestId: string,
        nSimulations: number = 1000,
        initialCapital: number = 10000,
    ): Promise<MonteCarloResponse> {
        const { data } = await this.api.post('/api/v1/backtest/monte-carlo', {
            backtest_id: backtestId,
            n_simulations: nSimulations,
            initial_capital: initialCapital,
        }, { timeout: 60000 });
        return data;
    }

    // ── Performance Heatmaps ──────────────────────────────────────

    /**
     * GET /api/v1/backtest/analytics/heatmaps
     * Returns hour-of-day / day-of-week profitability buckets.
     */
    async getPerformanceHeatmaps(
        symbol?: string,
        timeframe?: string,
        limit: number = 300,
    ): Promise<PerformanceHeatmapsResponse> {
        const params: Record<string, unknown> = { limit };
        if (symbol) params.symbol = symbol;
        if (timeframe) params.timeframe = timeframe;
        const data = await this.getWithNetworkRetry<PerformanceHeatmapsResponse>(
            '/api/v1/backtest/analytics/heatmaps',
            { params },
        );
        return data;
    }
}

export interface MonteCarloResponse {
    status: 'ok';
    backtest_id: string;
    n_simulations: number;
    initial_capital: number;
    summary: {
        median_return_pct: number;
        median_max_drawdown_pct: number;
        worst_case_return_pct: number;
        best_case_return_pct: number;
        worst_case_max_drawdown_pct: number;
        prob_profit: number;
        prob_ruin: number;
    };
    /** Keys: p5, p25, p50, p75, p95 — each is a list of equity values per step */
    percentile_curves: Record<string, number[]>;
}

export const tradingApi = new TradingApiService();
