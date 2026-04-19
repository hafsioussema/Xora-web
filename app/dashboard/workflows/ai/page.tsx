'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { workflowsApi, extractPaymentRequirement } from '@/lib/api/workflows';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Wand2, ArrowRight, Loader2, Bot } from 'lucide-react';
import { N8nCanvasPreview } from '@/components/workflow/N8nCanvasPreview';
import { useHederaWeb3 } from '@/context/hedera-web3';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import WorkflowPageNav from '@/components/workflow/WorkflowPageNav';
import styles from '../workflows.module.css';

const AI_PROMPT_SUGGESTIONS = [
    'Create a lead intake workflow: webhook capture, enrich company info, route high-value leads to sales, then send a summary to Slack.',
    'Build a customer support triage flow that classifies incoming tickets, detects urgency, and sends escalations to the on-call channel.',
    'Generate a content pipeline: collect ideas from a form, draft posts with AI, request approval, and schedule publishing automatically.',
    'Design an invoice automation workflow: parse invoice emails, extract key fields, validate totals, and sync approved invoices to the database.',
    'Create an onboarding workflow that sends welcome emails, provisions access in tools, and notifies the manager when setup is complete.',
    'Build a monitoring workflow that checks API health every 5 minutes and sends alerts with incident context when failures are detected.',
];

const WORKFLOW_GENERATION_MIN_PCT = 10;
const WORKFLOW_GENERATION_MAX_PCT = 45;

