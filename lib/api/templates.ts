import { AnalysisResponse } from '@/types/analysis';

// Template interfaces matching backend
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

// API client functions
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export async function getTemplates(): Promise<SmartContractTemplate[]> {
  const res = await fetch(`${API_BASE}/templates`);
  if (!res.ok) throw new Error('Failed to fetch templates');
  return res.json();
}

export async function getTemplateById(id: string): Promise<SmartContractTemplate> {
  const res = await fetch(`${API_BASE}/templates/${id}`);
  if (!res.ok) throw new Error('Failed to fetch template');
  return res.json();
}

export async function selectTemplate(
  analysis: AnalysisResponse,
): Promise<TemplateSelectionResult> {
  const res = await fetch(`${API_BASE}/templates/select`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ templateId, parameters }),
  });
  if (!res.ok) throw new Error('Failed to fill template');
  return res.json();
}
