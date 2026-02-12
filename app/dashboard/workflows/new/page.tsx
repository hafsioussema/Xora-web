'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { workflowsApi } from '@/lib/api/workflows';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Bot, MessageSquare, Sparkles, ArrowRight,
    Check, Loader2, Rocket
} from 'lucide-react';
import styles from '../workflows.module.css';

/**
 * New Workflow Wizard — 3-step setup
 * Step 1: Bot name + platform selection
 * Step 2: AI behavior prompt
 * Step 3: Connect credentials + review + launch
 */
export default function NewWorkflowPage() {
    const router = useRouter();
    const { token } = useAuthStore();
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [formData, setFormData] = useState({
        name: '',
        triggerType: 'telegram',
        prompt: '',
        telegramToken: ''
    });

    /**
     * Submit the workflow creation request
     */
    const handleCreate = async () => {
        if (!token) {
            setError('You must be logged in to create a workflow. Please log in first.');
            return;
        }
        setLoading(true);
        setError(null);
        try {
            await workflowsApi.createWorkflow({
                name: formData.name,
                triggerType: formData.triggerType as 'telegram',
                prompt: formData.prompt,
                metadata: {
                    telegramBotToken: formData.telegramToken,
                    prompt: formData.prompt
                }
            }, token);
            router.push('/dashboard/workflows');
        } catch (err) {
            const msg = err instanceof Error ? err.message : 'Failed to create workflow';
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    const stepLabels = ['Setup', 'Configure', 'Deploy'];

    return (
        <div className={styles.shell}>
            {/* ─── Ambient Background ─── */}
            <div className={styles.bgOrb1} />
            <div className={styles.bgOrb2} />
            <div className={styles.bgOrb3} />
            <div className={styles.bgGrid} />

            <div className={styles.wizardWrapper}>
                <div className={styles.wizard}>
                    {/* ─── Step Progress ─── */}
                    <div className={styles.stepProgress}>
                        {[1, 2, 3].map((s, i) => (
                            <div key={s} style={{ display: 'flex', alignItems: 'center' }}>
                                <div style={{ position: 'relative' }}>
                                    <div className={`${styles.stepDot} ${step > s ? styles.stepDotDone :
                                        step === s ? styles.stepDotActive : ''
                                        }`}>
                                        {step > s ? <Check size={14} /> : s}
                                    </div>
                                    <span className={`${styles.stepLabel} ${step === s ? styles.stepLabelActive : ''}`}>
                                        {stepLabels[i]}
                                    </span>
                                </div>
                                {i < 2 && (
                                    <div className={styles.stepLine}>
                                        <div
                                            className={styles.stepLineFill}
                                            style={{ width: step > s ? '100%' : '0%' }}
                                        />
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* ─── Wizard Card ─── */}
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={step}
                            initial={{ opacity: 0, x: 30 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -30 }}
                            transition={{ duration: 0.3 }}
                            className={styles.wizardCard}
                        >
                            {/* ═══ STEP 1: Bot Configuration ═══ */}
                            {step === 1 && (
                                <>
                                    <div className={styles.wizardHeader}>
                                        <div className={`${styles.wizardIcon} ${styles.wizardIconCyan}`}>
                                            <Bot size={28} />
                                        </div>
                                        <h2 className={styles.wizardTitle}>Bot Configuration</h2>
                                        <p className={styles.wizardSubtitle}>
                                            Name your intelligent agent and select its primary workspace.
                                        </p>
                                    </div>

                                    <div className={styles.formGroup}>
                                        <label className={styles.formLabel}>Bot Name</label>
                                        <input
                                            type="text"
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            className={styles.formInput}
                                            placeholder="e.g., Customer Support Architect"
                                        />
                                    </div>

                                    <div className={styles.formGroup}>
                                        <label className={styles.formLabel}>Select Platform</label>
                                        <div className={styles.platformGrid}>
                                            <button
                                                className={`${styles.platformOption} ${formData.triggerType === 'telegram' ? styles.platformSelected : ''}`}
                                                onClick={() => setFormData({ ...formData, triggerType: 'telegram' })}
                                            >
                                                <div className={`${styles.platformIcon} ${styles.platformIconTelegram}`}>
                                                    <MessageSquare size={18} />
                                                </div>
                                                <div>
                                                    <div className={styles.platformName}>Telegram</div>
                                                    <div className={styles.platformSub}>Direct integration</div>
                                                </div>
                                                {formData.triggerType === 'telegram' && (
                                                    <div className={styles.platformCheck}>
                                                        <Check size={12} />
                                                    </div>
                                                )}
                                            </button>
                                            <button
                                                disabled
                                                className={styles.platformOption}
                                            >
                                                <div className={`${styles.platformIcon} ${styles.platformIconWhatsApp}`}>
                                                    <MessageSquare size={18} />
                                                </div>
                                                <div>
                                                    <div className={styles.platformName}>WhatsApp</div>
                                                    <div className={styles.platformSub}>Coming soon</div>
                                                </div>
                                            </button>
                                        </div>
                                    </div>

                                    <button
                                        disabled={!formData.name.trim()}
                                        onClick={() => setStep(2)}
                                        className={`${styles.btnNext} ${styles.btnFull}`}
                                    >
                                        CONTINUE TO TRAINING
                                        <ArrowRight size={16} />
                                    </button>
                                </>
                            )}

                            {/* ═══ STEP 2: AI Behavior ═══ */}
                            {step === 2 && (
                                <>
                                    <div className={styles.wizardHeader}>
                                        <div className={`${styles.wizardIcon} ${styles.wizardIconPurple}`}>
                                            <Sparkles size={28} />
                                        </div>
                                        <h2 className={styles.wizardTitle}>AI Behavior</h2>
                                        <p className={styles.wizardSubtitle}>
                                            Describe how your agent should respond, its personality, and knowledge base.
                                        </p>
                                    </div>

                                    <div className={styles.formGroup}>
                                        <label className={styles.formLabel}>System Prompt</label>
                                        <textarea
                                            value={formData.prompt}
                                            onChange={(e) => setFormData({ ...formData, prompt: e.target.value })}
                                            className={styles.formTextarea}
                                            placeholder="e.g., Act as a knowledgeable support agent for a crypto exchange. Answer questions about fees, listing process, and security best practices. If unsure, escalate to a human representative."
                                        />
                                    </div>

                                    <div className={styles.wizardActions}>
                                        <button onClick={() => setStep(1)} className={styles.btnBack}>
                                            Back
                                        </button>
                                        <button
                                            disabled={!formData.prompt.trim()}
                                            onClick={() => setStep(3)}
                                            className={styles.btnNext}
                                        >
                                            Continue
                                            <ArrowRight size={16} />
                                        </button>
                                    </div>
                                </>
                            )}

                            {/* ═══ STEP 3: Connect & Launch ═══ */}
                            {step === 3 && (
                                <>
                                    <div className={styles.wizardHeader}>
                                        <div className={`${styles.wizardIcon} ${styles.wizardIconGreen}`}>
                                            <Rocket size={28} />
                                        </div>
                                        <h2 className={styles.wizardTitle}>Connect & Launch</h2>
                                        <p className={styles.wizardSubtitle}>
                                            Provide your Telegram Bot Token and deploy your agent.
                                        </p>
                                    </div>

                                    <div className={styles.formGroup}>
                                        <label className={styles.formLabel}>Bot Token</label>
                                        <input
                                            type="password"
                                            value={formData.telegramToken}
                                            onChange={(e) => setFormData({ ...formData, telegramToken: e.target.value })}
                                            className={`${styles.formInput} ${styles.formInputMono}`}
                                            placeholder="123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11"
                                        />
                                        <p className={styles.formHint}>
                                            Get this from{' '}
                                            <a
                                                href="https://t.me/BotFather"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={styles.formHintLink}
                                            >
                                                @BotFather
                                            </a>{' '}
                                            on Telegram
                                        </p>
                                    </div>

                                    {/* Review */}
                                    <div className={styles.reviewBox}>
                                        <div className={styles.reviewRow}>
                                            <span className={styles.reviewLabel}>Name</span>
                                            <span className={styles.reviewValue}>{formData.name}</span>
                                        </div>
                                        <div className={styles.reviewRow}>
                                            <span className={styles.reviewLabel}>Platform</span>
                                            <span className={styles.reviewValue}>{formData.triggerType}</span>
                                        </div>
                                        <div className={styles.reviewRow}>
                                            <span className={styles.reviewLabel}>Prompt</span>
                                            <span className={styles.reviewValue}>
                                                {formData.prompt.length > 100
                                                    ? `${formData.prompt.substring(0, 100)}…`
                                                    : formData.prompt}
                                            </span>
                                        </div>
                                    </div>

                                    {error && (
                                        <p style={{ color: 'var(--neon-magenta)', fontSize: '0.85rem', marginBottom: '16px' }}>
                                            {error}
                                        </p>
                                    )}

                                    <div className={styles.wizardActions}>
                                        <button onClick={() => setStep(2)} className={styles.btnBack}>
                                            Back
                                        </button>
                                        <button
                                            disabled={!formData.telegramToken.trim() || loading}
                                            onClick={handleCreate}
                                            className={styles.btnNext}
                                        >
                                            {loading ? (
                                                <Loader2 size={18} className={styles.spinner} />
                                            ) : (
                                                <>
                                                    <Rocket size={16} />
                                                    Launch Agent
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </>
                            )}
                        </motion.div>
                    </AnimatePresence>

                    {/* ─── AI Badge ─── */}
                    <div style={{ textAlign: 'center', marginTop: '24px' }}>
                        <span className={styles.aiBadge}>
                            <span className={styles.aiBadgeDot} />
                            AI Core: Groq llama-3.1-70b Ready
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
