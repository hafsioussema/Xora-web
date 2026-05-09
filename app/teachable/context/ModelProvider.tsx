'use client';

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-cpu';
import '@tensorflow/tfjs-backend-webgl';
import * as mobilenet from '@tensorflow-models/mobilenet';
import * as knnClassifier from '@tensorflow-models/knn-classifier';

// ─── Singleton model store (survives even context re-renders) ───
const _store = {
    mobilenet: null as mobilenet.MobileNet | null,
    tfReady: false,
    loading: false,
    loadPromise: null as Promise<void> | null,
    poseScriptLoaded: false,
};

interface ModelContextValue {
    mobilenetModel: mobilenet.MobileNet | null;
    isModelReady: boolean;
    createClassifier: () => knnClassifier.KNNClassifier;
}

const ModelContext = createContext<ModelContextValue | null>(null);

async function ensureTfReady() {
    if (_store.tfReady) return;
    try {
        await tf.setBackend('webgl');
    } catch {
        await tf.setBackend('cpu');
    }
    await tf.ready();
    _store.tfReady = true;
}

async function loadModelsOnce(): Promise<void> {
    // Already loaded
    if (_store.mobilenet) return;
    // Another call in progress — wait for it
    if (_store.loadPromise) return _store.loadPromise;

    _store.loading = true;
    _store.loadPromise = (async () => {
        try {
            await ensureTfReady();
            _store.mobilenet = await mobilenet.load({ version: 2, alpha: 1.0 });
        } catch (err) {
            console.error('[ModelProvider] Failed to load MobileNet:', err);
        } finally {
            _store.loading = false;
        }
    })();

    return _store.loadPromise;
}

/**
 * Pre-load the MediaPipe Pose CDN script so it's ready
 * when the user switches to Pose modality.
 */
function preloadPoseScript() {
    if (_store.poseScriptLoaded) return;
    if (typeof document === 'undefined') return;
    const src = 'https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js';
    if (document.querySelector(`script[src="${src}"]`)) {
        _store.poseScriptLoaded = true;
        return;
    }
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = src;
    link.as = 'script';
    document.head.appendChild(link);
}

export function ModelProvider({ children }: { children: React.ReactNode }) {
    const [isModelReady, setIsModelReady] = useState(!!_store.mobilenet);

    useEffect(() => {
        // If already loaded from a previous mount, just set state
        if (_store.mobilenet) {
            setIsModelReady(true);
            return;
        }

        let cancelled = false;
        loadModelsOnce().then(() => {
            if (!cancelled && _store.mobilenet) {
                setIsModelReady(true);
            }
        });

        // Also kick off prefetch for pose scripts
        preloadPoseScript();

        return () => { cancelled = true; };
    }, []);

    const createClassifier = useCallback(() => {
        return knnClassifier.create();
    }, []);

    return (
        <ModelContext.Provider value={{
            mobilenetModel: _store.mobilenet,
            isModelReady,
            createClassifier,
        }}>
            {children}
        </ModelContext.Provider>
    );
}

export function useModels() {
    const ctx = useContext(ModelContext);
    if (!ctx) {
        throw new Error('useModels must be used within ModelProvider');
    }
    return ctx;
}
