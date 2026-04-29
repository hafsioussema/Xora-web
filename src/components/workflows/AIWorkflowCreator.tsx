'use client';

import { useEffect, useState } from 'react';
import { Sparkles, Wand2, Loader2, Check, AlertCircle, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { workflowsApi, extractPaymentRequirement } from '@/lib/api/workflows';
import { N8nCanvasPreview } from '@/components/workflow/N8nCanvasPreview';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
import styles from '../../../app/dashboard/workflows/workflows.module.css';

interface AIWorkflowCreatorProps {
    token: string;
    onGenerated: (data: { workflow: any; explanation: string; suggestedName: string; prompt: string }) => Promise<void> | void;
    platform: string;
}

const WORKFLOW_GENERATION_MIN_PCTT = 10;
const WORKFLOW_GENERATION_MAX_PCTT = 45;

export default function AIWorkflowCreator({ token, onGenerated, platform }: AIWorkflowCreatorProps) {
    const { getAccountBalance } = useHederaWeb3();
    const [prompt, setPrompt] = useState('');
    const [generating, setGenerating] = useState(false);
    const [usingWorkflow, setUsingWorkflow] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [estimatePct, setEstimatePct] = useState<number | null>(null);
    const [currentBalance, setCurrentBalance] = useState<number | null>(null);
    const [showBuyCoins, setShowBuyCoins] = useState(false);
    const [result, setResult] = useState<any>(null);

    useEffect(() => {
        if (!token || !prompt.trim()) {
            setEstimatePct(null);
            return;
        }

        const timeout = setTimeout(async () => {
            try {
                const estimate = await workflowsApi.estimateAiGenerate(prompt, token);
                setEstimatePct(estimate.estimatedPct);
                setCurrentBalance(estimate.currentBalance);
            } catch {
                // Best-effort estimate for button label
            }
        }, 350);

        return () => clearTimeout(timeout);
    }, [prompt, token]);

    const handleGenerate = async () => {
        if (!prompt.trim()) return;

        setGenerating(true);
        setError(null);
        try {
            const estimate = await workflowsApi.estimateAiGenerate(prompt, token);
            setEstimatePct(estimate.estimatedPct);
            setCurrentBalance(estimate.currentBalance);

            if (!estimate.canAffordMinimum) {
                setError(
                    `Insufficient ${TOKEN_SYMBOL} balance: ${estimate.currentBalance} available, ${estimate.minimumPct} minimum required for this action.`,
                );
                setShowBuyCoins(true);
                return;
            }

            const data = await workflowsApi.aiGenerate({
                prompt,
                platform: platform === 'all' ? undefined : platform,
            }, token);

            if (data.success) {
                setResult(data);
            } else {
                setError((data as any).error || 'Generation failed');
            }
        } catch (err: any) {
            const payment = extractPaymentRequirement(err);
            if (payment.isPaymentRequired) {
                setError(payment.detail || payment.message);
                setShowBuyCoins(true);
            } else {
                setError(err.response?.data?.message || err.message || 'Failed to generate workflow');
            }
        } finally {
            setGenerating(false);
        }
    };

    return (
        <div className={styles.aiCreatorWrapper}>
            <div className={styles.aiHeader}>
                <div className={styles.aiBadge}>
                    <Sparkles size={14} />
                    <span>AI MAGIC MODE</span>
                </div>
                <h3 className={styles.aiTitle}>Describe your dream workflow</h3>
                <p className={styles.aiSubtitle}>
                    Our AI will analyze 50+ templates to architect the perfect solution for you.
                </p>
            </div>

            <div className={styles.promptContainer}>
                <textarea
                    className={styles.aiTextarea}
                    placeholder="e.g., Build a Telegram bot that uses OpenAI to analyze images and saves results to Google Sheets."
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    disabled={generating}
                    rows={4}
                />

                <button
                    className={styles.aiBtnGenerate}
                    onClick={handleGenerate}
                    disabled={generating || !prompt.trim()}
                >
                    {generating ? (
                        <>
                            <Loader2 size={18} className={styles.spinner} />
                            Generating Architectures...
                        </>
                    ) : (
                        <>
                            <Wand2 size={18} />
                            Generate with AI • {estimatePct ?? `${WORKFLOW_GENERATION_MIN_PCTT}-${WORKFLOW_GENERATION_MAX_PCTT}`} {TOKEN_SYMBOL}
                        </>
                    )}
                </button>

                {estimatePct !== null && (
                    <div className={styles.formHint}>
                        Estimated charge: {estimatePct} {TOKEN_SYMBOL}
                        {currentBalance !== null ? ` • Balance: ${currentBalance} ${TOKEN_SYMBOL}` : ''}
                    </div>
                )}
            </div>

            <AnimatePresence>
                {error && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={styles.aiError}
                    >
                        <AlertCircle size={16} />
                        <span>{error}</span>
                    </motion.div>
                )}

                {result && result.success && !generating && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className={styles.aiResultCard}
                    >
                        <div className={styles.aiResultHeader}>
                            <div className={styles.aiResultIcon}>
                                <Check size={20} />
                            </div>
                            <div>
                                <div className={styles.aiResultTitle}>{result.suggestedName}</div>
                                <div className={styles.aiResultStatus}>Successfully Architected</div>
                            </div>
                        </div>

                        <div className={styles.aiResultBody}>
                            <p>{result.explanation}</p>

                            <div className={styles.aiWorkflowPreview}>
                                <div className={styles.previewLabel}>Workflow Preview</div>
                                <N8nCanvasPreview workflowJson={result.workflow} height={300} />
                            </div>
                        </div>

                        <button
                            className={styles.aiBtnUse}
                            onClick={async () => {
                                setUsingWorkflow(true);
                                try {
                                    await onGenerated({ ...result, prompt });
                                } finally {
                                    setUsingWorkflow(false);
                                }
                            }}
                            disabled={usingWorkflow}
                        >
                            {usingWorkflow ? (
                                <>
                                    <Loader2 size={18} className={styles.spinner} />
                                    CREATING WORKFLOW...
                                </>
                            ) : (
                                <>
                                    USE THIS WORKFLOW
                                    <ArrowRight size={18} />
                                </>
                            )}
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

            <BuyCoinsModal
                isOpen={showBuyCoins}
                onClose={() => setShowBuyCoins(false)}
                onPurchaseComplete={async () => {
                    const balance = await getAccountBalance();
                    setCurrentBalance(Number(balance.pcttBalance || 0));
                }}
            />
        </div>
    );
}
