/**
 * TeachableAI Types - Strict TypeScript definitions
 * Replaces all 'any' usage in the teachable section
 */

import type { Sequential } from '@tensorflow/tfjs';
import type Webcam from 'react-webcam';

// Forward declarations for TF.js models (avoid import issues)
type KNNClassifier = unknown;
type MobileNet = unknown;

// ============================================================================
// Core Data Types
// ============================================================================

export type Modality = 'image' | 'audio' | 'pose';

export type TrainingMode = 'quick' | 'advanced';

export interface TeachableClass {
  id: string;
  name: string;
  count: number;
  samples: string[];
  features?: Float32Array[];
  audioUrls?: string[];
  sampleQualities?: ('good' | 'fair' | 'poor')[];
  isBackground?: boolean;
}

export interface ClassLabel {
  index: number;
  id: string;
  name: string;
}

// ============================================================================
// Training Types
// ============================================================================

export interface HyperParams {
  epochs: number;
  learningRate: number;
  batchSize: number;
}

export interface TrainingLog {
  epoch: number;
  loss: number;
  accuracy: number;
}

export interface TrainingState {
  isTraining: boolean;
  currentEpoch: number;
  totalEpochs: number;
  logs: TrainingLog[];
  stopTrainingRef: React.MutableRefObject<boolean>;
}

// ============================================================================
// Prediction Types
// ============================================================================

export interface PredictionResult {
  classId: string;
  confidence: number;
}

export type PredictionsMap = Record<string, number>;

// ============================================================================
// Model Types
// ============================================================================

export interface ModelRefs {
  classifier: React.MutableRefObject<KNNClassifier | null>;
  featureExtractor: React.MutableRefObject<MobileNet | null>;
  webcamRef: React.MutableRefObject<Webcam | null>;
  transferModel: React.MutableRefObject<Sequential | null>;
  workerRef: React.MutableRefObject<Worker | null>;
  requestRef: React.MutableRefObject<number | undefined>;
}

export interface ModelState {
  isReady: boolean;
  isTraining: boolean;
  isPredicting: boolean;
}

// ============================================================================
// API Types
// ============================================================================

export interface DeployApiPayload {
  name: string;
  modality: string;
  modelTopology: string;
  modelWeightSpecs: string;
  modelWeightData: string;
  classLabels: ClassLabel[];
  classes: ApiClassInfo[];
  hyperparameters: HyperParams;
}

export interface ApiClassInfo {
  id: string;
  name: string;
  sampleCount: number;
}

export interface DeployApiResponse {
  apiKey: string;
  projectId: string;
  endpoint: string;
  classLabels: ClassLabel[];
}

export interface SaveProjectPayload {
  name: string;
  modality: Modality;
  classes: Array<{
    id: string;
    name: string;
    sampleCount: number;
  }>;
  modelWeights: string;
  hyperparameters: HyperParams;
}

export interface ClassMetrics {
  classIndex: number;
  precision: number;
  recall: number;
  f1: number;
  support: number;
}

export interface TrainingCompletePayload {
  modelTopology: unknown;
  weightSpecs: unknown;
  weightData: ArrayBuffer | null;
  finalLoss: number;
  finalAccuracy: number;
  finalValLoss: number | null;
  finalValAccuracy: number | null;
  confusionMatrix: number[][];
  perClassMetrics: ClassMetrics[];
}

// ============================================================================
// Worker Types
// ============================================================================

export type WorkerMessageType =
  | 'TRAIN'
  | 'STOP_TRAINING'
  | 'EPOCH_END'
  | 'TRAINING_COMPLETE'
  | 'TRAINING_ERROR'
  | 'TRAINING_STOPPED';

export interface WorkerMessage {
  type: WorkerMessageType;
  payload: unknown;
}

export interface TrainWorkerPayload {
  features: number[];
  labels: number[];
  numClasses: number;
  featureDim: number;
  hyperParams: HyperParams;
  backend?: 'cpu' | 'webgl';
}

export interface EpochEndPayload {
  epoch: number;
  loss: number;
  accuracy: number;
}

// ============================================================================
// Export Types
// ============================================================================

export interface KnnExportData {
  modelType: 'knn';
  modality: Modality;
  dataset: Record<string, number[]>;
  shape: number[];
  classes: Array<{
    id: string;
    name: string;
    count: number;
  }>;
}

