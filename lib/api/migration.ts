// ═══════════════════════════════════════════════════════════════════════════════
// PromptChain — Cross-Chain Migration API Client
// Frontend integration for the blockchain migration engine
// ═══════════════════════════════════════════════════════════════════════════════

import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

// ── Blockchain Ecosystem Types ──
export type BlockchainEcosystem =
  | 'ethereum' | 'hedera' | 'solana' | 'aptos' | 'sui' | 'starknet'
  | 'algorand' | 'polygon' | 'bsc' | 'avalanche' | 'tron' | 'near'
  | 'cosmos' | 'polkadot' | 'cardano' | 'ton';

export type SmartContractLanguage =
  | 'solidity' | 'vyper' | 'rust' | 'move' | 'cairo' | 'teal'
  | 'clarity' | 'ink' | 'func' | 'plutus' | 'ligo';

export interface ChainInfo {
  ecosystem: BlockchainEcosystem;
  language: SmartContractLanguage;
  displayName: string;
  icon: string;
  color: string;
  vmType: string;
  tokenStandards: Record<string, string>;
  features: string[];
}

// ── Detection ──
export interface ChainIndicator {
  type: string;
  value: string;
  chain: BlockchainEcosystem;
  weight: number;
}

export interface ChainDetectionResult {
  detectedChain: BlockchainEcosystem;
  detectedLanguage: SmartContractLanguage;
  confidence: number;
  indicators: ChainIndicator[];
  contractType: string;
  features: string[];
  imports: string[];
  complexity: 'simple' | 'moderate' | 'complex' | 'advanced';
}

// ── Compatibility ──
export interface FeatureMapping {
  sourceFeature: string;
  targetEquivalent: string | null;
  status: 'direct' | 'adapted' | 'workaround' | 'unsupported';
  notes: string;
}

export interface BreakingChange {
  feature: string;
  reason: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  suggestedFix: string;
}

export interface MigrationWarning {
  category: string;
  message: string;
  severity: 'high' | 'medium' | 'low';
}

export interface CompatibilityReport {
  sourceChain: ChainInfo;
  targetChain: ChainInfo;
  overallScore: number;
  feasibility: 'seamless' | 'straightforward' | 'moderate' | 'complex' | 'experimental';
  estimatedEffort: string;
  featureMapping: FeatureMapping[];
  breakingChanges: BreakingChange[];
  warnings: MigrationWarning[];
  recommendations: string[];
}

// ── Migration ──
export interface MigrationNote {
  type: 'info' | 'warning' | 'change' | 'manual-review';
  section: string;
  message: string;
  lineRange?: { start: number; end: number };
}

export interface CodeMapping {
  sourceSection: string;
  targetSection: string;
  sourceLines: { start: number; end: number };
  targetLines: { start: number; end: number };
  transformation: string;
}

export interface MigrationStats {
  sourceLinesOfCode: number;
  targetLinesOfCode: number;
  featuresPreserved: number;
  featuresAdapted: number;
  featuresUnsupported: number;
  migrationTime: number;
  aiIterations: number;
  confidenceScore: number;
}

export interface MigrationResponse {
  success: boolean;
  migrationId: string;
  sourceAnalysis: ChainDetectionResult;
  targetChain: ChainInfo;
  compatibility: CompatibilityReport;
  migratedCode: string;
  testCode?: string;
  migrationNotes: MigrationNote[];
  codeMapping: CodeMapping[];
  stats: MigrationStats;
  timestamp: string;

  /** Present when returning from Omni-Chain chat handoff — original contract source */
  originalSourceCode?: string;

  // PCTT Consumption
  pcttCost?: number;
  pcttNewBalance?: number;
  costBreakdown?: { base: string; options: string[] };
}

export interface MigrationRequest {
  sourceCode: string;
  sourceChain?: BlockchainEcosystem;
  targetChain: BlockchainEcosystem;
  preserveComments?: boolean;
  optimizeForTarget?: boolean;
  includeTests?: boolean;
  customInstructions?: string;
}

export interface EstimateMigrationCostRequest {
  sourceCode: string;
  sourceChain?: BlockchainEcosystem;
  targetChain: BlockchainEcosystem;
  optimizeForTarget?: boolean;
  includeTests?: boolean;
  customInstructions?: string;
}

export interface EstimateMigrationCostResponse {
  estimatedCost: number;
  linesOfCode: number;
  costPerLine: number;
  difficulty: string;
  difficultyLabel: string;
  minimumCost: number;
  baseCost: number;
  optionsSurcharge: number;
  breakdown: {
    base: string;
    options: string[];
  };
}

// ── Chain List Response ──
export interface ChainsResponse {
  chains: ChainInfo[];
  total: number;
  categories: {
    evm: string[];
    movevm: string[];
    rust: string[];
    other: string[];
  };
}

// ── Quick Check ──
export interface QuickCheckResult {
  feasible: boolean;
  difficulty: string;
  sameVM: boolean;
}

