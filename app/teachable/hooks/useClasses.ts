import { useState, useCallback, useRef, useEffect } from 'react';
import type { TeachableClass, Modality } from '../types';

interface UseClassesOptions {
  initialClasses?: TeachableClass[];
  onError?: (error: Error) => void;
}

/**
 * Hook for managing TeachableAI classes and samples
 * Handles CRUD operations for classes and samples
 */
export function useClasses({ initialClasses, onError }: UseClassesOptions = {}) {
  const [classes, setClasses] = useState<TeachableClass[]>(
    initialClasses || [
      { id: 'class0', name: 'Class 1', count: 0, samples: [], features: [] },
      { id: 'class1', name: 'Class 2', count: 0, samples: [], features: [] },
    ]
  );

  /**
   * Add a new class
   */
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

  /**
   * Remove a class by ID
   */
  const removeClass = useCallback((classId: string) => {
    setClasses(prev => prev.filter(c => c.id !== classId));
  }, []);

  /**
   * Update class name
   */
  const updateClassName = useCallback((id: string, name: string) => {
    setClasses(prev => prev.map(c => (c.id === id ? { ...c, name } : c)));
  }, []);

  /**
   * Add a sample to a class (image/audio/pose)
   */
  const addSample = useCallback(
    (classId: string, features: Float32Array, thumbnail: string, modality: Modality) => {
      setClasses(prev =>
        prev.map(c => {
          if (c.id !== classId) return c;
          
          return {
            ...c,
            count: c.count + 1,
            features: [...(c.features || []), features],
            samples: thumbnail ? [thumbnail, ...c.samples] : c.samples,
          };
        })
      );
    },
    []
  );

  /**
   * Remove a specific sample from a class
   */
  const removeSample = useCallback((classId: string, sampleIndex: number) => {
    setClasses(prev =>
      prev.map(c => {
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
      })
    );
  }, []);

  /**
   * Get total sample count across all classes
   */
  const totalSamples = classes.reduce((acc, c) => acc + c.count, 0);

  /**
   * Get classes that have data (for training/prediction)
   */
  const classesWithData = classes.filter(c => (c.features?.length || 0) > 0);

  /**
   * Check if we have enough classes with data for training
   */
  const canTrain = classesWithData.length >= 2;

  /**
   * Reset all classes (clear samples but keep structure)
   */
  const resetClasses = useCallback(() => {
    setClasses(prev =>
      prev.map(c => ({
        ...c,
        count: 0,
        samples: [],
        features: [],
      }))
    );
  }, []);

  /**
   * Clear all samples from a specific class
   */
  const clearClassSamples = useCallback((classId: string) => {
    setClasses(prev =>
      prev.map(c =>
        c.id === classId
          ? { ...c, count: 0, samples: [], features: [] }
          : c
      )
    );
  }, []);

  return {
    classes,
    setClasses,
    addClass,
    removeClass,
    updateClassName,
    addSample,
    removeSample,
    resetClasses,
    clearClassSamples,
    totalSamples,
    classesWithData,
    canTrain,
  };
}
