'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import {
    workflowsApi,
    extractPaymentRequirement,
    extractProviderError,
    type AiProvider,
    type AiProviderModel,
    type AiBillingMode,
    type AiGenerateResponse,
} from '@/lib/api/workflows';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Wand2, ArrowRight, Loader2, Bot, Mic, Square } from 'lucide-react';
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

const PROVIDER_OPTIONS: Array<{ id: AiProvider; label: string }> = [
    { id: 'gemini', label: 'Gemini' },
    { id: 'openai', label: 'OpenAI' },
    { id: 'anthropic', label: 'Claude' },
    { id: 'github', label: 'GitHub Copilot' },
];

export default function AIWorkflowCreationPage() {
    const router = useRouter();
    const { token } = useAuthStore();
    const { getAccountBalance } = useHederaWeb3();

    const [prompt, setPrompt] = useState('');
    const [generating, setGenerating] = useState(false);
    const [creating, setCreating] = useState(false);
    const [loadingModels, setLoadingModels] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [estimatePct, setEstimatePct] = useState<number | null>(null);
    const [currentBalance, setCurrentBalance] = useState<number | null>(null);
    const [showBuyCoins, setShowBuyCoins] = useState(false);
    const [billingMode, setBillingMode] = useState<AiBillingMode>('pctt');
    const [provider, setProvider] = useState<AiProvider>('gemini');
    const [apiKey, setApiKey] = useState('');
    const [models, setModels] = useState<AiProviderModel[]>([]);
    const [selectedModel, setSelectedModel] = useState<string>('');
    const [rememberApiKey, setRememberApiKey] = useState(false);
    const [githubConnected, setGithubConnected] = useState(false);
    const [githubLogin, setGithubLogin] = useState<string | null>(null);
    const [githubConnecting, setGithubConnecting] = useState(false);
    const [result, setResult] = useState<AiGenerateResponse | null>(null);

    const [isRecording, setIsRecording] = useState(false);
    const [transcribingVoice, setTranscribingVoice] = useState(false);
    const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const audioStreamRef = useRef<MediaStream | null>(null);

    const isByokMode = billingMode === 'byok';
    const isGithubProvider = provider === 'github';

    const canGenerate = useMemo(() => {
        if (!prompt.trim().length || generating) return false;
        if (!isByokMode) return true;
        if (isGithubProvider) {
            return githubConnected && !!selectedModel;
        }
        return !!apiKey.trim() && !!selectedModel;
    }, [prompt, generating, isByokMode, isGithubProvider, githubConnected, apiKey, selectedModel]);

    const mapProviderError = (err: unknown): string => {
        const extracted = extractProviderError(err);
        const code = (extracted.code || '').toUpperCase();
        if (code === 'GITHUB_OAUTH_REQUIRED') {
            return 'Connect GitHub Copilot first, then load models.';
        }
        if (code === 'PROVIDER_PERMISSION_DENIED') {
            return 'GitHub token lacks required permission (models:read). Re-authorize and approve access.';
        }
        if (code === 'INVALID_API_KEY') {
            return 'Invalid API key. Please verify the key and provider permissions.';
        }
        if (code === 'MODEL_NOT_AVAILABLE') {
            return 'Selected model is unavailable for this key. Try another model.';
        }
        if (code === 'PROVIDER_RATE_LIMIT') {
            return `Rate limit reached. Please retry in ${extracted.retryAfter || 'a moment'}.`;
        }
        if (code === 'NO_GITHUB_MODELS_AVAILABLE_NOW') {
            return extracted.detail || 'No GitHub models are currently available for your account. Please retry later.';
        }
        if (code === 'PROVIDER_QUOTA_EXCEEDED') {
            return 'Provider quota exceeded. Top up quota or switch provider.';
        }
        if (code === 'PROVIDER_UNAVAILABLE') {
            return 'Provider is temporarily unavailable. Please retry shortly.';
        }
        if (code === 'PROVIDER_REQUEST_INVALID') {
            return extracted.detail || 'Invalid provider request. Check model and provider.';
        }
        return extracted.detail || extracted.message || 'Failed to generate workflow';
    };

    const getErrorMessage = (err: unknown, fallback: string): string => {
        if (typeof err === 'object' && err !== null) {
            const maybeError = err as {
                response?: { data?: { message?: string } };
                message?: string;
            };
            return maybeError.response?.data?.message || maybeError.message || fallback;
        }
        return fallback;
    };

    useEffect(() => {
        if (!isByokMode || !isGithubProvider || !token) {
            return;
        }

        let active = true;
        const loadGithubStatus = async () => {
            try {
                const status = await workflowsApi.getGithubAuthStatus(token);
                if (!active) return;
                setGithubConnected(status.connected === true);
                setGithubLogin(status.login || null);
            } catch {
                if (!active) return;
                setGithubConnected(false);
                setGithubLogin(null);
            }
        };

        loadGithubStatus();
        return () => {
            active = false;
        };
    }, [isByokMode, isGithubProvider, token]);

    useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }

        const url = new URL(window.location.href);
        const connectedParam = url.searchParams.get('github_connected');
        const errorParam = url.searchParams.get('error');
        if (!connectedParam && !errorParam) {
            return;
        }

        if (connectedParam === 'true') {
            setGithubConnected(true);
            setError(null);
        }

        if (errorParam && errorParam.startsWith('github_oauth')) {
            setError('GitHub OAuth connection failed. Please approve access and try again.');
        }

        url.searchParams.delete('github_connected');
        url.searchParams.delete('error');
        window.history.replaceState({}, document.title, `${url.pathname}${url.search}`);
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (isGithubProvider) {
            setApiKey('');
            setRememberApiKey(false);
            return;
        }
        const saved = window.localStorage.getItem(`ai-byok-key-${provider}`);
        if (saved) {
            setApiKey(saved);
            setRememberApiKey(true);
        } else {
            setApiKey('');
            setRememberApiKey(false);
        }
    }, [provider, isGithubProvider]);

    useEffect(() => {
        if (billingMode === 'byok') {
            setEstimatePct(null);
        }
    }, [billingMode]);

    useEffect(() => {
        return () => {
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                mediaRecorderRef.current.stop();
            }
            if (audioStreamRef.current) {
                audioStreamRef.current.getTracks().forEach((track) => track.stop());
                audioStreamRef.current = null;
            }
        };
    }, []);

    useEffect(() => {
        if (billingMode !== 'pctt') return;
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
    }, [prompt, token, billingMode]);

    const handleLoadModels = async () => {
        if (!token) {
            setError('You must be logged in.');
            return;
        }

        if (!isGithubProvider && !apiKey.trim()) {
            setError('Please enter your API key first.');
            return;
        }

        if (isGithubProvider && !githubConnected) {
            setError('Connect GitHub Copilot first to load models.');
            return;
        }

        setLoadingModels(true);
        setError(null);
        setModels([]);
        setSelectedModel('');

        try {
            const response = await workflowsApi.getAiProviderModels({
                provider,
                apiKey: isGithubProvider ? undefined : apiKey.trim(),
            }, token);

            const incomingModels = Array.isArray(response.models) ? response.models : [];
            setModels(incomingModels);
            if (response.defaultModel && incomingModels.some((m) => m.id === response.defaultModel)) {
                setSelectedModel(response.defaultModel);
            } else if (incomingModels[0]?.id) {
                setSelectedModel(incomingModels[0].id);
            }
        } catch (err: unknown) {
            setError(mapProviderError(err));
        } finally {
            setLoadingModels(false);
        }
    };

    const handleConnectGithub = async () => {
        if (!token) {
            setError('You must be logged in to connect GitHub Copilot.');
            return;
        }

        setGithubConnecting(true);
        setError(null);
        try {
            const response = await workflowsApi.getGithubAuthorizeUrl(token, '/dashboard/workflows/ai');
            window.location.assign(response.authUrl);
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'Failed to start GitHub OAuth flow.'));
            setGithubConnecting(false);
        }
    };

    const handleDisconnectGithub = async () => {
        if (!token) return;
        try {
            await workflowsApi.disconnectGithubAuth(token);
            setGithubConnected(false);
            setGithubLogin(null);
            setModels([]);
            setSelectedModel('');
            setError(null);
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'Failed to disconnect GitHub account.'));
        }
    };

    const startVoiceRecording = async () => {
        if (!token || generating || creating || transcribingVoice) {
            return;
        }

        try {
            setError(null);
            setVoiceStatus(null);

            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            audioStreamRef.current = stream;

            const mediaRecorder = new MediaRecorder(stream);
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstop = async () => {
                setTranscribingVoice(true);
                setVoiceStatus('Transcribing voice...');

                try {
                    const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
                    const result = await workflowsApi.transcribeVoiceCommand(audioBlob, token);
                    const text = result?.text?.trim() || '';

                    if (!text) {
                        setVoiceStatus('No speech detected. Try speaking closer to your microphone.');
                        return;
                    }

                    setPrompt((prev) => {
                        const existing = prev.trim();
                        return existing ? `${existing} ${text}` : text;
                    });
                    setVoiceStatus('Voice transcription inserted into your brief.');
                } catch (err: unknown) {
                    setVoiceStatus(null);
                    setError(getErrorMessage(err, 'Voice transcription failed.'));
                } finally {
                    setTranscribingVoice(false);
                    if (audioStreamRef.current) {
                        audioStreamRef.current.getTracks().forEach((track) => track.stop());
                        audioStreamRef.current = null;
                    }
                }
            };

            mediaRecorderRef.current = mediaRecorder;
            mediaRecorder.start();
            setIsRecording(true);
            setVoiceStatus('Recording... click stop when done.');
        } catch {
            setError('Microphone access denied. Please allow microphone permissions and try again.');
            setVoiceStatus(null);
        }
    };

    const stopVoiceRecording = () => {
        if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') {
            return;
        }
        mediaRecorderRef.current.stop();
        setIsRecording(false);
    };

    const handleGenerate = async () => {
        if (!token || !prompt.trim()) return;

        setGenerating(true);
        setError(null);
        setResult(null);

        try {
            if (billingMode === 'pctt') {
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
            }

            const data = await workflowsApi.aiGenerate(
                {
                    prompt,
                    billingMode,
                    provider: billingMode === 'byok' ? provider : undefined,
                    model: billingMode === 'byok' ? selectedModel : undefined,
                    apiKey: billingMode === 'byok' && !isGithubProvider ? apiKey.trim() : undefined,
                },
                token,
            );

            if (billingMode === 'byok' && !isGithubProvider && typeof window !== 'undefined') {
                const storageKey = `ai-byok-key-${provider}`;
                if (rememberApiKey) {
                    window.localStorage.setItem(storageKey, apiKey.trim());
                } else {
                    window.localStorage.removeItem(storageKey);
                }
            }

            if (data.success) {
                setResult(data);
            } else {
                setError('Generation failed. Please try a different prompt.');
            }
        } catch (err: unknown) {
            if (billingMode === 'pctt') {
                const payment = extractPaymentRequirement(err);
                if (payment.isPaymentRequired) {
                    setError(payment.detail || payment.message);
                    setShowBuyCoins(true);
                } else {
                    setError(mapProviderError(err));
                }
            } else {
                setError(mapProviderError(err));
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
                    isActive: false,
                    metadata: {
                        aiGeneratedWorkflow: result.workflow,
                        aiExplanation: result.explanation,
                        isAiGenerated: true,
                    },
                },
                token,
            );

            // Ensure backend persistence catches up before opening editor session.
            for (let i = 0; i < 4; i++) {
                const wf = await workflowsApi.getWorkflow(created._id, token);
                const hasN8nId = !!wf?.n8nWorkflowId;
                if (hasN8nId) {
                    break;
                }
                await new Promise((resolve) => window.setTimeout(resolve, 250 * (i + 1)));
            }

            // Force a hard navigation so the embedded editor always boots
            // with a fresh session/cookie context right after creation.
            window.location.assign(`/dashboard/workflows/${created._id}/edit`);
        } catch (err: unknown) {
            const providerErr = extractProviderError(err);
            setError(providerErr.detail || providerErr.message || 'Failed to create workflow from AI result');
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

                        <div className={styles.aiPromptField}>
                            <textarea
                                className={styles.aiPageTextarea}
                                placeholder="Ex: Build a support triage workflow that classifies incoming requests, searches a knowledge base, and escalates urgent issues."
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                                rows={7}
                                disabled={generating || creating || transcribingVoice}
                            />

                            <div className={styles.aiVoiceRow}>
                                <button
                                    type="button"
                                    className={`${styles.aiVoiceBtn} ${isRecording ? styles.aiVoiceBtnRecording : ''}`}
                                    onClick={isRecording ? stopVoiceRecording : startVoiceRecording}
                                    disabled={generating || creating || transcribingVoice}
                                    title={isRecording ? 'Stop voice recording' : 'Start voice recording'}
                                >
                                    {transcribingVoice ? (
                                        <Loader2 size={14} className={styles.spinner} />
                                    ) : isRecording ? (
                                        <Square size={14} fill="currentColor" />
                                    ) : (
                                        <Mic size={14} />
                                    )}

                                    {transcribingVoice
                                        ? 'Transcribing...'
                                        : isRecording
                                            ? 'Stop Recording'
                                            : 'Voice Input'}

                                    {isRecording && !transcribingVoice && (
                                        <span className={styles.aiVoiceBars} aria-hidden>
                                            <span />
                                            <span />
                                            <span />
                                        </span>
                                    )}
                                </button>
                            </div>
                        </div>

                        {voiceStatus && (
                            <div className={styles.aiVoiceStatus}>{voiceStatus}</div>
                        )}

                        <div className={styles.aiBillingModeRow}>
                            <button
                                type="button"
                                className={`${styles.aiModeBtn} ${billingMode === 'pctt' ? styles.aiModeBtnActive : ''}`}
                                onClick={() => setBillingMode('pctt')}
                                disabled={generating || creating}
                            >
                                PCT Billing
                            </button>
                            <button
                                type="button"
                                className={`${styles.aiModeBtn} ${billingMode === 'byok' ? styles.aiModeBtnActive : ''}`}
                                onClick={() => setBillingMode('byok')}
                                disabled={generating || creating}
                            >
                                BYOK
                            </button>
                        </div>

                        {isByokMode && (
                            <div className={styles.aiByokSection}>
                                <div className={styles.aiFieldRow}>
                                    <label className={styles.aiFieldLabel}>Provider</label>
                                    <select
                                        className={styles.aiSelect}
                                        value={provider}
                                        onChange={(e) => {
                                            setProvider(e.target.value as AiProvider);
                                            setModels([]);
                                            setSelectedModel('');
                                        }}
                                        disabled={generating || creating}
                                    >
                                        {PROVIDER_OPTIONS.map((entry) => (
                                            <option key={entry.id} value={entry.id}>
                                                {entry.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className={styles.aiFieldRow}>
                                    <label className={styles.aiFieldLabel}>API Key</label>
                                    {isGithubProvider ? (
                                        <div className={styles.aiOauthRow}>
                                            {githubConnected ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        className={styles.aiOauthConnectedBtn}
                                                        disabled
                                                    >
                                                        Connected{githubLogin ? ` as @${githubLogin}` : ''}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={styles.aiOauthDisconnectBtn}
                                                        onClick={handleDisconnectGithub}
                                                        disabled={generating || creating || githubConnecting}
                                                    >
                                                        Disconnect
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className={styles.aiOauthConnectBtn}
                                                    onClick={handleConnectGithub}
                                                    disabled={generating || creating || githubConnecting}
                                                >
                                                    {githubConnecting ? 'Redirecting...' : 'Connect GitHub Copilot'}
                                                </button>
                                            )}
                                        </div>
                                    ) : (
                                        <input
                                            className={styles.aiInput}
                                            type="password"
                                            value={apiKey}
                                            onChange={(e) => setApiKey(e.target.value)}
                                            placeholder={`Enter your ${provider.toUpperCase()} API key`}
                                            disabled={generating || creating}
                                        />
                                    )}
                                </div>

                                <button
                                    type="button"
                                    className={styles.aiLoadModelsBtn}
                                    onClick={handleLoadModels}
                                    disabled={
                                        loadingModels
                                        || generating
                                        || creating
                                        || (isGithubProvider ? !githubConnected : !apiKey.trim())
                                    }
                                >
                                    {loadingModels ? 'Loading models...' : 'Load Models'}
                                </button>

                                {models.length > 0 && (
                                    <div className={styles.aiFieldRow}>
                                        <label className={styles.aiFieldLabel}>Model</label>
                                        <select
                                            className={styles.aiSelect}
                                            value={selectedModel}
                                            onChange={(e) => setSelectedModel(e.target.value)}
                                            disabled={generating || creating}
                                        >
                                            {models.map((model) => (
                                                <option key={model.id} value={model.id}>
                                                    {model.displayName || model.id}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {!isGithubProvider && (
                                    <label className={styles.aiRememberRow}>
                                        <input
                                            type="checkbox"
                                            checked={rememberApiKey}
                                            onChange={(e) => {
                                                const next = e.target.checked;
                                                setRememberApiKey(next);
                                                if (!next && typeof window !== 'undefined') {
                                                    window.localStorage.removeItem(`ai-byok-key-${provider}`);
                                                }
                                            }}
                                            disabled={generating || creating}
                                        />
                                        Remember API key on this browser
                                    </label>
                                )}
                            </div>
                        )}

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
                                    {billingMode === 'byok'
                                        ? 'Generate with AI • BYOK'
                                        : `Generate with AI • ${estimatePct ?? `${WORKFLOW_GENERATION_MIN_PCT}-${WORKFLOW_GENERATION_MAX_PCT}`} PCT`}
                                </>
                            )}
                        </button>

                        {billingMode === 'pctt' && estimatePct !== null && (
                            <div className={styles.formHint}>
                                Estimated charge: {estimatePct} PCT
                                {currentBalance !== null ? ` • Balance: ${currentBalance} PCT` : ''}
                            </div>
                        )}

                        {billingMode === 'byok' && (
                            <div className={styles.formHint}>
                                {provider === 'github'
                                    ? 'GitHub Copilot OAuth mode: no PCT charge is applied.'
                                    : 'BYOK mode: no PCT charge is applied.'}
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
