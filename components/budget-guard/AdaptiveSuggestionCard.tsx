'use client';

import type { AdaptiveSuggestion } from '@/types/budget-guard';

interface Props {
  suggestion: AdaptiveSuggestion;
  onAccept: () => void;
  onReject: () => void;
}

export default function AdaptiveSuggestionCard({ suggestion, onAccept, onReject }: Props) {
  return (
    <div className="bg-[#0d1117] border border-amber-500/30 rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-2">
        <span className="text-xl">💡</span>
        <h3 className="text-white font-semibold text-lg">Adaptive Suggestion</h3>
      </div>

      <p className="text-sm text-gray-300">
        Your budget is too low for the full contract. We can generate a{' '}
        <strong className="text-amber-300">{suggestion.suggestedComplexity}</strong> version instead
        (originally <span className="text-gray-400">{suggestion.originalComplexity}</span>).
      </p>

      {/* Removed features */}
      {suggestion.removedFeatures.length > 0 && (
        <div>
          <h4 className="text-xs text-red-400 font-medium mb-1">Features Removed</h4>
          <div className="flex flex-wrap gap-1">
            {suggestion.removedFeatures.map((f, i) => (
              <span
                key={i}
                className="px-2 py-0.5 bg-red-500/10 border border-red-500/20 rounded text-xs text-red-300 line-through"
              >
                {f}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Kept features */}
      {suggestion.keptFeatures.length > 0 && (
        <div>
          <h4 className="text-xs text-emerald-400 font-medium mb-1">Features Kept</h4>
          <div className="flex flex-wrap gap-1">
            {suggestion.keptFeatures.map((f, i) => (
              <span
                key={i}
                className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded text-xs text-emerald-300"
              >
                {f}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* New cost */}
      <div className="p-3 bg-[#1a2332] rounded-lg">
        <div className="text-xs text-gray-400 mb-1">New Estimated Cost</div>
        <div className="text-lg font-bold text-cyan-400">
          {suggestion.newEstimatedCost.estimatedMin}–{suggestion.newEstimatedCost.estimatedMax} coins
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={onAccept}
          className="flex-1 py-2 px-4 bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-sm font-medium rounded-lg hover:opacity-90 transition-opacity"
        >
          Accept Simplified Version
        </button>
        <button
          onClick={onReject}
          className="flex-1 py-2 px-4 bg-[#1a2332] border border-[#2a3a4a] text-gray-300 text-sm font-medium rounded-lg hover:bg-[#1e2a3a] transition-colors"
        >
          Increase Budget Instead
        </button>
      </div>
    </div>
  );
}
