import { useState, useCallback, useRef } from 'react';
import type { TeachableClass, TrainingMode } from '../types';

interface UsePredictionOptions {
  trainingMode: TrainingMode;
  classes: TeachableClass[];
  classifierRef: React.MutableRefObject<unknown>;
  featureExtractorRef: React.MutableRefObject<unknown>;
  transferModelRef: React.MutableRefObject<unknown>;
  webcamRef: React.MutableRefObject<HTMLVideoElement | null>;
  onError?: (error: Error) => void;
}

interface UsePredictionReturn {
  isPredicting: boolean;
  predictions: Record<string, number>;
  togglePrediction: () => void;
  stopPrediction: () => void;
}

/**
 * Hook for managing ML predictions
 * Handles the prediction loop using requestAnimationFrame
 */
export function usePrediction({
  trainingMode,
  classes,
  classifierRef,
  featureExtractorRef,
  transferModelRef,
  webcamRef,
  onError,
}: UsePredictionOptions): UsePredictionReturn {
  const [isPredicting, setIsPredicting] = useState(false);
  const [predictions, setPredictions] = useState<Record<string, number>>({});
  const requestRef = useRef<number | undefined>(undefined);

  /**
   * Main prediction loop
   * Runs continuously while isPredicting is true
   */
  const predictLoop = useCallback(async () => {
    if (!webcamRef.current || !isPredicting) return;

    const video = webcamRef.current;
    if (video.readyState !== 4) {
      requestRef.current = requestAnimationFrame(predictLoop);
      return;
    }

    try {
      // Dynamic import to avoid SSR issues
      const tf = await import('@tensorflow/tfjs');

      const img = tf.browser.fromPixels(video);
      const features = (featureExtractorRef.current as { infer: (img: unknown, embedding?: boolean) => unknown } | null)?.infer(img, true);

      if (features) {
        if (trainingMode === 'advanced' && transferModelRef.current) {
          // Use transfer learning model
          const transferModel = transferModelRef.current as { predict: (input: unknown) => unknown };
          const pred = transferModel.predict(features) as { data: () => Promise<Float32Array> };
          const probabilities = await pred.data();

          const classesWithData = classes.filter(c => (c.features?.length || 0) > 0);
          const newPredictions: Record<string, number> = {};
          classesWithData.forEach((c, i) => {
            newPredictions[c.id] = probabilities[i] || 0;
          });
          setPredictions(newPredictions);
        } else if (classifierRef.current) {
          // Use KNN classifier
          const classifier = classifierRef.current as { predictClass: (features: unknown) => Promise<{ confidences: Record<string, number> }> };
          const res = await classifier.predictClass(features);
          setPredictions(res.confidences);
        }
      }

      img.dispose();
    } catch (error) {
      // Silent prediction errors
      if (onError && error instanceof Error) {
        onError(error);
      }
    }

    requestRef.current = requestAnimationFrame(predictLoop);
  }, [classes, isPredicting, trainingMode, classifierRef, featureExtractorRef, transferModelRef, webcamRef, onError]);

  /**
   * Toggle prediction on/off
   */
  const togglePrediction = useCallback(() => {
    const totalSamples = classes.reduce((acc, c) => acc + c.count, 0);
    if (totalSamples === 0) {
      onError?.(new Error('Add some samples to your classes first'));
      return;
    }

    if (trainingMode === 'advanced' && !transferModelRef.current) {
      onError?.(new Error('Train your model first using Advanced Training'));
      return;
    }

    if (isPredicting) {
      setIsPredicting(false);
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
        requestRef.current = undefined;
      }
      setPredictions({});
    } else {
      setIsPredicting(true);
      predictLoop();
    }
  }, [classes, isPredicting, trainingMode, transferModelRef, predictLoop, onError]);

  /**
   * Stop prediction manually
   */
  const stopPrediction = useCallback(() => {
    setIsPredicting(false);
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
      requestRef.current = undefined;
    }
    setPredictions({});
  }, []);

  return {
    isPredicting,
    predictions,
    togglePrediction,
    stopPrediction,
  };
}
