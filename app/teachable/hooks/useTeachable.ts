import { useState, useCallback, useRef, useEffect } from 'react';
import type {
  Modality,
  TrainingMode,
  TeachableClass,
  HyperParams,
  TrainingLog,
  TrainingState,
  ModelRefs,
  WorkerMessage,
  TrainWorkerPayload,
  EpochEndPayload,
  TrainingCompletePayload,
  CoinDeductResult,
} from '../types';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';

// API URL
const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3001') + '/api';

interface UseTeachableOptions {
  onError?: (error: Error) => void;
}

/**
 * Main TeachableAI hook
 * Orchestrates ML training, prediction, and state management
 */
export function useTeachable({ onError }: UseTeachableOptions = {}) {
  // ==========================================================================
  // State
  // ==========================================================================
  const [isReady, setIsReady] = useState(false);
  const [isTraining, setIsTraining] = useState(false);
  const [isPredicting, setIsPredicting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeploying, setIsDeploying] = useState(false);
  
  const [modality, setModality] = useState<Modality>('image');
  const [trainingMode, setTrainingMode] = useState<TrainingMode>('quick');
  const [projectName, setProjectName] = useState('Untitled Project');
  
  const [classes, setClasses] = useState<TeachableClass[]>([
    { id: 'class0', name: 'Class 1', count: 0, samples: [], features: [] },
    { id: 'class1', name: 'Class 2', count: 0, samples: [], features: [] },
  ]);
  
  const [hyperParams, setHyperParams] = useState<HyperParams>({
    epochs: 50,
    learningRate: 0.001,
    batchSize: 16,
  });
  
  const [trainingLogs, setTrainingLogs] = useState<TrainingLog[]>([]);
  const [currentEpoch, setCurrentEpoch] = useState(0);
  const [predictions, setPredictions] = useState<Record<string, number>>({});
  const [shareLink, setShareLink] = useState<string | null>(null);
  
  // Refs
  const classifierRef = useRef<unknown>(null);
  const featureExtractorRef = useRef<unknown>(null);
  const transferModelRef = useRef<unknown>(null);
  const workerRef = useRef<Worker | null>(null);
  const webcamRef = useRef<HTMLVideoElement | null>(null);
  const requestRef = useRef<number | undefined>(undefined);
  const stopTrainingRef = useRef(false);

  // ==========================================================================
  // Helpers
  // ==========================================================================
  const handleError = useCallback((error: Error) => {
    console.error('TeachableAI Error:', error);
    onError?.(error);
  }, [onError]);

  const getAuthToken = useCallback(() => {
    if (typeof window === 'undefined') return null;
    try {
      const direct = localStorage.getItem('access_token') || sessionStorage.getItem('access_token');
      if (direct) return direct;
      return JSON.parse(localStorage.getItem('auth-store') || '{}')?.state?.token || null;
    } catch {
      return null;
    }
  }, []);

  // ==========================================================================
  // Class Management
  // ==========================================================================
  const addClass = useCallback(() => {
    setClasses(prev => [
      ...prev,
      {
        id: `class${Date.now()}`,
        name: `Class ${prev.length + 1}`,
        count: 0,
        samples: [],
        features: [],
      },
    ]);
  }, []);

  const removeClass = useCallback((classId: string) => {
    setClasses(prev => {
      const filtered = prev.filter(c => c.id !== classId);
      // Remove from classifier if exists
      if (classifierRef.current) {
        const classifier = classifierRef.current as { clearClass: (id: string) => void };
        try {
          classifier.clearClass(classId);
        } catch {
          // Class might not exist in classifier
        }
      }
      return filtered;
    });
  }, []);

  const updateClassName = useCallback((id: string, name: string) => {
    setClasses(prev => prev.map(c => c.id === id ? { ...c, name } : c));
  }, []);

  const addExample = useCallback((classId: string, features: Float32Array, thumbnail: string) => {
    setClasses(prev => prev.map(c => {
      if (c.id !== classId) return c;
      return {
        ...c,
        count: c.count + 1,
        features: [...(c.features || []), features],
        samples: thumbnail ? [thumbnail, ...c.samples] : c.samples,
      };
    }));

    // Add to classifier
    if (classifierRef.current && featureExtractorRef.current) {
      const classifier = classifierRef.current as { addExample: (features: unknown, classId: string) => void };
      classifier.addExample(features, classId);
    }
  }, []);

  const removeExample = useCallback((classId: string, sampleIndex: number) => {
    setClasses(prev => prev.map(c => {
      if (c.id !== classId) return c;
      const newSamples = [...c.samples];
      newSamples.splice(sampleIndex, 1);
      
      const newFeatures = c.features ? [...c.features] : [];
      if (sampleIndex < newFeatures.length) {
        newFeatures.splice(sampleIndex, 1);
      }
      
      return {
        ...c,
        count: Math.max(0, c.count - 1),
        samples: newSamples,
        features: newFeatures,
      };
    }));
  }, []);

  const addRawSample = useCallback((classId: string, features: Float32Array, thumbnail: string) => {
    addExample(classId, features, thumbnail);
  }, [addExample]);

  // ==========================================================================
  // Training
  // ==========================================================================
  const trainAdvanced = useCallback(async (deductCoins: (amount: number, reason: string) => Promise<CoinDeductResult>) => {
    const classesWithData = classes.filter(c => (c.features?.length || 0) > 0);
    if (classesWithData.length < 2) {
      throw new Error('Need samples in at least 2 classes for advanced training.');
    }

    if (!workerRef.current) {
      throw new Error('Web worker not initialized.');
    }

    // Deduct coins
    const result = await deductCoins(50, 'Teachable Advanced Training');
    if (!result.success) {
      throw new Error(result.error || `Insufficient ${TOKEN_SYMBOL} for Advanced Training.`);
    }

    setIsTraining(true);
    setTrainingLogs([]);
    setCurrentEpoch(0);
    stopTrainingRef.current = false;

    // Prepare data for worker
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

    const payload: TrainWorkerPayload = {
      features: allFeatures,
      labels: allLabels,
      numClasses: labelIdx,
      featureDim,
      hyperParams,
    };

    workerRef.current.postMessage({
      type: 'TRAIN',
      payload,
    });
  }, [classes, hyperParams]);

  const stopTraining = useCallback(() => {
    stopTrainingRef.current = true;
    workerRef.current?.postMessage({ type: 'STOP_TRAINING' });
  }, []);

  const handleTrainingComplete = useCallback((data: TrainingCompletePayload) => {
    setIsTraining(false);
    // Model loaded by worker - transferModelRef would be updated by worker
  }, []);

  const handleEpochEnd = useCallback((data: EpochEndPayload) => {
    setCurrentEpoch(data.epoch);
    setTrainingLogs(prev => [...prev, { epoch: data.epoch, loss: data.loss, accuracy: data.accuracy }]);
  }, []);

  // ==========================================================================
  // Prediction
  // ==========================================================================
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
          const classifier = classifierRef.current as { predictClass: (features: unknown) => Promise<{ confidences: Record<string, number> }> };
          const res = await classifier.predictClass(features);
          setPredictions(res.confidences);
        }
      }
      
      img.dispose();
    } catch (error) {
      // Silent prediction errors
    }

    requestRef.current = requestAnimationFrame(predictLoop);
  }, [classes, isPredicting, trainingMode]);

  const togglePrediction = useCallback(() => {
    const totalSamples = classes.reduce((acc, c) => acc + c.count, 0);
    if (totalSamples === 0) {
      throw new Error('Add some samples to your classes first!');
    }

    if (trainingMode === 'advanced' && !transferModelRef.current) {
      throw new Error('Train your model first using Advanced Training.');
    }

    if (isPredicting) {
      setIsPredicting(false);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      setPredictions({});
    } else {
      setIsPredicting(true);
      predictLoop();
    }
  }, [classes, isPredicting, trainingMode, predictLoop]);

  // ==========================================================================
  // Worker Setup
  // ==========================================================================
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const worker = new Worker(new URL('./tf.worker.ts', import.meta.url));
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const { type, payload } = event.data;

      switch (type) {
        case 'EPOCH_END':
          handleEpochEnd(payload as EpochEndPayload);
          break;
        case 'TRAINING_COMPLETE':
          handleTrainingComplete(payload as TrainingCompletePayload);
          break;
        case 'TRAINING_ERROR':
          setIsTraining(false);
          handleError(new Error((payload as { message: string }).message));
          break;
        case 'TRAINING_STOPPED':
          setIsTraining(false);
          break;
      }
    };

    return () => {
      worker.terminate();
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [handleEpochEnd, handleTrainingComplete, handleError]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // ==========================================================================
  // Return
  // ==========================================================================
  return {
    // State
    isReady,
    setIsReady,
    isTraining,
    isPredicting,
    isSaving,
    setIsSaving,
    isDeploying,
    setIsDeploying,
    modality,
    setModality,
    trainingMode,
    setTrainingMode,
    projectName,
    setProjectName,
    classes,
    setClasses,
    hyperParams,
    setHyperParams,
    trainingLogs,
    currentEpoch,
    predictions,
    shareLink,
    setShareLink,
    stopTrainingRef,
    
    // Refs
    refs: {
      classifierRef,
      featureExtractorRef,
      transferModelRef,
      workerRef,
      webcamRef,
      requestRef,
    },
    
    // Actions
    actions: {
      addClass,
      removeClass,
      updateClassName,
      addExample,
      removeExample,
      addRawSample,
      trainAdvanced,
      stopTraining,
      togglePrediction,
    },
    
    // Helpers
    getAuthToken,
    handleError,
  };
}
