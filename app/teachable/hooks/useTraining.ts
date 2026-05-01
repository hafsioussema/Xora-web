import { useState, useCallback, useRef, useEffect } from 'react';
import type { LayersModel } from '@tensorflow/tfjs';
import type { HyperParams, TrainingLog, TeachableClass, TrainingCompletePayload, EpochEndPayload } from '../types';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';

type DeductCoinsFn = (amount: number, reason: string) => Promise<{ success: boolean; error?: string }>;

interface UseTrainingOptions {
  classes: TeachableClass[];
  hyperParams: HyperParams;
  transferModelRef: React.MutableRefObject<unknown>;
  workerRef: React.MutableRefObject<Worker | null>;
  onError?: (error: Error) => void;
}

interface UseTrainingReturn {
  isTraining: boolean;
  currentEpoch: number;
  trainingLogs: TrainingLog[];
  trainAdvanced: (deductCoins: (amount: number, reason: string) => Promise<{ success: boolean; error?: string }>) => Promise<void>;
  stopTraining: () => void;
}

/**
 * Hook for managing advanced training with Web Worker
 * Handles worker communication and training state
 */
export function useTraining({
  classes,
  hyperParams,
  transferModelRef,
  workerRef,
  onError,
}: UseTrainingOptions): UseTrainingReturn {
  const [isTraining, setIsTraining] = useState(false);
  const [currentEpoch, setCurrentEpoch] = useState(0);
  const [trainingLogs, setTrainingLogs] = useState<TrainingLog[]>([]);
  const stopTrainingRef = useRef(false);

  /**
   * Start advanced training
   */
  const trainAdvanced = useCallback(async (deductCoins: DeductCoinsFn) => {
    const classesWithData = classes.filter(c => (c.features?.length || 0) > 0);
    if (classesWithData.length < 2) {
      onError?.(new Error('Need samples in at least 2 classes for advanced training'));
      return;
    }

    if (!workerRef.current) {
      onError?.(new Error('Web worker not initialized'));
      return;
    }

    // Deduct coins for training
    const result = await deductCoins(50, 'Teachable Advanced Training');
    if (!result.success) {
      onError?.(new Error(result.error || `Insufficient ${TOKEN_SYMBOL} for Advanced Training`));
      return;
    }

    setIsTraining(true);
    setTrainingLogs([]);
    setCurrentEpoch(0);
    stopTrainingRef.current = false;

    // Prepare training data for worker
    const allFeatures: number[] = [];
    const allLabels: number[] = [];
    let labelIdx = 0;

    for (const c of classesWithData) {
      if (!c.features?.length) continue;
      for (const feat of c.features) {
        for (let i = 0; i < feat.length; i++) {
          allFeatures.push(feat[i]);
        }
        allLabels.push(labelIdx);
      }
      labelIdx++;
    }

    const featureDim = classesWithData[0].features![0].length;

    // Send training data to worker
    workerRef.current.postMessage({
      type: 'TRAIN',
      payload: {
        features: allFeatures,
        labels: allLabels,
        numClasses: labelIdx,
        featureDim,
        hyperParams,
      },
    });
  }, [classes, hyperParams, workerRef, onError]);

  /**
   * Stop training
   */
  const stopTraining = useCallback(() => {
    stopTrainingRef.current = true;
    workerRef.current?.postMessage({ type: 'STOP_TRAINING' });
  }, [workerRef]);

  /**
   * Handle training completion
   * Reconstitutes the trained model from worker artifacts
   */
  const handleTrainingComplete = useCallback(async (payload: TrainingCompletePayload) => {
    try {
      const tf = await import('@tensorflow/tfjs');
      const { modelTopology, weightSpecs, weightData } = payload;

      const ioHandler = tf.io.fromMemory(
        modelTopology as any,
        weightSpecs as any,
        weightData ? new Uint8Array(weightData).buffer : undefined
      );

      transferModelRef.current = await tf.loadLayersModel(ioHandler);
      setIsTraining(false);
    } catch (err) {
      if (err instanceof Error) {
        onError?.(new Error(`Failed to load trained model: ${err.message}`));
      }
      setIsTraining(false);
    }
  }, [transferModelRef, onError]);

  /**
   * Handle epoch end
   */
  const handleEpochEnd = useCallback((payload: EpochEndPayload) => {
    setCurrentEpoch(payload.epoch);
    setTrainingLogs(prev => [...prev, {
      epoch: payload.epoch,
      loss: payload.loss,
      accuracy: payload.accuracy,
    }]);
  }, []);

  // Worker message handler
  useEffect(() => {
    const worker = workerRef.current;
    if (!worker) return;

    const handleMessage = async (e: MessageEvent) => {
      const { type, payload } = e.data;

      switch (type) {
        case 'EPOCH_END':
          handleEpochEnd(payload);
          break;
        case 'TRAINING_COMPLETE':
          await handleTrainingComplete(payload);
          break;
        case 'TRAINING_ERROR':
          onError?.(new Error(payload?.message || 'Training failed'));
          setIsTraining(false);
          break;
        case 'TRAINING_STOPPED':
          setIsTraining(false);
          break;
      }
    };

    worker.addEventListener('message', handleMessage);
    return () => worker.removeEventListener('message', handleMessage);
  }, [workerRef, handleEpochEnd, handleTrainingComplete, onError]);

  return {
    isTraining,
    currentEpoch,
    trainingLogs,
    trainAdvanced,
    stopTraining,
  };
}
