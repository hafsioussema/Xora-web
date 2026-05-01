import axios from 'axios';
import { apiClient, API_BASE } from '@/src/lib/api-client';

const API_URL = API_BASE.replace(/\/api$/, '');

import { AnalysisResponse } from '../../types/analysis';

// ── Security Audit Types ──

export interface Vulnerability {
  id: string;
  category: 'reentrancy' | 'overflow' | 'access-control' | 'gas' | 'logic' | 'frontrunning' | 'dos' | 'oracle' | 'other';
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  title: string;
  description: string;
  lineNumbers?: number[];
  recommendation: string;
  cweId?: string;
}

export interface CategoryScore {
  category: string;
  score: number;
  maxScore: number;
  findings: number;
  icon: string;
}

export interface SecurityAuditResult {
  overallScore: number;
  badge: 'Safe' | 'Warning' | 'Critical';
  badgeColor: string;
  categories: CategoryScore[];
  vulnerabilities: Vulnerability[];
  gasOptimizations: string[];
  bestPractices: string[];
  summary: string;
  auditedAt: string;
  contractName?: string;
  linesOfCode: number;
  pctCost?: number;
  pcttNewBalance?: number;
}

export interface CodeGenerationResponse {
  analysis: AnalysisResponse;
  codeGeneration: {
    success: boolean;
    blueprint: {
      contractName: string;
      description: string;
      solidityVersion: string;
      license: string;
      inheritance: string[];
      stateVariables: any[];
      functions: any[];
      events: any[];
      imports: string[];
    };
    code: string;
    compilation: {
      success: boolean;
      errors: Array<{ message: string; line: number }>;
      abi?: string;
      bytecode?: string;
    };
    iterations: Array<{
      iteration: number;
      code: string;
      compilation: { success: boolean; errors: any[] };
    }>;
    totalIterations: number;
    generationTime: number;
  };
  success: boolean;
  totalTime: number;
  message: string;
  savedContractId?: string;
  securityAudit?: SecurityAuditResult;
}

// ── SSE Streaming Types ──

export type StreamEventType = 'progress' | 'complete' | 'error';
export type StreamStep = 'analysis' | 'generation' | 'compilation' | 'saving';

export interface StreamEvent {
  type: StreamEventType;
  step?: StreamStep;
  message: string;
  iteration?: number;
  data?: CodeGenerationResponse;
  timestamp: number;
}

/**
 * Generate smart contract using AI (Phase 3)
 * Complete end-to-end: Analysis → Blueprint → Solidity Code → Compilation
 */
export async function generateSmartContract(
  prompt: string,
  maxIterations: number = 3,
  analysisResult?: any,
): Promise<CodeGenerationResponse> {
  try {
    const token = localStorage.getItem('access_token');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    const body: any = { prompt, maxIterations };
    if (analysisResult) body.analysisResult = analysisResult;

    const response = await apiClient.post(`/integration/analyze-and-generate`, body, {
      headers,
      timeout: 300000
    });

    if (!response.data.success) {
      throw new Error(response.data.message || 'Code generation failed');
    }

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(error.response?.data?.message || error.message);
    }
    throw error;
  }
}

/**
 * Generate smart contract with SSE streaming (real-time progress).
 * Two-step:
 *   1. POST /stream/init → jobId
 *   2. GET /stream/:jobId → EventSource events
 *
 * @param prompt - User's natural language prompt
 * @param maxIterations - Max feedback loop iterations (default 3)
 * @param onEvent - Callback called for every SSE event
 * @param signal - Optional AbortSignal to cancel the stream
 */
export async function generateSmartContractStream(
  prompt: string,
  maxIterations: number = 3,
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal,
): Promise<CodeGenerationResponse> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  // Step 1: Create job
  const initRes = await fetch(`${API_URL}/api/integration/stream/init`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ prompt, maxIterations }),
    signal,
  });
  if (!initRes.ok) {
    const err = await initRes.json().catch(() => ({}));
    throw new Error(err.message || `Stream init failed: ${initRes.status}`);
  }
  const { jobId } = await initRes.json() as { jobId: string };

  // Step 2: Connect to SSE stream
  return new Promise((resolve, reject) => {
    const es = new EventSource(`${API_URL}/api/integration/stream/${jobId}`);

    signal?.addEventListener('abort', () => {
      es.close();
      reject(new Error('Aborted'));
    });

    es.onmessage = (e: MessageEvent) => {
      try {
        const event: StreamEvent = JSON.parse(e.data);
        onEvent(event);

        if (event.type === 'complete') {
          es.close();
          resolve(event.data as CodeGenerationResponse);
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

/**
 * Validate integration before generation
 */
export async function validateIntegration(prompt: string): Promise<{
  analysis: any;
  validation: {
    compatible: boolean;
    warnings: string[];
    recommendations: string[];
  };
  ready: boolean;
}> {
  try {
    const token = localStorage.getItem('access_token');
    console.log('[Frontend Debug] validateIntegration - Token:', token ? 'Yes' : 'No');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    const response = await apiClient.post(`/integration/validate`, {
      prompt,
    }, { headers });
    return response.data;
  } catch (error) {
    console.error('[Frontend Debug] validateIntegration - Error:', error);
    if (axios.isAxiosError(error)) {
      throw new Error(error.response?.data?.message || error.message);
    }
    throw error;
  }
}

/**
 * Run a standalone security audit on Solidity code
 */
export interface FixedVulnRef {
  category: string;
  title: string;
  description?: string;
}

export async function auditContract(
  code: string,
  contractName?: string,
  forceRefresh = false,
  fixedVulnerabilities?: FixedVulnRef[],
): Promise<SecurityAuditResult> {
  try {
    const token = localStorage.getItem('access_token');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    const response = await apiClient.post(`/security-audit/audit`, {
      code,
      contractName,
      forceRefresh,
      fixedVulnerabilities,
    }, {
      headers,
      timeout: 120000
    });
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(error.response?.data?.message || error.message);
    }
    throw error;
  }
}
