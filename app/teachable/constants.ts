/**
 * Constants for TeachableAI section
 * Centralizes configuration values to avoid magic numbers/strings
 */

import type { HyperParams, Modality } from './types';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';

// ============================================================================
// API Configuration
// ============================================================================

export const API_URL =
  (process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3001') + '/api';

// ============================================================================
// Training Configuration
// ============================================================================

export const DEFAULT_HYPERPARAMS: HyperParams = {
  epochs: 50,
  learningRate: 0.001,
  batchSize: 16,
};

export const TRAINING_PRESETS: Array<{
  label: string;
  params: HyperParams;
  description: string;
}> = [
  {
    label: 'Fast',
    params: { epochs: 10, learningRate: 0.01, batchSize: 32 },
    description: 'Quick results, lower accuracy',
  },
  {
    label: 'Balanced',
    params: { epochs: 50, learningRate: 0.001, batchSize: 16 },
    description: 'Good trade-off',
  },
  {
    label: 'Accurate',
    params: { epochs: 200, learningRate: 0.0001, batchSize: 16 },
    description: 'Best accuracy, slower training',
  },
];

export const LEARNING_RATE_OPTIONS = [0.1, 0.01, 0.001, 0.0001, 0.00001];
export const BATCH_SIZE_OPTIONS = [8, 16, 32, 64, 128];

// ============================================================================
// Modalities
// ============================================================================

export const MODALITIES: Array<{ key: Modality; label: string; icon: string }> =
  [
    { key: 'image', label: 'Image', icon: 'Image' },
    { key: 'audio', label: 'Audio', icon: 'Mic' },
    { key: 'pose', label: 'Pose', icon: 'User' },
  ];

// ============================================================================
// Recording Settings
// ============================================================================

export const RECORDING_INTERVAL_MS = 100;
export const DEFAULT_SAMPLE_RATE = 16000;
export const FFT_SIZE = 256;

// ============================================================================
// Pricing / Costs
// ============================================================================

export const COSTS = {
  advancedTraining: 50, // PCTT
  apiDeployment: 100, // PCTT
} as const;

// ============================================================================
// UI Constants
// ============================================================================

export const UI = {
  maxSampleGridHeight: 200,
  sampleThumbnailSize: 60,
  maxSamplesPerClass: 1000,
  animationDuration: 0.3,
} as const;

// ============================================================================
// TensorFlow Configuration
// ============================================================================

export const TF_CONFIG = {
  backend: 'webgl' as const,
  mobilenetVersion: 2,
  mobilenetAlpha: 1.0,
  featureDim: 1024, // MobileNet output dimension
} as const;

// ============================================================================
// Validation Limits
// ============================================================================

export const LIMITS = {
  minClasses: 1,
  maxClasses: 10,
  minSamplesPerClass: 2,
  maxSamplesPerClass: 1000,
  minClassNameLength: 1,
  maxClassNameLength: 50,
  minProjectNameLength: 1,
  maxProjectNameLength: 100,
} as const;

// ============================================================================
// Error Messages
// ============================================================================

export const ERROR_MESSAGES = {
  webcamNotAvailable: 'Camera access is required. Please allow camera permissions.',
  tfNotLoaded: 'Failed to load TensorFlow.js. Please use Chrome/Edge or enable WebGL.',
  notEnoughSamples: 'Add samples to at least 2 classes to start training.',
  modelNotTrained: 'Train your model first using Advanced Training.',
  insufficientFunds: (cost: number) =>
    `Insufficient ${TOKEN_SYMBOL}. You need ${cost} ${TOKEN_SYMBOL} for this operation.`,
  trainingFailed: (error: string) => `Training failed: ${error}`,
  deploymentFailed: 'Deployment failed. Please try again.',
  saveFailed: 'Failed to save project. Please try again.',
  exportFailed: (error: string) => `Export failed: ${error}`,
  invalidApiKey: 'Invalid API key or model not deployed.',
  rateLimitExceeded: 'Rate limit exceeded. Please try again later.',
} as const;

// ============================================================================
// Feature Flags / Toggles
// ============================================================================

export const FEATURES = {
  enableAudio: true,
  enablePose: true,
  enableApiDeployment: true,
  enableSmartContractLink: false, // Coming soon
} as const;
