import { apiClient, API_BASE } from '@/src/lib/api-client';

const API_URL = API_BASE;
const axios = apiClient;

export interface CreateWorkflowPayload {
    name: string;
    description?: string;
    triggerType: 'telegram' | 'whatsapp' | 'discord' | 'manual';
    templateId?: string; // Added templateId
    prompt: string;
    metadata?: Record<string, any>;
}

export interface Workflow {
    _id: string;
    name: string;
    description: string;
    triggerType: string;
    isActive: boolean;
    templateId?: string;
    n8nWorkflowId?: string;
    n8nActive?: boolean;
    n8nWorkflowJson?: any;
    createdAt: string;
    metadata?: Record<string, any>;
    webhookConfigStatus?: string;
}

export interface WorkflowAiEditResponse {
    success: boolean;
    requiresConfirmation: boolean;
    message: string;
    suggestion?: string;
    workflow?: Record<string, unknown>;
}

export type WorkflowAssistantMessageType = 'message' | 'clarification' | 'proposal' | 'status';

export interface WorkflowAssistantMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    type: WorkflowAssistantMessageType;
    createdAt: string;
}

export interface WorkflowAssistantUsage {
    todayUserMessages: number;
    freeDailyLimit: number;
    willChargeOnApply: boolean;
}

export interface WorkflowAssistantThreadResponse {
    success: boolean;
    workflowId: string;
    readyToApply: boolean;
    pendingInstruction?: string | null;
    pendingSuggestion?: string | null;
    messages: WorkflowAssistantMessage[];
    usage: WorkflowAssistantUsage;
}

export interface WorkflowAssistantSendResponse {
    success: boolean;
    assistantMessage: WorkflowAssistantMessage;
    thread: Omit<WorkflowAssistantThreadResponse, 'success'>;
}

export interface WorkflowAssistantApplyResponse {
    success: boolean;
    message: string;
    workflow?: Record<string, unknown>;
    appliedInstruction: string;
    thread: Omit<WorkflowAssistantThreadResponse, 'success'>;
    billing?: {
        charged: boolean;
        waived?: boolean;
        reason?: string;
        threshold?: number;
        todayUserMessages?: number;
        chargedPct?: number;
        balanceAfter?: number;
    };
}

export interface GithubOAuthStatusResponse {
    connected: boolean;
    login?: string;
    scope?: string;
}

export interface TemplateVariable {
    [key: string]: string; // e.g. "BOT_NAME": "required"
}

export interface TemplateConfigField {
    key: string;
    label: string;
    type: 'text' | 'textarea' | 'select' | 'number' | 'email' | 'googleSheet' | 'commandList';
    required: boolean;
    placeholder?: string;
    default?: any;
    options?: string[];
    help?: string;
    rows?: number;
    min?: number;
    max?: number;
    requiresOAuth?: boolean;
    oauthType?: string;
    autoFill?: string;
    itemSchema?: any; // For commandList
    minItems?: number;
    maxItems?: number;
}

export interface Template {
    id: string;
    name: string;
    description: string;
    file: string;
    icon: string;
    category: string;
    difficulty: string;
    estimatedSetupTime: string;
    variables: TemplateVariable;
    configFields: TemplateConfigField[];
    integrations: string[];
    useCases: string[];
    supportsKnowledgeBase?: boolean;
}

export interface TemplatesResponse {
    templates: {
        [category: string]: Template[];
    };
}

export interface PctPricingEstimate {
    success: boolean;
    feature: string;
    complexity: 'simple' | 'medium' | 'complex';
    estimatedPct: number;
    minimumPct: number;
    maximumPct: number;
    currentBalance: number;
    canAffordMinimum: boolean;
}

export type AiBillingMode = 'pctt' | 'byok';
export type AiProvider = 'gemini' | 'openai' | 'anthropic' | 'github';

export interface AiProviderModel {
    id: string;
    displayName: string;
}

export interface AiProviderModelsResponse {
    success: boolean;
    provider: AiProvider;
    models: AiProviderModel[];
    defaultModel?: string;
}

export interface AiGeneratePayload {
    prompt: string;
    platform?: string;
    integrations?: string[];
    billingMode?: AiBillingMode;
    provider?: AiProvider;
    model?: string;
    apiKey?: string;
}

function normalizeBillingMode(mode?: AiBillingMode): 'pctt' | 'byok' | undefined {
    if (!mode) return undefined;
    return mode === 'byok' ? 'byok' : 'pctt';
}

