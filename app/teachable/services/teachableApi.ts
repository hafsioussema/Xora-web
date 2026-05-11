import type {
  SaveProjectPayload, DeployApiPayload, DeployApiResponse, HyperParams, ClassLabel,
  BrowseDatasetsFilters, BrowseDatasetsResponse, DatasetListing, PublishDatasetPayload,
  UseDatasetResponse,
} from '../types';

// API URL Configuration
const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3001') + '/api';

/**
 * Standard API error response
 */
interface ApiError extends Error {
  statusCode?: number;
  responseData?: unknown;
}

/**
 * Generic fetch wrapper with error handling and automatic token refresh
 */
async function apiFetch<T>(
  endpoint: string,
  options: RequestInit,
  token: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  // Auto-refresh on 401
  if (response.status === 401 && typeof window !== 'undefined') {
    const refreshToken = localStorage.getItem('refresh_token') || sessionStorage.getItem('refresh_token');
    if (refreshToken) {
      try {
        const refreshRes = await fetch(`${API_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (refreshRes.ok) {
          const tokens = await refreshRes.json();
          localStorage.setItem('access_token', tokens.access_token);
          localStorage.setItem('refresh_token', tokens.refresh_token);
          sessionStorage.setItem('access_token', tokens.access_token);
          sessionStorage.setItem('refresh_token', tokens.refresh_token);
          
          // Retry original request with new token
          headers['Authorization'] = `Bearer ${tokens.access_token}`;
          response = await fetch(`${API_URL}${endpoint}`, {
            ...options,
            headers,
          });
        }
      } catch {
        // refresh failed, fall through to original 401 error
      }
    }
  }

  if (!response.ok) {
    const error = new Error(`API Error: ${response.status}`) as ApiError;
    error.statusCode = response.status;
    try {
      error.responseData = await response.json();
    } catch {
      error.responseData = await response.text();
    }
    throw error;
  }

  return response.json() as Promise<T>;
}

/**
 * Teachable API Service
 * Centralizes all API communication for the Teachable section
 */
export const teachableApi = {
  /**
   * Save a project to the cloud
   */
  saveProject: async (
    payload: SaveProjectPayload,
    token: string | null
  ): Promise<{ shareToken?: string; _id: string }> => {
    return apiFetch('/teachable/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, token);
  },

  /**
   * Get user's saved projects
   */
  listProjects: async (
    token: string | null
  ): Promise<unknown[]> => {
    return apiFetch('/teachable/projects', {
      method: 'GET',
    }, token);
  },

  /**
   * Get a specific project by ID
   */
  getProject: async (
    projectId: string,
    token: string | null
  ): Promise<unknown> => {
    return apiFetch(`/teachable/projects/${projectId}`, {
      method: 'GET',
    }, token);
  },

  /**
   * Update an existing project
   */
  updateProject: async (
    projectId: string,
    payload: Partial<SaveProjectPayload>,
    token: string | null
  ): Promise<unknown> => {
    return apiFetch(`/teachable/projects/${projectId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }, token);
  },

  /**
   * Delete a project
   */
  deleteProject: async (
    projectId: string,
    token: string | null
  ): Promise<{ message: string }> => {
    return apiFetch(`/teachable/projects/${projectId}`, {
      method: 'DELETE',
    }, token);
  },

  /**
   * Generate share link for a project
   */
  shareProject: async (
    projectId: string,
    token: string | null
  ): Promise<{ shareToken: string }> => {
    return apiFetch(`/teachable/projects/${projectId}/share`, {
      method: 'POST',
    }, token);
  },

  /**
   * Deploy model as API
   */
  deployAsApi: async (
    payload: DeployApiPayload,
    token: string | null
  ): Promise<DeployApiResponse> => {
    return apiFetch('/teachable/deploy', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, token);
  },

  /**
   * List deployed APIs
   */
  listDeployedApis: async (
    token: string | null
  ): Promise<unknown[]> => {
    return apiFetch('/teachable/apis', {
      method: 'GET',
    }, token);
  },

  /**
   * Revoke API key
   */
  revokeApi: async (
    projectId: string,
    token: string | null
  ): Promise<{ message: string }> => {
    return apiFetch(`/teachable/apis/${projectId}/revoke`, {
      method: 'DELETE',
    }, token);
  },

  /**
   * Get shared project by token (public)
   */
  getSharedProject: async (
    shareToken: string
  ): Promise<unknown> => {
    return apiFetch(`/teachable/shared/${shareToken}`, {
      method: 'GET',
    }, null);
  },

  // ════════════════════════════════════════════════════════════════════════
  // Dataset Marketplace
  // ════════════════════════════════════════════════════════════════════════

  /**
   * Browse / search datasets (public)
   */
  browseDatasets: async (
    filters: BrowseDatasetsFilters
  ): Promise<BrowseDatasetsResponse> => {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.modality) params.set('modality', filters.modality);
    if (filters.category) params.set('category', filters.category);
    if (filters.sort) params.set('sort', filters.sort);
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    const qs = params.toString();
    return apiFetch(`/teachable/datasets${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    }, null);
  },

  /**
   * Get dataset detail (public)
   */
  getDatasetDetail: async (
    datasetId: string
  ): Promise<DatasetListing> => {
    return apiFetch(`/teachable/datasets/${datasetId}`, {
      method: 'GET',
    }, null);
  },

  /**
   * Publish a dataset (auth required)
   */
  publishDataset: async (
    payload: PublishDatasetPayload,
    token: string | null
  ): Promise<{ _id: string; name: string; message: string }> => {
    return apiFetch('/teachable/datasets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, token);
  },

  /**
   * Use / download a dataset (auth required)
   */
  useDataset: async (
    datasetId: string,
    token: string | null
  ): Promise<UseDatasetResponse> => {
    return apiFetch(`/teachable/datasets/${datasetId}/use`, {
      method: 'POST',
    }, token);
  },

  /**
   * Confirm paid dataset purchase (auth required)
   */
  confirmDatasetPurchase: async (
    datasetId: string,
    token: string | null
  ): Promise<UseDatasetResponse> => {
    return apiFetch(`/teachable/datasets/${datasetId}/confirm-purchase`, {
      method: 'POST',
    }, token);
  },

  /**
   * Attempt to deduct PCTT for advanced training (server-side)
   */
  deductTraining: async (
    token: string | null
  ): Promise<{ success: boolean; pctBalance: number; error?: string }> => {
    return apiFetch(`/teachable/deduct-training`, {
      method: 'POST',
    }, token);
  },

  /**
   * Rate a dataset (auth required)
   */
  rateDataset: async (
    datasetId: string,
    score: number,
    comment: string | undefined,
    token: string | null
  ): Promise<{ rating: number; ratingCount: number }> => {
    return apiFetch(`/teachable/datasets/${datasetId}/rate`, {
      method: 'POST',
      body: JSON.stringify({ score, comment }),
    }, token);
  },

  /**
   * Get my published datasets (auth required)
   */
  getMyDatasets: async (
    token: string | null
  ): Promise<DatasetListing[]> => {
    return apiFetch('/teachable/datasets/my/list', {
      method: 'GET',
    }, token);
  },

  /**
   * Update a dataset (auth required)
   */
  updateDataset: async (
    datasetId: string,
    payload: { name?: string; description?: string; category?: string; tags?: string[]; price?: number },
    token: string | null
  ): Promise<DatasetListing> => {
    return apiFetch(`/teachable/datasets/${datasetId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }, token);
  },

  /**
   * Delete a dataset (auth required)
   */
  deleteDataset: async (
    datasetId: string,
    token: string | null
  ): Promise<{ message: string }> => {
    return apiFetch(`/teachable/datasets/${datasetId}`, {
      method: 'DELETE',
    }, token);
  },
};

/**
 * Model Export Utilities
 */
export const modelExportUtils = {
  /**
   * Download KNN model as JSON
   */
  downloadKnnModel: (
    dataset: Record<string, number[]>,
    shape: number[],
    classes: { id: string; name: string; count: number }[],
    modality: string
  ): void => {
    const jsonStr = JSON.stringify({
      modelType: 'knn',
      modality,
      dataset,
      shape,
      classes,
    }, null, 2);

    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'xora-teachable-model.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  /**
   * Download metadata JSON for transfer learning model
   */
  downloadMetadata: (
    metadata: {
      modelType: 'transfer-learning';
      modality: string;
      classes: Array<{
        index: number;
        id: string;
        name: string;
        sampleCount: number;
      }>;
      hyperparameters: HyperParams;
      exportedAt: string;
    }
  ): void => {
    const blob = new Blob([JSON.stringify(metadata, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'teachable-model-metadata.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};

/**
 * Utility to get auth token from localStorage
 */
export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    // Primary: direct token set by AuthService / apiService
    const direct = localStorage.getItem('access_token') || sessionStorage.getItem('access_token');
    if (direct) return direct;

    // Fallback: Zustand auth store
    const store = JSON.parse(localStorage.getItem('auth-store') || '{}');
    return store?.state?.token || null;
  } catch {
    return null;
  }
}

export type { ApiError };
