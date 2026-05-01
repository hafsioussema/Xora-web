import axios from 'axios';
import { apiClient, API_BASE } from '@/src/lib/api-client';
import type {
  CostEstimation,
  BudgetValidation,
  BudgetGuardResponse,
  BudgetStreamEvent,
  AdaptiveSuggestion,
  ExecutionMode,
} from '../../types/budget-guard';

const API_URL = API_BASE.replace(/\/api$/, '');

/**
 * Estimate the coin cost for a given prompt (no generation).
 */
export async function estimateCost(prompt: string): Promise<{
  estimation: CostEstimation;
}> {
  const token = localStorage.getItem('access_token');
  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  const response = await apiClient.post(`/budget-guard/estimate`, { prompt }, { headers });
  return response.data;
}

/**
 * Validate a budget against the estimated cost.
 */
export async function validateBudget(
  prompt: string,
  maxBudget: number,
): Promise<{
  estimation: CostEstimation;
  validation: BudgetValidation;
  adaptiveSuggestion: AdaptiveSuggestion | null;
}> {
  const token = localStorage.getItem('access_token');
  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  const response = await apiClient.post(
    `/budget-guard/validate`,
    { prompt, maxBudget },
    { headers },
  );
  return response.data;
}

/**
 * Run budget-guarded generation (synchronous, waits for full result).
 */
export async function generateWithBudget(
  prompt: string,
  maxBudget: number,
  executionMode: ExecutionMode = 'safe',
  maxIterations: number = 3,
): Promise<BudgetGuardResponse> {
  const token = localStorage.getItem('access_token');
  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  const response = await apiClient.post(
    `/budget-guard/generate`,
    { prompt, maxBudget, executionMode, maxIterations },
    { headers, timeout: 300000 },
  );
  return response.data;
}

/**
 * Run budget-guarded generation with SSE streaming for real-time tracking.
 */
export async function generateWithBudgetStream(
  prompt: string,
  maxBudget: number,
  executionMode: ExecutionMode = 'safe',
  maxIterations: number = 3,
  onEvent: (event: BudgetStreamEvent) => void,
  signal?: AbortSignal,
): Promise<BudgetGuardResponse> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  // Step 1: Init job
  const initRes = await fetch(`${API_URL}/api/budget-guard/stream/init`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ prompt, maxBudget, executionMode, maxIterations }),
    signal,
  });

  if (!initRes.ok) {
    const err = await initRes.json().catch(() => ({}));
    throw new Error(err.message || `Stream init failed: ${initRes.status}`);
  }

  const { jobId } = (await initRes.json()) as { jobId: string };

  // Step 2: Connect to SSE stream
  return new Promise((resolve, reject) => {
    const es = new EventSource(`${API_URL}/api/budget-guard/stream/${jobId}`);

    signal?.addEventListener('abort', () => {
      es.close();
      reject(new Error('Aborted'));
    });

    es.onmessage = (e: MessageEvent) => {
      try {
        const event: BudgetStreamEvent = JSON.parse(e.data);
        onEvent(event);

        if (event.type === 'complete' && event.data) {
          es.close();
          resolve(event.data as BudgetGuardResponse);
        } else if (event.type === 'error') {
          es.close();
          reject(new Error(event.message));
        }
      } catch {
        // ignore malformed events
      }
    };

    es.onerror = () => {
      es.close();
      reject(new Error('SSE connection error'));
    };
  });
}
