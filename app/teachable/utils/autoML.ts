import * as tf from '@tensorflow/tfjs';

/**
 * AutoML Utilities for Automatic Hyperparameter Tuning and Architecture Search
 */

export interface HyperparameterSearchSpace {
  learningRates: number[];
  batchSizes: number[];
  epochs: number[];
  dropoutRates: number[];
  hiddenUnits: number[];
}

export interface SearchResult {
  hyperparameters: {
    learningRate: number;
    batchSize: number;
    epochs: number;
    dropoutRate: number;
    hiddenUnits: number;
  };
  validationAccuracy: number;
  validationLoss: number;
  rank: number;
}

export const defaultSearchSpace: HyperparameterSearchSpace = {
  learningRates: [0.0001, 0.0005, 0.001, 0.003, 0.01],
  batchSizes: [8, 16, 32, 64],
  epochs: [30, 50, 100],
  dropoutRates: [0.1, 0.2, 0.3, 0.4, 0.5],
  hiddenUnits: [64, 128, 256, 512],
};

/**
 * Performs random search over hyperparameter space
 * Tests multiple configurations and returns the best
 */
export async function autoTuneHyperparameters(
  features: Float32Array,
  labels: number[],
  numClasses: number,
  featureDim: number,
  searchSpace: HyperparameterSearchSpace = defaultSearchSpace,
  numTrials: number = 10,
  onProgress?: (trial: number, total: number, currentResult: SearchResult) => void
): Promise<SearchResult[]> {
  const results: SearchResult[] = [];

  for (let trial = 0; trial < numTrials; trial++) {
    // Randomly sample hyperparameters
    const hyperparameters = {
      learningRate: searchSpace.learningRates[Math.floor(Math.random() * searchSpace.learningRates.length)],
      batchSize: searchSpace.batchSizes[Math.floor(Math.random() * searchSpace.batchSizes.length)],
      epochs: searchSpace.epochs[Math.floor(Math.random() * searchSpace.epochs.length)],
      dropoutRate: searchSpace.dropoutRates[Math.floor(Math.random() * searchSpace.dropoutRates.length)],
      hiddenUnits: searchSpace.hiddenUnits[Math.floor(Math.random() * searchSpace.hiddenUnits.length)],
    };

    try {
      // Quick training run with validation
      const result = await quickTrainAndEvaluate(
        features,
        labels,
        numClasses,
        featureDim,
        hyperparameters
      );

      results.push({
        hyperparameters,
        validationAccuracy: result.accuracy,
        validationLoss: result.loss,
        rank: 0, // Will be calculated after all trials
      });

      if (onProgress) {
        onProgress(trial + 1, numTrials, results[results.length - 1]);
      }
    } catch (error) {
      console.warn(`Trial ${trial} failed:`, error);
    }
  }

  // Rank results by validation accuracy (descending)
  results.sort((a, b) => b.validationAccuracy - a.validationAccuracy);
  results.forEach((r, i) => r.rank = i + 1);

  return results;
}

/**
 * Quick training run for hyperparameter evaluation
 * Uses only 50% of epochs for speed
 */
