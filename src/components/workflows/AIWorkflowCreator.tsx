'use client';

import { useState } from 'react';
import { Sparkles, Wand2, Loader2, Check, AlertCircle, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { workflowsApi } from '@/lib/api/workflows';
import { N8nCanvasPreview } from '@/components/workflow/N8nCanvasPreview';
import styles from '../../../app/dashboard/workflows/workflows.module.css';

interface AIWorkflowCreatorProps {
    token: string;
    onGenerated: (data: { workflow: any; explanation: string; suggestedName: string; prompt: string }) => Promise<void> | void;
    platform: string;
}

export default function AIWorkflowCreator({ token, onGenerated, platform }: AIWorkflowCreatorProps) {
    const [prompt, setPrompt] = useState('');
    const [generating, setGenerating] = useState(false);
    const [usingWorkflow, setUsingWorkflow] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<any>(null);

    const handleGenerate = async () => {
        if (!prompt.trim()) return;

        setGenerating(true);
        setError(null);
        try {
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
            setError(err.response?.data?.message || err.message || 'Failed to generate workflow');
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
                            Generate with AI
                        </>
                    )}
                </button>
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
        </div>
    );
}
