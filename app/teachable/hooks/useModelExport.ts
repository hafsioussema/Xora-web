import { useCallback } from 'react';
import * as knnClassifier from '@tensorflow-models/knn-classifier';
import type { TeachableClass, Modality, HyperParams } from '../types';
import { modelExportUtils } from '../services/teachableApi';

interface UseModelExportOptions {
  trainingMode: 'quick' | 'advanced';
  modality: Modality;
  classes: TeachableClass[];
  hyperParams: HyperParams;
  classifierRef: React.MutableRefObject<unknown>;
  transferModelRef: React.MutableRefObject<unknown>;
  onError?: (error: Error) => void;
  onSuccess?: (message: string) => void;
}

interface UseModelExportReturn {
  downloadModel: () => Promise<void>;
}

/**
 * Hook for exporting trained models
 * Supports both KNN and Transfer Learning models
 */
export function useModelExport({
  trainingMode,
  modality,
  classes,
  hyperParams,
  classifierRef,
  transferModelRef,
  onError,
  onSuccess,
}: UseModelExportOptions): UseModelExportReturn {
  /**
   * Download the trained model
   * Different export format for KNN vs Transfer Learning
   */
  const downloadModel = useCallback(async () => {
    try {
      if (trainingMode === 'advanced' && transferModelRef.current) {
        // Transfer Learning model export
        const tf = await import('@tensorflow/tfjs');
        const model = transferModelRef.current as { save: (handler: unknown) => Promise<void> };
        await model.save('downloads://teachable-model');

        // Export metadata
        modelExportUtils.downloadMetadata({
          modelType: 'transfer-learning',
          modality,
          classes: classes
            .filter(c => (c.features?.length || 0) > 0)
            .map((c, i) => ({
              index: i,
              id: c.id,
              name: c.name,
              sampleCount: c.count,
            })),
          hyperparameters: hyperParams,
          exportedAt: new Date().toISOString(),
        });

        onSuccess?.('Model exported! Check downloads for .json, .bin, and metadata files');
      } else {
        // KNN model export
        if (!classifierRef.current) {
          onError?.(new Error('No trained model to export'));
          return;
        }

        const classifier = classifierRef.current as knnClassifier.KNNClassifier;
        const dataset = classifier.getClassifierDataset();
        
        if (Object.keys(dataset).length === 0) {
          onError?.(new Error('No trained model to export'));
          return;
        }

        const datasetObj: Record<string, number[]> = {};
        Object.keys(dataset).forEach((key) => {
          datasetObj[key] = Array.from(dataset[key].dataSync());
        });

        const firstKey = Object.keys(dataset)[0];

        modelExportUtils.downloadKnnModel(
          datasetObj,
          dataset[firstKey]?.shape || [],
          classes.map(c => ({ id: c.id, name: c.name, count: c.count })),
          modality
        );

        onSuccess?.('KNN model exported as JSON');
      }
    } catch (err) {
      if (err instanceof Error) {
        onError?.(new Error(`Export failed: ${err.message}`));
      } else {
        onError?.(new Error('Export failed'));
      }
    }
  }, [trainingMode, modality, classes, hyperParams, classifierRef, transferModelRef, onError, onSuccess]);

  return {
    downloadModel,
  };
}
