'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Sparkles, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import styles from './PromptInput.module.css';

interface IntentResult {
    status: 'valid' | 'warning';
    confidence: number;
    reformulation: string;
    template: string;
    features: string[];
}

interface Props {
    onSubmit: (prompt: string) => void;
}

export default function PromptInput({ onSubmit }: Props) {
    const [prompt, setPrompt] = useState('');
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [result, setResult] = useState<IntentResult | null>(null);

    const handleSubmit = () => {
        if (!prompt.trim()) return;
        setIsAnalyzing(true);
        setResult(null);

        // Simulate AI intent validation
        setTimeout(() => {
            setResult({
                status: 'valid',
                confidence: 97,
                reformulation: 'Create an ERC20 token named "PromptToken" (PCT) with a max supply of 1,000,000 tokens, including burn functionality and owner-only minting privileges.',
                template: 'ERC20 + Burnable + Ownable',
                features: ['Minting', 'Burning', 'Access Control', 'Supply Cap'],
            });
            setIsAnalyzing(false);
        }, 2500);
    };

    const handleConfirm = () => {
        if (result) onSubmit(prompt);
    };

    const suggestions = [
        'Create an ERC20 token with burn and mint',
        'Build a voting contract for DAO governance',
        'Design an escrow contract with dispute resolution',
        'Create a multi-sig wallet with 3/5 approval',
    ];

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
                />
                <div className={styles.inputFooter}>
                    <span className={styles.charCount}>{prompt.length}/500</span>
                    <motion.button
                        className={styles.submitBtn}
                        onClick={handleSubmit}
                        disabled={!prompt.trim() || isAnalyzing}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                    >
                        {isAnalyzing ? (
                            <Loader2 size={16} className={styles.spinner} />
                        ) : (
                            <Send size={16} />
                        )}
                        <span>{isAnalyzing ? 'Analyzing...' : 'Validate Intent'}</span>
                    </motion.button>
                </div>
            </div>

            {/* Quick Suggestions */}
            {!result && !isAnalyzing && (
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

            {/* Validation Result */}
            <AnimatePresence>
                {result && (
                    <motion.div
                        className={styles.result}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                    >
                        {/* Header */}
                        <div className={styles.resultHeader}>
                            {result.status === 'valid' ? (
                                <CheckCircle2 size={18} className={styles.resultValid} />
                            ) : (
                                <AlertCircle size={18} className={styles.resultWarning} />
                            )}
                            <span>Intent {result.status === 'valid' ? 'Validated' : 'Needs Review'}</span>
                            <div className={styles.confidence}>
                                <div className={styles.confidenceBar}>
                                    <motion.div
                                        className={styles.confidenceFill}
                                        initial={{ width: 0 }}
                                        animate={{ width: `${result.confidence}%` }}
                                        transition={{ duration: 1, delay: 0.3 }}
                                    />
                                </div>
                                <span>{result.confidence}%</span>
                            </div>
                        </div>

                        {/* Reformulation */}
                        <div className={styles.reformulation}>
                            <span className={styles.reformLabel}>AI Reformulation:</span>
                            <p>{result.reformulation}</p>
                        </div>

                        {/* Template & Features */}
                        <div className={styles.resultMeta}>
                            <div className={styles.metaItem}>
                                <span className={styles.metaLabel}>Template Match</span>
                                <span className={styles.metaValue}>{result.template}</span>
                            </div>
                            <div className={styles.features}>
                                {result.features.map((f) => (
                                    <span key={f} className={styles.featureTag}>{f}</span>
                                ))}
                            </div>
                        </div>

                        {/* Confirm */}
                        <motion.button
                            className={styles.confirmBtn}
                            onClick={handleConfirm}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                        >
                            Confirm & Generate
                            <Sparkles size={16} />
                        </motion.button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