export interface AiGenerateResponse {
    success: boolean;
    workflow: any;
    explanation: string;
    suggestedName: string;
    billing?: {
        charged?: boolean;
        mode?: AiBillingMode;
        provider?: AiProvider;
        model?: string;
        chargedPct?: number;
    };
}

export interface ProviderError {
    code?: string;
    message: string;
    detail?: string;
    retryAfter?: string;
}

export interface PaymentRequirement {
    isPaymentRequired: boolean;
    message: string;
    detail?: string;
    estimatedPct?: number;
    minPct?: number;
    maxPct?: number;
}

export function extractPaymentRequirement(error: any): PaymentRequirement {
    const status = error?.response?.status;
    const data = error?.response?.data || {};

    if (status !== 402) {
        return {
            isPaymentRequired: false,
            message: data?.message || error?.message || 'Request failed',
            detail: data?.detail,
        };
    }

    return {
        isPaymentRequired: true,
        message: data?.message || 'Insufficient PCT balance',
        detail: data?.detail,
        estimatedPct: data?.billing?.estimatedPct,
        minPct: data?.billing?.minPct,
        maxPct: data?.billing?.maxPct,
    };
}

export function extractProviderError(error: any): ProviderError {
    const data = error?.response?.data || {};
    const code = data?.code || undefined;
    const message = data?.message || error?.message || 'Request failed';
    const detail = data?.detail || undefined;
    const retryAfter = data?.retryAfter || undefined;

    return { code, message, detail, retryAfter };
}

