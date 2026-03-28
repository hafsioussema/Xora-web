/**
 * Trading API Service
 * Isolated API layer for the AI Trading Assistant FastAPI backend.
 * Does NOT modify or depend on the existing api.ts service.
 */

import axios, { AxiosInstance } from 'axios';

const runtimeHost =
    typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : '127.0.0.1';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0']);

function isLoopbackHost(hostname: string): boolean {
    return LOOPBACK_HOSTS.has(hostname.toLowerCase());
}

function resolveTradingApiBase(): string {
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

const TRADING_API_BASE = resolveTradingApiBase();
const AUTH_API_BASE =
    (process.env.NEXT_PUBLIC_API_URL || `http://${runtimeHost}:3001`) + '/api';

class TradingApiService {
    private api: AxiosInstance;
    private readonly baseCandidates: string[];

    constructor() {
        // Ensure we use absolute URLs and don't let Next.js interfere
        this.api = axios.create({
            baseURL: TRADING_API_BASE,
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json',
            },
            withCredentials: false,
        });
        this.baseCandidates = this.computeBaseCandidates(TRADING_API_BASE);

        this.api.interceptors.request.use((config) => {
            const token = this.getAccessToken();
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
            return config;
        });

        this.api.interceptors.response.use(
            (response) => response,
            async (error) => {
                const status = error?.response?.status;
                const originalRequest = error?.config as (typeof error.config & { _retry?: boolean });

                if (status !== 401 || !originalRequest || originalRequest._retry) {
                    return Promise.reject(error);
                }

                originalRequest._retry = true;
                const refreshed = await this.refreshAuthToken();
                if (!refreshed) {
                    return Promise.reject(error);
                }

                const newToken = this.getAccessToken();
                if (newToken && originalRequest.headers) {
                    originalRequest.headers.Authorization = `Bearer ${newToken}`;
                }
                return this.api(originalRequest);
            }
        );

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
        try {
            return await this.getWithFallback<T>(path, config);
        } catch (error) {
            if (!this.isNetworkError(error)) throw error;

            for (const baseURL of this.baseCandidates) {
                if (baseURL === TRADING_API_BASE) continue;
                try {
                    const { data } = await axios.get<T>(`${baseURL}${path}`, {
                        ...config,
                        headers: {
                            'Content-Type': 'application/json',
                            Authorization: this.getAccessToken() ? `Bearer ${this.getAccessToken()}` : undefined,
                        },
                    });
                    return data;
                } catch (retryError) {
                    if (!this.isNetworkError(retryError)) throw retryError;
                }
            }
            throw error;
        }
    }

    private clearTokens(): void {
        if (typeof window === 'undefined') return;
        sessionStorage.removeItem('access_token');
        sessionStorage.removeItem('refresh_token');
    }

    private getAccessToken(): string | null {
        if (typeof window === 'undefined') return null;
        const localToken = localStorage.getItem('access_token');
        if (localToken) return localToken;
        return sessionStorage.getItem('access_token');
    }

    private shouldSendUserId(userId?: string): boolean {
        return !!userId && userId.trim().length > 0 && userId !== 'default';
    }

    private userScopeParams(userId: string = 'default'): Record<string, string> {
        return this.shouldSendUserId(userId) ? { user_id: userId } : {};
    }

    private getRefreshToken(): string | null {
        if (typeof window === 'undefined') return null;
        const localToken = localStorage.getItem('refresh_token');
        if (localToken) return localToken;
        return sessionStorage.getItem('refresh_token');
    }

    private setTokens(accessToken: string, refreshToken: string): void {
        if (typeof window === 'undefined') return;
        localStorage.setItem('access_token', accessToken);
        localStorage.setItem('refresh_token', refreshToken);
        sessionStorage.setItem('access_token', accessToken);
        sessionStorage.setItem('refresh_token', refreshToken);
    }

    private async refreshAuthToken(): Promise<boolean> {
        const refreshToken = this.getRefreshToken();
        if (!refreshToken) return false;
        try {
            const response = await axios.post(`${AUTH_API_BASE}/auth/refresh`, {
                refresh_token: refreshToken,
            });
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
        try {
            const data = await this.getWithNetworkRetry<any[]>(`/api/v1/data/market/${this.encSym(symbol)}`, {
                params: { timeframe, limit },
                timeout: 20000, // Candles are stored data — should be fast
            });

            // Log raw response for debugging

            // Ensure we return an array
            if (!Array.isArray(data)) {
                console.warn('[tradingApi.getCandles] Response is not an array:', typeof data);
                return [];
            }

            return data;
        } catch (error) {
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
        try {
            const data = await this.getWithNetworkRetry<any>(`/api/v1/ml/predictions/${this.encSym(symbol)}/latest`, {
                params: { timeframe },
                timeout: 15000, // predictions should be fast (stored-first)
            });
            return data;
        } catch (error) {
            if (axios.isAxiosError(error) && error.code === 'ECONNABORTED') {
                console.warn('[tradingApi.getLatestPrediction] Timeout — returning null');
                return null;
            }
            console.error('[tradingApi.getLatestPrediction] Error:', error);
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
        try {
            const { data } = await this.api.get(`/api/v1/explain/latest/${this.encSym(symbol)}`, {
                params: { timeframe },
                timeout: 15000,
            });
            return data;
        } catch {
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
        try {
            const { data } = await this.api.get(`/api/v1/risk/assessment/${this.encSym(symbol)}`, {
                params: { timeframe },
                timeout: 15000,
            });
            return data;
        } catch {
            return null;
        }
    }

    // â”€â”€ Alerts â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    /** GET /api/v1/risk/alerts */
    async getAlerts(limit: number = 20) {
        try {
            const { data } = await this.api.get('/api/v1/risk/alerts', {
                params: { limit },
                timeout: 10000,
            });
            return data;
        } catch {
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
        const response = await fetch(`${TRADING_API_BASE}/api/v1/chat/stream`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? {
                    Authorization: `Bearer ${token}`,
                } : {}),
            },
            body: JSON.stringify(payload),
            signal: handlers.signal,
        });

        if (!response.ok || !response.body) {
            const text = await response.text().catch(() => '');
            if (!hasRetried && /Invalid or expired token/i.test(text || '')) {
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
            }
            try {
                const parsed = JSON.parse(text);
                if (parsed?.detail) throw new Error(typeof parsed.detail === 'string' ? parsed.detail : JSON.stringify(parsed.detail));
            } catch {
                // ignore parse errors and fallback below
            }
            throw new Error(text || `HTTP ${response.status}`);
        }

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
        const params: any = {};
        if (this.shouldSendUserId(userId)) params.user_id = userId;
        const { data } = await this.api.get('/api/v1/chat/sessions', {
            params,
        });
        return data;
    }

    async createChatSession(userId: string = 'default', title?: string) {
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
        const { data } = await this.api.get('/api/v1/sandbox/account', {
            params: this.userScopeParams(userId),
        });
        return data;
    }

    /** POST /api/v1/sandbox/order */
    async placeSandboxOrder(params: {
        symbol?: string;
        side: string;
        quantity: number;
        currentPrice?: number;
        strategyId?: string;
        signalId?: string;
    }, userId: string = 'default') {
        const { data } = await this.api.post('/api/v1/sandbox/order', {
            symbol: params.symbol || 'HBAR/USDT',
            side: params.side,
            quantity: params.quantity,
            current_price: params.currentPrice,
            strategy_id: params.strategyId,
            signal_id: params.signalId,
        }, { params: this.userScopeParams(userId) });
        return data;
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
        const { data } = await this.api.get('/api/v1/strategies', {
            params: this.userScopeParams(userId),
        });
        return data;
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
        const { data } = await this.api.get(`/api/v1/strategies/${strategyId}/signals`, {
            params: { limit, ...this.userScopeParams(userId) },
        });
        return data;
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
            const { data } = await this.api.get('/', { timeout: 5000 });
            return data;
        } catch {
            return null;
        }
    }
}

export const tradingApi = new TradingApiService();
