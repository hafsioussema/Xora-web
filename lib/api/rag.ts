import axios from 'axios';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001') + '/api';

export interface KnowledgeBase {
    _id: string;
    userId: string;
    workflowId: string;
    name: string;
    description?: string;
    files: Array<{
        _id: string;
        originalname: string;
        filename: string;
        path: string;
        mimetype: string;
        size: number;
        vectorNamespace: string;
        status: string;
        createdAt: string;
    }>;
}

export const ragApi = {
    getKnowledgeBaseByWorkflow: async (workflowId: string, token: string): Promise<KnowledgeBase | null> => {
        try {
            const response = await axios.get(`${API_URL}/rag/knowledge-bases/workflow/${workflowId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            return response.data.knowledgeBase;
        } catch (error) {
            console.error('Error fetching knowledge base:', error);
            return null;
        }
    },

    createKnowledgeBase: async (data: { workflowId: string; name: string; description?: string }, token: string): Promise<KnowledgeBase> => {
        const response = await axios.post(`${API_URL}/rag/knowledge-bases`, data, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data.knowledgeBase;
    },

    uploadFile: async (kbId: string, file: File, token: string, onProgress?: (progress: number) => void): Promise<void> => {
        const formData = new FormData();
        formData.append('file', file);

        await axios.post(`${API_URL}/rag/knowledge-bases/${kbId}/files`, formData, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'multipart/form-data'
            },
            onUploadProgress: (progressEvent) => {
                if (onProgress && progressEvent.total) {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    onProgress(percentCompleted);
                }
            }
        });
    },

    deleteFile: async (kbId: string, fileId: string, token: string): Promise<void> => {
        await axios.delete(`${API_URL}/rag/knowledge-bases/${kbId}/files/${fileId}`, {
            headers: { Authorization: `Bearer ${token}` },
        });
    }
};
