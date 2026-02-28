'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiService } from '@/services/api';
import { useAuthStore } from '@/context/auth';
import { workflowsApi, Template } from '@/lib/api/workflows';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Bot, MessageSquare, Sparkles, ArrowRight,
    Check, Loader2, Rocket, FileJson, Layout,
    Upload, FileText, X, AlertCircle
} from 'lucide-react';
import styles from '../workflows.module.css';
import AIWorkflowCreator from '@/components/workflows/AIWorkflowCreator';
import { KnowledgeBaseUpload } from '@/components/KnowledgeBaseUpload';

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
    const [createdWorkflowDetails, setCreatedWorkflowDetails] = useState<any>(null);
    const [useAiMode, setUseAiMode] = useState(false);

    /** RAG: files collected at Step 2, uploaded after workflow creation */
    const [ragFiles, setRagFiles] = useState<File[]>([]);
    const [ragUploadStatus, setRagUploadStatus] = useState<'idle' | 'uploading' | 'done' | 'error'>('idle');

    const [templates, setTemplates] = useState<Template[]>([]);
    const [loadingTemplates, setLoadingTemplates] = useState(false);

    const [formData, setFormData] = useState<{
        name: string;
        triggerType: string;
        templateId: string;
        prompt: string;
        telegramToken: string;
        twilioAccountSid: string;
        twilioAuthToken: string;
        whatsappNumber: string;
        discordBotToken: string;
        discordApplicationId: string;
        discordPublicKey: string;
        metadata: Record<string, any>;
    }>({
        name: '',
        triggerType: 'telegram',
        templateId: '',
        prompt: '',
        telegramToken: '',
        twilioAccountSid: '',
        twilioAuthToken: '',
        whatsappNumber: '',
        discordBotToken: '',
        discordApplicationId: '',
        discordPublicKey: '',
        metadata: {}
    });

    /** Cached templates response (all platforms) */
    const [allTemplatesData, setAllTemplatesData] = useState<any>(null);

    useEffect(() => {
        if (token) {
            setLoadingTemplates(true);
            workflowsApi.getTemplates(token)
                .then((data) => {
                    setAllTemplatesData(data);
                    // Load templates for the default platform (telegram)
                    const platformTemplates = data.templates?.telegram || [];
                    setTemplates(platformTemplates);

                    // Select first template by default if available and no template selected
                    setFormData(prev => {
                        if (platformTemplates.length > 0 && !prev.templateId) {
                            const firstTpl = platformTemplates[0];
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

    /** Switch templates when platform changes */
    const handlePlatformChange = (platform: string) => {
        const platformTemplates = allTemplatesData?.templates?.[platform] || [];
        setTemplates(platformTemplates);

        // Auto-select first template of the new platform
        const firstTpl = platformTemplates[0];
        const defaultMeta: Record<string, any> = {};
        if (firstTpl) {
            firstTpl.configFields?.forEach((f: any) => {
                if (f.default !== undefined) {
                    defaultMeta[f.key] = f.default;
                }
            });
        }
        setFormData(prev => ({
            ...prev,
            triggerType: platform,
            templateId: firstTpl?.id || '',
            metadata: defaultMeta,
        }));
    };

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

    // AI Generation Handler
    const handleAiGenerated = (data: { workflow: any; explanation: string; suggestedName: string; prompt: string }) => {
        setFormData(prev => ({
            ...prev,
            name: data.suggestedName || prev.name,
            prompt: data.explanation || prev.prompt,
            metadata: {
                ...prev.metadata,
                aiGeneratedWorkflow: data.workflow,
                aiExplanation: data.explanation,
                isAiGenerated: true
            }
        }));
        setUseAiMode(false);
        setStep(2); // Proceed to review configuration
    };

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
                const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001') + '/api';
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
        if (field.key === 'SHEET_NAME' && ['telegram-faq', 'telegram-lead-collector', 'whatsapp-faq', 'whatsapp-lead-collector', 'discord-faq', 'discord-lead-collector'].includes(formData.templateId)) {
            return null;
        }

        const isOAuthTemplate = ['telegram-faq', 'telegram-lead-collector', 'telegram-appointment', 'whatsapp-faq', 'whatsapp-lead-collector', 'whatsapp-appointment', 'discord-faq', 'discord-lead-collector', 'discord-appointment'].includes(formData.templateId);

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
    /**
     * Upload collected RAG files to the backend after workflow creation
     */
    const uploadRagFiles = async (workflowId: string, authToken: string) => {
        if (ragFiles.length === 0) return;
        setRagUploadStatus('uploading');
        const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001') + '/api';

        try {
            // 1. Create the Knowledge Base first
            const kbRes = await fetch(`${apiUrl}/rag/knowledge-bases`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${authToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    workflowId,
                    name: `KB for ${formData.name}`,
                    description: 'Knowledge base for RAG agent'
                }),
            });

            if (!kbRes.ok) {
                throw new Error('Failed to create knowledge base container');
            }

            const kbData = await kbRes.json();
            const kbId = kbData.knowledgeBase?._id || kbData.knowledgeBase?.id;

            if (!kbId) {
                throw new Error('Knowledge base ID not returned');
            }

            // 2. Upload each file to the created KB
            for (const file of ragFiles) {
                const fd = new FormData();
                fd.append('file', file);

                const res = await fetch(`${apiUrl}/rag/knowledge-bases/${kbId}/files`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${authToken}` },
                    body: fd,
                });

                if (!res.ok) {
                    const errData = await res.json().catch(() => ({}));
                    throw new Error(errData.message || `Upload failed for ${file.name}`);
                }
            }
            setRagUploadStatus('done');
        } catch (err: any) {
            console.error('RAG Upload Error:', err);
            setRagUploadStatus('error');
            // Show error message to user
            setError(`Error uploading knowledge base: ${err.message}`);
        }
    };

    const handleCreate = async () => {
        if (!token) {
            setError('You must be logged in to create a workflow. Please log in first.');
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const isWhatsApp = formData.triggerType === 'whatsapp';
            const isDiscord = formData.triggerType === 'discord';
            const platformMeta: Record<string, any> = {
                ...formData.metadata,
                prompt: formData.prompt,
            };

            if (isWhatsApp) {
                platformMeta.twilioAccountSid = formData.twilioAccountSid;
                platformMeta.twilioAuthToken = formData.twilioAuthToken;
                platformMeta.whatsappNumber = formData.whatsappNumber;
            } else if (isDiscord) {
                platformMeta.discordBotToken = formData.discordBotToken;
                platformMeta.discordApplicationId = formData.discordApplicationId;
                platformMeta.discordPublicKey = formData.discordPublicKey;
            } else {
                platformMeta.telegramBotToken = formData.telegramToken;
            }

            const created = await workflowsApi.createWorkflow({
                name: formData.name,
                triggerType: formData.triggerType as 'telegram' | 'whatsapp' | 'discord',
                templateId: formData.templateId,
                prompt: formData.prompt,
                metadata: platformMeta,
            }, token);

            setCreatedWorkflowDetails(created);

            // Upload RAG files if template supports knowledge base
            const isRag = selectedTemplate?.supportsKnowledgeBase;
            if (isRag && ragFiles.length > 0 && created?._id) {
                await uploadRagFiles(created._id, token);
            }

            setStep(4); // Go to success step for webhook status visualization
        } catch (err) {
            const msg = err instanceof Error ? err.message : 'Failed to create workflow';
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    const stepLabels = ['Setup', 'Configure', 'Deploy', 'Success'];

    const selectedTemplate = templates.find(t => t.id === formData.templateId);

    return (
        <div className={styles.shell}>
            <div className={styles.wizardWrapper}>
                <div className={styles.wizard}>
                    {/* ─── Step Progress ─── */}
                    <div className={styles.stepProgress}>
                        {[1, 2, 3, 4].map((s, i) => (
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
                                {i < 3 && (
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

                                    {/* ─── AI Magic Mode Toggle ─── */}
                                    <div className={styles.aiToggleWrapper} style={{ marginBottom: '24px' }}>
                                        <button
                                            className={`${styles.aiToggleBtn} ${useAiMode ? styles.aiToggleBtnActive : ''}`}
                                            onClick={() => setUseAiMode(!useAiMode)}
                                            style={{
                                                width: '100%',
                                                padding: '16px',
                                                borderRadius: '16px',
                                                border: useAiMode ? '2px solid #8b5cf6' : '1px solid rgba(255,255,255,0.1)',
                                                background: useAiMode ? 'rgba(139, 92, 246, 0.1)' : 'rgba(255,255,255,0.03)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '12px',
                                                cursor: 'pointer',
                                                transition: 'all 0.3s',
                                                color: 'inherit'
                                            }}
                                        >
                                            <Sparkles size={20} className={useAiMode ? 'pulse' : ''} style={{ color: useAiMode ? '#a78bfa' : '#666' }} />
                                            <div style={{ textAlign: 'left' }}>
                                                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: useAiMode ? '#fff' : '#aaa' }}>
                                                    {useAiMode ? 'Switch to Manual Templates' : 'Generate with AI (Magic Mode)'}
                                                </div>
                                                <div style={{ fontSize: '0.75rem', color: useAiMode ? '#a78bfa' : '#666' }}>
                                                    {useAiMode ? 'Classic template selection' : 'Describe your bot, we build the workflow'}
                                                </div>
                                            </div>
                                        </button>
                                    </div>

                                    {useAiMode ? (
                                        <AIWorkflowCreator
                                            token={token || ''}
                                            platform={formData.triggerType}
                                            onGenerated={handleAiGenerated}
                                        />
                                    ) : (
                                        <>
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
                                                        onClick={() => handlePlatformChange('telegram')}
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
                                                        className={`${styles.platformOption} ${formData.triggerType === 'whatsapp' ? styles.platformSelected : ''}`}
                                                        onClick={() => handlePlatformChange('whatsapp')}
                                                    >
                                                        <div className={`${styles.platformIcon} ${styles.platformIconWhatsApp}`}>
                                                            <MessageSquare size={18} />
                                                        </div>
                                                        <div>
                                                            <div className={styles.platformName}>WhatsApp</div>
                                                            <div className={styles.platformSub}>Twilio integration</div>
                                                        </div>
                                                        {formData.triggerType === 'whatsapp' && (
                                                            <div className={styles.platformCheck}>
                                                                <Check size={12} />
                                                            </div>
                                                        )}
                                                    </button>
                                                    <button
                                                        className={`${styles.platformOption} ${formData.triggerType === 'discord' ? styles.platformSelected : ''}`}
                                                        onClick={() => handlePlatformChange('discord')}
                                                    >
                                                        <div className={`${styles.platformIcon} ${styles.platformIconDiscord}`}>
                                                            <MessageSquare size={18} />
                                                        </div>
                                                        <div>
                                                            <div className={styles.platformName}>Discord</div>
                                                            <div className={styles.platformSub}>Direct integration</div>
                                                        </div>
                                                        {formData.triggerType === 'discord' && (
                                                            <div className={styles.platformCheck}>
                                                                <Check size={12} />
                                                            </div>
                                                        )}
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

                                        {/* RAG Template: Knowledge Base Upload */}
                                        {selectedTemplate?.supportsKnowledgeBase && (
                                            <div className={styles.formGroup}>
                                                <label className={styles.formLabel}>📚 Knowledge Base</label>
                                                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                                                    Upload your documents — the bot will answer questions based on this knowledge.
                                                </p>

                                                {/* Drop Zone */}
                                                <div
                                                    onDragOver={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = 'var(--neon-cyan)'; }}
                                                    onDragLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; }}
                                                    onDrop={(e) => {
                                                        e.preventDefault();
                                                        e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
                                                        const droppedFiles = Array.from(e.dataTransfer.files).filter(f =>
                                                            (f.type === 'application/pdf' || f.type === 'text/plain' ||
                                                                f.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') &&
                                                            f.size <= 5 * 1024 * 1024
                                                        );
                                                        setRagFiles(prev => [...prev, ...droppedFiles]);
                                                    }}
                                                    onClick={() => {
                                                        const input = document.createElement('input');
                                                        input.type = 'file';
                                                        input.multiple = true;
                                                        input.accept = '.pdf,.txt,.docx';
                                                        input.onchange = (ev) => {
                                                            const selected = Array.from((ev.target as HTMLInputElement).files || []);
                                                            setRagFiles(prev => [...prev, ...selected]);
                                                        };
                                                        input.click();
                                                    }}
                                                    style={{
                                                        border: '2px dashed rgba(255,255,255,0.08)',
                                                        borderRadius: '16px',
                                                        padding: '32px 16px',
                                                        textAlign: 'center',
                                                        cursor: 'pointer',
                                                        transition: 'all 0.3s ease',
                                                        background: 'rgba(255,255,255,0.02)',
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                                                        <div style={{ padding: '12px', background: 'rgba(0, 240, 255, 0.08)', borderRadius: '50%' }}>
                                                            <Upload size={24} style={{ color: 'var(--neon-cyan)' }} />
                                                        </div>
                                                        <div>
                                                            <p style={{ fontWeight: 600, fontSize: '0.95rem' }}>Drag & drop your files here</p>
                                                            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '4px' }}>or click to browse</p>
                                                        </div>
                                                        <div style={{ display: 'flex', gap: '8px', fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                                                            <span>PDF</span><span>•</span><span>DOCX</span><span>•</span><span>TXT</span><span>•</span><span>Max 5MB</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* File List */}
                                                {ragFiles.length > 0 && (
                                                    <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                        {ragFiles.map((file, idx) => (
                                                            <div key={`${file.name}-${idx}`} style={{
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'space-between',
                                                                padding: '10px 14px',
                                                                background: 'rgba(255,255,255,0.03)',
                                                                border: '1px solid rgba(255,255,255,0.06)',
                                                                borderRadius: '12px',
                                                            }}>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                                                    <FileText size={16} style={{ color: 'var(--neon-cyan)', flexShrink: 0 }} />
                                                                    <span style={{ fontSize: '0.85rem', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                        {file.name}
                                                                    </span>
                                                                    <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', flexShrink: 0 }}>
                                                                        {(file.size / 1024 / 1024).toFixed(2)} MB
                                                                    </span>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setRagFiles(prev => prev.filter((_, i) => i !== idx));
                                                                    }}
                                                                    style={{
                                                                        background: 'none',
                                                                        border: 'none',
                                                                        color: 'var(--text-tertiary)',
                                                                        cursor: 'pointer',
                                                                        padding: '4px',
                                                                        borderRadius: '6px',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                    }}
                                                                >
                                                                    <X size={14} />
                                                                </button>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Fallback for templates without explicit config and NOT RAG */}
                                        {(!selectedTemplate?.configFields || selectedTemplate.configFields.length === 0) && !selectedTemplate?.supportsKnowledgeBase && (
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
                                            {formData.triggerType === 'whatsapp'
                                                ? 'Provide your Twilio credentials and deploy your WhatsApp agent.'
                                                : formData.triggerType === 'discord'
                                                    ? 'Provide your Discord Bot Token and Application ID to deploy your agent.'
                                                    : 'Provide your Telegram Bot Token and deploy your agent.'}
                                        </p>
                                    </div>

                                    {formData.triggerType === 'whatsapp' ? (
                                        <>
                                            <div className={styles.formGroup}>
                                                <label className={styles.formLabel}>Twilio Account SID</label>
                                                <input
                                                    type="text"
                                                    value={formData.twilioAccountSid}
                                                    onChange={(e) => setFormData({ ...formData, twilioAccountSid: e.target.value })}
                                                    className={`${styles.formInput} ${styles.formInputMono}`}
                                                    placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                                                />
                                            </div>
                                            <div className={styles.formGroup}>
                                                <label className={styles.formLabel}>Twilio Auth Token</label>
                                                <input
                                                    type="password"
                                                    value={formData.twilioAuthToken}
                                                    onChange={(e) => setFormData({ ...formData, twilioAuthToken: e.target.value })}
                                                    className={`${styles.formInput} ${styles.formInputMono}`}
                                                    placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                                                />
                                            </div>
                                            <div className={styles.formGroup}>
                                                <label className={styles.formLabel}>WhatsApp Number</label>
                                                <input
                                                    type="text"
                                                    value={formData.whatsappNumber}
                                                    onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
                                                    className={`${styles.formInput} ${styles.formInputMono}`}
                                                    placeholder="whatsapp:+14155238886"
                                                />
                                                <p className={styles.formHint}>
                                                    Get this from your{' '}
                                                    <a
                                                        href="https://console.twilio.com/"
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className={styles.formHintLink}
                                                    >
                                                        Twilio Console
                                                    </a>{' '}
                                                    (format: whatsapp:+1234567890)
                                                </p>
                                            </div>
                                        </>
                                    ) : formData.triggerType === 'discord' ? (
                                        <>
                                            <div className={styles.formGroup}>
                                                <label className={styles.formLabel}>Bot Token</label>
                                                <input
                                                    type="password"
                                                    value={formData.discordBotToken}
                                                    onChange={(e) => setFormData({ ...formData, discordBotToken: e.target.value })}
                                                    className={`${styles.formInput} ${styles.formInputMono}`}
                                                    placeholder="MTEz..."
                                                />
                                            </div>
                                            <div className={styles.formGroup}>
                                                <label className={styles.formLabel}>Application ID</label>
                                                <input
                                                    type="text"
                                                    value={formData.discordApplicationId}
                                                    onChange={(e) => setFormData({ ...formData, discordApplicationId: e.target.value })}
                                                    className={`${styles.formInput} ${styles.formInputMono}`}
                                                    placeholder="123456789012345678"
                                                />
                                            </div>
                                            <div className={styles.formGroup}>
                                                <label className={styles.formLabel}>Public Key</label>
                                                <input
                                                    type="text"
                                                    value={formData.discordPublicKey}
                                                    onChange={(e) => setFormData({ ...formData, discordPublicKey: e.target.value })}
                                                    className={`${styles.formInput} ${styles.formInputMono}`}
                                                    placeholder="64-character hex string"
                                                />
                                                <p className={styles.formHint}>
                                                    Get these from the{' '}
                                                    <a
                                                        href="https://discord.com/developers/applications"
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className={styles.formHintLink}
                                                    >
                                                        Discord Developer Portal
                                                    </a>
                                                    . Found under "General Information".
                                                </p>
                                            </div>
                                        </>
                                    ) : (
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
                                    )}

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
                                            disabled={
                                                (formData.triggerType === 'whatsapp' ? (!formData.twilioAccountSid.trim() || !formData.twilioAuthToken.trim() || !formData.whatsappNumber.trim())
                                                    : formData.triggerType === 'discord' ? (!formData.discordBotToken.trim() || !formData.discordApplicationId.trim() || !formData.discordPublicKey.trim())
                                                        : !formData.telegramToken.trim()) || loading
                                            }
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

                            {/* ═══ STEP 4: Success & Webhook Status ═══ */}
                            {step === 4 && (
                                <>
                                    <div className={styles.wizardHeader}>
                                        <div className={`${styles.wizardIcon} ${styles.wizardIconGreen}`}>
                                            <Check size={28} />
                                        </div>
                                        <h2 className={styles.wizardTitle}>Agent Deployed!</h2>
                                        <p className={styles.wizardSubtitle}>
                                            Your agent is now live and ready to use.
                                        </p>
                                    </div>

                                    {/* Upload Knowledge Base if supported by template */}
                                    {templates.find(t => t.id === formData.templateId)?.supportsKnowledgeBase && createdWorkflowDetails?._id && (
                                        <div style={{ marginBottom: '32px' }}>
                                            <KnowledgeBaseUpload workflowId={createdWorkflowDetails._id} />
                                        </div>
                                    )}

                                    <div className={styles.reviewBox} style={{ background: 'var(--bg-subtle-active)', borderColor: 'var(--neon-cyan)', textAlign: 'center', padding: '32px 16px' }}>
                                        <Bot size={48} color="var(--neon-cyan)" style={{ margin: '0 auto 16px' }} />
                                        <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--text)', marginBottom: '8px' }}>
                                            {createdWorkflowDetails?.name || 'Agent'} Configuration
                                        </h3>

                                        {formData.triggerType === 'telegram' ? (
                                            <p style={{ color: 'var(--text-secondary)' }}>
                                                Your Telegram bot is successfully connected and listening for messages.
                                            </p>
                                        ) : formData.triggerType === 'discord' ? (
                                            // Discord specific status
                                            <div style={{ marginTop: '16px', textAlign: 'left', background: 'var(--bg-card)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                                <h4 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Discord Bot Setup</h4>

                                                <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                                    <div style={{ background: 'rgba(88, 101, 242, 0.15)', color: '#5865F2', padding: '6px', borderRadius: '50%' }}>
                                                        <Check size={16} />
                                                    </div>
                                                    <div>
                                                        <p style={{ fontWeight: 600, color: '#5865F2', marginBottom: '4px' }}>Bot Created Successfully</p>
                                                        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                                                            Your Discord bot workflow has been deployed. Follow these steps to complete setup:
                                                        </p>
                                                    </div>
                                                </div>

                                                {createdWorkflowDetails?.metadata?._inviteUrl && (
                                                    <div style={{ marginTop: '12px', background: 'var(--bg-subtle)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                        <p style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text)' }}>1. Invite the bot to your server:</p>
                                                        <a
                                                            href={createdWorkflowDetails.metadata._inviteUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            style={{
                                                                display: 'inline-block',
                                                                background: '#5865F2',
                                                                color: '#fff',
                                                                padding: '8px 16px',
                                                                borderRadius: '6px',
                                                                fontWeight: 600,
                                                                fontSize: '0.85rem',
                                                                textDecoration: 'none',
                                                            }}
                                                        >
                                                            Add Bot to Discord Server →
                                                        </a>
                                                    </div>
                                                )}

                                                <div style={{ marginTop: '12px', background: 'var(--bg-subtle)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                    <p style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text)' }}>2. Set the Interactions Endpoint URL:</p>
                                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                                                        In the <a href="https://discord.com/developers/applications" target="_blank" rel="noopener noreferrer" style={{ color: '#5865F2', textDecoration: 'underline' }}>Developer Portal</a> → General Information → <b>Interactions Endpoint URL</b>:
                                                    </p>
                                                    <code style={{ display: 'block', background: 'var(--bg-card)', padding: '8px', borderRadius: '4px', border: '1px solid var(--border)', fontSize: '0.8rem', wordBreak: 'break-all' }}>
                                                        {(process.env.NEXT_PUBLIC_WEBHOOK_URL || process.env.NEXT_PUBLIC_N8N_URL || 'https://n8n.example.com').replace(/\/$/, '')}/webhook/discord-webhook-{createdWorkflowDetails?.metadata?.WEBHOOK_ID}
                                                    </code>
                                                </div>

                                                <div style={{ marginTop: '12px', background: 'var(--bg-subtle)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                    <p style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text)' }}>3. How to use your Bot:</p>
                                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                                        Go to your Discord server and type <b>/chat hello</b> to trigger the workflow. Regular messages won't trigger the Integration Endpoint.
                                                    </p>
                                                </div>
                                            </div>
                                        ) : (
                                            // WhatsApp specific status
                                            <div style={{ marginTop: '16px', textAlign: 'left', background: 'var(--bg-card)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                                <h4 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Twilio Webhook Status</h4>

                                                {createdWorkflowDetails?.webhookConfigStatus === 'success' && (
                                                    <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                                        <div style={{ background: 'rgba(0, 255, 150, 0.1)', color: '#00ff96', padding: '6px', borderRadius: '50%' }}>
                                                            <Check size={16} />
                                                        </div>
                                                        <div>
                                                            <p style={{ fontWeight: 600, color: '#00ff96', marginBottom: '4px' }}>Auto-Configured Successfully</p>
                                                            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Your Twilio phone number was automatically linked to this agent. It is ready to receive WhatsApp messages now!</p>
                                                        </div>
                                                    </div>
                                                )}

                                                {createdWorkflowDetails?.webhookConfigStatus === 'sandbox' && (
                                                    <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                                        <div style={{ background: 'rgba(255, 170, 0, 0.1)', color: '#ffaa00', padding: '6px', borderRadius: '50%' }}>
                                                            <Layout size={16} />
                                                        </div>
                                                        <div>
                                                            <p style={{ fontWeight: 600, color: '#ffaa00', marginBottom: '4px' }}>Twilio Sandbox Detected</p>
                                                            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                                                                Because you are using the Twilio Sandbox, we cannot auto-configure the webhook.
                                                                <br /><br />
                                                                Please copy this URL:<br />
                                                                <code style={{ display: 'block', background: 'var(--bg-subtle)', padding: '8px', borderRadius: '4px', margin: '8px 0', border: '1px solid var(--border)' }}>
                                                                    {(process.env.NEXT_PUBLIC_WEBHOOK_URL || process.env.NEXT_PUBLIC_N8N_URL || 'https://n8n.example.com').replace(/\/$/, '')}/webhook/webhook-{createdWorkflowDetails?.metadata?.WEBHOOK_ID}
                                                                </code>
                                                                And paste it into the <b>"WHEN A MESSAGE COMES IN"</b> field in your <a href="https://console.twilio.com/us1/develop/sms/try-it-out/whatsapp-learn?frameUrl=%2Fconsole%2Fsms%2Fwhatsapp%2Flearn%3Fx-target-region%3Dus1" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--neon-cyan)', textDecoration: 'underline' }}>Twilio Sandbox Settings</a>.
                                                            </p>
                                                        </div>
                                                    </div>
                                                )}

                                                {createdWorkflowDetails?.webhookConfigStatus === 'failed' && (
                                                    <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                                        <div style={{ background: 'rgba(255, 0, 85, 0.1)', color: 'var(--neon-magenta)', padding: '6px', borderRadius: '50%' }}>
                                                            <Layout size={16} />
                                                        </div>
                                                        <div>
                                                            <p style={{ fontWeight: 600, color: 'var(--neon-magenta)', marginBottom: '4px' }}>Manual Configuration Required</p>
                                                            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                                                                We couldn't automatically link this to your Twilio number.
                                                                <br /><br />
                                                                Please copy this webhook URL:<br />
                                                                <code style={{ display: 'block', background: 'var(--bg-subtle)', padding: '8px', borderRadius: '4px', margin: '8px 0', border: '1px solid var(--border)' }}>
                                                                    {(process.env.NEXT_PUBLIC_WEBHOOK_URL || process.env.NEXT_PUBLIC_N8N_URL || 'https://n8n.example.com').replace(/\/$/, '')}/webhook/webhook-{createdWorkflowDetails?.metadata?.WEBHOOK_ID}
                                                                </code>
                                                                And paste it into the <b>"A MESSAGE COMES IN"</b> field for your WhatsApp number in the <a href="https://console.twilio.com/us1/develop/phone-numbers/manage/incoming" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--neon-cyan)', textDecoration: 'underline' }}>Twilio Console</a>.
                                                            </p>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Fallback if status is missing */}
                                                {!['success', 'sandbox', 'failed'].includes(createdWorkflowDetails?.webhookConfigStatus) && (
                                                    <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                                        <div style={{ background: 'rgba(255, 170, 0, 0.1)', color: '#ffaa00', padding: '6px', borderRadius: '50%' }}>
                                                            <Layout size={16} />
                                                        </div>
                                                        <div>
                                                            <p style={{ fontWeight: 600, color: '#ffaa00', marginBottom: '4px' }}>Check Webhook Config</p>
                                                            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                                                                Make sure to paste this webhook URL:<br />
                                                                <code style={{ display: 'block', background: 'var(--bg-subtle)', padding: '8px', borderRadius: '4px', margin: '8px 0', border: '1px solid var(--border)' }}>
                                                                    {(process.env.NEXT_PUBLIC_WEBHOOK_URL || process.env.NEXT_PUBLIC_N8N_URL || 'https://n8n.example.com').replace(/\/$/, '')}/webhook/webhook-{createdWorkflowDetails?.metadata?.WEBHOOK_ID}
                                                                </code>
                                                                Into your Twilio console settings.
                                                            </p>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className={styles.wizardActions} style={{ justifyContent: 'center', marginTop: '32px' }}>
                                        <button
                                            onClick={() => router.push('/dashboard/workflows')}
                                            className={styles.btnNext}
                                        >
                                            Go to Dashboard
                                            <ArrowRight size={16} />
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
        </div >
    );
}