async function quickTrainAndEvaluate(
  features: Float32Array,
  labels: number[],
  numClasses: number,
  featureDim: number,
  hyperparameters: any
): Promise<{ accuracy: number; loss: number }> {
  // Split data
  const numSamples = features.length / featureDim;
  const splitIdx = Math.floor(numSamples * 0.8);

  const trainFeatures = features.slice(0, splitIdx * featureDim);
  const trainLabels = labels.slice(0, splitIdx);
  const valFeatures = features.slice(splitIdx * featureDim);
  const valLabels = labels.slice(splitIdx);

  // Create model with the hyperparameters
  const model = tf.sequential();
  
  model.add(tf.layers.dense({
    inputShape: [featureDim],
    units: hyperparameters.hiddenUnits,
    activation: 'relu',
    kernelRegularizer: tf.regularizers.l2({ l2: 0.001 })
  }));
  
  model.add(tf.layers.batchNormalization());
  model.add(tf.layers.dropout({ rate: hyperparameters.dropoutRate }));
  
  model.add(tf.layers.dense({
    units: Math.floor(hyperparameters.hiddenUnits / 2),
    activation: 'relu',
    kernelRegularizer: tf.regularizers.l2({ l2: 0.001 })
  }));
  
  model.add(tf.layers.dropout({ rate: hyperparameters.dropoutRate / 2 }));
  
  model.add(tf.layers.dense({
    units: numClasses,
    activation: 'softmax'
  }));

  model.compile({
    optimizer: tf.train.adam(hyperparameters.learningRate),
    loss: 'categoricalCrossentropy',
    metrics: ['accuracy']
  });

  const xs = tf.tensor2d(trainFeatures, [trainLabels.length, featureDim]);
  const ys = tf.oneHot(tf.tensor1d(trainLabels, 'int32'), numClasses);
  const valXs = tf.tensor2d(valFeatures, [valLabels.length, featureDim]);
  const valYs = tf.oneHot(tf.tensor1d(valLabels, 'int32'), numClasses);

  // Quick training (50% of requested epochs for speed)
  const quickEpochs = Math.max(10, Math.floor(hyperparameters.epochs / 2));
  
  const history = await model.fit(xs, ys, {
    epochs: quickEpochs,
    batchSize: hyperparameters.batchSize,
    shuffle: true,
    validationData: [valXs, valYs],
    verbose: 0,
  });

  const finalValAcc = (history.history.val_acc as number[])[history.history.val_acc.length - 1];
  const finalValLoss = (history.history.val_loss as number[])[history.history.val_loss.length - 1];

  // Cleanup
  xs.dispose(); ys.dispose(); valXs.dispose(); valYs.dispose();
  model.dispose();

  return { accuracy: finalValAcc, loss: finalValLoss };
}

/**
 * Neural Architecture Search (NAS)
 * Tries different layer configurations
 */
export interface ArchitectureConfig {
  numLayers: number;
  unitsPerLayer: number[];
  useBatchNorm: boolean[];
  useDropout: boolean[];
  dropoutRates: number[];
  activation: 'relu' | 'swish' | 'sigmoid' | 'tanh';
}

export async function searchArchitecture(
  features: Float32Array,
  labels: number[],
  numClasses: number,
  featureDim: number,
  numTrials: number = 5,
  onProgress?: (trial: number, total: number, config: ArchitectureConfig, accuracy: number) => void
): Promise<Array<{ config: ArchitectureConfig; accuracy: number }>> {
  const results: Array<{ config: ArchitectureConfig; accuracy: number }> = [];

  for (let trial = 0; trial < numTrials; trial++) {
    // Generate random architecture
    const numLayers = 2 + Math.floor(Math.random() * 3); // 2-4 layers
    const unitsPerLayer: number[] = [];
    const useBatchNorm: boolean[] = [];
    const useDropout: boolean[] = [];
    const dropoutRates: number[] = [];

    let currentUnits = Math.min(512, featureDim * 4);
    
    for (let i = 0; i < numLayers; i++) {
      unitsPerLayer.push(currentUnits);
      useBatchNorm.push(Math.random() > 0.3); // 70% chance
      useDropout.push(Math.random() > 0.4); // 60% chance
      dropoutRates.push(0.1 + Math.random() * 0.4);
      currentUnits = Math.max(64, Math.floor(currentUnits / 2));
    }

    const config: ArchitectureConfig = {
      numLayers,
      unitsPerLayer,
      useBatchNorm,
      useDropout,
      dropoutRates,
      activation: (Math.random() > 0.5 ? 'relu' : 'swish') as 'relu' | 'swish',
    };

    try {
      const accuracy = await evaluateArchitecture(
        features,
        labels,
        numClasses,
        featureDim,
        config
      );

      results.push({ config, accuracy });

      if (onProgress) {
        onProgress(trial + 1, numTrials, config, accuracy);
      }
    } catch (error) {
      console.warn(`Architecture trial ${trial} failed:`, error);
    }
  }

  // Sort by accuracy
  results.sort((a, b) => b.accuracy - a.accuracy);
  return results;
}

