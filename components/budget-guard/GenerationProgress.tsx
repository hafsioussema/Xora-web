'use client';

import type { CostTracker, BudgetStreamEvent } from '@/types/budget-guard';

interface Props {
  tracker: CostTracker | null;
  events: BudgetStreamEvent[];
}

const STEP_LABELS: Record<string, string> = {
  prompt_analysis: 'Prompt Analysis',
  code_generation: 'AI Code Generation',
  compilation: 'Solidity Compilation',
  security_check: 'Security Check',
  finalization: 'Finalization',
};

const STATUS_ICONS: Record<string, string> = {
  pending: '⏳',
  running: '⚡',
  completed: '✅',
  skipped: '⏭️',
};

export default function GenerationProgress({ tracker, events }: Props) {
  if (!tracker) return null;

  const statusColor =
    tracker.status === 'completed'
      ? 'text-emerald-400'
      : tracker.status === 'over-budget'
        ? 'text-red-400'
        : tracker.status === 'stopped'
          ? 'text-amber-400'
          : 'text-cyan-400';

  return (
    <div className="bg-[#0d1117] border border-[#1e2a3a] rounded-xl p-5 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-white font-semibold text-lg">Real-Time Tracking</h3>
        <span className={`text-sm font-medium ${statusColor}`}>
          {tracker.status.toUpperCase()}
        </span>
      </div>

      {/* Progress bar */}
      <div>
        <div className="flex justify-between text-xs text-gray-400 mb-1">
          <span>Generation Progress</span>
          <span>{tracker.percentComplete}%</span>
        </div>
        <div className="h-3 bg-[#1a2332] rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-full transition-all duration-700 ease-out"
            style={{ width: `${tracker.percentComplete}%` }}
          />
        </div>
      </div>

      {/* Budget bar */}
      <div>
        <div className="flex justify-between text-xs text-gray-400 mb-1">
          <span>Budget Usage</span>
          <span>
            {tracker.coinsUsed} / {tracker.totalBudget === Number.MAX_SAFE_INTEGER ? '∞' : tracker.totalBudget} coins
          </span>
        </div>
        <div className="h-3 bg-[#1a2332] rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out ${
              tracker.percentBudgetUsed > 90
                ? 'bg-gradient-to-r from-red-500 to-red-600'
                : tracker.percentBudgetUsed > 70
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                  : 'bg-gradient-to-r from-emerald-500 to-cyan-500'
            }`}
            style={{
              width: `${Math.min(100, tracker.totalBudget === Number.MAX_SAFE_INTEGER ? 0 : tracker.percentBudgetUsed)}%`,
            }}
          />
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-[#1a2332] rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-cyan-400">{tracker.coinsUsed}</div>
          <div className="text-xs text-gray-400">Used</div>
        </div>
        <div className="bg-[#1a2332] rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-emerald-400">
            {tracker.totalBudget === Number.MAX_SAFE_INTEGER ? '∞' : tracker.coinsRemaining}
          </div>
          <div className="text-xs text-gray-400">Remaining</div>
        </div>
        <div className="bg-[#1a2332] rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-blue-400">{tracker.percentComplete}%</div>
          <div className="text-xs text-gray-400">Complete</div>
        </div>
      </div>

      {/* Steps */}
      <div className="space-y-2">
        <h4 className="text-sm font-medium text-gray-300">Generation Steps</h4>
        {tracker.steps.map((step) => {
          const label =
            STEP_LABELS[step.name] || step.name.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
          return (
            <div
              key={step.name}
              className={`flex items-center justify-between p-2 rounded-lg border transition-colors ${
                step.status === 'running'
                  ? 'bg-cyan-500/10 border-cyan-500/20'
                  : step.status === 'completed'
                    ? 'bg-emerald-500/5 border-emerald-500/10'
                    : step.status === 'skipped'
                      ? 'bg-gray-500/5 border-gray-500/10 opacity-50'
                      : 'bg-[#1a2332] border-[#2a3a4a]'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-sm">{STATUS_ICONS[step.status]}</span>
                <span
                  className={`text-sm ${
                    step.status === 'running' ? 'text-cyan-300' : 'text-gray-300'
                  }`}
                >
                  {label}
                </span>
              </div>
              {step.coinCost > 0 && (
                <span className="text-xs text-gray-400">{step.coinCost} coins</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Live Event Feed */}
      {events.length > 0 && (
        <div className="space-y-1">
          <h4 className="text-sm font-medium text-gray-300">Activity Log</h4>
          <div className="max-h-36 overflow-y-auto space-y-1 scrollbar-thin scrollbar-thumb-gray-700">
            {events
              .slice()
              .reverse()
              .slice(0, 15)
              .map((evt, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 text-xs py-1 border-b border-[#1a2332]"
                >
                  <span className="text-gray-500 shrink-0 w-16">
                    {new Date(evt.timestamp).toLocaleTimeString()}
                  </span>
                  <span
                    className={`shrink-0 w-2 h-2 rounded-full mt-1 ${
                      evt.type === 'error'
                        ? 'bg-red-500'
                        : evt.type === 'budget-warning'
                          ? 'bg-amber-500'
                          : evt.type === 'complete'
                            ? 'bg-emerald-500'
                            : 'bg-cyan-500'
                    }`}
                  />
                  <span className="text-gray-300">{evt.message}</span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
