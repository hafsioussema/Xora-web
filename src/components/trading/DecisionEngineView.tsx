'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
    type AdaptiveDecisionWeights,
    type ConfidenceCalibrationResponse,
    type ConfidenceDriftResponse,
    tradingApi,
    type ConfidenceAlertItem,
    type ConfidenceAlertPreferences,
    type DecisionExplainabilityStandard,
    type SignalQualityReportResponse,
    type WhatWorkedFailedResponse,
} from '@/services/tradingApi';
import SignalQualityReportCard from './SignalQualityReportCard';
import DecisionExplainabilityCard from './DecisionExplainabilityCard';
import ConfidenceAlertsCard from './ConfidenceAlertsCard';
import DecisionSignalCard, { type DecisionSignalCardData } from './DecisionSignalCard';
import DecisionWhatWorkedFailedCard from './DecisionWhatWorkedFailedCard';
import DecisionConfidenceCalibrationCard from './DecisionConfidenceCalibrationCard';
import styles from './trading.module.css';

interface DecisionEngineViewProps {
    symbol: string;
    timeframe: string;
    currentPrice: number;
}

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

export default function DecisionEngineView({ symbol, timeframe, currentPrice }: DecisionEngineViewProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [recommendation, setRecommendation] = useState<DecisionSignalCardData | null>(null);
    const [decisionHistoryCursor, setDecisionHistoryCursor] = useState<string | null>(null);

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

    const loadLivePortfolioContext = async () => {
        const account = await tradingApi.getSandboxAccount();
        const totalValue = Number(account?.total_value ?? account?.usdt_balance ?? 0);
        const portfolioValue = Number.isFinite(totalValue) && totalValue > 0 ? totalValue : 10000;

        const baseAsset = (symbol || '').split('/')[0]?.toUpperCase();
        const positions = account?.positions && typeof account.positions === 'object' ? account.positions : {};
        const position = baseAsset ? positions[baseAsset] : null;
        const positionValue = Number(position?.current_value ?? 0);
        const currentExposurePct =
            portfolioValue > 0 && Number.isFinite(positionValue) && positionValue > 0
                ? Math.max(0, Math.min(100, (positionValue / portfolioValue) * 100))
                : 0;

        return {
            portfolioValue,
            currentExposurePct,
        };
    };

    const runDecision = async () => {
        setLoading(true);
        setError('');
        try {
            const { portfolioValue, currentExposurePct } = await loadLivePortfolioContext();
            const data = await tradingApi.recommendDecision({
                symbol,
                timeframe,
                portfolio_value: portfolioValue,
                current_exposure_pct: currentExposurePct,
                peak_portfolio_value: portfolioValue,
                current_portfolio_value: portfolioValue,
            });
            const rec = data?.recommendation as DecisionSignalCardData;
            setRecommendation(rec || null);

            if (rec?.signal_id) {
                const explainData = await tradingApi.getDecisionExplainability(rec.signal_id);
                setExplainability(explainData.explainability || null);
            }
        } catch (err) {
            console.error('Decision recommendation failed:', err);
            setError('Decision engine unavailable for now.');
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

        const sizeFraction = Math.max(0, recommendation.position_size_pct) / 100;
        let notionalBase = 0;
        try {
            const account = await tradingApi.getSandboxAccount();
            const portfolioTotal = Number(account?.total_value ?? account?.usdt_balance ?? 0);
            notionalBase = Number.isFinite(portfolioTotal) && portfolioTotal > 0 ? portfolioTotal : 0;
        } catch (err) {
            console.warn('Sandbox account unavailable for position sizing, falling back to minimum notional.', err);
        }

        const notional = Math.max(notionalBase * sizeFraction, 0);
        const quantity = currentPrice > 0 ? Number((notional / currentPrice).toFixed(6)) : 0;
        if (quantity <= 0 || !Number.isFinite(quantity)) {
            setError('Unable to compute executable quantity from current portfolio and price.');
            return;
        }

        try {
            await tradingApi.placeSandboxOrder({
                symbol: recommendation.symbol,
                side: recommendation.action,
                quantity,
                currentPrice,
                signalId: recommendation.signal_id,
            });
        } catch (err) {
            console.error('Sandbox execution failed:', err);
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

        try {
            const deliveryLogPromise = tradingApi.getConfidenceAlertDeliveryLog(100).catch((err) => {
                console.warn('Confidence alert delivery log unavailable:', err);
                return { status: 'ok', count: 0, items: [] };
            });

            const [quality, prefs, alerts, deliveryLog, historyData, workedFailed, weights, calibrationData, driftData] = await Promise.all([
                tradingApi.getSignalQualityReport({ symbol, timeframe }),
                tradingApi.getConfidenceAlertPreferences(),
                tradingApi.getConfidenceAlerts(20),
                deliveryLogPromise,
                tradingApi.getDecisionHistory({ limit: 20, symbol, timeframe }),
                tradingApi.getWhatWorkedFailed({ days: periodDays, symbol, timeframe, limit: 15 }),
                tradingApi.getAdaptiveWeights({ symbol, timeframe }),
                tradingApi.getConfidenceCalibration({ days: periodDays, bins: 10, symbol, timeframe }),
                tradingApi.getConfidenceDrift({ days: Math.max(30, periodDays * 2), bins: 10, symbol, timeframe }),
            ]);

            setSignalQualityReport(quality.report);
            setConfidencePrefs(prefs.preferences);
            setConfidenceAlerts(Array.isArray(alerts.items) ? alerts.items : []);
            setConfidenceDeliveryLog(Array.isArray(deliveryLog.items) ? deliveryLog.items : []);
            setWorkedFailedDashboard(workedFailed || null);
            setAdaptiveWeights(weights?.weights || null);
            setCalibration(calibrationData || null);
            setDrift(driftData || null);
            setDecisionHistoryCursor(historyData?.next_cursor || null);

            if (!recommendation) {
                const latest = Array.isArray(historyData?.items) ? historyData.items[0] : null;
                const latestRec = latest?.recommendation as DecisionSignalCardData | undefined;
                if (latestRec?.signal_id) {
                    setRecommendation(latestRec);
                    const explainData = await tradingApi.getDecisionExplainability(latestRec.signal_id);
                    setExplainability(explainData.explainability || null);
                }
            }
        } catch (err) {
            console.error('Decision engine panels failed:', err);
            setSignalQualityError('Signal quality report unavailable for now.');
            setConfidenceAlertsError('Confidence alerts unavailable for now.');
            setWorkedFailedError('What worked / failed dashboard unavailable for now.');
            setCalibrationError('Confidence calibration/drift unavailable for now.');
            if (!recommendation) {
                setExplainabilityError('Explainability not available yet.');
            }
        } finally {
            setSignalQualityLoading(false);
            setConfidenceAlertsLoading(false);
            setWorkedFailedLoading(false);
            setCalibrationLoading(false);
        }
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
        if (typeof window === 'undefined') return;
        const token = localStorage.getItem('access_token') || sessionStorage.getItem('access_token') || '';
        const wsUrl = resolveDecisionEventsWsUrl(token);
        if (!wsUrl) return;

        const ws = new WebSocket(wsUrl);
        let heartbeatInterval: ReturnType<typeof setInterval> | null = null;

        ws.onopen = () => {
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
            // Keep this silent; panel data can still refresh via REST.
        };

        return () => {
            if (heartbeatInterval) {
                clearInterval(heartbeatInterval);
            }
            if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ action: 'stop' }));
            }
            ws.close();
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

    return (
        <div style={{ display: 'grid', gap: 16 }}>
            <DecisionSignalCard
                recommendation={recommendation}
                loading={loading}
                error={error}
                onGenerate={runDecision}
                onMarkOutcome={submitOutcome}
                onExecuteSandbox={executeInSandbox}
            />

            <DecisionExplainabilityCard
                data={explainability}
                loading={explainabilityLoading}
                error={explainabilityError}
            />

            <ConfidenceAlertsCard
                preferences={confidencePrefs}
                alerts={confidenceAlerts}
                deliveryLogs={confidenceDeliveryLog}
                loading={confidenceAlertsLoading}
                error={confidenceAlertsError}
                onSavePreferences={handleSaveConfidencePreferences}
            />

            <SignalQualityReportCard
                report={signalQualityReport}
                loading={signalQualityLoading}
                error={signalQualityError}
            />

            <DecisionWhatWorkedFailedCard
                loading={workedFailedLoading}
                error={workedFailedError}
                days={periodDays}
                onChangeDays={setPeriodDays}
                onRefresh={loadPanels}
                onRecalibrate={handleRecalibrateWeights}
                dashboard={workedFailedDashboard}
                adaptiveWeights={adaptiveWeights}
                recalibrating={recalibrating}
            />

            <DecisionConfidenceCalibrationCard
                loading={calibrationLoading}
                error={calibrationError}
                calibration={calibration}
                drift={drift}
                onRefresh={refreshCalibration}
            />
        </div>
    );
}
