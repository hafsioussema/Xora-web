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

const TRADING_API_BASE =
    process.env.NEXT_PUBLIC_TRADING_API_URL || `http://${runtimeHost}:8001`;
const AUTH_API_BASE =
    (process.env.NEXT_PUBLIC_API_URL || `http://${runtimeHost}:3001`) + '/api';

class TradingApiService {
    private api: AxiosInstance;

    constructor() {
        // Ensure we use absolute URLs and don't let Next.js interfere
        this.api = axios.create({
            baseURL: TRADING_API_BASE,
            timeout: 30000,
            headers: { 
                'Content-Type': 'application/json',
                'X-API-URL': TRADING_API_BASE,
            },
            withCredentials: false,
        });

        this.api.interceptors.request.use((config) => {
            const token = this.getAccessToken();
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
                config.headers['X-Auth-Token'] = token;
            }
            return config;
        });
        
        console.log('[TradingApiService] Initialized with baseURL:', TRADING_API_BASE);
    }

    private getAccessToken(): string | null {
        if (typeof window === 'undefined') return null;
        return localStorage.getItem('access_token');
    }

    private shouldSendUserId(userId?: string): boolean {
        return !!userId && userId.trim().length > 0 && userId !== 'default';
    }

    private getRefreshToken(): string | null {
        if (typeof window === 'undefined') return null;
        return localStorage.getItem('refresh_token');
    }

    private setTokens(accessToken: string, refreshToken: string): void {
        if (typeof window === 'undefined') return;
        localStorage.setItem('access_token', accessToken);
        localStorage.setItem('refresh_token', refreshToken);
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
     * "HBAR/USDT" → "HBAR-USDT" to avoid slash issues in URL paths.
     * Backend routes accept {symbol} as path param — we URL-encode it.
     */
    private encSym(symbol: string): string {
        return encodeURIComponent(symbol);
    }

    // ── Market Data ───────────────────────────────────────────

    /** GET /api/v1/data/market/{symbol} — stored OHLCV candles */
    async getCandles(
        symbol: string = 'HBAR/USDT',
        timeframe: string = '1h',
        limit: number = 200
    ) {
        try {
            const response = await this.api.get(`/api/v1/data/market/${this.encSym(symbol)}`, {
                params: { timeframe, limit },
                timeout: 60000, // Increased to 60s for slow backend responses
            });
            const { data } = response;

            // Log raw response for debugging
            console.log(`[tradingApi.getCandles] Raw response for ${symbol}:`, {
                status: response.status,
                dataType: typeof data,
                isArray: Array.isArray(data),
                length: Array.isArray(data) ? data.length : 'N/A',
            });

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

    /** POST /api/v1/data/collect/market — trigger market data collection */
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

    /** POST /api/v1/data/collect — trigger full data collection */
    async collectAllData(symbol: string = 'HBAR/USDT') {
        const { data } = await this.api.post('/api/v1/data/collect', null, {
            params: { symbol },
        });
        return data;
    }

    // ── Predictions ───────────────────────────────────────────

    /** GET /api/v1/ml/predictions/{symbol}/latest */
    async getLatestPrediction(symbol: string = 'HBAR/USDT', timeframe: string = '1h') {
        try {
            const response = await this.api.get(`/api/v1/ml/predictions/${this.encSym(symbol)}/latest`, {
                params: { timeframe },
            });
            const { data } = response;

            console.log(`[tradingApi.getLatestPrediction] Response for ${symbol}:`, {
                status: response.status,
                dataType: typeof data,
                prediction: data?.prediction,
                confidence: data?.confidence,
            });

            return data;
        } catch (error) {
            console.error('[tradingApi.getLatestPrediction] Error fetching prediction:', error);
            throw error;
        }
    }

    /** GET /api/v1/ml/predictions/{symbol} */
    async getPredictions(symbol: string, timeframe: string = '1h', limit: number = 50) {
        const { data } = await this.api.get(`/api/v1/ml/predictions/${this.encSym(symbol)}`, {
            params: { timeframe, limit },
        });
        return data;
    }

    // ── Explanation ───────────────────────────────────────────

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
        const { data } = await this.api.get(`/api/v1/explain/latest/${this.encSym(symbol)}`, {
            params: { timeframe },
        });
        return data;
    }

    // ── Risk Management ───────────────────────────────────────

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
        const { data } = await this.api.get(`/api/v1/risk/assessment/${this.encSym(symbol)}`, {
            params: { timeframe },
        });
        return data;
    }

    // ── Alerts ────────────────────────────────────────────────

    /** GET /api/v1/risk/alerts */
    async getAlerts(limit: number = 20) {
        const { data } = await this.api.get('/api/v1/risk/alerts', {
            params: { limit },
        });
        return data;
    }

    /** PATCH /api/v1/risk/alerts/{alert_id}/acknowledge */
    async acknowledgeAlert(alertId: string) {
        const { data } = await this.api.patch(`/api/v1/risk/alerts/${alertId}/acknowledge`);
        return data;
    }

    // ── Backtesting ───────────────────────────────────────────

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
            console.log('[tradingApi.deleteBacktest] Deleting:', backtestId);
            console.log('[tradingApi.deleteBacktest] Base URL:', TRADING_API_BASE);
            const url = `/api/v1/backtest/results/${backtestId}`;
            console.log('[tradingApi.deleteBacktest] Full URL:', TRADING_API_BASE + url);
            
            const { data } = await this.api.delete(url);
            console.log('[tradingApi.deleteBacktest] Success:', data);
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
            console.log('[tradingApi.deleteBacktestHistory] Clearing all backtests');
            console.log('[tradingApi.deleteBacktestHistory] Base URL:', TRADING_API_BASE);
            const url = '/api/v1/backtest/results';
            console.log('[tradingApi.deleteBacktestHistory] Full URL:', TRADING_API_BASE + url);
            
            const { data } = await this.api.delete(url);
            console.log('[tradingApi.deleteBacktestHistory] Success:', data);
            return data;
        } catch (error: any) {
            console.error('[tradingApi.deleteBacktestHistory] Error details:', {
                status: error?.response?.status,
                message: error.message,
            });
            throw error;
        }
    }

    /** POST /api/v1/data/refresh - Refresh market data */
    async refreshMarketData(symbol: string = 'HBAR/USDT', timeframe: string = '1h') {
        try {
            // Try the refresh endpoint first
            const { data } = await this.api.post('/api/v1/data/refresh', {}, {
                params: { symbol, timeframe, limit: 100 }
            });
            return data;
        } catch (error: any) {
            // If refresh endpoint doesn't exist, fallback to collect/market
            if (error?.response?.status === 404) {
                console.warn('Refresh endpoint not available, using collect/market...');
                const { data } = await this.api.post('/api/v1/data/collect/market', {}, {
                    params: { symbol, timeframe, limit: 100 }
                });
                return data;
            }
            throw error;
        }
    }

    // ── Chat & Sandbox ────────────────────────────────────────

    /** POST /api/v1/chat/message */
    async sendMessage(
        message: string,
        history: Array<{ role: string; content: string }> | null = [],
        userId: string = 'default',
        sessionId?: string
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
    ) {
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
                'X-API-URL': TRADING_API_BASE,
                ...(token ? {
                    Authorization: `Bearer ${token}`,
                    'X-Auth-Token': token,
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
                try {
                    const event = JSON.parse(trimmed);
                    handlers.onEvent?.(event);
                } catch {
                    // Ignore malformed chunks to keep stream resilient.
                }
            }
        }

        const tail = buffer.trim();
        if (tail) {
            try {
                handlers.onEvent?.(JSON.parse(tail));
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

    async getChatSession(sessionId: string, userId: string = 'default') {
        const params: any = {};
        if (this.shouldSendUserId(userId)) params.user_id = userId;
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

    /** POST /api/v1/sandbox/reset */
    async resetSandbox(userId: string = 'default') {
        const payload: any = {};
        if (this.shouldSendUserId(userId)) payload.user_id = userId;
        const { data } = await this.api.post('/api/v1/sandbox/reset', payload);
        return data;
    }

    /** GET /api/v1/sandbox/portfolio */
    async getSandboxPortfolio(userId: string = 'default') {
        const params: any = {};
        if (this.shouldSendUserId(userId)) params.user_id = userId;
        const { data } = await this.api.get('/api/v1/sandbox/portfolio', {
            params,
        });
        return data;
    }

    // ── Health ────────────────────────────────────────────────

    async healthCheck() {
        try {
            const { data } = await this.api.get('/');
            return data;
        } catch {
            return null;
        }
    }
}

export const tradingApi = new TradingApiService();
