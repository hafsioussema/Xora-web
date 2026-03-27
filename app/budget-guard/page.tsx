'use client';

import { useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Home, Zap, Shield, Coins, Send, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import CostEstimationPanel from '@/components/budget-guard/CostEstimationPanel';
import GenerationProgress from '@/components/budget-guard/GenerationProgress';
import AdaptiveSuggestionCard from '@/components/budget-guard/AdaptiveSuggestionCard';
import ContractResultPanel from '@/components/budget-guard/ContractResultPanel';

import {
  estimateCost,
  validateBudget,
  generateWithBudget,
  generateWithBudgetStream,
} from '@/lib/api/budget-guard';

import type {
  CostEstimation,
  BudgetGuardResponse,
  BudgetStreamEvent,
  CostTracker,
  AdaptiveSuggestion,
  ExecutionMode,
} from '@/types/budget-guard';

type Phase = 'input' | 'estimated' | 'generating' | 'result';

export default function BudgetGuardPage() {
  // ── State ──
  const [phase, setPhase] = useState<Phase>('input');
  const [prompt, setPrompt] = useState('');
  const [estimation, setEstimation] = useState<CostEstimation | null>(null);
  const [budget, setBudget] = useState(50);
  const [executionMode, setExecutionMode] = useState<ExecutionMode>('safe');
  const [tracker, setTracker] = useState<CostTracker | null>(null);
  const [events, setEvents] = useState<BudgetStreamEvent[]>([]);
  const [result, setResult] = useState<BudgetGuardResponse | null>(null);
  const [adaptiveSuggestion, setAdaptiveSuggestion] = useState<AdaptiveSuggestion | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // ── Handlers ──

  const handleEstimate = useCallback(async () => {
    if (!prompt.trim()) {
      toast.error('Please describe the smart contract you want to generate.');
      return;
    }

    setIsEstimating(true);
    try {
      const data = await estimateCost(prompt);
      setEstimation(data.estimation);
      setBudget(data.estimation.suggestedBudget);
      setPhase('estimated');
      toast.success(
        `Estimated: ${data.estimation.estimatedMin}–${data.estimation.estimatedMax} coins`,
      );
    } catch (err: any) {
      toast.error(err.message || 'Estimation failed');
    } finally {
      setIsEstimating(false);
    }
  }, [prompt]);

  const handleBudgetChange = useCallback((newBudget: number, mode: ExecutionMode) => {
    setBudget(newBudget);
    setExecutionMode(mode);
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!estimation) return;

    setIsGenerating(true);
    setPhase('generating');
    setEvents([]);
    setTracker(null);
    setResult(null);
    setAdaptiveSuggestion(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await generateWithBudgetStream(
        prompt,
        budget,
        executionMode,
        3,
        (event) => {
          setEvents(prev => [...prev, event]);

          if (event.tracker) {
            setTracker(event.tracker);
          }

          if (event.type === 'adaptive-suggestion' && event.data?.adaptiveSuggestion) {
            setAdaptiveSuggestion(event.data.adaptiveSuggestion);
          }
        },
        controller.signal,
      );

      setResult(response);
      setPhase('result');

      if (response.success) {
        toast.success(`Contract generated! ${response.totalCoinsUsed} coins used.`);
      } else {
        toast.warning(response.message);
      }
    } catch (err: any) {
      if (err.message === 'Aborted') {
        toast.info('Generation cancelled.');
        setPhase('estimated');
      } else {
        toast.error(err.message || 'Generation failed');
        // Fall back to synchronous generation
        try {
          const fallbackResult = await generateWithBudget(prompt, budget, executionMode, 3);
          setResult(fallbackResult);
          setTracker(fallbackResult.tracker);
          setPhase('result');
        } catch (fallbackErr: any) {
          toast.error(fallbackErr.message || 'Generation completely failed');
          setPhase('estimated');
        }
      }
    } finally {
      setIsGenerating(false);
      abortRef.current = null;
    }
  }, [prompt, budget, executionMode, estimation]);

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleReset = useCallback(() => {
    setPhase('input');
    setPrompt('');
    setEstimation(null);
    setTracker(null);
    setEvents([]);
    setResult(null);
    setAdaptiveSuggestion(null);
    setBudget(50);
    setExecutionMode('safe');
  }, []);

  const handleAcceptAdaptive = useCallback(() => {
    if (adaptiveSuggestion) {
      setPrompt(adaptiveSuggestion.simplifiedPrompt);
      setEstimation(adaptiveSuggestion.newEstimatedCost);
      setAdaptiveSuggestion(null);
      toast.info('Prompt simplified. Adjust your budget and generate again.');
      setPhase('estimated');
      setIsGenerating(false);
    }
  }, [adaptiveSuggestion]);

  const handleRejectAdaptive = useCallback(() => {
    setAdaptiveSuggestion(null);
    setPhase('estimated');
    setIsGenerating(false);
  }, []);

  // ── Render ──

  return (
    <div className="min-h-screen bg-[#080b12] text-gray-100">
      {/* Header */}
      <header className="border-b border-[#1e2a3a] bg-[#0a0e14]/80 backdrop-blur-lg sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-gray-400 hover:text-white transition-colors">
              <Home className="w-5 h-5" />
            </Link>
            <div className="w-px h-6 bg-[#1e2a3a]" />
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
                <Shield className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="text-sm font-semibold text-white leading-none">
                  Smart Budget Guard
                </h1>
                <p className="text-[10px] text-gray-400">AI Contract Generator with Budget Control</p>
              </div>
            </div>
          </div>

          {phase !== 'input' && (
            <button
              onClick={handleReset}
              className="px-3 py-1.5 text-xs bg-[#1a2332] border border-[#2a3a4a] text-gray-300 rounded-lg hover:bg-[#1e2a3a] transition-colors"
            >
              New Contract
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Input & Controls */}
          <div className="lg:col-span-1 space-y-6">
            {/* Prompt Input */}
            <div className="bg-[#0d1117] border border-[#1e2a3a] rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-cyan-400" />
                <h2 className="text-white font-semibold">Describe Your Contract</h2>
              </div>

              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g. Create an ERC-20 token with staking, reward distribution, and admin controls..."
                rows={5}
                className="w-full bg-[#0a0e14] border border-[#1e2a3a] rounded-lg p-3 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:border-cyan-500/50 resize-none transition-colors"
                disabled={isGenerating}
              />

              {/* Quick Templates */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'ERC-20 Token', prompt: 'Create a basic ERC-20 token with mint and burn capabilities' },
                  { label: 'Staking', prompt: 'Create a staking contract with rewards, lock periods, and emergency withdraw' },
                  { label: 'DAO', prompt: 'Create a DAO governance contract with proposals, voting, and execution' },
                  { label: 'NFT', prompt: 'Create an ERC-721 NFT contract with minting, royalties, and metadata' },
                  { label: 'Vesting', prompt: 'Create a token vesting contract with cliff and linear release' },
                ].map((tpl) => (
                  <button
                    key={tpl.label}
                    onClick={() => {
                      setPrompt(tpl.prompt);
                      setPhase('input');
                      setEstimation(null);
                    }}
                    className="px-2 py-1 bg-[#1a2332] border border-[#2a3a4a] rounded text-xs text-gray-400 hover:text-cyan-300 hover:border-cyan-500/30 transition-colors"
                    disabled={isGenerating}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                {phase === 'input' || !estimation ? (
                  <button
                    onClick={handleEstimate}
                    disabled={isEstimating || !prompt.trim()}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-sm font-medium rounded-lg hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isEstimating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Coins className="w-4 h-4" />
                    )}
                    {isEstimating ? 'Analyzing...' : 'Estimate Cost'}
                  </button>
                ) : (
                  <>
                    <button
                      onClick={handleEstimate}
                      disabled={isEstimating || isGenerating}
                      className="py-2.5 px-4 bg-[#1a2332] border border-[#2a3a4a] text-gray-300 text-sm font-medium rounded-lg hover:bg-[#1e2a3a] transition-colors disabled:opacity-40"
                    >
                      Re-estimate
                    </button>
                    {isGenerating ? (
                      <button
                        onClick={handleCancel}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-red-500/20 border border-red-500/30 text-red-300 text-sm font-medium rounded-lg hover:bg-red-500/30 transition-colors"
                      >
                        Cancel
                      </button>
                    ) : (
                      <button
                        onClick={handleGenerate}
                        disabled={isGenerating}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-gradient-to-r from-emerald-500 to-cyan-600 text-white text-sm font-medium rounded-lg hover:opacity-90 transition-opacity disabled:opacity-40"
                      >
                        <Send className="w-4 h-4" />
                        Generate Contract
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Cost Estimation + Budget Slider */}
            <CostEstimationPanel
              estimation={estimation}
              onEstimate={handleEstimate}
              onBudgetChange={handleBudgetChange}
              isEstimating={isEstimating}
            />
          </div>

          {/* Right: Results & Tracking */}
          <div className="lg:col-span-2 space-y-6">
            {/* Placeholder state */}
            {phase === 'input' && (
              <div className="bg-[#0d1117] border border-[#1e2a3a] rounded-xl p-12 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/20 flex items-center justify-center">
                  <Shield className="w-8 h-8 text-cyan-400" />
                </div>
                <h2 className="text-xl font-semibold text-white">Smart Budget Guard</h2>
                <p className="text-sm text-gray-400 max-w-md">
                  Generate AI-powered smart contracts with full budget control.
                  Describe your contract, set a coin limit, and let the system handle the rest —
                  with hard stops, risk indicators, and real-time cost tracking.
                </p>
                <div className="grid grid-cols-3 gap-4 mt-4 w-full max-w-sm">
                  <div className="p-3 bg-[#1a2332] rounded-lg text-center">
                    <div className="text-lg font-bold text-cyan-400">🔍</div>
                    <div className="text-xs text-gray-400 mt-1">Estimate</div>
                  </div>
                  <div className="p-3 bg-[#1a2332] rounded-lg text-center">
                    <div className="text-lg font-bold text-emerald-400">🛡️</div>
                    <div className="text-xs text-gray-400 mt-1">Budget Guard</div>
                  </div>
                  <div className="p-3 bg-[#1a2332] rounded-lg text-center">
                    <div className="text-lg font-bold text-blue-400">⚡</div>
                    <div className="text-xs text-gray-400 mt-1">Generate</div>
                  </div>
                </div>
              </div>
            )}

            {/* Adaptive Suggestion */}
            {adaptiveSuggestion && (
              <AdaptiveSuggestionCard
                suggestion={adaptiveSuggestion}
                onAccept={handleAcceptAdaptive}
                onReject={handleRejectAdaptive}
              />
            )}

            {/* Generation Progress (during generation or if we have a tracker) */}
            {(phase === 'generating' || (phase === 'result' && tracker)) && (
              <GenerationProgress tracker={tracker} events={events} />
            )}

            {/* Result */}
            {phase === 'result' && result?.generation && (
              <ContractResultPanel
                generation={result.generation}
                totalCoinsUsed={result.totalCoinsUsed}
              />
            )}

            {/* Result message (no code) */}
            {phase === 'result' && result && !result.generation && (
              <div className="bg-[#0d1117] border border-amber-500/30 rounded-xl p-5 text-sm text-amber-300">
                <p className="font-medium mb-1">Generation did not produce a contract</p>
                <p className="text-gray-400">{result.message}</p>
              </div>
            )}

            {/* Estimation waiting state */}
            {phase === 'estimated' && !isGenerating && (
              <div className="bg-[#0d1117] border border-[#1e2a3a] rounded-xl p-8 flex flex-col items-center justify-center text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                  <Coins className="w-6 h-6 text-emerald-400" />
                </div>
                <h3 className="text-white font-semibold">Ready to Generate</h3>
                <p className="text-sm text-gray-400 max-w-sm">
                  Cost estimation complete. Adjust your budget with the slider on the left,
                  then click <span className="text-emerald-300 font-medium">Generate Contract</span> to start.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