export const workflowsApi = {
    getWorkflows: async (token: string, withStats = false): Promise<Workflow[]> => {
        const url = withStats ? `${API_URL}/workflows?withStats=true` : `${API_URL}/workflows`;
        const response = await axios.get(url, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    getTemplates: async (token: string): Promise<TemplatesResponse> => {
        const response = await axios.get(`${API_URL}/workflows/templates`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    getStatsSummary: async (token: string): Promise<any> => {
        const response = await axios.get(`${API_URL}/workflows/summary-stats`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    createWorkflow: async (data: CreateWorkflowPayload, token: string): Promise<Workflow> => {
        const response = await axios.post(`${API_URL}/workflows`, {
            name: data.name,
            triggerType: data.triggerType,
            templateId: data.templateId,
            metadata: {
                ...data.metadata,
                prompt: data.prompt,
            },
        }, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    getWorkflow: async (id: string, token: string): Promise<Workflow> => {
        const response = await axios.get(`${API_URL}/workflows/${id}`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    deleteWorkflow: async (id: string, token: string): Promise<void> => {
        await axios.delete(`${API_URL}/workflows/${id}`, {
            headers: { Authorization: `Bearer ${token}` },
        });
    },

    activateWorkflow: async (id: string, token: string): Promise<void> => {
        await axios.patch(`${API_URL}/workflows/${id}/activate`, {}, {
            headers: { Authorization: `Bearer ${token}` },
        });
    },

    deactivateWorkflow: async (id: string, token: string): Promise<void> => {
        await axios.patch(`${API_URL}/workflows/${id}/deactivate`, {}, {
            headers: { Authorization: `Bearer ${token}` },
        });
    },

    getWorkflowExecutions: async (id: string, token: string, limit: number = 20): Promise<any[]> => {
        const response = await axios.get(`${API_URL}/workflows/${id}/executions?limit=${limit}`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    getWorkflowStats: async (id: string, token: string, range: string = '24h'): Promise<any> => {
        const response = await axios.get(`${API_URL}/workflows/${id}/stats?range=${range}`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    syncWorkflowFromN8n: async (id: string, token: string): Promise<any> => {
        const response = await axios.post(`${API_URL}/workflows/${id}/sync/n8n`, {}, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    getCredentials: async (token: string): Promise<any[]> => {
        const response = await axios.get(`${API_URL}/workflows/n8n/credentials`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    deleteCredential: async (id: string, token: string): Promise<void> => {
        await axios.delete(`${API_URL}/workflows/n8n/credentials/${id}`, {
            headers: { Authorization: `Bearer ${token}` },
        });
    },

    aiGenerate: async (data: AiGeneratePayload, token: string): Promise<AiGenerateResponse> => {
        const payload = {
            ...data,
            billingMode: normalizeBillingMode(data.billingMode),
        };
        const response = await axios.post(`${API_URL}/ai/generate`, payload, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    getAiProviderModels: async (
        data: { provider: AiProvider; apiKey?: string },
        token: string,
    ): Promise<AiProviderModelsResponse> => {
        const response = await axios.post(`${API_URL}/ai/providers/models`, data, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    getGithubAuthorizeUrl: async (
        token: string,
        returnTo: string = '/dashboard/workflows/ai',
    ): Promise<{ authUrl: string }> => {
        const response = await axios.get(`${API_URL}/github-auth/authorize`, {
            headers: { Authorization: `Bearer ${token}` },
            params: { returnTo },
        });
        return response.data;
    },

    getGithubAuthStatus: async (token: string): Promise<GithubOAuthStatusResponse> => {
        const response = await axios.get(`${API_URL}/github-auth/status`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    disconnectGithubAuth: async (token: string): Promise<{ message: string }> => {
        const response = await axios.post(`${API_URL}/github-auth/disconnect`, {}, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    estimateAiGenerate: async (prompt: string, token: string): Promise<PctPricingEstimate> => {
        const response = await axios.post(
            `${API_URL}/ai/pricing/estimate`,
            {
                feature: 'workflow-generation',
                signal: prompt,
            },
            { headers: { Authorization: `Bearer ${token}` } },
        );
        return response.data;
    },

    estimateScreenshotAnalyze: async (signal: string, token: string): Promise<PctPricingEstimate> => {
        const response = await axios.post(
            `${API_URL}/ai/pricing/estimate`,
            {
                feature: 'screenshot-analysis',
                signal,
            },
            { headers: { Authorization: `Bearer ${token}` } },
        );
        return response.data;
    },

    estimateSketchAnalyze: async (signal: string, token: string): Promise<PctPricingEstimate> => {
        const response = await axios.post(
            `${API_URL}/ai/pricing/estimate`,
            {
                feature: 'sketch-analysis',
                signal,
            },
            { headers: { Authorization: `Bearer ${token}` } },
        );
        return response.data;
    },

    aiEditWorkflow: async (
        workflowId: string,
        data: { instruction: string; forceApply?: boolean },
        token: string,
    ): Promise<WorkflowAiEditResponse> => {
        const response = await axios.post(`${API_URL}/workflows/${workflowId}/ai-edit`, data, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    getWorkflowAssistantThread: async (
        workflowId: string,
        token: string,
    ): Promise<WorkflowAssistantThreadResponse> => {
        const response = await axios.get(`${API_URL}/workflows/${workflowId}/assistant/thread`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    sendWorkflowAssistantMessage: async (
        workflowId: string,
        data: { message: string },
        token: string,
    ): Promise<WorkflowAssistantSendResponse> => {
        const response = await axios.post(`${API_URL}/workflows/${workflowId}/assistant/message`, data, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    applyWorkflowAssistantChanges: async (
        workflowId: string,
        data: { instruction?: string },
        token: string,
    ): Promise<WorkflowAssistantApplyResponse> => {
        const response = await axios.post(`${API_URL}/workflows/${workflowId}/assistant/apply`, data, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    /**
     * Transcribe voice command to text
     */
    transcribeVoiceCommand: async (audioBlob: Blob, token: string): Promise<{ success: boolean; text: string }> => {
        const formData = new FormData();
        formData.append('audio', audioBlob, 'audio.wav');

        const response = await axios.post(`${API_URL}/workflows/voice/transcribe`, formData, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'multipart/form-data',
            },
        });
        return response.data;
    },

    // --- Workflow Optimization & Analysis ---

    analyzeWorkflow: async (workflowId: string, token: string): Promise<any> => {
        const response = await axios.post(`${API_URL}/workflows/${workflowId}/analyze`, {}, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data.data;
    },

    estimateAnalyzeWorkflow: async (workflowId: string, token: string): Promise<PctPricingEstimate> => {
        const response = await axios.get(`${API_URL}/workflows/${workflowId}/analyze/estimate`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    estimateAiEditWorkflow: async (workflowId: string, instruction: string, token: string): Promise<PctPricingEstimate> => {
        const response = await axios.get(`${API_URL}/workflows/${workflowId}/ai-edit/estimate`, {
            headers: { Authorization: `Bearer ${token}` },
            params: { instruction },
        });
        return response.data;
    },

    applyAllRecommendations: async (
        workflowId: string,
        recommendations: any[],
        token: string
    ): Promise<any> => {
        const response = await axios.post(
            `${API_URL}/workflows/${workflowId}/optimizer/apply-all`,
            { recommendations },
            { headers: { Authorization: `Bearer ${token}` } }
        );
        return response.data.data;
    },

    applySingleRecommendation: async (
        workflowId: string,
        recommendation: any,
        token: string
    ): Promise<any> => {
        const response = await axios.post(
            `${API_URL}/workflows/${workflowId}/optimizer/apply-single`,
            { recommendation },
            { headers: { Authorization: `Bearer ${token}` } }
        );
        return response.data.data;
    },

    // --- Editor Session Methods ---

    createEditorSession: async (workflowId: string, token: string): Promise<{ success: boolean; iframeUrl: string; sessionToken: string; expiresAt: string }> => {
        const response = await axios.post(`${API_URL}/editor/session`, { workflowId }, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    createAllWorkflowsSession: async (token: string): Promise<{ success: boolean; iframeUrl: string; sessionToken: string; expiresAt: string; workflowCount: number }> => {
        const response = await axios.post(`${API_URL}/editor/session/all`, {}, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    revokeEditorSession: async (sessionToken: string, token: string): Promise<void> => {
        await axios.post(`${API_URL}/editor/session/revoke`, { sessionToken }, {
            headers: { Authorization: `Bearer ${token}` },
        });
    },

    // --- Screenshot/Sketch to Workflow Methods ---

    validateImageQuality: async (file: File, token: string): Promise<{ quality: 'good' | 'fair' | 'poor'; warnings?: string[]; estimatedUsability: number }> => {
        const formData = new FormData();
        formData.append('file', file);
        const response = await axios.post(`${API_URL}/ai/screenshot/validate-quality`, formData, {
            headers: { 
                Authorization: `Bearer ${token}`,
                'Content-Type': 'multipart/form-data',
            },
        });
        return response.data;
    },

    analyzeScreenshot: async (file: File, notes?: string, token?: string): Promise<any> => {
        const formData = new FormData();
        formData.append('file', file);
        if (notes) {
            formData.append('notes', notes);
        }
        const response = await axios.post(`${API_URL}/ai/screenshot/analyze`, formData, {
            headers: { 
                Authorization: `Bearer ${token}`,
                'Content-Type': 'multipart/form-data',
            },
        });
        return response.data;
    },

    analyzeSketch: async (sketchData: string, notes?: string, token?: string): Promise<any> => {
        const response = await axios.post(
            `${API_URL}/ai/sketch/analyze`,
            { sketchData, notes },
            { headers: { Authorization: `Bearer ${token}` } }
        );
        return response.data;
    },

    applyScreenshotCorrections: async (analysis: any, corrections: any[], token?: string): Promise<any> => {
        const response = await axios.post(
            `${API_URL}/ai/screenshot/apply-corrections`,
            { analysis, userCorrections: corrections },
            { headers: { Authorization: `Bearer ${token}` } }
        );
        return response.data;
    },

    applyScreenshotWorkflow: async (name: string, analysis: any, corrections?: any[], token?: string): Promise<any> => {
        const response = await axios.post(
            `${API_URL}/ai/screenshot/apply`,
            { name, analysis, corrections },
            { headers: { Authorization: `Bearer ${token}` } }
        );
        return response.data;
    },

    // ════════════════════════════════════════════════════
    // WORKFLOW VERSIONING
    // ════════════════════════════════════════════════════

    saveVersion: async (
        workflowId: string,
        workflowSnapshot: Record<string, any>,
        message: string,
        type: 'major' | 'minor' = 'minor',
        token?: string
    ): Promise<any> => {
        const response = await axios.post(
            `${API_URL}/workflows/${workflowId}/versions`,
            {
                workflowSnapshot,
                message,
                type,
            },
            { headers: { Authorization: `Bearer ${token}` } }
        );
        return response.data;
    },

    getVersionHistory: async (workflowId: string, token?: string): Promise<any> => {
        const response = await axios.get(
            `${API_URL}/workflows/${workflowId}/versions`,
            { headers: { Authorization: `Bearer ${token}` } }
        );
        return response.data;
    },

    getSpecificVersion: async (workflowId: string, versionId: string, token?: string): Promise<any> => {
        const response = await axios.get(
            `${API_URL}/workflows/${workflowId}/versions/${versionId}`,
            { headers: { Authorization: `Bearer ${token}` } }
        );
        return response.data;
    },

    restoreVersion: async (workflowId: string, versionId: string, token?: string): Promise<any> => {
        const response = await axios.post(
            `${API_URL}/workflows/${workflowId}/versions/${versionId}/restore`,
            {},
            { headers: { Authorization: `Bearer ${token}` } }
        );
        return response.data;
    },

    compareVersions: async (
        workflowId: string,
        versionId1: string,
        versionId2: string,
        token?: string
    ): Promise<any> => {
        const response = await axios.get(
            `${API_URL}/workflows/${workflowId}/versions/${versionId1}/${versionId2}/diff`,
            { headers: { Authorization: `Bearer ${token}` } }
        );
        return response.data;
    },
};
