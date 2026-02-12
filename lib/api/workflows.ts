import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export interface CreateWorkflowPayload {
    name: string;
    description?: string;
    triggerType: 'telegram' | 'whatsapp' | 'manual';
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

export const workflowsApi = {
    getWorkflows: async (token: string): Promise<Workflow[]> => {
        const response = await axios.get(`${API_URL}/workflows`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    createWorkflow: async (data: CreateWorkflowPayload, token: string): Promise<Workflow> => {
        const response = await axios.post(`${API_URL}/workflows`, {
            name: data.name,
            triggerType: data.triggerType,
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
