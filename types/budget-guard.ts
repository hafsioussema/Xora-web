/** Smart Budget Guard — Frontend Types */

export type ComplexityLevel = 'simple' | 'medium' | 'complex';
export type ExecutionMode = 'safe' | 'unlimited';
export type BudgetRiskLevel = 'low' | 'medium' | 'high';

export interface FeatureScore {
  feature: string;
  label: string;
  score: number;
  detected: boolean;
}

export interface CostEstimation {
  estimatedMin: number;
  estimatedMax: number;
  complexity: ComplexityLevel;
  featureScores: FeatureScore[];
  totalFeatureScore: number;
  confidencePercent: number;
  suggestedBudget: number;
  estimatedAt: string;
}

export interface BudgetInterval {
  allowedMin: number;
  allowedMax: number;
}

export interface BudgetConfig {
  maxBudget: number;
  executionMode: ExecutionMode;
  interval: BudgetInterval;
  riskLevel: BudgetRiskLevel;
  estimatedSuccessRate: number;
}

export interface BudgetValidation {
  valid: boolean;
  riskLevel: BudgetRiskLevel;
  estimatedSuccessRate: number;
  interval: BudgetInterval;
  warnings: string[];
  suggestion?: string;
}

export interface CostStep {
  name: string;
  coinCost: number;
  startedAt: string;
  completedAt?: string;
  status: 'pending' | 'running' | 'completed' | 'skipped';
}

export interface CostTracker {
  sessionId: string;
  totalBudget: number;
  coinsUsed: number;
  coinsRemaining: number;
  percentComplete: number;
  percentBudgetUsed: number;
  currentStep: string;
  steps: CostStep[];
  startedAt: string;
  status: 'running' | 'completed' | 'stopped' | 'over-budget';
}

export interface AdaptiveSuggestion {
  originalComplexity: ComplexityLevel;
  suggestedComplexity: ComplexityLevel;
  removedFeatures: string[];
  keptFeatures: string[];
  newEstimatedCost: CostEstimation;
  simplifiedPrompt: string;
}

export interface BudgetGuardGeneration {
  code: string;
  contractName: string;
  compilation: {
    success: boolean;
    errors: Array<{ message: string; line: number }>;
    abi?: string;
    bytecode?: string;
  };
  iterations: number;
  generationTime: number;
}

export interface BudgetGuardResponse {
  success: boolean;
  estimation: CostEstimation;
  budgetConfig: BudgetConfig;
  tracker: CostTracker;
  generation?: BudgetGuardGeneration;
  adaptiveSuggestion?: AdaptiveSuggestion;
  message: string;
  totalCoinsUsed: number;
}

export type BudgetStreamEventType =
  | 'estimation'
  | 'budget-check'
  | 'generation-progress'
  | 'cost-update'
  | 'adaptive-suggestion'
  | 'complete'
  | 'error'
  | 'budget-warning';

export interface BudgetStreamEvent {
  type: BudgetStreamEventType;
  message: string;
  data?: Partial<BudgetGuardResponse>;
  tracker?: CostTracker;
  timestamp: number;
}
