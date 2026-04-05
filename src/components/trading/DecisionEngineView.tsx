'use client';

import { useState } from 'react';
import { useDecisionEngineController } from './hooks/useDecisionEngineController';
import SignalQualityReportCard from './SignalQualityReportCard';
import DecisionExplainabilityCard from './DecisionExplainabilityCard';
import DecisionSignalCard from './DecisionSignalCard';
import WhatWorkedCard from './WhatWorkedCard';
import CalibrationCard from './CalibrationCard';
import styles from './trading.module.css';
import type { LearningMode } from '@/store/useTradingStore';

interface DecisionEngineViewProps {
    symbol: string;
    timeframe: string;
    currentPrice: number;
    learningMode: LearningMode;
}

export default function DecisionEngineView({ symbol, timeframe, currentPrice, learningMode }: DecisionEngineViewProps) {
    const [activeDetailTab, setActiveDetailTab] = useState<'explainability' | 'quality' | 'performance' | 'calibration'>('explainability');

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

    const beginnerMode = learningMode === 'beginner';

    return (
        <div style={{ display: 'grid', gap: 16, position: 'relative' }}>
            {/* Top: Main Decision Signal */}
            <div id="tour-decision-signal">
                <DecisionSignalCard
                    recommendation={recommendation}
                    historicalWinRate={signalQualityReport ? signalQualityReport.win_rate_closed * 100 : null}
                    loading={loading}
                    error={error}
                    portfolioValue={portfolioValue}
                    onGenerate={runDecision}
                    onMarkOutcome={submitOutcome}
                    onCheckOutcomes={triggerManualOutcomesCheck}
                    onExecuteSandbox={executeInSandbox}
                />
            </div>

            {/* Bottom: Tabbed Detail Panels (Pro Mode) */}
            {!beginnerMode && (
                <div>
                    {/* Tab Navigation */}
                    <div style={{
                        display: 'flex',
                        gap: 8,
                        borderBottom: '1px solid rgba(255,255,255,0.08)',
                        paddingBottom: 12,
                        marginBottom: 16,
                        overflow: 'auto'
                    }}>
                        {[
                            { key: 'explainability', label: 'Why This Signal' },
                            { key: 'quality', label: 'Signal Quality' },
                            { key: 'performance', label: 'What\'s Working' },
                            { key: 'calibration', label: 'Model Health' }
                        ].map((tab) => (
                            <button
                                key={tab.key}
                                onClick={() => setActiveDetailTab(tab.key as any)}
                                style={{
                                    padding: '6px 14px',
                                    fontSize: '0.82rem',
                                    fontWeight: activeDetailTab === tab.key ? 600 : 500,
                                    color: activeDetailTab === tab.key ? '#93c5fd' : '#9ca3af',
                                    border: 'none',
                                    background: activeDetailTab === tab.key ? 'rgba(147, 197, 253, 0.08)' : 'transparent',
                                    borderRadius: '4px',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s ease',
                                    borderBottom: activeDetailTab === tab.key ? '2px solid #93c5fd' : '2px solid transparent'
                                }}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Tab Content */}
                    <div id="tour-decision-explain">
                        {activeDetailTab === 'explainability' && (
                            <DecisionExplainabilityCard
                                data={explainability}
                                loading={explainabilityLoading}
                                error={explainabilityError}
                            />
                        )}

                        {activeDetailTab === 'quality' && (
                            <SignalQualityReportCard
                                report={signalQualityReport}
                                loading={signalQualityLoading}
                                error={signalQualityError}
                            />
                        )}

                        {activeDetailTab === 'performance' && (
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
                        )}

                        {activeDetailTab === 'calibration' && (
                            <div id="tour-decision-calibration">
                                <CalibrationCard
                                    loading={calibrationLoading}
                                    error={calibrationError}
                                    calibration={calibration}
                                    drift={drift}
                                    onRefresh={refreshCalibration}
                                />
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