export interface TransferExportMetadata {
  modelType: 'transfer-learning';
  modality: Modality;
  classes: Array<{
    index: number;
    id: string;
    name: string;
    sampleCount: number;
  }>;
  hyperparameters: HyperParams;
  exportedAt: string;
}

// ============================================================================
// Component Props Types
// ============================================================================

export interface ClassCardProps {
  classData: TeachableClass;
  index: number;
  modality: Modality;
  isReady: boolean;
  recordingClass: string | null;
  onUpdateName: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onRemoveSample: (classId: string, sampleIndex: number) => void;
  onStartRecording: (classId: string) => void;
  onStopRecording: () => void;
  onOpenUpload: (classId: string) => void;
  onAddRawSample: (classId: string, features: Float32Array, thumbnail: string) => void;
  onCapturePose: (classId: string) => void;
}

export interface TrainingPanelProps {
  trainingMode: TrainingMode;
  modelState: ModelState;
  hyperParams: HyperParams;
  trainingLogs: TrainingLog[];
  currentEpoch: number;
  hasTransferModel: boolean;
  onModeChange: (mode: TrainingMode) => void;
  onHyperParamsChange: (params: HyperParams) => void;
  onStartTraining: () => void;
  onStopTraining: () => void;
  onTogglePrediction: () => void;
}

export interface PredictionPanelProps {
  predictions: PredictionsMap;
  classes: TeachableClass[];
}

export interface ModelActionsProps {
  trainingMode: TrainingMode;
  hasTransferModel: boolean;
  isSaving: boolean;
  isDeploying: boolean;
  shareLink: string | null;
  projectName: string;
  onProjectNameChange: (name: string) => void;
  onDownloadModel: () => void;
  onSaveProject: () => void;
  onGenerateShareLink: () => void;
  onCopyShareLink: () => void;
  onDeployApi: () => void;
}

export interface HeaderProps {
  projectName: string;
  modality: Modality;
  onProjectNameChange: (name: string) => void;
  onModalityChange: (modality: Modality) => void;
}

// ============================================================================
// Utility Types
// ============================================================================

export type CoinDeductResult =
  | { success: true; transactionId?: string }
  | { success: false; error: string };

export interface SampleData {
  classId: string;
  sampleIndex: number;
  src: string;
}

export interface UploadResult {
  classId: string;
  files: File[];
}

// ============================================================================
// Dataset Marketplace Types
// ============================================================================

export const DATASET_CATEGORIES = [
  'animals', 'objects', 'faces', 'gestures', 'speech',
  'music', 'nature', 'text', 'medical', 'other',
] as const;

export type DatasetCategory = (typeof DATASET_CATEGORIES)[number];

export interface DatasetClassPreview {
  name: string;
  sampleCount: number;
  previewThumbnails: string[];
}

export interface DatasetRating {
  userId: string;
  score: number;
  comment: string;
  createdAt: string;
}

export interface DatasetListing {
  _id: string;
  publisherId: string;
  publisherName: string;
  name: string;
  description: string;
  modality: Modality;
  category: string;
  tags: string[];
  price: number;
  classes: DatasetClassPreview[];
  totalSamples: number;
  coverImage: string | null;
  downloads: number;
  rating: number;
  ratingCount: number;
  ratings?: DatasetRating[];
  isCurated: boolean;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BrowseDatasetsFilters {
  search?: string;
  modality?: Modality;
  category?: string;
  sort?: 'popular' | 'newest' | 'price_asc' | 'price_desc' | 'rating';
  page?: number;
  limit?: number;
}

export interface BrowseDatasetsResponse {
  datasets: DatasetListing[];
  total: number;
  page: number;
  pages: number;
}

export interface PublishDatasetClassPayload {
  name: string;
  sampleCount: number;
  samples: string[];
  previewThumbnails?: string[];
}

export interface PublishDatasetPayload {
  name: string;
  description: string;
  modality: Modality;
  category: string;
  tags?: string[];
  price: number;
  classes: PublishDatasetClassPayload[];
}

export interface UseDatasetResponse {
  requiresPayment: boolean;
  price?: number;
  datasetId: string;
  name: string;
  modality?: Modality;
  classes?: Array<{ name: string; samples: string[] }>;
  commission?: number;
  creatorEarnings?: number;
}