// ── Deployment (post-migration) ──
export interface TestnetInfo {
  id: string;
  name: string;
  ecosystem: string;
}

export interface MigrationDeploymentInfo {
  canDeployDirectly: boolean;
  deploymentNetwork: string;
  reason: string;
  instructions: string[];
  availableTestnets: TestnetInfo[];
  requiredTools: string[];
  documentationUrl: string;
}

export interface MigrationDeployRequest {
  migrationId?: string;
  migratedCode: string;
  targetChain: BlockchainEcosystem;
  abi?: any;
  bytecode?: string;
  network?: string;
  privateKey?: string;
  constructorArgs?: any[];
}

export interface MigrationDeployResponse {
  success: boolean;
  deployed: boolean;
  targetChain: string;
  deploymentInfo: MigrationDeploymentInfo;
  contractAddress?: string;
  transactionHash?: string;
  explorerUrl?: string;
  network?: string;
  compilationRequired?: boolean;
  deploymentGuide?: string;
  error?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// API FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

function getAuthHeaders() {
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Pre-estimate migration cost */
export async function estimateMigrationCost(request: EstimateMigrationCostRequest): Promise<EstimateMigrationCostResponse> {
  const response = await axios.post(`${API_URL}/api/migration/estimate-cost`, request, {
    // Auth not strictly required for estimation, but sending it anyway
    headers: { ...getAuthHeaders() }
  });
  return response.data;
}

/** Full migration pipeline */
export async function migrateContract(request: MigrationRequest): Promise<MigrationResponse> {
  const response = await axios.post(`${API_URL}/api/migration/migrate`, request, {
    headers: { ...getAuthHeaders() },
    timeout: 180000, // 3 min for complex migrations
  });
  return response.data;
}

/** Detect source blockchain from code */
export async function detectChain(sourceCode: string): Promise<ChainDetectionResult> {
  const response = await axios.post(
    `${API_URL}/api/migration/detect`,
    { sourceCode },
    { headers: { ...getAuthHeaders() } },
  );
  return response.data;
}

/** Check compatibility between two chains */
export async function checkCompatibility(
  sourceChain: BlockchainEcosystem,
  targetChain: BlockchainEcosystem,
  sourceCode?: string,
): Promise<CompatibilityReport> {
  const response = await axios.post(
    `${API_URL}/api/migration/compatibility`,
    { sourceChain, targetChain, sourceCode },
    { headers: { ...getAuthHeaders() } },
  );
  return response.data;
}

/** Get all supported blockchains */
export async function getSupportedChains(): Promise<ChainsResponse> {
  const response = await axios.get(`${API_URL}/api/migration/chains`, {
    headers: { ...getAuthHeaders() },
  });
  return response.data;
}

/** Quick feasibility check */
export async function quickCheck(
  source: BlockchainEcosystem,
  target: BlockchainEcosystem,
): Promise<QuickCheckResult> {
  const response = await axios.get(`${API_URL}/api/migration/quick-check`, {
    params: { source, target },
    headers: { ...getAuthHeaders() },
  });
  return response.data;
}

/** Get full compatibility matrix */
export async function getCompatibilityMatrix(): Promise<{
  matrix: Record<string, Record<string, { difficulty: string; sameVM: boolean }>>;
  chains: (ChainInfo & { id: string })[];
}> {
  const response = await axios.get(`${API_URL}/api/migration/matrix`, {
    headers: { ...getAuthHeaders() },
  });
  return response.data;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DEPLOYMENT (Post-Migration)
// ═══════════════════════════════════════════════════════════════════════════════

/** Get deployment info for a target chain (EVM = direct deploy, non-EVM = guided instructions) */
export async function getDeploymentInfo(chain: BlockchainEcosystem): Promise<MigrationDeploymentInfo> {
  const response = await axios.get(`${API_URL}/api/migration/deploy-info`, {
    params: { chain },
    headers: { ...getAuthHeaders() },
  });
  return response.data;
}

/** Deploy a migrated contract (EVM chains only for direct deployment) */
export async function deployMigratedContract(request: MigrationDeployRequest): Promise<MigrationDeployResponse> {
  const response = await axios.post(`${API_URL}/api/migration/deploy`, request, {
    headers: { ...getAuthHeaders() },
    timeout: 120000, // 2 min for deployment
  });
  return response.data;
}

/** Get all deployable networks (EVM testnets + non-EVM with instructions) */
export async function getDeployableNetworks(): Promise<{
  evmTestnets: { name: string; chainId: number; rpcUrl: string; explorer: string; faucet: string }[];
  nonEvmChains: { chain: string; instructions: string[]; tools: string[]; docs: string }[];
}> {
  const response = await axios.get(`${API_URL}/api/migration/deploy-networks`, {
    headers: { ...getAuthHeaders() },
  });
  return response.data;
}