export default function AIWorkflowCreationPage() {
    const router = useRouter();
    const { token } = useAuthStore();
    const { getAccountBalance } = useHederaWeb3();

    const [prompt, setPrompt] = useState('');
    const [generating, setGenerating] = useState(false);
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [estimatePct, setEstimatePct] = useState<number | null>(null);
    const [currentBalance, setCurrentBalance] = useState<number | null>(null);
    const [showBuyCoins, setShowBuyCoins] = useState(false);
    const [result, setResult] = useState<{ success: boolean; workflow: any; explanation: string; suggestedName: string } | null>(null);

    const canGenerate = useMemo(() => prompt.trim().length > 0 && !generating, [prompt, generating]);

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
        if (!token || !prompt.trim()) return;

        setGenerating(true);
        setError(null);
        setResult(null);

        try {
            const estimate = await workflowsApi.estimateAiGenerate(prompt, token);
            setEstimatePct(estimate.estimatedPct);
            setCurrentBalance(estimate.currentBalance);

            if (!estimate.canAffordMinimum) {
                setError(
                    `Insufficient PCT balance: ${estimate.currentBalance} available, ${estimate.minimumPct} minimum required for this action.`,
                );
                setShowBuyCoins(true);
                return;
            }

            const data = await workflowsApi.aiGenerate(
                {
                    prompt,
                },
                token,
            );

            if (data.success) {
                setResult(data);
            } else {
                setError('Generation failed. Please try a different prompt.');
            }
        } catch (err: any) {
            const payment = extractPaymentRequirement(err);
            if (payment.isPaymentRequired) {
                setError(payment.detail || payment.message);
                setShowBuyCoins(true);
            } else {
                setError(err?.response?.data?.message || err?.message || 'Failed to generate workflow');
            }
        } finally {
            setGenerating(false);
        }
    };

    const handleUseWorkflow = async () => {
        if (!token || !result?.workflow) return;

        setCreating(true);
        setError(null);
        try {
            const created = await workflowsApi.createWorkflow(
                {
                    name: result.suggestedName || `AI Workflow ${Date.now()}`,
                    triggerType: 'manual',
                    templateId: 'manual',
                    prompt,
                    metadata: {
                        aiGeneratedWorkflow: result.workflow,
                        aiExplanation: result.explanation,
                        isAiGenerated: true,
                    },
                },
                token,
            );

            router.push(`/dashboard/workflows/${created._id}/edit`);
        } catch (err: any) {
            setError(err?.response?.data?.message || err?.message || 'Failed to create workflow from AI result');
        } finally {
            setCreating(false);
        }
    };

    return (
        <div className={styles.shell}>
            <div className={styles.content}>
                <div className={styles.aiPageBackdrop} />

                <WorkflowPageNav
                    onBack={() => router.push('/dashboard/workflows')}
                    backLabel="Back to Workflows"
                    currentLabel="AI Creation"
                />

                <header className={styles.aiPageHeader}>
                    <div className={styles.aiPageTitleWrap}>
                        <div className={styles.aiPageBadge}>
                            <Sparkles size={14} />
                            AI CREATION STUDIO
                        </div>
                        <h1 className={styles.aiPageTitle}>Describe your workflow, then launch into the editor</h1>
                        <p className={styles.aiPageSubtitle}>From idea to editable NeuralOS canvas in one flow.</p>
                    </div>
                </header>

                <div className={styles.aiPageGrid}>
                    <section className={styles.aiPageCard}>
                        <div className={styles.aiCardHead}>
                            <Bot size={18} />
                            <span>Workflow Brief</span>
                        </div>

                        <textarea
                            className={styles.aiPageTextarea}
                            placeholder="Ex: Build a support triage workflow that classifies incoming requests, searches a knowledge base, and escalates urgent issues."
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            rows={7}
                            disabled={generating || creating}
                        />

                        <div className={styles.aiSuggestionsWrap}>
                            <div className={styles.aiSuggestionsTitle}>
                                <Sparkles size={13} />
                                Suggested prompts
                            </div>
                            <div className={styles.aiSuggestionsGrid}>
                                {AI_PROMPT_SUGGESTIONS.map((suggestion) => (
                                    <button
                                        key={suggestion}
                                        type="button"
                                        className={styles.aiSuggestionChip}
                                        onClick={() => setPrompt(suggestion)}
                                        disabled={generating || creating}
                                    >
                                        {suggestion}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button className={styles.aiPageGenerateBtn} onClick={handleGenerate} disabled={!canGenerate || creating}>
                            {generating ? (
                                <>
                                    <Loader2 size={18} className={styles.spinner} />
                                    Generating workflow...
                                </>
                            ) : (
                                <>
                                    <Wand2 size={18} />
                                    Generate with AI • {estimatePct ?? `${WORKFLOW_GENERATION_MIN_PCT}-${WORKFLOW_GENERATION_MAX_PCT}`} PCT
                                </>
                            )}
                        </button>

                        {estimatePct !== null && (
                            <div className={styles.formHint}>
                                Estimated charge: {estimatePct} PCT
                                {currentBalance !== null ? ` • Balance: ${currentBalance} PCT` : ''}
                            </div>
                        )}

                    </section>

                    <section className={styles.aiPageCard}>
                        <div className={styles.aiCardHead}>
                            <Sparkles size={18} />
                            <span>AI Result</span>
                        </div>

                        <AnimatePresence mode="wait">
                            {!result ? (
                                <motion.div
                                    key="empty"
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -8 }}
                                    className={styles.aiResultEmpty}
                                >
                                    <p>Generate a workflow to preview its architecture and use it in the editor.</p>
                                </motion.div>
                            ) : (
                                <motion.div
                                    key="result"
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -8 }}
                                    className={styles.aiResultReady}
                                >
                                    <h3 className={styles.aiResultName}>{result.suggestedName}</h3>
                                    <p className={styles.aiResultText}>{result.explanation}</p>

                                    <div className={styles.aiPreviewWrap}>
                                        <N8nCanvasPreview workflowJson={result.workflow} height={340} />
                                    </div>

                                    <button className={styles.aiUseBtn} onClick={handleUseWorkflow} disabled={creating || generating}>
                                        {creating ? (
                                            <>
                                                <Loader2 size={18} className={styles.spinner} />
                                                Creating workflow...
                                            </>
                                        ) : (
                                            <>
                                                Use This Workflow
                                                <ArrowRight size={16} />
                                            </>
                                        )}
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </section>
                </div>

                {error && <div className={styles.aiGlobalError}>{error}</div>}

                <BuyCoinsModal
                    isOpen={showBuyCoins}
                    onClose={() => setShowBuyCoins(false)}
                    onPurchaseComplete={async () => {
                        const balance = await getAccountBalance();
                        setCurrentBalance(Number(balance.pcttBalance || 0));
                    }}
                />
            </div>
        </div>
    );
}
