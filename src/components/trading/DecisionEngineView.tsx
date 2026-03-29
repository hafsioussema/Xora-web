'use client';

import { useDecisionEngineController } from './hooks/useDecisionEngineController';
import SignalQualityReportCard from './SignalQualityReportCard';
import DecisionExplainabilityCard from './DecisionExplainabilityCard';
import DecisionSignalCard from './DecisionSignalCard';
import AlertsCard from './AlertsCard';
import WhatWorkedCard from './WhatWorkedCard';
import CalibrationCard from './CalibrationCard';
import styles from './trading.module.css';

interface DecisionEngineViewProps {
    symbol: string;
    timeframe: string;
    currentPrice: number;
}

export default function DecisionEngineView({ symbol, timeframe, currentPrice }: DecisionEngineViewProps) {
    const {
        recommendation,
        loading,
        error,
        runDecision,
        submitOutcome,
        executeInSandbox,
        triggerManualOutcomesCheck,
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
        portfolioValue,
        liveConnectionActive,
    } = useDecisionEngineController(symbol, timeframe, currentPrice);

    return (
        <div style={{ display: 'grid', gap: 16, position: 'relative' }}>

            <div id="tour-decision-signal">
                <DecisionSignalCard
                    recommendation={recommendation}
                    loading={loading}
                    error={error}
                    portfolioValue={portfolioValue}
                    onGenerate={runDecision}
                    onMarkOutcome={submitOutcome}
                    onCheckOutcomes={triggerManualOutcomesCheck}
                    onExecuteSandbox={executeInSandbox}
                />
            </div>

            <div id="tour-decision-explain">
                <DecisionExplainabilityCard
                    data={explainability}
                    loading={explainabilityLoading}
                    error={explainabilityError}
                />
            </div>

            <div id="tour-decision-alerts">
                <AlertsCard
                    preferences={confidencePrefs}
                    alerts={confidenceAlerts}
                    deliveryLogs={confidenceDeliveryLog}
                    loading={confidenceAlertsLoading}
                    error={confidenceAlertsError}
                    onSavePreferences={handleSaveConfidencePreferences}
                />
            </div>

            <SignalQualityReportCard
                report={signalQualityReport}
                loading={signalQualityLoading}
                error={signalQualityError}
            />

            <WhatWorkedCard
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

            <div id="tour-decision-calibration">
                <CalibrationCard
                    loading={calibrationLoading}
                    error={calibrationError}
                    calibration={calibration}
                    drift={drift}
                    onRefresh={refreshCalibration}
                />
            </div>
        </div>
    );
}
