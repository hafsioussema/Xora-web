'use client';

import type { BudgetGuardGeneration } from '@/types/budget-guard';
import { useState } from 'react';

interface Props {
  generation: BudgetGuardGeneration;
  totalCoinsUsed: number;
}

export default function ContractResultPanel({ generation, totalCoinsUsed }: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(generation.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-[#0d1117] border border-[#1e2a3a] rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h3 className="text-white font-semibold text-lg">{generation.contractName}</h3>
          {generation.compilation.success ? (
            <span className="px-2 py-0.5 bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs rounded-full">
              ✅ Compiled
            </span>
          ) : (
            <span className="px-2 py-0.5 bg-red-500/20 border border-red-500/30 text-red-300 text-xs rounded-full">
              ❌ Errors
            </span>
          )}
        </div>
        <div className="text-xs text-gray-400">
          {generation.iterations} iteration{generation.iterations !== 1 ? 's' : ''} ·{' '}
          {(generation.generationTime / 1000).toFixed(1)}s ·{' '}
          <span className="text-cyan-400">{totalCoinsUsed} coins</span>
        </div>
      </div>

      {/* Compilation errors */}
      {generation.compilation.errors.length > 0 && (
        <div className="space-y-1">
          {generation.compilation.errors.map((e, i) => (
            <div
              key={i}
              className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded p-2"
            >
              Line {e.line}: {e.message}
            </div>
          ))}
        </div>
      )}

      {/* Code output */}
      <div className="relative">
        <button
          onClick={handleCopy}
          className="absolute top-2 right-2 px-2 py-1 bg-[#1a2332] border border-[#2a3a4a] rounded text-xs text-gray-300 hover:text-white transition-colors z-10"
        >
          {copied ? '✓ Copied' : 'Copy'}
        </button>
        <pre className="bg-[#0a0e14] border border-[#1a2332] rounded-lg p-4 text-xs text-gray-300 overflow-x-auto max-h-[500px] overflow-y-auto font-mono leading-relaxed">
          <code>{generation.code}</code>
        </pre>
      </div>
    </div>
  );
}
