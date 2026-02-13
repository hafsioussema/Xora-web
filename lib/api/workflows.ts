import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export interface CreateWorkflowPayload {
    name: string;
    description?: string;
    triggerType: 'telegram' | 'whatsapp' | 'manual';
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
    n8nWorkflowId?: string;
    n8nActive?: boolean;
    createdAt: string;
    metadata?: Record<string, any>;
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
}

export interface TemplatesResponse {
    templates: {
        [category: string]: Template[];
    };
}

export const workflowsApi = {
    getWorkflows: async (token: string): Promise<Workflow[]> => {
        const response = await axios.get(`${API_URL}/workflows`, {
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

    createWorkflow: async (data: CreateWorkflowPayload, token: string): Promise<Workflow> => {
        const response = await axios.post(`${API_URL}/workflows`, {
            name: data.name,
            triggerType: data.triggerType,
            templateId: data.templateId, // Added templateId
            metadata: {
                ...data.metadata,
                telegramBotToken: data.metadata?.telegramBotToken,
                prompt: data.prompt,
            },
        }, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },
};
