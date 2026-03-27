'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { workflowsApi } from '@/lib/api/workflows';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Wand2, ArrowRight, Loader2, Bot, ChevronLeft } from 'lucide-react';
import { N8nCanvasPreview } from '@/components/workflow/N8nCanvasPreview';
import styles from '../workflows.module.css';

export default function AIWorkflowCreationPage() {
    const router = useRouter();
    const { token } = useAuthStore();

    const [prompt, setPrompt] = useState('');
    const [platform, setPlatform] = useState<'telegram' | 'whatsapp' | 'discord' | 'all'>('all');
    const [generating, setGenerating] = useState(false);
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<{ success: boolean; workflow: any; explanation: string; suggestedName: string } | null>(null);

    const canGenerate = useMemo(() => prompt.trim().length > 0 && !generating, [prompt, generating]);

    const handleGenerate = async () => {
        if (!token || !prompt.trim()) return;

        setGenerating(true);
        setError(null);
        setResult(null);

        try {
            const data = await workflowsApi.aiGenerate(
                {
                    prompt,
                    platform: platform === 'all' ? undefined : platform,
                },
                token,
            );

            if (data.success) {
                setResult(data);
            } else {
                setError('Generation failed. Please try a different prompt.');
            }
        } catch (err: any) {
            setError(err?.response?.data?.message || err?.message || 'Failed to generate workflow');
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

                <header className={styles.aiPageHeader}>
                    <button className={styles.aiBackBtn} onClick={() => router.push('/dashboard/workflows')}>
                        <ChevronLeft size={16} />
                        Back to Workflows
                    </button>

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

                        <div className={styles.aiPlatformRow}>
                            {(['all', 'telegram', 'whatsapp', 'discord'] as const).map((p) => (
                                <button
                                    key={p}
                                    className={`${styles.aiPlatformBtn} ${platform === p ? styles.aiPlatformBtnActive : ''}`}
                                    onClick={() => setPlatform(p)}
                                >
                                    {p.toUpperCase()}
                                </button>
                            ))}
                        </div>

                        <textarea
                            className={styles.aiPageTextarea}
                            placeholder="Ex: Build a Telegram bot that classifies incoming requests, searches a knowledge base, and sends alerts for urgent issues."
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            rows={7}
                            disabled={generating || creating}
                        />

                        <button className={styles.aiPageGenerateBtn} onClick={handleGenerate} disabled={!canGenerate || creating}>
                            {generating ? (
                                <>
                                    <Loader2 size={18} className={styles.spinner} />
                                    Generating workflow...
                                </>
                            ) : (
                                <>
                                    <Wand2 size={18} />
                                    Generate with AI
                                </>
                            )}
                        </button>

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
            </div>
        </div>
    );
}
