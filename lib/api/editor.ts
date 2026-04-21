import axios from 'axios';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001') + '/api';

// ── Types ──

export interface ContractStructure {
  contractName: string;
  pragmaVersion: string;
  imports: string[];
  inheritance: string[];
  stateVariables: StructureVariable[];
  functions: StructureFunction[];
  events: StructureEvent[];
  modifiers: StructureModifier[];
  errors: StructureError[];
  structs: StructureStruct[];
  enums: StructureEnum[];
  lineCount: number;
}

export interface StructureVariable {
  name: string;
  type: string;
  visibility: string;
  mutability?: string;
  line: number;
}

export interface StructureFunction {
  name: string;
  visibility: string;
  mutability?: string;
  params: string[];
  returns: string[];
  modifiers: string[];
  isConstructor: boolean;
  line: number;
  endLine: number;
}

export interface StructureEvent {
  name: string;
  params: string[];
  line: number;
}

export interface StructureModifier {
  name: string;
  params: string[];
  line: number;
}

export interface StructureError {
  name: string;
  params: string[];
  line: number;
}

export interface StructureStruct {
  name: string;
  fields: { name: string; type: string }[];
  line: number;
}

export interface StructureEnum {
  name: string;
  values: string[];
  line: number;
}

export interface CodeChange {
  type: 'added' | 'removed' | 'modified';
  description: string;
  startLine: number;
  endLine: number;
}

export interface EditResult {
  editedCode: string;
  changes: CodeChange[];
  explanation: string;
  compilationCheck?: {
    success: boolean;
    errors: string[];
  };
  pctCost?: number;
  pcttNewBalance?: number;
}

export interface CompileCheckResult {
  success: boolean;
  errors: { message: string; line?: number; severity: string }[];
  warnings: string[];
}

// ── API Functions ──

function getAuthHeaders() {
  const token = localStorage.getItem('access_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function parseStructure(code: string): Promise<ContractStructure> {
  const res = await axios.post(
    `${API_URL}/codegen/editor/parse-structure`,
    { code },
    { headers: getAuthHeaders() }
  );
  return res.data;
}

export async function aiEdit(
  code: string,
  instruction: string,
  selection?: { startLine: number; endLine: number },
): Promise<EditResult> {
  const res = await axios.post(`${API_URL}/codegen/editor/ai-edit`, {
    code,
    instruction,
    selection,
  }, { headers: getAuthHeaders(), timeout: 300_000 });
  return res.data;
}

/**
 * Batch-fix ALL vulnerabilities in a single backend call.
 * Uses one Gemini call + one compile instead of N sequential ai-edit calls.
 */
export async function aiBatchFix(
  code: string,
  vulnerabilities: { title: string; description: string; recommendation: string; lineNumbers?: number[] }[],
): Promise<EditResult> {
  const res = await axios.post(`${API_URL}/codegen/editor/batch-fix`, {
    code,
    vulnerabilities,
  }, { headers: getAuthHeaders(), timeout: 300_000 });
  return res.data;
}

export async function compileCheck(code: string): Promise<CompileCheckResult> {
  const res = await axios.post(
    `${API_URL}/codegen/editor/compile-check`,
    { code },
    { headers: getAuthHeaders() }
  );
  return res.data;
}

export interface CompileFullResult {
  success: boolean;
  abi: string;
  bytecode: string;
  contractName: string;
  errors: { message: string; line?: number; severity: string }[];
  warnings: string[];
}

/**
 * Full compilation — returns ABI + bytecode needed for deployment.
 */
export async function compileFull(code: string, contractName?: string): Promise<CompileFullResult> {
  const res = await axios.post(
    `${API_URL}/codegen/editor/compile-full`,
    { code, contractName },
    { headers: getAuthHeaders() }
  );
  return res.data;
}

/**
 * Persist the edited Solidity code back to the database.
 * Called after the user saves changes in the VisualEditor.
 */
export async function updateContractCode(
  contractId: string,
  solidityCode: string,
  contractName?: string,
): Promise<void> {
  await axios.post(
    `${API_URL}/contracts/${contractId}/code`,
    { solidityCode, contractName },
    { headers: getAuthHeaders() },
  );
}
