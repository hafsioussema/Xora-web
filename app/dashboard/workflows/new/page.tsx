'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { apiService } from '@/services/api';
import { useAuthStore } from '@/context/auth';
import { workflowsApi, Template } from '@/lib/api/workflows';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Bot, MessageSquare, Sparkles, ArrowRight,
    Check, Loader2, Rocket, FileJson, Layout
} from 'lucide-react';
import styles from '../workflows.module.css';

/**
 * New Workflow Wizard — 3-step setup
 * Step 1: Bot name + platform + template selection
 * Step 2: AI behavior prompt
 * Step 3: Connect credentials + review + launch
 */
export default function NewWorkflowPage() {
    const router = useRouter();
    const { token, user } = useAuthStore();
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [templates, setTemplates] = useState<Template[]>([]);
    const [loadingTemplates, setLoadingTemplates] = useState(false);

    const [formData, setFormData] = useState<{
        name: string;
        triggerType: string;
        templateId: string;
        prompt: string;
        telegramToken: string;
        metadata: Record<string, any>;
    }>({
        name: '',
        triggerType: 'telegram',
        templateId: '',
        prompt: '',
        telegramToken: '',
        metadata: {}
    });

    useEffect(() => {
        if (token) {
            setLoadingTemplates(true);
            workflowsApi.getTemplates(token)
                .then((data) => {
                    // Check if templates exist, default to empty array if not
                    const telegramTemplates = data.templates?.telegram || [];
                    setTemplates(telegramTemplates);

                    // Select first template by default if available and no template selected
                    setFormData(prev => {
                        if (telegramTemplates.length > 0 && !prev.templateId) {
                            // Pre-populate metadata with config field defaults
                            const firstTpl = telegramTemplates[0];
                            const defaultMeta: Record<string, any> = {};
                            firstTpl.configFields?.forEach((f: any) => {
                                if (f.default !== undefined) {
                                    defaultMeta[f.key] = f.default;
                                }
                            });
                            return { ...prev, templateId: firstTpl.id, metadata: { ...defaultMeta, ...prev.metadata } };
                        }
                        return prev;
                    });
                })
                .catch(err => {
                    console.error('Failed to load templates', err);
                    setError('Failed to load templates. Please try refreshing the page.');
                })
                .finally(() => setLoadingTemplates(false));
        }
    }, [token]);

    // Derive initial connected state from user profile or URL param
    const [sheetsConnected, setSheetsConnected] = useState(false);
    const [gmailConnected, setGmailConnected] = useState(false);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    // Sync connection status with user profile
    useEffect(() => {
        if (user) {
            const hasSheets = !!(user.n8nCredentials?.googleSheetsOAuth2Api || user.googleTokens?.n8nCredentialId);
            const hasGmail = !!(user.n8nCredentials?.gmailOAuth2);

            setSheetsConnected(hasSheets);
            setGmailConnected(hasGmail);
        }
    }, [user]);

    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const googleStatus = urlParams.get('google_connected');
        const errorParam = urlParams.get('error');

        if (googleStatus === 'true') {
            setSuccessMessage('✅ Google account connected! All services (Sheets & Gmail) are ready.');

            // Force refresh user profile to get the new credentials
            apiService.getCurrentUser().then(updatedUser => {
                useAuthStore.getState().setUser(updatedUser);
            });

            // Clean URL
            window.history.replaceState({}, document.title, window.location.pathname);
        } else if (errorParam) {
            setError('Failed to connect Google account. Please try again.');
            window.history.replaceState({}, document.title, window.location.pathname);
        }
    }, []);

    /* ─── Dynamic Field Helper ─── */
    const renderConfigField = (field: any, value: any, onChange: (val: any) => void) => {
        const handleOAuth = async (type: string) => {
            if (!token) {
                setError('You must be logged in to connect Google. Please refresh and try again.');
                return;
            }

            try {
                // Make authenticated API call to get OAuth URL
                const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
                const response = await fetch(`${apiUrl}/google-auth/authorize`, {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                    },
                });

                if (!response.ok) {
                    throw new Error('Failed to initiate OAuth');
                }

                const data = await response.json();

                // Redirect to Google OAuth consent screen
                window.location.href = data.authUrl;
            } catch (err) {
                console.error('OAuth error:', err);
                setError('Failed to start Google connection. Please try again.');
            }
        };

        // Hide specific fields based on template
        if (field.key === 'SHEET_NAME' && ['telegram-faq', 'telegram-lead-collector'].includes(formData.templateId)) {
            return null;
        }

        const isOAuthTemplate = ['telegram-faq', 'telegram-lead-collector', 'telegram-appointment'].includes(formData.templateId);

        switch (field.type) {
            case 'textarea':
                return (
                    <div key={field.key} className={styles.formGroup}>
                        <label className={styles.label}>
                            {field.label} {field.required && <span className={styles.required}>*</span>}
                        </label>
                        <textarea
                            className={styles.textarea}
                            rows={field.rows || 3}
                            placeholder={field.placeholder}
                            value={value || field.default || ''}
                            onChange={(e) => onChange(e.target.value)}
                        />
                        {field.help && <p className={styles.formHint}>{field.help}</p>}
                    </div>
                );

            case 'select':
                return (
                    <div key={field.key} className={styles.formGroup}>
                        <label className={styles.label}>
                            {field.label} {field.required && <span className={styles.required}>*</span>}
                        </label>
                        <select
                            className={styles.input} // Reusing input style for select
                            value={value || field.default || ''}
                            onChange={(e) => onChange(e.target.value)}
                            style={{ appearance: 'auto', paddingRight: '1rem' }}
                        >
                            {field.options?.map((opt: string) => (
                                <option key={opt} value={opt}>{opt}</option>
                            ))}
                        </select>
                    </div>
                );

            case 'googleSheet':
            case 'googleCalendar':
            case 'email': // Treat email as text but with email type
            case 'text':
                // Special handling for OAuth types in 'googleSheet' config type
                if (field.requiresOAuth) {
                    const isConnected = field.oauthType === 'gmail' ? gmailConnected : sheetsConnected;
                    return (
                        <div key={field.key} className={styles.formGroup}>
                            <label className={styles.label}>{field.label}</label>
                            <div className={styles.oauthRow}>
                                {isConnected ? (
                                    <button
                                        type="button"
                                        style={{
                                            width: '100%',
                                            height: '52px',
                                            background: 'rgba(0, 255, 150, 0.1)',
                                            border: '1px solid rgba(0, 255, 150, 0.3)',
                                            borderRadius: '14px',
                                            color: '#00ff96',
                                            fontWeight: 700,
                                            fontSize: '0.9rem',
                                            cursor: 'default',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '10px',
                                        }}
                                        disabled
                                    >
                                        <Check size={18} /> Account Connected
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className={styles.btnOAuth}
                                        onClick={() => handleOAuth(field.oauthType)}
                                    >
                                        <span className={styles.oauthIcon}>🔗</span>
                                        Connect
                                    </button>
                                )}
                                {!isOAuthTemplate && (
                                    <input
                                        type="text"
                                        className={styles.input}
                                        placeholder={field.placeholder || (field.oauthType === 'gmail' ? "Sender Email..." : "Paste ID here...")}
                                        value={value || ''}
                                        onChange={(e) => onChange(e.target.value)}
                                        style={{ flex: 1 }}
                                    />
                                )}
                            </div>
                            <p className={styles.formHint}>
                                {isConnected
                                    ? (field.oauthType === 'gmail' ? 'Gmail connected!' : 'Google connected!')
                                    : (field.help || 'Connect account to continue.')}
                            </p>
                        </div >
                    );
                }
            // Fallthrough for normal text/email inputs
            case 'number':
                return (
                    <div key={field.key} className={styles.formGroup}>
                        <label className={styles.label}>
                            {field.label} {field.required && <span className={styles.required}>*</span>}
                        </label>
                        <input
                            type={field.type === 'number' ? 'number' : field.type === 'email' ? 'email' : 'text'}
                            className={styles.input}
                            min={field.min}
                            max={field.max}
                            placeholder={field.placeholder}
                            value={value || field.default || ''}
                            onChange={(e) => onChange(field.type === 'number' ? Number(e.target.value) : e.target.value)}
                        />
                        {field.help && <p className={styles.formHint}>{field.help}</p>}
                    </div>
                );

            case 'commandList':
                const items = Array.isArray(value) ? value : (field.default || []);
                const addItem = () => onChange([...items, { command: '', description: '', response: '' }]);
                const updateItem = (idx: number, key: string, val: string) => {
                    const newItems = [...items];
                    newItems[idx] = { ...newItems[idx], [key]: val };
                    onChange(newItems);
                };
                const removeItem = (idx: number) => {
                    onChange(items.filter((_: any, i: number) => i !== idx));
                };

                return (
                    <div key={field.key} className={styles.formGroup}>
                        <label className={styles.label}>{field.label}</label>
                        <div className={styles.commandList}>
                            {items.map((item: any, idx: number) => (
                                <div key={idx} className={styles.commandCard}>
                                    <div className={styles.commandHeader}>
                                        <span className={styles.commandIndex}>#{idx + 1}</span>
                                        <button type="button" onClick={() => removeItem(idx)} className={styles.btnRemove}>×</button>
                                    </div>
                                    <div className={styles.grid2}>
                                        <input
                                            className={styles.input}
                                            placeholder="/command"
                                            value={item.command}
                                            onChange={(e) => updateItem(idx, 'command', e.target.value)}
                                        />
                                        <input
                                            className={styles.input}
                                            placeholder="Description"
                                            value={item.description}
                                            onChange={(e) => updateItem(idx, 'description', e.target.value)}
                                        />
                                    </div>
                                    <textarea
                                        className={styles.textarea}
                                        rows={2}
                                        placeholder="Response message..."
                                        value={item.response}
                                        onChange={(e) => updateItem(idx, 'response', e.target.value)}
                                        style={{ marginTop: '8px' }}
                                    />
                                </div>
                            ))}
                            <button type="button" className={styles.btnAddCommand} onClick={addItem}>
                                + Add Command
                            </button>
                        </div>
                    </div>
                );

            default:
                return null;
        }
    };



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
                templateId: formData.templateId,
                prompt: formData.prompt,
                metadata: {
                    ...formData.metadata, // Spread dynamic metadata
                    telegramBotToken: formData.telegramToken,
                    prompt: formData.prompt // Include prompt if it exists (for generic templates)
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

    const selectedTemplate = templates.find(t => t.id === formData.templateId);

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
                                            Name your intelligent agent, choose a platform, and select a template.
                                        </p>
                                    </div>

                                    {/* ─── Success Message ─── */}
                                    {successMessage && (
                                        <div style={{
                                            padding: '12px 16px',
                                            background: 'rgba(0, 255, 150, 0.1)',
                                            border: '1px solid rgba(0, 255, 150, 0.3)',
                                            borderRadius: '12px',
                                            marginBottom: '24px',
                                            color: '#00ff96',
                                            fontSize: '0.85rem',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px'
                                        }}>
                                            <Check size={16} />
                                            {successMessage}
                                        </div>
                                    )}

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

                                    {/* ─── Template Selection ─── */}
                                    <div className={styles.formGroup}>
                                        <label className={styles.formLabel}>Select Template</label>

                                        {loadingTemplates ? (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#666' }}>
                                                <Loader2 size={16} className={styles.spinner} /> Loading templates...
                                            </div>
                                        ) : (
                                            <div className={styles.templateGrid}>
                                                {templates.map((tpl) => (
                                                    <div
                                                        key={tpl.id}
                                                        className={`${styles.templateCard} ${formData.templateId === tpl.file.replace('.json', '') ? styles.templateSelected : ''} ${formData.templateId === tpl.id ? styles.templateSelected : ''}`}
                                                        onClick={() => {
                                                            // Pre-populate metadata with config field defaults for the selected template
                                                            const defaultMeta: Record<string, any> = {};
                                                            tpl.configFields?.forEach((f: any) => {
                                                                if (f.default !== undefined) {
                                                                    defaultMeta[f.key] = f.default;
                                                                }
                                                            });
                                                            setFormData({ ...formData, templateId: tpl.id, metadata: { ...defaultMeta, ...formData.metadata } });
                                                        }}
                                                        style={{
                                                            padding: '12px',
                                                            border: '1px solid var(--border)',
                                                            borderRadius: '8px',
                                                            background: formData.templateId === tpl.id ? 'var(--bg-subtle-active)' : 'var(--bg-subtle)',
                                                            borderColor: formData.templateId === tpl.id ? 'var(--neon-cyan)' : 'var(--border)',
                                                            cursor: 'pointer',
                                                            transition: 'all 0.2s'
                                                        }}
                                                    >
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                                                            <span style={{ fontSize: '1.2rem' }}>{tpl.icon}</span>
                                                            {formData.templateId === tpl.id && <Check size={16} color="var(--neon-cyan)" />}
                                                        </div>
                                                        <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '4px' }}>{tpl.name}</div>
                                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>{tpl.description}</div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <button
                                        disabled={!formData.name.trim() || !formData.templateId}
                                        onClick={() => setStep(2)}
                                        className={`${styles.btnNext} ${styles.btnFull}`}
                                    >
                                        CONTINUE TO CONFIGURATION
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
                                        <h2 className={styles.wizardTitle}>Configuration</h2>
                                        <p className={styles.wizardSubtitle}>
                                            Configure the specific settings for your selected template.
                                        </p>
                                    </div>

                                    <div className={styles.formGrid}>
                                        {/* Dynamic Fields */}
                                        {selectedTemplate?.configFields?.map(field => (
                                            renderConfigField(
                                                field,
                                                formData.metadata?.[field.key],
                                                (val) => setFormData(prev => ({
                                                    ...prev,
                                                    metadata: { ...prev.metadata, [field.key]: val }
                                                }))
                                            )
                                        ))}

                                        {/* Fallback for templates without explicit config (e.g. intelligent) */}
                                        {(!selectedTemplate?.configFields || selectedTemplate.configFields.length === 0) && (
                                            <div className={styles.formGroup}>
                                                <label className={styles.formLabel}>System Prompt</label>
                                                <textarea
                                                    className={styles.formTextarea}
                                                    rows={6}
                                                    placeholder="You are a helpful assistant..."
                                                    value={formData.prompt}
                                                    onChange={(e) => setFormData({ ...formData, prompt: e.target.value })}
                                                />
                                            </div>
                                        )}
                                    </div>

                                    <div className={styles.wizardActions}>
                                        <button onClick={() => setStep(1)} className={styles.btnBack}>
                                            Back
                                        </button>
                                        <button
                                            onClick={() => setStep(3)}
                                            className={styles.btnNext}
                                            disabled={!formData.templateId} // TODO: Add better validation
                                        >
                                            Next Step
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
                                            <span className={styles.reviewLabel}>Template</span>
                                            <span className={styles.reviewValue}>
                                                {templates.find(t => t.id === formData.templateId)?.name || formData.templateId}
                                            </span>
                                        </div>
                                        <div className={styles.reviewRow}>
                                            <span className={styles.reviewLabel}>Prompt/Config</span>
                                            <span className={styles.reviewValue}>
                                                {formData.prompt.length > 50
                                                    ? `${formData.prompt.substring(0, 50)}…`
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