/**
 * Evaluate a specific architecture
 */
async function evaluateArchitecture(
  features: Float32Array,
  labels: number[],
  numClasses: number,
  featureDim: number,
  config: ArchitectureConfig
): Promise<number> {
  const numSamples = features.length / featureDim;
  const splitIdx = Math.floor(numSamples * 0.8);

  const trainFeatures = features.slice(0, splitIdx * featureDim);
  const trainLabels = labels.slice(0, splitIdx);
  const valFeatures = features.slice(splitIdx * featureDim);
  const valLabels = labels.slice(splitIdx);

  const model = tf.sequential();

  // First layer
  model.add(tf.layers.dense({
    inputShape: [featureDim],
    units: config.unitsPerLayer[0],
    activation: config.activation,
    kernelRegularizer: tf.regularizers.l2({ l2: 0.001 })
  }));

  if (config.useBatchNorm[0]) model.add(tf.layers.batchNormalization());
  if (config.useDropout[0]) model.add(tf.layers.dropout({ rate: config.dropoutRates[0] }));

  // Hidden layers
  for (let i = 1; i < config.numLayers; i++) {
    model.add(tf.layers.dense({
      units: config.unitsPerLayer[i],
      activation: config.activation,
      kernelRegularizer: tf.regularizers.l2({ l2: 0.001 })
    }));
    
    if (config.useBatchNorm[i]) model.add(tf.layers.batchNormalization());
    if (config.useDropout[i]) model.add(tf.layers.dropout({ rate: config.dropoutRates[i] }));
  }

  // Output layer
  model.add(tf.layers.dense({ units: numClasses, activation: 'softmax' }));

  model.compile({
    optimizer: tf.train.adam(0.001),
    loss: 'categoricalCrossentropy',
    metrics: ['accuracy']
  });

  const xs = tf.tensor2d(trainFeatures, [trainLabels.length, featureDim]);
  const ys = tf.oneHot(tf.tensor1d(trainLabels, 'int32'), numClasses);
  const valXs = tf.tensor2d(valFeatures, [valLabels.length, featureDim]);
  const valYs = tf.oneHot(tf.tensor1d(valLabels, 'int32'), numClasses);

  await model.fit(xs, ys, {
    epochs: 20, // Quick evaluation
    batchSize: 32,
    shuffle: true,
    validationData: [valXs, valYs],
    verbose: 0,
  });

  // Evaluate on validation
  const evalResult = model.evaluate(valXs, valYs) as tf.Tensor[];
  const accuracy = (await evalResult[1].data())[0];

  // Cleanup
  xs.dispose(); ys.dispose(); valXs.dispose(); valYs.dispose();
  model.dispose();

  return accuracy;
}

/**
 * Get recommended hyperparameters based on dataset characteristics
 */
export function getRecommendedHyperparameters(
  numSamples: number,
  numClasses: number,
  featureDim: number
): {
  learningRate: number;
  batchSize: number;
  epochs: number;
  dropoutRate: number;
  recommendedArchitecture: string;
} {
  // Adjust based on dataset size
  const isSmallDataset = numSamples < 100;
  const isLargeDataset = numSamples > 1000;
  const isHighDim = featureDim > 512;

  return {
    learningRate: isSmallDataset ? 0.0005 : 0.001,
    batchSize: isSmallDataset ? 8 : isLargeDataset ? 64 : 32,
    epochs: isSmallDataset ? 100 : isLargeDataset ? 50 : 75,
    dropoutRate: isSmallDataset ? 0.3 : 0.2,
    recommendedArchitecture: isHighDim 
      ? 'Use CNN layers for high-dimensional features' 
      : 'Use Dense layers with BatchNorm',
  };
}
