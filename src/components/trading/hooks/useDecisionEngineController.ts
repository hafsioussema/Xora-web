import { useEffect, useState } from 'react';
import {
    type AdaptiveDecisionWeights,
    type ConfidenceAlertItem,
    type ConfidenceAlertPreferences,
    type ConfidenceCalibrationResponse,
    type ConfidenceDriftResponse,
    type DecisionExplainabilityStandard,
    type SignalQualityReportResponse,
    tradingApi,
    type WhatWorkedFailedResponse,
} from '@/services/tradingApi';
import type { DecisionSignalCardData } from '../DecisionSignalCard';

function resolveDecisionEventsWsUrl(token: string): string | null {
    if (typeof window === 'undefined') return null;

    const configured = process.env.NEXT_PUBLIC_TRADING_API_URL;
    const httpBase = configured || `${window.location.protocol}//${window.location.hostname}:8001`;

    let parsed: URL;
    try {
        parsed = new URL(httpBase);
    } catch {
        return null;
    }

    const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    parsed.protocol = wsProtocol;
    parsed.pathname = '/api/v1/stream/ws/decisions';
    parsed.search = token ? `token=${encodeURIComponent(token)}` : '';
    return parsed.toString();
}

export function useDecisionEngineController(symbol: string, timeframe: string, currentPrice: number) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [recommendation, setRecommendation] = useState<DecisionSignalCardData | null>(null);
    const [decisionHistoryCursor, setDecisionHistoryCursor] = useState<string | null>(null);
    const [portfolioValue, setPortfolioValue] = useState<number>(0);
    const [portfolioExposurePct, setPortfolioExposurePct] = useState<number>(0);
    const [liveConnectionActive, setLiveConnectionActive] = useState(false);

    const [signalQualityReport, setSignalQualityReport] = useState<SignalQualityReportResponse['report'] | null>(null);
    const [signalQualityLoading, setSignalQualityLoading] = useState(false);
    const [signalQualityError, setSignalQualityError] = useState('');

    const [explainability, setExplainability] = useState<DecisionExplainabilityStandard | null>(null);
    const [explainabilityLoading, setExplainabilityLoading] = useState(false);
    const [explainabilityError, setExplainabilityError] = useState('');

    const [confidenceAlerts, setConfidenceAlerts] = useState<ConfidenceAlertItem[]>([]);
    const [confidenceDeliveryLog, setConfidenceDeliveryLog] = useState<Array<{
        alert_id: string;
        decision_id: string;
        channel: string;
        status: string;
        reason: string;
        created_at: string;
    }>>([]);
    const [confidencePrefs, setConfidencePrefs] = useState<ConfidenceAlertPreferences | null>(null);
    const [confidenceAlertsLoading, setConfidenceAlertsLoading] = useState(false);
    const [confidenceAlertsError, setConfidenceAlertsError] = useState('');

    const [periodDays, setPeriodDays] = useState(30);
    const [workedFailedDashboard, setWorkedFailedDashboard] = useState<WhatWorkedFailedResponse | null>(null);
    const [adaptiveWeights, setAdaptiveWeights] = useState<AdaptiveDecisionWeights | null>(null);
    const [workedFailedLoading, setWorkedFailedLoading] = useState(false);
    const [workedFailedError, setWorkedFailedError] = useState('');
    const [recalibrating, setRecalibrating] = useState(false);

    const [calibration, setCalibration] = useState<ConfidenceCalibrationResponse | null>(null);
    const [drift, setDrift] = useState<ConfidenceDriftResponse | null>(null);
    const [calibrationLoading, setCalibrationLoading] = useState(false);
    const [calibrationError, setCalibrationError] = useState('');

    const isUnauthorizedError = (err: unknown): boolean => {
        const status = (err as { response?: { status?: number } })?.response?.status;
        return status === 401;
    };

    const runDecision = async () => {
        setLoading(true);
        setError('');
        try {
            let nextPortfolioValue = portfolioValue;
            let nextExposure = portfolioExposurePct;
            try {
                const account = await tradingApi.getSandboxAccount();
                const total = Number(account?.total_value ?? account?.usdt_balance ?? 0);
                const cash = Number(account?.usdt_balance ?? 0);
                if (Number.isFinite(total) && total > 0) {
                    nextPortfolioValue = total;
                    const used = Math.max(0, total - Math.max(0, cash));
                    nextExposure = Math.max(0, Math.min(100, (used / total) * 100));
                    setPortfolioValue(nextPortfolioValue);
                    setPortfolioExposurePct(nextExposure);
                }
            } catch (accountErr) {
                console.warn('Sandbox account unavailable while generating recommendation, using existing context.', accountErr);
            }

            const data = await tradingApi.recommendDecision({
                symbol,
                timeframe,
                portfolio_value: nextPortfolioValue > 0 ? nextPortfolioValue : undefined,
                peak_portfolio_value: nextPortfolioValue > 0 ? nextPortfolioValue : undefined,
                current_portfolio_value: nextPortfolioValue > 0 ? nextPortfolioValue : undefined,
                current_exposure_pct: Number.isFinite(nextExposure) ? nextExposure : undefined,
            });
            const rec = data?.recommendation as DecisionSignalCardData;
            setRecommendation(rec || null);

            if (rec?.signal_id) {
                const explainData = await tradingApi.getDecisionExplainability(rec.signal_id);
                setExplainability(explainData.explainability || null);
            }
        } catch (err) {
            console.error('Decision recommendation failed:', err);
            if (isUnauthorizedError(err)) {
                setError('Session expired or missing login. Please sign in again.');
            } else {
                setError('Trade decision service is unavailable for now.');
            }
        } finally {
            setLoading(false);
        }
    };

    const submitOutcome = async (outcome: 'profit' | 'loss' | 'neutral') => {
        if (!recommendation?.signal_id) return;
        try {
            await tradingApi.submitDecisionOutcome(recommendation.signal_id, {
                outcome,
                user_action: 'accepted',
            });
            const quality = await tradingApi.getSignalQualityReport({ symbol, timeframe });
            setSignalQualityReport(quality.report);
        } catch (err) {
            console.error('Outcome submit failed:', err);
        }
    };

    const executeInSandbox = async () => {
        if (!recommendation || recommendation.action === 'wait') return;

        // Use signal's position size, default to 5% if missing/zero
        const rawSizePct = recommendation.position_size_pct ?? 0;
        const DEFAULT_POSITION_SIZE_PCT = 5;
        const sizePct = rawSizePct > 0 ? rawSizePct : DEFAULT_POSITION_SIZE_PCT;
        const sizeFraction = sizePct / 100;

        // Resolve a usable price: prefer live prop, fall back to sandbox account's last known price
        let effectivePrice = currentPrice;
        if (!effectivePrice || effectivePrice <= 0) {
            setError('Execute failed: no live price available. Make sure the WebSocket is connected or switch to a supported symbol.');
            return;
        }

        let notionalBase = 0;
        try {
            const account = await tradingApi.getSandboxAccount();
            const portfolioTotal = Number(account?.total_value ?? account?.usdt_balance ?? 0);
            notionalBase = Number.isFinite(portfolioTotal) && portfolioTotal > 0 ? portfolioTotal : 0;
        } catch (err) {
            console.warn('Sandbox account unavailable for position sizing, falling back to minimum notional.', err);
        }

        if (notionalBase <= 0) {
            setError('Execute failed: sandbox account has no balance. Click Reset in the Sandbox tab first.');
            return;
        }

        const notional = notionalBase * sizeFraction;
        const quantity = Number((notional / effectivePrice).toFixed(6));
        if (quantity <= 0 || !Number.isFinite(quantity)) {
            setError(`Execute failed: computed quantity is 0. Portfolio=$${notionalBase.toFixed(2)}, size=${sizePct}%, price=$${effectivePrice.toFixed(6)}`);
            return;
        }

        try {
            await tradingApi.placeSandboxOrder({
                symbol: recommendation.symbol,
                side: recommendation.action,
                quantity,
                currentPrice: effectivePrice,
                signalId: recommendation.signal_id,
            });
        } catch (err) {
            console.error('Sandbox execution failed:', err);
            setError('Sandbox order failed — check that the backend is running.');
        }
    };

    const triggerManualOutcomesCheck = async () => {
        try {
            await tradingApi.autoResolveDecisionOutcomes({ symbol, timeframe, limit: 200 });
            await loadPanels();
        } catch (err) {
            console.error('Manual outcomes auto-resolve failed:', err);
            setWorkedFailedError('Unable to check outcomes right now.');
        }
    };

    const loadPanels = async () => {
        setSignalQualityLoading(true);
        setSignalQualityError('');
        setConfidenceAlertsLoading(true);
        setConfidenceAlertsError('');
        setWorkedFailedLoading(true);
        setWorkedFailedError('');
        setCalibrationLoading(true);
        setCalibrationError('');

        const results = await Promise.allSettled([
            tradingApi.getSignalQualityReport({ symbol, timeframe }),            // 0
            tradingApi.getConfidenceAlertPreferences(),                          // 1
            tradingApi.getConfidenceAlerts(20),                                  // 2
            tradingApi.getConfidenceAlertDeliveryLog(100),                       // 3
            tradingApi.getDecisionHistory({ limit: 20, symbol, timeframe }),     // 4
            tradingApi.getWhatWorkedFailed({ days: periodDays, symbol, timeframe, limit: 15 }), // 5
            tradingApi.getAdaptiveWeights({ symbol, timeframe }),                // 6
            tradingApi.getConfidenceCalibration({ days: periodDays, bins: 10, symbol, timeframe }), // 7
            tradingApi.getConfidenceDrift({ days: Math.max(30, periodDays * 2), bins: 10, symbol, timeframe }), // 8
        ]);

        // Helper to safely extract fulfilled value
        const val = <T,>(i: number): T | null => {
            const r = results[i];
            return r.status === 'fulfilled' ? (r.value as T) : null;
        };

        const rejectedStatus = (i: number): number | null => {
            const r = results[i];
            if (r.status !== 'rejected') return null;
            return (r.reason as { response?: { status?: number } })?.response?.status ?? null;
        };

        // Signal Quality
        const quality = val<{ report: SignalQualityReportResponse['report'] }>(0);
        if (quality) setSignalQualityReport(quality.report);
        else setSignalQualityError('Signal quality report unavailable.');

        // Confidence Prefs
        const prefs = val<{ preferences: ConfidenceAlertPreferences }>(1);
        if (prefs) setConfidencePrefs(prefs.preferences);

        // Confidence Alerts
        const alerts = val<{ items: ConfidenceAlertItem[] }>(2);
        if (alerts) setConfidenceAlerts(Array.isArray(alerts.items) ? alerts.items : []);
        else setConfidenceAlertsError('Confidence alerts unavailable.');

        // Delivery Log
        const deliveryLog = val<{ items: typeof confidenceDeliveryLog }>(3);
        if (deliveryLog) setConfidenceDeliveryLog(Array.isArray(deliveryLog.items) ? deliveryLog.items : []);

        // Decision History
        const historyData = val<{ items: Array<{ recommendation: DecisionSignalCardData }>; next_cursor?: string }>(4);
        if (historyData) {
            setDecisionHistoryCursor(historyData.next_cursor || null);
            if (!recommendation) {
                const latest = Array.isArray(historyData.items) ? historyData.items[0] : null;
                const latestRec = latest?.recommendation;
                if (latestRec?.signal_id) {
                    setRecommendation(latestRec);
                    try {
                        const explainData = await tradingApi.getDecisionExplainability(latestRec.signal_id);
                        setExplainability(explainData.explainability || null);
                    } catch { /* explainability is optional */ }
                }
            }
        }

        // What Worked / Failed
        const workedFailed = val<WhatWorkedFailedResponse>(5);
        if (workedFailed) setWorkedFailedDashboard(workedFailed);
        else setWorkedFailedError('What worked / failed dashboard unavailable.');

        // Adaptive Weights
        const weights = val<{ weights: AdaptiveDecisionWeights }>(6);
        if (weights) setAdaptiveWeights(weights.weights || null);

        // Calibration
        const calibrationData = val<ConfidenceCalibrationResponse>(7);
        if (calibrationData) setCalibration(calibrationData);
        else if (rejectedStatus(7) === 401) setCalibrationError('Confidence calibration requires an active login session.');
        else setCalibrationError('Confidence calibration unavailable.');

        // Drift
        const driftData = val<ConfidenceDriftResponse>(8);
        if (driftData) setDrift(driftData);

        setSignalQualityLoading(false);
        setConfidenceAlertsLoading(false);
        setWorkedFailedLoading(false);
        setCalibrationLoading(false);
    };

    const handleSaveConfidencePreferences = async (next: ConfidenceAlertPreferences) => {
        const updated = await tradingApi.updateConfidenceAlertPreferences(next);
        setConfidencePrefs(updated.preferences);
        const deliveryLogPromise = tradingApi.getConfidenceAlertDeliveryLog(100).catch((err) => {
            console.warn('Confidence alert delivery log unavailable after preference save:', err);
            return { status: 'ok', count: 0, items: [] };
        });
        const [refreshed, deliveryLog] = await Promise.all([
            tradingApi.getConfidenceAlerts(20),
            deliveryLogPromise,
        ]);
        setConfidenceAlerts(Array.isArray(refreshed.items) ? refreshed.items : []);
        setConfidenceDeliveryLog(Array.isArray(deliveryLog.items) ? deliveryLog.items : []);
    };

    useEffect(() => {
        setDecisionHistoryCursor(null);
        loadPanels();
    }, [symbol, timeframe, periodDays]);

    useEffect(() => {
        const loadPortfolioContext = async () => {
            try {
                const account = await tradingApi.getSandboxAccount();
                const total = Number(account?.total_value ?? account?.usdt_balance ?? 0);
                const cash = Number(account?.usdt_balance ?? 0);
                if (Number.isFinite(total) && total > 0) {
                    setPortfolioValue(total);
                    const used = Math.max(0, total - Math.max(0, cash));
                    setPortfolioExposurePct(Math.max(0, Math.min(100, (used / total) * 100)));
                }
            } catch {
                setPortfolioValue(0);
                setPortfolioExposurePct(0);
            }
        };

        loadPortfolioContext();
    }, [symbol]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const token = localStorage.getItem('access_token') || sessionStorage.getItem('access_token') || '';
        const wsUrl = resolveDecisionEventsWsUrl(token);
        if (!wsUrl) return;

        const ws = new WebSocket(wsUrl);
        let heartbeatInterval: ReturnType<typeof setInterval> | null = null;

        ws.onopen = () => {
            setLiveConnectionActive(true);
            heartbeatInterval = setInterval(() => {
                if (ws.readyState === WebSocket.OPEN) {
                    ws.send(JSON.stringify({ action: 'ping' }));
                }
            }, 20000);
        };

        ws.onmessage = async (event) => {
            let parsed: any = null;
            try {
                parsed = JSON.parse(event.data);
            } catch {
                return;
            }

            if (parsed?.type !== 'decision_event' || !parsed?.event_type) {
                return;
            }

            const payload = parsed.payload || {};
            const eventSymbol = payload.symbol;
            const eventTimeframe = payload.timeframe;
            const matchesContext = (!eventSymbol || eventSymbol === symbol) && (!eventTimeframe || eventTimeframe === timeframe);
            if (!matchesContext) {
                return;
            }

            if (parsed.event_type === 'decision_recommendation' && payload.recommendation) {
                setRecommendation(payload.recommendation as DecisionSignalCardData);
                return;
            }

            if (parsed.event_type === 'decision_calibration_refresh') {
                if (payload.calibration) setCalibration(payload.calibration as ConfidenceCalibrationResponse);
                if (payload.drift) setDrift(payload.drift as ConfidenceDriftResponse);
                return;
            }

            if (parsed.event_type === 'decision_recalibration') {
                try {
                    const [weights, workedFailed] = await Promise.all([
                        tradingApi.getAdaptiveWeights({ symbol, timeframe }),
                        tradingApi.getWhatWorkedFailed({ days: periodDays, symbol, timeframe, limit: 15 }),
                    ]);
                    setAdaptiveWeights(weights.weights || null);
                    setWorkedFailedDashboard(workedFailed || null);
                } catch (err) {
                    console.warn('Realtime recalibration refresh failed:', err);
                }
                return;
            }

            if (parsed.event_type === 'decision_alerts_dispatched' || parsed.event_type === 'decision_auto_outcomes_resolved') {
                try {
                    const deliveryLogPromise = tradingApi.getConfidenceAlertDeliveryLog(100).catch(() => ({ status: 'ok', count: 0, items: [] }));
                    const [alerts, deliveryLog] = await Promise.all([
                        tradingApi.getConfidenceAlerts(20),
                        deliveryLogPromise,
                    ]);
                    setConfidenceAlerts(Array.isArray(alerts.items) ? alerts.items : []);
                    setConfidenceDeliveryLog(Array.isArray(deliveryLog.items) ? deliveryLog.items : []);
                } catch (err) {
                    console.warn('Realtime alert refresh failed:', err);
                }
            }
        };

        ws.onerror = () => {
            setLiveConnectionActive(false);
            // Keep this silent; panel data can still refresh via REST.
        };

        ws.onclose = () => {
            setLiveConnectionActive(false);
        };

        return () => {
            if (heartbeatInterval) {
                clearInterval(heartbeatInterval);
            }
            if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ action: 'stop' }));
            }
            ws.close();
            setLiveConnectionActive(false);
        };
    }, [symbol, timeframe, periodDays]);

    const handleRecalibrateWeights = async () => {
        setRecalibrating(true);
        try {
            await tradingApi.recalibrateAdaptiveWeights({ symbol, timeframe, lookbackDays: periodDays });
            const [weights, workedFailed] = await Promise.all([
                tradingApi.getAdaptiveWeights({ symbol, timeframe }),
                tradingApi.getWhatWorkedFailed({ days: periodDays, symbol, timeframe, limit: 15 }),
            ]);
            setAdaptiveWeights(weights.weights || null);
            setWorkedFailedDashboard(workedFailed || null);
        } catch (err) {
            console.error('Adaptive recalibration failed:', err);
            setWorkedFailedError('Adaptive recalibration failed for now.');
        } finally {
            setRecalibrating(false);
        }
    };

    const refreshCalibration = async () => {
        setCalibrationLoading(true);
        setCalibrationError('');
        try {
            const [calibrationData, driftData] = await Promise.all([
                tradingApi.getConfidenceCalibration({ days: periodDays, bins: 10, symbol, timeframe }),
                tradingApi.getConfidenceDrift({ days: Math.max(30, periodDays * 2), bins: 10, symbol, timeframe }),
            ]);
            setCalibration(calibrationData || null);
            setDrift(driftData || null);
        } catch (err) {
            console.error('Confidence calibration refresh failed:', err);
            setCalibrationError('Confidence calibration refresh failed for now.');
        } finally {
            setCalibrationLoading(false);
        }
    };

    return {
        recommendation,
        loading,
        error,
        runDecision,
        submitOutcome,
        executeInSandbox,
        explainability,
        explainabilityLoading,
        explainabilityError,
        confidencePrefs,
        confidenceAlerts,
        confidenceDeliveryLog,
        confidenceAlertsLoading,
        confidenceAlertsError,
        handleSaveConfidencePreferences,
        signalQualityReport,
        signalQualityLoading,
        signalQualityError,
        workedFailedLoading,
        workedFailedError,
        periodDays,
        setPeriodDays,
        loadPanels,
        handleRecalibrateWeights,
        workedFailedDashboard,
        adaptiveWeights,
        recalibrating,
        calibrationLoading,
        calibrationError,
        calibration,
        drift,
        refreshCalibration,
        decisionHistoryCursor,
        portfolioValue,
        liveConnectionActive,
        triggerManualOutcomesCheck,
    };
}
