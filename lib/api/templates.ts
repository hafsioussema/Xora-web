import { AnalysisResponse } from '@/types/analysis';

// ─── Template interfaces matching backend ────────────────────

export interface TemplateParameter {
  key: string;
  label: string;
  type: 'string' | 'number' | 'boolean' | 'enum';
  description: string;
  required: boolean;
  defaultValue?: any;
  enum?: string[];
  pattern?: string;
  min?: number;
  max?: number;
}

export interface FeatureExtension {
  id: string;
  name: string;
  description: string;
  category: 'security' | 'access' | 'utility' | 'compliance' | 'gas' | 'upgrade';
  incompatibleWith?: string[];
  requires?: string[];
  imports: string[];
  inheritances: string[];
  constructorCode?: string;
  bodyCode: string;
  overrides?: string[];
  parameters?: TemplateParameter[];
  gasImpact: 'none' | 'low' | 'medium' | 'high';
  securityNotes?: string;
}

export interface CustomEventDef {
  id: string;
  name: string;
  description: string;
  parameters: { name: string; type: string; indexed: boolean }[];
  emitLocations: string[];
}

export interface NetworkConfig {
  chainId: number;
  name: string;
  rpcUrl: string;
  explorerUrl: string;
  nativeCurrency: string;
  recommended: boolean;
}

export interface SmartContractTemplate {
  id: string;
  name: string;
  category: 'token' | 'nft' | 'dao' | 'defi' | 'governance' | 'other';
  version: string;
  description: string;
  tags: string[];
  baseCode: string;
  imports: string[];
  parameters: TemplateParameter[];
  features?: FeatureExtension[];
  customEvents?: CustomEventDef[];
  supportedNetworks?: NetworkConfig[];
  complexity: 'beginner' | 'intermediate' | 'advanced';
  estimatedGasUsage: string;
  auditStatus: 'reviewed' | 'pending' | 'none';
  lastUpdated: string;
  matchKeywords: string[];
  relatedFeatures: string[];
}

export interface TemplateSelectionResult {
  templateId: string;
  matchScore: number;
  matchedKeywords: string[];
  foundParameters: string[];
}

export interface AdvancedFillOptions {
  license?: string;
  solcVersion?: string;
  optimizerRuns?: number;
  natspec?: boolean;
}

export interface AdvancedFillResult {
  code: string;
  imports: string[];
  warnings: string[];
}

// ─── API client functions ────────────────────────────────────

// ─── API client functions ────────────────────────────────────

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001') + '/api';

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('access_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function getHeaders(): Record<string, string> {
  const token = localStorage.getItem('access_token');
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export async function getTemplates(): Promise<SmartContractTemplate[]> {
  const res = await fetch(`${API_BASE}/templates`, { headers: getHeaders() });
  if (!res.ok) throw new Error('Failed to fetch templates');
  return res.json();
}

export async function getTemplateById(id: string): Promise<SmartContractTemplate> {
  const res = await fetch(`${API_BASE}/templates/${id}`, { headers: getHeaders() });
  if (!res.ok) throw new Error('Failed to fetch template');
  return res.json();
}

export async function selectTemplate(
  analysis: AnalysisResponse,
): Promise<TemplateSelectionResult> {
  const res = await fetch(`${API_BASE}/templates/select`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(analysis),
  });
  if (!res.ok) throw new Error('Failed to select template');
  return res.json();
}

export async function fillTemplate(
  templateId: string,
  parameters: Record<string, any>,
): Promise<{ template: SmartContractTemplate; filledCode: string }> {
  const res = await fetch(`${API_BASE}/templates/fill`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ templateId, parameters }),
  });
  if (!res.ok) throw new Error('Failed to fill template');
  return res.json();
}

export async function fillTemplateAdvanced(
  templateId: string,
  parameters: Record<string, any>,
  enabledFeatures: string[],
  customEvents: string[],
  options: AdvancedFillOptions = {},
): Promise<AdvancedFillResult> {
  const res = await fetch(`${API_BASE}/templates/fill-advanced`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ templateId, parameters, enabledFeatures, customEvents, options }),
  });
  if (!res.ok) throw new Error('Failed to fill template with advanced options');
  return res.json();
}
