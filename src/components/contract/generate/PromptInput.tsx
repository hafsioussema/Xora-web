'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Sparkles, AlertCircle, CheckCircle2, Loader2, Edit2, Check, X, Lightbulb, AlertTriangle, ShieldAlert } from 'lucide-react';
import styles from './PromptInput.module.css';
import { AnalysisResponse } from '@/types/analysis';

interface Props {
    onSubmit: (prompt: string, modifiedSummary?: string) => void; // Used for "Confirm & Generate"
    onAnalyze: (prompt: string) => void; // Used for "Validate Intent"
    onReanalyze: (prompt: string, modifiedSummary: string) => void; // Used for re-analysis with user modifications
    isAnalyzing: boolean;
    analysisResult: AnalysisResponse | null;
    isExpertMode?: boolean;
}

export default function PromptInput({ onSubmit, onAnalyze, onReanalyze, isAnalyzing, analysisResult, isExpertMode = true }: Props) {
    const [prompt, setPrompt] = useState('');
    const [editingSummary, setEditingSummary] = useState(false);
    const [modifiedSummary, setModifiedSummary] = useState('');

    // Sync modified summary with analysis result
    useEffect(() => {
        if (analysisResult) {
            setModifiedSummary(analysisResult.summary);
        }
    }, [analysisResult]);

    const handleValidate = () => {
        if (!prompt.trim()) return;
        if (!isExpertMode) {
            onSubmit(prompt);
        } else {
            onAnalyze(prompt);
        }
    };

    const handleDoneEditing = () => {
        // Re-analyze with user modifications
        onReanalyze(prompt, modifiedSummary);
        setEditingSummary(false);
    };

    const handleConfirm = () => {
        onSubmit(prompt, modifiedSummary);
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
                            <motion.button
                                className={styles.confirmBtn}
                                onClick={handleConfirm}
                                disabled={isAnalyzing}
                                whileHover={{ scale: isAnalyzing ? 1 : 1.03 }}
                                whileTap={{ scale: isAnalyzing ? 1 : 0.97 }}
                                style={{ opacity: isAnalyzing ? 0.6 : 1, cursor: isAnalyzing ? 'not-allowed' : 'pointer' }}
                            >
                                {isAnalyzing ? (
                                    <><Loader2 size={16} className={styles.spinner} /> Generating...</>
                                ) : (
                                    <>Confirm & Generate <Sparkles size={16} /></>
                                )}
                            </motion.button>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
