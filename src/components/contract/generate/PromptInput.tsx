'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Sparkles, AlertCircle, CheckCircle2, Loader2, Edit2, Check, X, Lightbulb, AlertTriangle, ShieldAlert, Coins, TrendingUp, Shield, Zap } from 'lucide-react';
import styles from './PromptInput.module.css';
import { AnalysisResponse } from '@/types/analysis';
import { estimateCost } from '@/lib/api/budget-guard';
import type { CostEstimation } from '@/types/budget-guard';

interface Props {
    onSubmit: (prompt: string, modifiedSummary?: string, budget?: number, mode?: 'safe' | 'unlimited') => void;
    onAnalyze: (prompt: string) => void; // Used for "Validate Intent"
    onReanalyze: (prompt: string, modifiedSummary: string) => void; // Used for re-analysis with user modifications
    isAnalyzing: boolean;
    analysisResult: AnalysisResponse | null;
    isExpertMode?: boolean;
    onCostEstimated?: (estimation: CostEstimation) => void;
    generationCost?: { coinsUsed: number; totalBudget: number; mode: 'safe' | 'unlimited' } | null;
}

export default function PromptInput({ onSubmit, onAnalyze, onReanalyze, isAnalyzing, analysisResult, isExpertMode = true, onCostEstimated, generationCost }: Props) {
    const [prompt, setPrompt] = useState('');
    const [editingSummary, setEditingSummary] = useState(false);
    const [modifiedSummary, setModifiedSummary] = useState('');
    const [costEstimation, setCostEstimation] = useState<CostEstimation | null>(null);
    const [isEstimating, setIsEstimating] = useState(false);
    const [userBudget, setUserBudget] = useState<number>(0);
    const [executionMode, setExecutionMode] = useState<'safe' | 'unlimited'>('safe');

    // Sync budget with estimation
    useEffect(() => {
        if (costEstimation) {
            setUserBudget(costEstimation.suggestedBudget);
        }
    }, [costEstimation]);
    // Sync modified summary with analysis result
    useEffect(() => {
        if (analysisResult) {
            setModifiedSummary(analysisResult.summary);
        }
    }, [analysisResult]);

    // ── Local fallback cost estimation (works without backend) ──
    const estimateCostLocal = (text: string): CostEstimation => {
        const features: Array<{ key: string; label: string; patterns: RegExp[]; baseCost: number }> = [
            { key: 'base_contract', label: 'Base Contract', patterns: [/.*/], baseCost: 10 },
            { key: 'erc20', label: 'ERC-20 Token', patterns: [/\berc-?20\b/i, /\btoken\b/i, /\bfungible\b/i], baseCost: 8 },
            { key: 'erc721', label: 'ERC-721 NFT', patterns: [/\berc-?721\b/i, /\bnft\b/i, /\bnon-?fungible\b/i], baseCost: 12 },
            { key: 'staking', label: 'Staking Logic', patterns: [/\bstak(e|ing)\b/i, /\block(ed|ing)?\b/i], baseCost: 12 },
            { key: 'rewards', label: 'Reward System', patterns: [/\breward/i, /\byield\b/i, /\bdistribut/i], baseCost: 10 },
            { key: 'governance', label: 'Governance / DAO', patterns: [/\bgovernance\b/i, /\bdao\b/i, /\bvot(e|ing)\b/i, /\bproposal\b/i], baseCost: 18 },
            { key: 'access_control', label: 'Access Control', patterns: [/\brole/i, /\baccess.?control/i, /\bownable\b/i, /\badmin\b/i], baseCost: 6 },
            { key: 'pausable', label: 'Pausable', patterns: [/\bpausable\b/i, /\bpause\b/i, /\bemergency\b/i], baseCost: 4 },
            { key: 'upgradeable', label: 'Upgradeable Proxy', patterns: [/\bupgradea?ble\b/i, /\bproxy\b/i], baseCost: 15 },
            { key: 'security', label: 'Security (ReentrancyGuard)', patterns: [/\breentrancy\b/i, /\bguard\b/i, /\bsecurity\b/i], baseCost: 8 },
            { key: 'oracle', label: 'Oracle (Chainlink)', patterns: [/\boracle\b/i, /\bchainlink\b/i, /\bprice.?feed\b/i], baseCost: 14 },
            { key: 'marketplace', label: 'Marketplace', patterns: [/\bmarketplace\b/i, /\bauction\b/i, /\bswap\b/i], baseCost: 16 },
            { key: 'multi_sig', label: 'Multi-Signature', patterns: [/\bmulti-?sig/i, /\bmultisig\b/i], baseCost: 14 },
            { key: 'vesting', label: 'Vesting / Timelock', patterns: [/\bvesting\b/i, /\btimelock\b/i], baseCost: 10 },
        ];

        const scored = features.map(f => ({
            feature: f.key,
            label: f.label,
            score: f.baseCost,
            detected: f.key === 'base_contract' ? true : f.patterns.some(p => p.test(text)),
        }));

        const detected = scored.filter(f => f.detected);
        const total = detected.reduce((s, f) => s + f.score, 0);
        const complexity = detected.length <= 3 && total <= 25 ? 'simple' as const
            : detected.length <= 6 && total <= 55 ? 'medium' as const : 'complex' as const;
        const mult = { simple: { min: 0.8, max: 1.2 }, medium: { min: 0.85, max: 1.4 }, complex: { min: 0.9, max: 1.6 } };
        const min = Math.round(total * mult[complexity].min);
        const max = Math.round(total * mult[complexity].max);
        const wordCount = text.split(/\s+/).length;
        const confidence = Math.min(95, Math.max(30, 40 + detected.length * 5 + Math.min(wordCount, 30)));

        return {
            estimatedMin: min, estimatedMax: max, complexity, featureScores: scored,
            totalFeatureScore: total, confidencePercent: confidence,
            suggestedBudget: Math.round((min + max) / 2), estimatedAt: new Date().toISOString(),
        };
    };

    const handleValidate = () => {
        if (!prompt.trim()) return;
        if (!isExpertMode) {
            onSubmit(prompt);
        } else {
            onAnalyze(prompt);
            // Estimate cost in parallel — try backend first, fallback to local
            setIsEstimating(true);
            setCostEstimation(null);
            estimateCost(prompt)
                .then(({ estimation }) => {
                    setCostEstimation(estimation);
                    onCostEstimated?.(estimation);
                })
                .catch(() => {
                    // Backend unavailable — use local estimation
                    const local = estimateCostLocal(prompt);
                    setCostEstimation(local);
                    onCostEstimated?.(local);
                })
                .finally(() => setIsEstimating(false));
        }
    };

    const handleDoneEditing = () => {
        // Re-analyze with user modifications
        onReanalyze(prompt, modifiedSummary);
        setEditingSummary(false);
    };

    const handleConfirm = () => {
        onSubmit(prompt, modifiedSummary, userBudget, executionMode);
    };

    const suggestions = [
        'Create an ERC20 token with burn and mint',
        'Build a voting contract for DAO governance',
        'Design an escrow contract with dispute resolution',
        'Create a multi-sig wallet with 3/5 approval',
    ];

    const isValid = analysisResult?.isValid !== false;
    const hasClarification = analysisResult?.clarification && analysisResult.clarification !== 'null';
    const hasSuggestions = analysisResult?.suggestions && analysisResult.suggestions.length > 0;

    return (
        <div className={styles.container}>
            {/* Input Area */}
            <div className={styles.inputWrapper}>
                <div className={styles.inputHeader}>
                    <Sparkles size={14} className={styles.inputIcon} />
                    <span>Describe your smart contract</span>
                </div>
                <textarea
                    className={styles.textarea}
                    placeholder="e.g. Create an ERC20 token with a max supply of 1M, burnable, with owner-only minting..."
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    rows={4}
                    maxLength={500}
                    disabled={isAnalyzing}
                />
                <div className={styles.inputFooter}>
                    <span className={styles.charCount}>{prompt.length}/500</span>
                    <motion.button
                        className={styles.submitBtn}
                        onClick={handleValidate}
                        disabled={!prompt.trim() || isAnalyzing}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                    >
                        {isAnalyzing ? (
                            <Loader2 size={16} className={styles.spinner} />
                        ) : (
                            <Send size={16} />
                        )}
                        <span>{isAnalyzing ? 'Processing...' : (!isExpertMode ? 'Generate Contract' : 'Validate Intent')}</span>
                    </motion.button>
                </div>
            </div>

            {/* Quick Suggestions */}
            {!analysisResult && !isAnalyzing && (
                <div className={styles.suggestions}>
                    <span className={styles.sugLabel}>Quick start:</span>
                    {suggestions.map((s) => (
                        <button
                            key={s}
                            className={styles.sugBtn}
                            onClick={() => setPrompt(s)}
                        >
                            {s}
                        </button>
                    ))}
                </div>
            )}

            {/* Analyzing Animation */}
            <AnimatePresence>
                {isAnalyzing && (
                    <motion.div
                        className={styles.analyzing}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                    >
                        <div className={styles.analyzeDots}>
                            {[0, 1, 2].map((i) => (
                                <motion.div
                                    key={i}
                                    className={styles.analyzeDot}
                                    animate={{ scale: [1, 1.3, 1], opacity: [0.4, 1, 0.4] }}
                                    transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
                                />
                            ))}
                        </div>
                        <span>AI is analyzing your intent...</span>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Validation Result - Expert Only */}
            <AnimatePresence>
                {isExpertMode && analysisResult && (
                    <motion.div
                        className={styles.result}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                    >
                        {/* Header */}
                        <div className={styles.resultHeader}>
                            {isValid ? (
                                <CheckCircle2 size={18} className={styles.resultValid} />
                            ) : (
                                <AlertTriangle size={18} style={{ color: '#f59e0b' }} />
                            )}
                            <span>{isValid ? 'Intent Validated' : 'Needs Clarification'}</span>
                            <div className={styles.confidence}>
                                <div className={styles.confidenceBar}>
                                    <motion.div
                                        className={styles.confidenceFill}
                                        initial={{ width: 0 }}
                                        animate={{ width: `${analysisResult.confidenceScore}%` }}
                                        transition={{ duration: 1, delay: 0.3 }}
                                    />
                                </div>
                                <span>{analysisResult.confidenceScore}%</span>
                            </div>
                        </div>

                        {/* Clarification / Not-Valid Warning */}
                        {hasClarification && (
                            <motion.div
                                className={styles.clarification}
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                style={{
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    gap: '8px',
                                    padding: '10px 12px',
                                    borderRadius: '8px',
                                    backgroundColor: isValid ? 'rgba(59,130,246,0.1)' : 'rgba(245,158,11,0.1)',
                                    border: `1px solid ${isValid ? 'rgba(59,130,246,0.2)' : 'rgba(245,158,11,0.2)'}`,
                                    marginBottom: '12px',
                                    fontSize: '13px',
                                    lineHeight: '1.5',
                                    color: isValid ? 'rgba(147,197,253,0.9)' : 'rgba(252,211,77,0.9)',
                                }}
                            >
                                <AlertCircle size={16} style={{ marginTop: '2px', flexShrink: 0 }} />
                                <span>{analysisResult.clarification}</span>
                            </motion.div>
                        )}

                        {/* Reformulation / Summary - EDITABLE */}
                        <div className={styles.reformulation}>
                            <div className={styles.reformHeader}>
                                <span className={styles.reformLabel}>AI Summary:</span>
                                <button
                                    className={styles.editBtn}
                                    onClick={() => {
                                        if (editingSummary) {
                                            handleDoneEditing();
                                        } else {
                                            setEditingSummary(true);
                                        }
                                    }}
                                >
                                    <Edit2 size={14} />
                                    {editingSummary ? 'Done' : 'Edit'}
                                </button>
                            </div>
                            {editingSummary ? (
                                <textarea
                                    className={styles.summaryTextarea}
                                    value={modifiedSummary}
                                    onChange={(e) => setModifiedSummary(e.target.value)}
                                    rows={4}
                                />
                            ) : (
                                <p>{modifiedSummary}</p>
                            )}
                        </div>

                        {/* AI Suggestions */}
                        {hasSuggestions && (
                            <div style={{
                                padding: '10px 12px',
                                borderRadius: '8px',
                                backgroundColor: 'rgba(16,185,129,0.08)',
                                border: '1px solid rgba(16,185,129,0.15)',
                                marginBottom: '12px',
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                                    <Lightbulb size={14} style={{ color: '#10b981' }} />
                                    <span style={{ fontSize: '11px', textTransform: 'uppercase', color: 'rgba(16,185,129,0.7)', fontWeight: 600 }}>Suggestions</span>
                                </div>
                                <ul style={{ margin: 0, padding: '0 0 0 16px', fontSize: '12.5px', color: 'rgba(255,255,255,0.75)', lineHeight: '1.7' }}>
                                    {analysisResult.suggestions!.map((s, i) => (
                                        <li key={i}>{s}</li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Risks */}
                        {analysisResult.risks && analysisResult.risks.length > 0 && (
                            <div style={{
                                padding: '10px 12px',
                                borderRadius: '8px',
                                backgroundColor: 'rgba(239,68,68,0.06)',
                                border: '1px solid rgba(239,68,68,0.12)',
                                marginBottom: '12px',
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                                    <ShieldAlert size={14} style={{ color: '#ef4444' }} />
                                    <span style={{ fontSize: '11px', textTransform: 'uppercase', color: 'rgba(239,68,68,0.6)', fontWeight: 600 }}>Security Risks</span>
                                </div>
                                <ul style={{ margin: 0, padding: '0 0 0 16px', fontSize: '12.5px', color: 'rgba(255,255,255,0.65)', lineHeight: '1.7' }}>
                                    {analysisResult.risks.map((r, i) => (
                                        <li key={i}>{r}</li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Template & Features */}
                        <div className={styles.resultMeta}>
                            <div className={styles.metaItem}>
                                <span className={styles.metaLabel}>Detected Type</span>
                                <span className={styles.metaValue}>{analysisResult.detectedType}</span>
                            </div>
                            <div className={styles.features}>
                                {analysisResult.features.map((f) => (
                                    <span key={f} className={styles.featureTag}>{f}</span>
                                ))}
                            </div>
                        </div>

                        {/* Parameters */}
                        {Object.keys(analysisResult.parameters).length > 0 && (
                            <div className="mt-4 p-3 bg-white/5 rounded-lg border border-white/5">
                                <span className="text-xs uppercase text-white/40 block mb-2">Parameters</span>
                                <div className="grid grid-cols-2 gap-2">
                                    {Object.entries(analysisResult.parameters).map(([k, v]) => (
                                        <div key={k} className="text-xs truncate">
                                            <span className="text-white/60">{k}:</span> <span className="text-white/90 font-mono">{String(v)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Confirm — only if valid */}
                        {isValid && (
                            <>
                                {/* ── Cost Estimation Panel ── */}
                                {(isEstimating || costEstimation) && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        style={{
                                            padding: '14px 16px',
                                            borderRadius: '12px',
                                            background: 'rgba(0, 240, 255, 0.04)',
                                            border: '1px solid rgba(0, 240, 255, 0.12)',
                                            marginBottom: '12px',
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                                            <Coins size={16} style={{ color: '#00f0ff' }} />
                                            <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'rgba(0,240,255,0.8)', letterSpacing: '0.5px' }}>
                                                Cost Estimation
                                            </span>
                                            {isEstimating && <Loader2 size={14} className={styles.spinner} style={{ color: '#00f0ff' }} />}
                                        </div>

                                        {costEstimation && (
                                            <>
                                                {/* Cost & Complexity Row */}
                                                <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', flexWrap: 'wrap' }}>
                                                    <div style={{
                                                        flex: 1,
                                                        minWidth: '120px',
                                                        padding: '10px 12px',
                                                        borderRadius: '8px',
                                                        background: 'rgba(0,0,0,0.3)',
                                                        border: '1px solid rgba(255,255,255,0.06)',
                                                    }}>
                                                        <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: '4px' }}>
                                                            Estimated Cost
                                                        </div>
                                                        <div style={{ fontSize: '18px', fontWeight: 700, color: '#00f0ff', fontFamily: "'JetBrains Mono', monospace" }}>
                                                            {costEstimation.estimatedMin}–{costEstimation.estimatedMax}
                                                            <span style={{ fontSize: '11px', fontWeight: 400, color: 'rgba(255,255,255,0.5)', marginLeft: '4px' }}>coins</span>
                                                        </div>
                                                    </div>
                                                    <div style={{
                                                        flex: 1,
                                                        minWidth: '120px',
                                                        padding: '10px 12px',
                                                        borderRadius: '8px',
                                                        background: 'rgba(0,0,0,0.3)',
                                                        border: '1px solid rgba(255,255,255,0.06)',
                                                    }}>
                                                        <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: '4px' }}>
                                                            Complexity
                                                        </div>
                                                        <div style={{
                                                            display: 'flex', alignItems: 'center', gap: '6px',
                                                        }}>
                                                            <span style={{
                                                                fontSize: '13px',
                                                                fontWeight: 700,
                                                                color: costEstimation.complexity === 'simple' ? '#10b981' : costEstimation.complexity === 'medium' ? '#f59e0b' : '#ef4444',
                                                                textTransform: 'capitalize',
                                                            }}>
                                                                {costEstimation.complexity}
                                                            </span>
                                                            {costEstimation.complexity === 'simple' && <Shield size={14} style={{ color: '#10b981' }} />}
                                                            {costEstimation.complexity === 'medium' && <TrendingUp size={14} style={{ color: '#f59e0b' }} />}
                                                            {costEstimation.complexity === 'complex' && <Zap size={14} style={{ color: '#ef4444' }} />}
                                                        </div>
                                                    </div>
                                                    <div style={{
                                                        flex: 1,
                                                        minWidth: '120px',
                                                        padding: '10px 12px',
                                                        borderRadius: '8px',
                                                        background: 'rgba(0,0,0,0.3)',
                                                        border: '1px solid rgba(255,255,255,0.06)',
                                                    }}>
                                                        <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: '4px' }}>
                                                            Suggested Budget
                                                        </div>
                                                        <div style={{ fontSize: '18px', fontWeight: 700, color: '#a78bfa', fontFamily: "'JetBrains Mono', monospace" }}>
                                                            {costEstimation.suggestedBudget}
                                                            <span style={{ fontSize: '11px', fontWeight: 400, color: 'rgba(255,255,255,0.5)', marginLeft: '4px' }}>coins</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Detected Features */}
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                                                    {costEstimation.featureScores
                                                        .filter((f: { detected: boolean; feature: string }) => f.detected && f.feature !== 'base_contract')
                                                        .map((f: { feature: string; label: string; score: number }) => (
                                                            <span key={f.feature} style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '4px',
                                                                padding: '3px 10px',
                                                                borderRadius: '20px',
                                                                fontSize: '11px',
                                                                fontWeight: 500,
                                                                background: 'rgba(0,240,255,0.08)',
                                                                border: '1px solid rgba(0,240,255,0.15)',
                                                                color: 'rgba(0,240,255,0.9)',
                                                            }}>
                                                                {f.label}
                                                                <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: '10px' }}>+{f.score}</span>
                                                            </span>
                                                        ))}
                                                </div>

                                                {/* Confidence bar */}
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                                                    <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', minWidth: '65px' }}>Confidence</span>
                                                    <div style={{
                                                        flex: 1,
                                                        height: '4px',
                                                        borderRadius: '2px',
                                                        background: 'rgba(255,255,255,0.06)',
                                                        overflow: 'hidden',
                                                    }}>
                                                        <motion.div
                                                            initial={{ width: 0 }}
                                                            animate={{ width: `${costEstimation.confidencePercent}%` }}
                                                            transition={{ duration: 0.8 }}
                                                            style={{
                                                                height: '100%',
                                                                borderRadius: '2px',
                                                                background: costEstimation.confidencePercent >= 70 ? '#10b981' : costEstimation.confidencePercent >= 50 ? '#f59e0b' : '#ef4444',
                                                            }}
                                                        />
                                                    </div>
                                                    <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', fontFamily: "'JetBrains Mono', monospace" }}>
                                                        {costEstimation.confidencePercent}%
                                                    </span>
                                                </div>

                                                {/* ── User Budget Control ── */}
                                                {(() => {
                                                    // Dynamic interval anchored to cost estimation, padded by Gemini's complexity
                                                    const complexity = analysisResult?.complexity ?? 'intermediate';

                                                    // Complexity controls how much padding around the estimation
                                                    const paddingPct = complexity === 'beginner' ? 0.10
                                                        : complexity === 'advanced' ? 0.35
                                                        : 0.20; // intermediate

                                                    const range = costEstimation.estimatedMax - costEstimation.estimatedMin;
                                                    const padding = Math.max(3, Math.round(range * paddingPct + costEstimation.estimatedMin * paddingPct));

                                                    const allowedMin = Math.max(5, costEstimation.estimatedMin - padding);
                                                    const allowedMax = costEstimation.estimatedMax + padding;

                                                    const sliderMax = Math.round(allowedMax * 2.5); // slider extends to show "too high" zone

                                                    // Validation states
                                                    const isTooLow = userBudget < allowedMin;
                                                    const isTooHigh = userBudget > allowedMax * 1.5;
                                                    const isInRange = !isTooLow && !isTooHigh;

                                                    // Risk & success
                                                    const midpoint = (costEstimation.estimatedMin + costEstimation.estimatedMax) / 2;
                                                    const ratio = userBudget / midpoint;
                                                    const risk = ratio >= 1.3 ? 'low' as const : ratio >= 0.9 ? 'medium' as const : 'high' as const;
                                                    const successRate = userBudget >= costEstimation.estimatedMax * 1.2 ? 98
                                                        : userBudget >= costEstimation.estimatedMax ? 92
                                                        : userBudget >= costEstimation.suggestedBudget ? 80
                                                        : userBudget >= costEstimation.estimatedMin ? 60
                                                        : userBudget >= costEstimation.estimatedMin * 0.7 ? 30 : 10;
                                                    const riskColor = risk === 'low' ? '#10b981' : risk === 'medium' ? '#f59e0b' : '#ef4444';

                                                    // Can generate?
                                                    const canGenerate = executionMode === 'unlimited' || !isTooLow;

                                                    return (
                                                        <>
                                                            <div style={{
                                                                padding: '14px 16px',
                                                                borderRadius: '10px',
                                                                background: 'rgba(167,139,250,0.06)',
                                                                border: `1px solid ${isTooLow ? 'rgba(239,68,68,0.25)' : isTooHigh ? 'rgba(245,158,11,0.25)' : 'rgba(167,139,250,0.15)'}`,
                                                            }}>
                                                                {/* Header: Your Budget + Allowed Interval */}
                                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                                                                    <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'rgba(167,139,250,0.8)', letterSpacing: '0.5px' }}>
                                                                        💰 Your Budget
                                                                    </span>
                                                                    <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.35)', fontFamily: "'JetBrains Mono', monospace" }}>
                                                                        {complexity === 'beginner' ? '🟢' : complexity === 'advanced' ? '🔴' : '🟡'} {complexity} • {allowedMin} – {allowedMax} coins
                                                                    </span>
                                                                </div>

                                                                {/* Budget input + coins label */}
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                                                                    <input
                                                                        type="number"
                                                                        min={1}
                                                                        max={sliderMax}
                                                                        value={userBudget}
                                                                        onChange={(e) => setUserBudget(Math.max(1, Math.min(sliderMax, parseInt(e.target.value) || 1)))}
                                                                        style={{
                                                                            width: '80px',
                                                                            padding: '6px 10px',
                                                                            borderRadius: '8px',
                                                                            border: `1px solid ${isTooLow ? 'rgba(239,68,68,0.4)' : isTooHigh ? 'rgba(245,158,11,0.3)' : 'rgba(167,139,250,0.3)'}`,
                                                                            background: 'rgba(0,0,0,0.4)',
                                                                            color: isTooLow ? '#ef4444' : isTooHigh ? '#f59e0b' : '#a78bfa',
                                                                            fontSize: '18px',
                                                                            fontWeight: 700,
                                                                            fontFamily: "'JetBrains Mono', monospace",
                                                                            textAlign: 'center',
                                                                            outline: 'none',
                                                                        }}
                                                                    />
                                                                    <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.4)' }}>coins</span>
                                                                    <div style={{ flex: 1 }} />
                                                                    {/* Quick presets */}
                                                                    {[allowedMin, costEstimation.suggestedBudget, allowedMax].map((val, i) => (
                                                                        <button
                                                                            key={i}
                                                                            onClick={() => setUserBudget(val)}
                                                                            style={{
                                                                                padding: '3px 8px',
                                                                                borderRadius: '6px',
                                                                                border: `1px solid ${userBudget === val ? 'rgba(167,139,250,0.4)' : 'rgba(255,255,255,0.08)'}`,
                                                                                background: userBudget === val ? 'rgba(167,139,250,0.15)' : 'rgba(0,0,0,0.2)',
                                                                                color: userBudget === val ? '#a78bfa' : 'rgba(255,255,255,0.4)',
                                                                                fontSize: '10px',
                                                                                fontWeight: 600,
                                                                                fontFamily: "'JetBrains Mono', monospace",
                                                                                cursor: 'pointer',
                                                                            }}
                                                                        >
                                                                            {i === 0 ? 'Min' : i === 1 ? 'Suggested' : 'Max'}
                                                                        </button>
                                                                    ))}
                                                                </div>

                                                                {/* Slider with zone markers */}
                                                                <div style={{ position: 'relative', marginBottom: '12px' }}>
                                                                    <input
                                                                        type="range"
                                                                        min={1}
                                                                        max={sliderMax}
                                                                        value={userBudget}
                                                                        onChange={(e) => setUserBudget(parseInt(e.target.value))}
                                                                        style={{
                                                                            width: '100%',
                                                                            height: '6px',
                                                                            borderRadius: '3px',
                                                                            appearance: 'none',
                                                                            WebkitAppearance: 'none',
                                                                            background: `linear-gradient(to right, 
                                                                                ${isTooLow ? '#ef4444' : isInRange ? '#10b981' : '#f59e0b'} 0%, 
                                                                                ${isTooLow ? '#ef4444' : isInRange ? '#10b981' : '#f59e0b'} ${(userBudget / sliderMax) * 100}%, 
                                                                                rgba(255,255,255,0.08) ${(userBudget / sliderMax) * 100}%, 
                                                                                rgba(255,255,255,0.08) 100%)`,
                                                                            cursor: 'pointer',
                                                                            outline: 'none',
                                                                        }}
                                                                    />
                                                                    {/* Zone markers under the slider */}
                                                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', position: 'relative', height: '14px' }}>
                                                                        <span style={{ fontSize: '9px', color: 'rgba(239,68,68,0.5)' }}>❌ Too low</span>
                                                                        <span style={{ fontSize: '9px', color: 'rgba(16,185,129,0.6)', position: 'absolute', left: `${(allowedMin / sliderMax) * 100}%`, transform: 'translateX(-50%)' }}>
                                                                            {allowedMin}
                                                                        </span>
                                                                        <span style={{ fontSize: '9px', color: 'rgba(16,185,129,0.6)', position: 'absolute', left: `${(allowedMax / sliderMax) * 100}%`, transform: 'translateX(-50%)' }}>
                                                                            {allowedMax}
                                                                        </span>
                                                                        <span style={{ fontSize: '9px', color: 'rgba(245,158,11,0.5)' }}>⚠️ Too high</span>
                                                                    </div>
                                                                </div>

                                                                {/* Risk + Success + Status */}
                                                                <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                                                                    <div style={{
                                                                        flex: 1, display: 'flex', alignItems: 'center', gap: '6px',
                                                                        padding: '6px 10px', borderRadius: '6px', background: 'rgba(0,0,0,0.2)',
                                                                    }}>
                                                                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: riskColor, boxShadow: `0 0 6px ${riskColor}` }} />
                                                                        <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)' }}>Risk:</span>
                                                                        <span style={{ fontSize: '11px', fontWeight: 700, color: riskColor, textTransform: 'capitalize' }}>{risk}</span>
                                                                    </div>
                                                                    <div style={{
                                                                        flex: 1, display: 'flex', alignItems: 'center', gap: '6px',
                                                                        padding: '6px 10px', borderRadius: '6px', background: 'rgba(0,0,0,0.2)',
                                                                    }}>
                                                                        <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)' }}>Success:</span>
                                                                        <span style={{ fontSize: '11px', fontWeight: 700, color: riskColor, fontFamily: "'JetBrains Mono', monospace" }}>{successRate}%</span>
                                                                    </div>
                                                                    <div style={{
                                                                        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px',
                                                                        padding: '6px 10px', borderRadius: '6px',
                                                                        background: isTooLow ? 'rgba(239,68,68,0.1)' : isTooHigh ? 'rgba(245,158,11,0.08)' : 'rgba(16,185,129,0.1)',
                                                                        border: `1px solid ${isTooLow ? 'rgba(239,68,68,0.2)' : isTooHigh ? 'rgba(245,158,11,0.15)' : 'rgba(16,185,129,0.2)'}`,
                                                                    }}>
                                                                        <span style={{ fontSize: '12px' }}>{isTooLow ? '❌' : isTooHigh ? '⚠️' : '✅'}</span>
                                                                        <span style={{
                                                                            fontSize: '10px', fontWeight: 700, textTransform: 'uppercase',
                                                                            color: isTooLow ? '#ef4444' : isTooHigh ? '#f59e0b' : '#10b981',
                                                                        }}>
                                                                            {isTooLow ? 'Refused' : isTooHigh ? 'Too High' : 'OK'}
                                                                        </span>
                                                                    </div>
                                                                </div>

                                                                {/* Validation Messages */}
                                                                {isTooLow && (
                                                                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{
                                                                        padding: '8px 12px', borderRadius: '8px',
                                                                        background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)',
                                                                        fontSize: '11.5px', color: 'rgba(239,68,68,0.9)',
                                                                        display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '8px',
                                                                    }}>
                                                                        <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: '1px' }} />
                                                                        <div>
                                                                            <strong>Budget refused</strong> — {userBudget} coins is below the minimum of {allowedMin}. Risk of failure too high.
                                                                            <div style={{ marginTop: '4px', fontSize: '10.5px', color: 'rgba(255,255,255,0.5)' }}>
                                                                                👉 Increase to at least <strong style={{ color: '#a78bfa' }}>{allowedMin} coins</strong>, or switch to <strong style={{ color: '#f59e0b' }}>Unlimited mode</strong>.
                                                                            </div>
                                                                        </div>
                                                                    </motion.div>
                                                                )}
                                                                {isTooHigh && (
                                                                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{
                                                                        padding: '8px 12px', borderRadius: '8px',
                                                                        background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.12)',
                                                                        fontSize: '11.5px', color: 'rgba(245,158,11,0.85)',
                                                                        display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px',
                                                                    }}>
                                                                        <AlertCircle size={14} style={{ flexShrink: 0 }} />
                                                                        <span>Budget is unnecessarily high. Max recommended: <strong>{allowedMax} coins</strong>. You won&apos;t spend extra, but you&apos;re reserving more than needed.</span>
                                                                    </motion.div>
                                                                )}

                                                                {/* ── Safe / Unlimited Mode Toggle ── */}
                                                                <div style={{
                                                                    display: 'flex', gap: '8px', marginTop: '4px',
                                                                }}>
                                                                    <button
                                                                        onClick={() => setExecutionMode('safe')}
                                                                        style={{
                                                                            flex: 1,
                                                                            padding: '10px 12px',
                                                                            borderRadius: '8px',
                                                                            border: `1px solid ${executionMode === 'safe' ? 'rgba(16,185,129,0.35)' : 'rgba(255,255,255,0.06)'}`,
                                                                            background: executionMode === 'safe' ? 'rgba(16,185,129,0.08)' : 'rgba(0,0,0,0.15)',
                                                                            cursor: 'pointer',
                                                                            textAlign: 'left',
                                                                        }}
                                                                    >
                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                                                                            <Shield size={14} style={{ color: executionMode === 'safe' ? '#10b981' : 'rgba(255,255,255,0.3)' }} />
                                                                            <span style={{
                                                                                fontSize: '11px', fontWeight: 700, textTransform: 'uppercase',
                                                                                color: executionMode === 'safe' ? '#10b981' : 'rgba(255,255,255,0.4)',
                                                                            }}>
                                                                                🔹 Mode Safe
                                                                            </span>
                                                                            {executionMode === 'safe' && (
                                                                                <span style={{ fontSize: '9px', padding: '1px 6px', borderRadius: '4px', background: 'rgba(16,185,129,0.15)', color: '#10b981', fontWeight: 600 }}>
                                                                                    Recommended
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.35)', lineHeight: '1.4' }}>
                                                                            Stop if budget reached. No overspend.
                                                                        </span>
                                                                    </button>
                                                                    <button
                                                                        onClick={() => setExecutionMode('unlimited')}
                                                                        style={{
                                                                            flex: 1,
                                                                            padding: '10px 12px',
                                                                            borderRadius: '8px',
                                                                            border: `1px solid ${executionMode === 'unlimited' ? 'rgba(245,158,11,0.35)' : 'rgba(255,255,255,0.06)'}`,
                                                                            background: executionMode === 'unlimited' ? 'rgba(245,158,11,0.06)' : 'rgba(0,0,0,0.15)',
                                                                            cursor: 'pointer',
                                                                            textAlign: 'left',
                                                                        }}
                                                                    >
                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                                                                            <Zap size={14} style={{ color: executionMode === 'unlimited' ? '#f59e0b' : 'rgba(255,255,255,0.3)' }} />
                                                                            <span style={{
                                                                                fontSize: '11px', fontWeight: 700, textTransform: 'uppercase',
                                                                                color: executionMode === 'unlimited' ? '#f59e0b' : 'rgba(255,255,255,0.4)',
                                                                            }}>
                                                                                🔹 Mode Unlimited
                                                                            </span>
                                                                        </div>
                                                                        <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.35)', lineHeight: '1.4' }}>
                                                                            No limit. Risky but free.
                                                                        </span>
                                                                    </button>
                                                                </div>
                                                            </div>

                                                            {/* ── Confirm & Generate Button ── */}
                                                            <motion.button
                                                                className={styles.confirmBtn}
                                                                onClick={handleConfirm}
                                                                disabled={isAnalyzing || (!canGenerate)}
                                                                whileHover={{ scale: (isAnalyzing || !canGenerate) ? 1 : 1.03 }}
                                                                whileTap={{ scale: (isAnalyzing || !canGenerate) ? 1 : 0.97 }}
                                                                style={{
                                                                    opacity: (isAnalyzing || !canGenerate) ? 0.4 : 1,
                                                                    cursor: (isAnalyzing || !canGenerate) ? 'not-allowed' : 'pointer',
                                                                    marginTop: '12px',
                                                                }}
                                                            >
                                                                {isAnalyzing ? (
                                                                    <><Loader2 size={16} className={styles.spinner} /> Generating...</>
                                                                ) : !canGenerate ? (
                                                                    <>❌ Budget Too Low — Increase to {allowedMin}+ coins</>
                                                                ) : (
                                                                    <>Confirm & Generate ({userBudget} coins • {executionMode === 'safe' ? '🔒 Safe' : '♾️ Unlimited'}) <Sparkles size={16} /></>
                                                                )}
                                                            </motion.button>

                                                            {/* ── Post-Generation Cost Receipt ── */}
                                                            {generationCost && (
                                                                <motion.div
                                                                    initial={{ opacity: 0, y: 10 }}
                                                                    animate={{ opacity: 1, y: 0 }}
                                                                    transition={{ duration: 0.4 }}
                                                                    style={{
                                                                        marginTop: '12px',
                                                                        padding: '14px 16px',
                                                                        borderRadius: '10px',
                                                                        background: generationCost.coinsUsed <= generationCost.totalBudget
                                                                            ? 'rgba(16,185,129,0.08)'
                                                                            : 'rgba(245,158,11,0.08)',
                                                                        border: `1px solid ${generationCost.coinsUsed <= generationCost.totalBudget
                                                                            ? 'rgba(16,185,129,0.25)'
                                                                            : 'rgba(245,158,11,0.25)'}`,
                                                                    }}
                                                                >
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                                                                        <CheckCircle2 size={16} style={{ color: '#10b981' }} />
                                                                        <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: '#10b981', letterSpacing: '0.5px' }}>
                                                                            Generation Complete — Cost Receipt
                                                                        </span>
                                                                    </div>
                                                                    <div style={{ display: 'flex', gap: '8px' }}>
                                                                        <div style={{
                                                                            flex: 1, padding: '10px 12px', borderRadius: '8px',
                                                                            background: 'rgba(0,0,0,0.3)', textAlign: 'center',
                                                                        }}>
                                                                            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: '4px' }}>
                                                                                Consumed
                                                                            </div>
                                                                            <div style={{ fontSize: '20px', fontWeight: 800, color: '#a78bfa', fontFamily: "'JetBrains Mono', monospace" }}>
                                                                                {generationCost.coinsUsed}
                                                                            </div>
                                                                            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.35)' }}>coins</div>
                                                                        </div>
                                                                        <div style={{
                                                                            flex: 1, padding: '10px 12px', borderRadius: '8px',
                                                                            background: 'rgba(0,0,0,0.3)', textAlign: 'center',
                                                                        }}>
                                                                            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: '4px' }}>
                                                                                Budget
                                                                            </div>
                                                                            <div style={{ fontSize: '20px', fontWeight: 800, color: 'rgba(255,255,255,0.6)', fontFamily: "'JetBrains Mono', monospace" }}>
                                                                                {generationCost.totalBudget}
                                                                            </div>
                                                                            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.35)' }}>coins</div>
                                                                        </div>
                                                                        <div style={{
                                                                            flex: 1, padding: '10px 12px', borderRadius: '8px',
                                                                            background: 'rgba(0,0,0,0.3)', textAlign: 'center',
                                                                        }}>
                                                                            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: '4px' }}>
                                                                                {generationCost.coinsUsed <= generationCost.totalBudget ? 'Saved' : 'Overspent'}
                                                                            </div>
                                                                            <div style={{
                                                                                fontSize: '20px', fontWeight: 800, fontFamily: "'JetBrains Mono', monospace",
                                                                                color: generationCost.coinsUsed <= generationCost.totalBudget ? '#10b981' : '#f59e0b',
                                                                            }}>
                                                                                {Math.abs(generationCost.totalBudget - generationCost.coinsUsed)}
                                                                            </div>
                                                                            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.35)' }}>coins</div>
                                                                        </div>
                                                                    </div>
                                                                    <div style={{
                                                                        marginTop: '8px', fontSize: '11px', textAlign: 'center',
                                                                        color: 'rgba(255,255,255,0.4)', fontStyle: 'italic',
                                                                    }}>
                                                                        {generationCost.mode === 'safe'
                                                                            ? generationCost.coinsUsed < generationCost.totalBudget
                                                                                ? `🔒 Safe mode — Only ${generationCost.coinsUsed} of ${generationCost.totalBudget} coins were needed`
                                                                                : `🔒 Safe mode — Budget fully used (${generationCost.coinsUsed} coins)`
                                                                            : `♾️ Unlimited mode — ${generationCost.coinsUsed} coins consumed (no limit applied)`
                                                                        }
                                                                    </div>
                                                                </motion.div>
                                                            )}
                                                        </>
                                                    );
                                                })()}
                                            </>
                                        )}
                                    </motion.div>
                                )}

                            </>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
