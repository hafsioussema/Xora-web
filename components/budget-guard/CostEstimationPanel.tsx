'use client';

import { useState, useCallback } from 'react';
import type {
  CostEstimation,
  BudgetValidation,
  AdaptiveSuggestion,
  ExecutionMode,
  BudgetRiskLevel,
} from '@/types/budget-guard';
import { estimateCost, validateBudget } from '@/lib/api/budget-guard';

interface Props {
  estimation: CostEstimation | null;
  onEstimate: (prompt: string) => void;
  onBudgetChange: (budget: number, mode: ExecutionMode) => void;
  isEstimating: boolean;
}

const RISK_COLORS: Record<BudgetRiskLevel, string> = {
  low: 'text-emerald-400',
  medium: 'text-amber-400',
  high: 'text-red-400',
};

const RISK_BG: Record<BudgetRiskLevel, string> = {
  low: 'bg-emerald-500/20 border-emerald-500/30',
  medium: 'bg-amber-500/20 border-amber-500/30',
  high: 'bg-red-500/20 border-red-500/30',
};

const COMPLEXITY_BADGE: Record<string, string> = {
  simple: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  medium: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  complex: 'bg-red-500/20 text-red-300 border-red-500/30',
};

export default function CostEstimationPanel({
  estimation,
  onEstimate,
  onBudgetChange,
  isEstimating,
}: Props) {
  const [budget, setBudget] = useState(50);
  const [executionMode, setExecutionMode] = useState<ExecutionMode>('safe');
  const [validation, setValidation] = useState<BudgetValidation | null>(null);
  const [adaptiveSuggestion, setAdaptiveSuggestion] = useState<AdaptiveSuggestion | null>(null);

  // When estimation is loaded, set budget to suggested value
  const handleEstimationReady = useCallback(
    (est: CostEstimation) => {
      setBudget(est.suggestedBudget);
      onBudgetChange(est.suggestedBudget, executionMode);
    },
    [executionMode, onBudgetChange],
  );

  // Budget slider change → local validate
  const handleBudgetChange = useCallback(
    (newBudget: number) => {
      setBudget(newBudget);
      onBudgetChange(newBudget, executionMode);

      if (estimation) {
        // Quick local risk assessment
        const midpoint = (estimation.estimatedMin + estimation.estimatedMax) / 2;
        const ratio = newBudget / midpoint;
        let riskLevel: BudgetRiskLevel = 'low';
        if (ratio < 0.9) riskLevel = 'high';
        else if (ratio < 1.3) riskLevel = 'medium';

        let successRate = 98;
        if (newBudget < estimation.estimatedMin) successRate = 30;
        else if (newBudget < estimation.suggestedBudget) successRate = 60;
        else if (newBudget < estimation.estimatedMax) successRate = 80;

        setValidation({
          valid: newBudget >= estimation.estimatedMin * 0.7,
          riskLevel,
          estimatedSuccessRate: successRate,
          interval: {
            allowedMin: Math.max(5, estimation.estimatedMin - 5),
            allowedMax: estimation.estimatedMax + 15,
          },
          warnings: newBudget < estimation.estimatedMin
            ? ['Budget is below the estimated minimum. Generation may be simplified.']
            : [],
        });
      }
    },
    [estimation, executionMode, onBudgetChange],
  );

  const handleModeToggle = useCallback(() => {
    const newMode: ExecutionMode = executionMode === 'safe' ? 'unlimited' : 'safe';
    setExecutionMode(newMode);
    onBudgetChange(budget, newMode);
  }, [executionMode, budget, onBudgetChange]);

  const sliderMin = estimation ? Math.max(5, estimation.estimatedMin - 10) : 5;
  const sliderMax = estimation ? estimation.estimatedMax + 40 : 150;

  return (
    <div className="space-y-6">
      {/* Estimation Results */}
      {estimation && (
        <div className="bg-[#0d1117] border border-[#1e2a3a] rounded-xl p-5 space-y-4">
          {/* Header row */}
          <div className="flex items-center justify-between">
            <h3 className="text-white font-semibold text-lg">Cost Estimation</h3>
            <span
              className={`px-3 py-1 rounded-full text-xs font-medium border ${COMPLEXITY_BADGE[estimation.complexity]}`}
            >
              {estimation.complexity.toUpperCase()}
            </span>
          </div>

          {/* Cost range */}
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">
              {estimation.estimatedMin}–{estimation.estimatedMax}
            </span>
            <span className="text-gray-400 text-sm">coins</span>
          </div>

          {/* Confidence bar */}
          <div>
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span>Confidence</span>
              <span>{estimation.confidencePercent}%</span>
            </div>
            <div className="h-2 bg-[#1a2332] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-full transition-all duration-500"
                style={{ width: `${estimation.confidencePercent}%` }}
              />
            </div>
          </div>

          {/* Detected Features */}
          <div>
            <h4 className="text-sm font-medium text-gray-300 mb-2">Detected Features</h4>
            <div className="flex flex-wrap gap-2">
              {estimation.featureScores
                .filter(f => f.detected)
                .map(f => (
                  <span
                    key={f.feature}
                    className="px-2 py-1 bg-[#1a2332] border border-[#2a3a4a] rounded-md text-xs text-gray-300"
                  >
                    {f.label}
                    <span className="text-cyan-400 ml-1">+{f.score}</span>
                  </span>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Budget Slider */}
      {estimation && (
        <div className="bg-[#0d1117] border border-[#1e2a3a] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-white font-semibold">Budget Control</h3>
            {/* Execution mode toggle */}
            <button
              onClick={handleModeToggle}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                executionMode === 'safe'
                  ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
                  : 'bg-purple-500/20 border-purple-500/30 text-purple-300'
              }`}
            >
              {executionMode === 'safe' ? '🛡️ Safe Mode' : '♾️ Unlimited'}
            </button>
          </div>

          {/* Slider */}
          <div className="relative">
            <input
              type="range"
              min={sliderMin}
              max={sliderMax}
              value={budget}
              onChange={(e) => handleBudgetChange(parseInt(e.target.value))}
              className="w-full h-2 bg-[#1a2332] rounded-lg appearance-none cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none
                [&::-webkit-slider-thumb]:w-5
                [&::-webkit-slider-thumb]:h-5
                [&::-webkit-slider-thumb]:rounded-full
                [&::-webkit-slider-thumb]:bg-cyan-500
                [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(6,182,212,0.5)]
                [&::-webkit-slider-thumb]:cursor-pointer"
              disabled={executionMode === 'unlimited'}
            />
            {/* Range markers */}
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>{sliderMin}</span>
              <span className="text-cyan-400">{budget} coins</span>
              <span>{sliderMax}</span>
            </div>
          </div>

          {/* Risk & Success */}
          {validation && (
            <div className="grid grid-cols-2 gap-3">
              <div className={`p-3 rounded-lg border ${RISK_BG[validation.riskLevel]}`}>
                <div className="text-xs text-gray-400 mb-1">Risk Level</div>
                <div className={`text-lg font-bold ${RISK_COLORS[validation.riskLevel]}`}>
                  {validation.riskLevel.toUpperCase()}
                </div>
              </div>
              <div className="p-3 rounded-lg border bg-blue-500/10 border-blue-500/20">
                <div className="text-xs text-gray-400 mb-1">Success Rate</div>
                <div className="text-lg font-bold text-blue-400">
                  {validation.estimatedSuccessRate}%
                </div>
              </div>
            </div>
          )}

          {/* Warnings */}
          {validation?.warnings.map((w, i) => (
            <div
              key={i}
              className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-sm text-amber-300"
            >
              <span className="shrink-0">⚠️</span>
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
