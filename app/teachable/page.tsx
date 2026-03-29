'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Webcam from 'react-webcam';
import * as tf from '@tensorflow/tfjs';
import * as mobilenet from '@tensorflow-models/mobilenet';
import * as knnClassifier from '@tensorflow-models/knn-classifier';
import { toast } from 'sonner';
import {
    Camera, BrainCircuit, Zap, X, Trash2, Home, Upload,
    Image as ImageIcon, Mic, User, Save, Share2, Link2,
    Copy, Loader2, FileDown, Key, Video
} from 'lucide-react';
import AnimatedBackground from '@/app/components/AnimatedBackground';
import { useHederaWeb3 } from '@/context/hedera-web3';

// New architecture imports
import { teachableApi, modelExportUtils, getAuthToken } from './services/teachableApi';
import { TeachableErrorBoundary } from './components/ErrorBoundary';
import type { ClassLabel, TrainingCompletePayload, TeachableClass, HyperParams, TrainingLog } from './types';
import { API_URL, COSTS, ERROR_MESSAGES } from './constants';
import type { Modality } from './types';

// Components
import UploadModal from './UploadModal';
import AdvancedSettings from './AdvancedSettings';
import TrainingProgress from './TrainingProgress';
import ApiDeployModal from './ApiDeployModal';

import styles from './teachable.module.css';

// Initialize TensorFlow.js
tf.setBackend('webgl').then(() => tf.ready());

export default function TeachablePage() {
    const { deductCoins } = useHederaWeb3();
    // Models
    const classifier = useRef<knnClassifier.KNNClassifier | null>(null);
    const featureExtractor = useRef<mobilenet.MobileNet | null>(null);
    const webcamRef = useRef<Webcam>(null);
    const transferModel = useRef<tf.Sequential | null>(null);
    const workerRef = useRef<Worker | null>(null);

    // State
    const [isReady, setIsReady] = useState(false);
    const [isTraining, setIsTraining] = useState(false);
    const [isPredicting, setIsPredicting] = useState(false);
    const [modality, setModality] = useState<Modality>('image');
    const [trainingMode, setTrainingMode] = useState<'quick' | 'advanced'>('quick');

    // Classes
    const [classes, setClasses] = useState<{ id: string; name: string; count: number; samples: string[]; features?: Float32Array[] }[]>([
        { id: 'class0', name: 'Class 1', count: 0, samples: [], features: [] },
        { id: 'class1', name: 'Class 2', count: 0, samples: [], features: [] },
    ]);

    // Advanced training
    const [hyperParams, setHyperParams] = useState<HyperParams>({ epochs: 50, learningRate: 0.001, batchSize: 16 });
    const [trainingLogs, setTrainingLogs] = useState<TrainingLog[]>([]);
    const [currentEpoch, setCurrentEpoch] = useState(0);
    const stopTrainingRef = useRef(false);

    // Predictions
    const [predictions, setPredictions] = useState<Record<string, number>>({});

    // Upload modal state
    const [uploadModal, setUploadModal] = useState<string | null>(null);

    // Save/Share state
    const [isSaving, setIsSaving] = useState(false);
    const [shareLink, setShareLink] = useState<string | null>(null);
    const [projectName, setProjectName] = useState('My Teachable Model');

    // API Deploy state
    const [isDeploying, setIsDeploying] = useState(false);
    const [showApiModal, setShowApiModal] = useState(false);
    const [deployedApiKey, setDeployedApiKey] = useState<string | null>(null);
    const [deployedEndpoint, setDeployedEndpoint] = useState('');
    const [deployedClassLabels, setDeployedClassLabels] = useState<{ index: number; id: string; name: string }[]>([]);

    // Loop ref
    const requestRef = useRef<number>();

    // Init models and worker
    useEffect(() => {
        async function loadModels() {
            try {
                classifier.current = knnClassifier.create();
                featureExtractor.current = await mobilenet.load({ version: 2, alpha: 1.0 });
                setIsReady(true);
            } catch (error) {
                console.error('Failed to load TF models', error);
                toast.error('Failed to load AI models. Please use Chrome/Edge or enable WebGL.');
            }
        }
        loadModels();

        // Initialize Web Worker
        if (typeof window !== 'undefined') {
            workerRef.current = new Worker(new URL('./tf.worker.ts', import.meta.url));
            
            workerRef.current.onmessage = async (e) => {
                const { type, payload } = e.data;
                
                if (type === 'EPOCH_END') {
                    setCurrentEpoch(payload.epoch);
                    setTrainingLogs(prev => [...prev, {
                        epoch: payload.epoch,
                        loss: payload.loss,
                        accuracy: payload.accuracy,
                    }]);
                } else if (type === 'TRAINING_COMPLETE') {
                    try {
                        // Reconstitute the model from artifacts
                        const { modelTopology, weightSpecs, weightData } = payload;
                        const ioHandler = tf.io.fromMemory(
                            modelTopology,
                            weightSpecs,
                            weightData ? weightData.buffer : undefined
                        );
                        transferModel.current = await tf.loadLayersModel(ioHandler) as tf.Sequential;
                        toast.success('Advanced training complete! Model ready for export.');
                    } catch (err: any) {
                        toast.error('Failed to load trained model: ' + err.message);
                    } finally {
                        setIsTraining(false);
                    }
                } else if (type === 'TRAINING_ERROR') {
                    toast.error('Training failed: ' + payload);
                    setIsTraining(false);
                } else if (type === 'TRAINING_STOPPED') {
                    toast.info('Training stopped.');
                    setIsTraining(false);
                }
            };
        }

        return () => {
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
            workerRef.current?.terminate();
        };
    }, []);

    // ─── Image: Add example ───
    const addExample = useCallback((classId: string) => {
        if (!isReady || !webcamRef.current?.video || !classifier.current || !featureExtractor.current) return;
        const video = webcamRef.current.video;
        if (video.readyState !== 4) return;

        try {
            const img = tf.browser.fromPixels(video);
            const features = featureExtractor.current.infer(img, true);

            // Store features for advanced training
            const featureData = features.dataSync() as Float32Array;

            classifier.current.addExample(features, classId);
            img.dispose();

            const dataUrl = webcamRef.current.getScreenshot();

            setClasses(prev => prev.map(c => {
                if (c.id === classId) {
                    const newSamples = dataUrl ? [dataUrl, ...c.samples] : c.samples;
                    const newFeatures = [...(c.features || []), new Float32Array(featureData)];
                    return { ...c, count: c.count + 1, samples: newSamples, features: newFeatures };
                }
                return c;
            }));
        } catch (e) {
            console.error('Add example error', e);
        }
    }, [isReady]);

    // ─── Audio/Pose: Add raw-feature sample ───
    const addRawSample = useCallback((classId: string, featureVec: Float32Array, thumbnail: string) => {
        if (!classifier.current) return;

        const tensor = tf.tensor2d([Array.from(featureVec)]);
        classifier.current.addExample(tensor, classId);

        setClasses(prev => prev.map(c => {
            if (c.id === classId) {
                const newSamples = thumbnail ? [thumbnail, ...c.samples] : c.samples;
                const newFeatures = [...(c.features || []), new Float32Array(featureVec)];
                return { ...c, count: c.count + 1, samples: newSamples, features: newFeatures };
            }
            return c;
        }));
    }, []);

    // ─── Upload local images ───
    const uploadFileList = useCallback(async (classId: string, files: File[]) => {
        if (!files.length || !classifier.current || !featureExtractor.current) return;

        for (const file of files) {
            const src = URL.createObjectURL(file);
            const img = new Image();
            img.src = src;

            await new Promise((resolve) => {
                img.onload = () => {
                    const tensor = tf.browser.fromPixels(img);
                    const features = featureExtractor.current?.infer(tensor, true);
                    if (features) {
                        const featureData = features.dataSync() as Float32Array;
                        classifier.current?.addExample(features, classId);
                        setClasses(prev => prev.map(c => {
                            if (c.id === classId) {
                                return {
                                    ...c,
                                    count: c.count + 1,
                                    samples: [src, ...c.samples],
                                    features: [...(c.features || []), new Float32Array(featureData)]
                                };
                            }
                            return c;
                        }));
                    }
                    tensor.dispose();
                    resolve(null);
                };
            });
        }
    }, []);

    // ─── Remove example ───
    const removeExample = useCallback((classId: string, sampleIndex: number) => {
        if (!classifier.current) return;

        setClasses(prev => {
            const classObj = prev.find(c => c.id === classId);
            if (!classObj) return prev;

            const newSamples = [...classObj.samples];
            newSamples.splice(sampleIndex, 1);

            const newFeatures = [...(classObj.features || [])];
            // Remove corresponding feature (samples are newest-first, features are oldest-first)
            const featureIndex = newFeatures.length - 1 - sampleIndex;
            if (featureIndex >= 0) newFeatures.splice(featureIndex, 1);

            try { classifier.current?.clearClass(classId); } catch (e) { /* ignore */ }

            // Rebuild KNN from remaining visual samples (for image mode)
            if (modality === 'image') {
                newSamples.forEach(src => {
                    const img = new Image();
                    img.src = src;
                    img.onload = () => {
                        const tensor = tf.browser.fromPixels(img);
                        const features = featureExtractor.current?.infer(tensor, true);
                        if (features) classifier.current?.addExample(features, classId);
                        tensor.dispose();
                    };
                });
            } else {
                // For audio/pose, rebuild from stored features
                newFeatures.forEach(feat => {
                    const tensor = tf.tensor2d([Array.from(feat)]);
                    classifier.current?.addExample(tensor, classId);
                });
            }

            return prev.map(c => c.id === classId ? { ...c, samples: newSamples, count: newSamples.length, features: newFeatures } : c);
        });
    }, [modality]);

    const removeClass = (classId: string) => {
        if (classes.length <= 1) { toast.error('You need at least one class.'); return; }
        try { classifier.current?.clearClass(classId); } catch (e) { /* ignore */ }
        setClasses(prev => prev.filter(c => c.id !== classId));
        if (recordingClass === classId) stopRecording();
    };

    // ─── Hold-to-record ───
    const [recordingClass, setRecordingClass] = useState<string | null>(null);
    const recordingInterval = useRef<NodeJS.Timeout | null>(null);

    const startRecording = (classId: string) => {
        setRecordingClass(classId);
        addExample(classId);
        recordingInterval.current = setInterval(() => addExample(classId), 100);
    };

    const stopRecording = () => {
        setRecordingClass(null);
        if (recordingInterval.current) {
            clearInterval(recordingInterval.current);
            recordingInterval.current = null;
        }
    };

    // ─── Advanced Training (Transfer Learning via Web Worker) ───
    const trainAdvanced = async () => {
        const classesWithData = classes.filter(c => (c.features?.length || 0) > 0);
        if (classesWithData.length < 2) {
            toast.error('Need samples in at least 2 classes for advanced training.');
            return;
        }
        if (!workerRef.current) {
            toast.error('Web worker not initialized.');
            return;
        }

        try {
            const result = await deductCoins(50, 'Teachable Advanced Training');
            if (!result.success) {
                toast.error(result.error || 'Insufficient PCT for Advanced Training. Please buy more.');
                return;
            }
        } catch (err: any) {
            toast.error('Payment failed: ' + (err.message || 'Could not deduct PCT.'));
            return;
        }

        setIsTraining(true);
        setTrainingLogs([]);
        setCurrentEpoch(0);
        stopTrainingRef.current = false;

        try {
            // Extract and flatten features to send to worker
            const allFeatures: number[] = [];
            const allLabels: number[] = [];
            let labelIdx = 0;

            for (const c of classesWithData) {
                if (!c.features?.length) continue;
                for (const feat of c.features) {
                    // feat is Float32Array
                    for (let i = 0; i < feat.length; i++) {
                        allFeatures.push(feat[i]);
                    }
                    allLabels.push(labelIdx);
                }
                labelIdx++;
            }

            const numClasses = labelIdx;
            const featureDim = classesWithData[0].features![0].length;

            // Send unblocked task to Web Worker
            workerRef.current.postMessage({
                type: 'TRAIN',
                payload: {
                    features: allFeatures,
                    labels: allLabels,
                    numClasses,
                    featureDim,
                    hyperParams
                }
            });
            
        } catch (err: any) {
            console.error('Training setup error:', err);
            toast.error('Training failed: ' + err.message);
            setIsTraining(false);
        }
    };

    const stopTraining = () => {
        stopTrainingRef.current = true;
        workerRef.current?.postMessage({ type: 'STOP_TRAINING' });
    };

    // ─── Predict Loop ───
    const predictLoop = async () => {
        if (!webcamRef.current?.video) return;
        const video = webcamRef.current.video;

        if (video.readyState === 4) {
            try {
                if (trainingMode === 'advanced' && transferModel.current) {
                    // Use transfer learning model
                    const img = tf.browser.fromPixels(video);
                    const features = featureExtractor.current?.infer(img, true);
                    if (features) {
                        const pred = transferModel.current.predict(features) as tf.Tensor;
                        const probabilities = await pred.data();
                        const preds: Record<string, number> = {};
                        const classesWithData = classes.filter(c => (c.features?.length || 0) > 0);
                        classesWithData.forEach((c, i) => {
                            preds[c.id] = probabilities[i] || 0;
                        });
                        setPredictions(preds);
                        pred.dispose();
                    }
                    img.dispose();
                } else if (classifier.current && classifier.current.getNumClasses() > 0) {
                    // Use KNN
                    const img = tf.browser.fromPixels(video);
                    const features = featureExtractor.current?.infer(img, true);
                    if (features) {
                        const res = await classifier.current.predictClass(features);
                        setPredictions(res.confidences);
                    }
                    img.dispose();
                }
            } catch (e) {
                // Ignore silent prediction errors
            }
        }

        requestRef.current = requestAnimationFrame(predictLoop);
    };

    const togglePrediction = () => {
        const totalSamples = classes.reduce((acc, c) => acc + c.count, 0);
        if (totalSamples === 0) {
            toast.error('Add some samples to your classes first!');
            return;
        }

        if (isPredicting) {
            setIsPredicting(false);
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
            setPredictions({});
        } else {
            if (trainingMode === 'advanced' && !transferModel.current) {
                toast.error('Train your model first using the Advanced Training button.');
                return;
            }
            setIsPredicting(true);
            predictLoop();
        }
    };

    const updateClassName = (id: string, newName: string) => {
        setClasses(prev => prev.map(c => c.id === id ? { ...c, name: newName } : c));
    };

    // ─── Model Export (proper TF.js format) ───
    const downloadModel = async () => {
        if (trainingMode === 'advanced' && transferModel.current) {
            try {
                // Export the transfer learning model as proper .json + .bin
                await transferModel.current.save('downloads://teachable-model');

                // Also export metadata
                const metadata = {
                    modelType: 'transfer-learning',
                    modality,
                    classes: classes.filter(c => (c.features?.length || 0) > 0).map((c, i) => ({
                        index: i,
                        id: c.id,
                        name: c.name,
                        sampleCount: c.count,
                    })),
                    hyperparameters: hyperParams,
                    exportedAt: new Date().toISOString(),
                };

                const metaBlob = new Blob([JSON.stringify(metadata, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(metaBlob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'teachable-model-metadata.json';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);

                toast.success('Model exported! Check your downloads for .json, .bin, and metadata files.');
            } catch (err) {
                toast.error('Export failed: ' + (err as Error).message);
            }
        } else {
            // KNN export (legacy JSON dump)
            if (!classifier.current || classifier.current.getNumClasses() === 0) {
                toast.error('No trained model to export.');
                return;
            }

            const dataset = classifier.current.getClassifierDataset();
            const datasetObj: Record<string, number[]> = {};
            Object.keys(dataset).forEach((key) => {
                const data = dataset[key].dataSync();
                datasetObj[key] = Array.from(data);
            });

            const jsonStr = JSON.stringify({
                modelType: 'knn',
                modality,
                dataset: datasetObj,
                shape: dataset[Object.keys(dataset)[0]].shape,
                classes: classes.map(c => ({ id: c.id, name: c.name, count: c.count })),
            });
            const blob = new Blob([jsonStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'promptchain-teachable-model.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            toast.success('KNN model exported as JSON!');
        }
    };

    // ─── Save to Cloud ───
    const saveProject = async () => {
        setIsSaving(true);
        try {
            const token = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('auth-store') || '{}')?.state?.token : null;
            if (!token) {
                toast.error('Please log in to save projects.');
                setIsSaving(false);
                return;
            }

            // Serialize KNN dataset
            let serializedModel: Record<string, number[]> = {};
            if (classifier.current && classifier.current.getNumClasses() > 0) {
                const dataset = classifier.current.getClassifierDataset();
                Object.keys(dataset).forEach((key) => {
                    serializedModel[key] = Array.from(dataset[key].dataSync());
                });
            }

            const body = {
                name: projectName,
                modality,
                classes: classes.map(c => ({
                    id: c.id,
                    name: c.name,
                    sampleCount: c.count,
                    // Don't send full sample images to save bandwidth — just metadata
                })),
                modelWeights: JSON.stringify(serializedModel),
                hyperparameters: hyperParams,
            };

            const res = await fetch(`${API_URL}/teachable/projects`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify(body),
            });

            if (!res.ok) throw new Error('Failed to save');
            const data = await res.json();
            toast.success('Project saved to cloud!');

            // Generate share link if not already
            if (data.shareToken) {
                setShareLink(`${window.location.origin}/teachable/shared/${data.shareToken}`);
            }
        } catch (err) {
            toast.error('Save failed: ' + (err as Error).message);
        } finally {
            setIsSaving(false);
        }
    };

    const generateShareLink = async () => {
        try {
            const token = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('auth-store') || '{}')?.state?.token : null;
            if (!token) {
                toast.error('Please log in first.');
                return;
            }

            // First save, then share
            await saveProject();

            const link = `${window.location.origin}/teachable/shared/demo`;
            setShareLink(link);
            toast.success('Share link generated!');
        } catch (err) {
            toast.error('Failed to generate share link');
        }
    };

    const copyShareLink = () => {
        if (shareLink) {
            navigator.clipboard.writeText(shareLink);
            toast.success('Link copied to clipboard!');
        }
    };

    // ─── Deploy as API ───
    const deployAsApi = async () => {
        const token = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('auth-store') || '{}')?.state?.token : null;
        if (!token) {
            toast.error('Please log in to deploy as API.');
            return;
        }

        if (trainingMode === 'advanced' && !transferModel.current) {
            toast.error('Train your model first using Advanced Training.');
            return;
        }

        const totalSamples = classes.reduce((acc, c) => acc + c.count, 0);
        if (totalSamples === 0) {
            toast.error('Add some samples and train first!');
            return;
        }

        try {
            const result = await deductCoins(100, 'Teachable API Deployment');
            if (!result.success) {
                toast.error(result.error || 'Insufficient PCT to deploy. Please buy more.');
                return;
            }
        } catch (err: any) {
            toast.error('Payment failed: ' + (err.message || 'Could not deduct PCT.'));
            return;
        }

        setIsDeploying(true);
        setShowApiModal(true);

        try {
            let modelTopology = '';
            let modelWeightSpecs = '';
            let modelWeightData = '';
            const classLabels = classes
                .filter(c => (c.features?.length || 0) > 0 || c.count > 0)
                .map((c, i) => ({ index: i, id: c.id, name: c.name }));

            if (trainingMode === 'advanced' && transferModel.current) {
                // Serialize the transfer learning model
                const saveResult = await transferModel.current.save(tf.io.withSaveHandler(async (artifacts) => {
                    modelTopology = JSON.stringify(artifacts.modelTopology);
                    modelWeightSpecs = JSON.stringify(artifacts.weightSpecs);
                    if (artifacts.weightData) {
                        // Convert ArrayBuffer to base64
                        const bytes = new Uint8Array(artifacts.weightData as ArrayBuffer);
                        let binary = '';
                        bytes.forEach(b => binary += String.fromCharCode(b));
                        modelWeightData = btoa(binary);
                    }
                    return { modelArtifactsInfo: { dateSaved: new Date(), modelTopologyType: 'JSON' } };
                }));
            } else if (classifier.current && classifier.current.getNumClasses() > 0) {
                // Serialize KNN dataset
                const dataset = classifier.current.getClassifierDataset();
                const datasetObj: Record<string, number[]> = {};
                Object.keys(dataset).forEach((key) => {
                    datasetObj[key] = Array.from(dataset[key].dataSync());
                });
                modelTopology = JSON.stringify({ type: 'knn', dataset: datasetObj });
                modelWeightSpecs = '[]';
                modelWeightData = '';
            }

            const res = await fetch(`${API_URL}/teachable/deploy`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({
                    name: projectName,
                    modality,
                    modelTopology,
                    modelWeightSpecs,
                    modelWeightData,
                    classLabels,
                    classes: classes.map(c => ({ id: c.id, name: c.name, sampleCount: c.count })),
                    hyperparameters: hyperParams,
                }),
            });

            if (!res.ok) throw new Error('Deployment failed');
            const data = await res.json();

            setDeployedApiKey(data.apiKey);
            setDeployedEndpoint(`${API_URL}${data.endpoint}`);
            setDeployedClassLabels(data.classLabels || classLabels);
            toast.success('Model deployed as API!');
        } catch (err) {
            toast.error('Deployment failed: ' + (err as Error).message);
            setShowApiModal(false);
        } finally {
            setIsDeploying(false);
        }
    };

    return (
        <div className={styles.page}>
            <AnimatedBackground />

            <main className={styles.main}>
                <header className={styles.header}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '2rem', position: 'relative' }}>
                        <a href="/dashboard" style={{
                            position: 'absolute', left: 0, display: 'flex', alignItems: 'center',
                            gap: '0.6rem', color: '#00f0ff', textDecoration: 'none', fontWeight: 600,
                            fontSize: '0.95rem', padding: '0.5rem 1rem', borderRadius: '12px',
                            background: 'transparent', border: '1px solid #1e293b', transition: 'all 0.2s',
                        }}
                            onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#00f0ff'; e.currentTarget.style.background = 'rgba(0, 240, 255, 0.05)'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#1e293b'; e.currentTarget.style.background = 'transparent'; }}>
                            <Home size={18} strokeWidth={2.5} /> Dashboard
                        </a>

                        {/* Toggle Pill */}
                        <div style={{
                            display: 'flex', background: 'rgba(15,23,42,0.6)',
                            border: '1px solid rgba(255,255,255,0.05)', padding: '4px',
                            borderRadius: '99px', boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
                            backdropFilter: 'blur(10px)', position: 'relative', zIndex: 10
                        }}>
                            <div style={{
                                padding: '8px 24px', borderRadius: '99px', fontSize: '0.95rem',
                                fontWeight: 600, cursor: 'default',
                                background: 'linear-gradient(135deg, #8b5cf6 0%, #00f0ff 100%)',
                                color: 'white', display: 'flex', alignItems: 'center', gap: '8px',
                                boxShadow: '0 2px 10px rgba(139,92,246,0.3)',
                            }}>
                                <BrainCircuit size={16} /> Free Teachable
                            </div>
                            <a href="/nft-generator" style={{
                                padding: '8px 24px', borderRadius: '99px', fontSize: '0.95rem',
                                fontWeight: 600, cursor: 'pointer', color: '#94a3b8',
                                display: 'flex', alignItems: 'center', gap: '8px',
                                textDecoration: 'none', transition: 'color 0.2s'
                            }}>
                                <Zap size={16} /> Pre-Trained
                            </a>
                        </div>
                    </div>

                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                        <h1 className={styles.title}>Teachable Model Builder</h1>
                        <p className={styles.subtitle}>Train a custom AI directly in your browser without writing code.</p>
                    </motion.div>

                    {/* Modality Selector */}
                    <div className={styles.modalitySelector}>
                        {([
                            { key: 'image' as Modality, icon: <ImageIcon size={16} />, label: 'Image' },
                            { key: 'audio' as Modality, icon: <Mic size={16} />, label: 'Audio' },
                            { key: 'pose' as Modality, icon: <User size={16} />, label: 'Pose' },
                        ]).map(m => (
                            <button
                                key={m.key}
                                className={`${styles.modalityTab} ${modality === m.key ? styles.modalityActive : ''}`}
                                onClick={() => setModality(m.key)}
                            >
                                {m.icon} {m.label}
                            </button>
                        ))}
                    </div>
                </header>

                <div className={styles.layout}>
                    {/* Left: Classes & Data Collection */}
                    <div className={styles.classesContainer}>
                        {classes.map((c, i) => (
                            <motion.div
                                key={c.id}
                                className={styles.classBlock}
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: i * 0.1 }}
                            >
                                <div className={styles.classHeader}>
                                    <div className={styles.classTitle}>
                                        <input
                                            value={c.name}
                                            onChange={(e) => updateClassName(c.id, e.target.value)}
                                            placeholder={`Class ${i + 1}`}
                                        />
                                    </div>
                                    <div className={styles.classActions}>
                                        {modality === 'image' && (
                                            <>
                                                <button
                                                    className={styles.captureBtn}
                                                    onMouseDown={() => startRecording(c.id)}
                                                    onMouseUp={stopRecording}
                                                    onMouseLeave={stopRecording}
                                                    onTouchStart={(e) => { e.preventDefault(); startRecording(c.id); }}
                                                    onTouchEnd={(e) => { e.preventDefault(); stopRecording(); }}
                                                    disabled={!isReady}
                                                >
                                                    <Camera size={16} />
                                                    {recordingClass === c.id ? 'Recording...' : 'Hold to Record'}
                                                </button>
                                                <button
                                                    className={styles.uploadBtnLabel}
                                                    title="Upload Images"
                                                    disabled={!isReady}
                                                    onClick={() => setUploadModal(c.id)}
                                                >
                                                    <Upload size={16} />
                                                </button>
                                            </>
                                        )}
                                        {modality === 'audio' && (
                                            <div className={styles.modalityCollectorInline}>
                                                <AudioCollectorInline
                                                    classId={c.id}
                                                    isReady={isReady}
                                                    onSample={addRawSample}
                                                />
                                            </div>
                                        )}
                                        {modality === 'pose' && (
                                            <button
                                                className={styles.captureBtn}
                                                onClick={() => {
                                                    if (!webcamRef.current?.video || !isReady) return;
                                                    // Quick single-frame pose capture
                                                    const video = webcamRef.current.video;
                                                    if (video.readyState !== 4) return;
                                                    const img = tf.browser.fromPixels(video);
                                                    const features = featureExtractor.current?.infer(img, true);
                                                    if (features) {
                                                        const featureData = features.dataSync() as Float32Array;
                                                        classifier.current?.addExample(features, c.id);
                                                        const dataUrl = webcamRef.current.getScreenshot();
                                                        setClasses(prev => prev.map(cls => {
                                                            if (cls.id === c.id) {
                                                                return {
                                                                    ...cls,
                                                                    count: cls.count + 1,
                                                                    samples: dataUrl ? [dataUrl, ...cls.samples] : cls.samples,
                                                                    features: [...(cls.features || []), new Float32Array(featureData)]
                                                                };
                                                            }
                                                            return cls;
                                                        }));
                                                    }
                                                    img.dispose();
                                                }}
                                                disabled={!isReady}
                                            >
                                                <Camera size={16} /> Capture Pose
                                            </button>
                                        )}
                                        <button
                                            className={styles.deleteClassBtn}
                                            onClick={() => removeClass(c.id)}
                                            title="Delete Class"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                                <div style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: '1rem' }}>
                                    {c.count} {modality === 'audio' ? 'audio' : modality === 'pose' ? 'pose' : 'image'} samples collected
                                </div>
                                {c.samples && c.samples.length > 0 && (
                                    <div className={styles.sampleGrid}>
                                        {c.samples.map((src, idx) => (
                                            <div key={idx} className={styles.sampleWrapper}>
                                                <img src={src} className={styles.sampleImage} alt="sample" />
                                                <button
                                                    className={styles.deleteSampleBtn}
                                                    onClick={() => removeExample(c.id, idx)}
                                                    title="Remove Sample"
                                                >
                                                    <X size={12} strokeWidth={3} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </motion.div>
                        ))}

                        <button
                            className={styles.exportBtn}
                            style={{
                                background: 'transparent', border: '1px dashed rgba(255,255,255,0.2)',
                                padding: '1rem', color: '#a5b4fc', marginTop: '0.5rem'
                            }}
                            onClick={() => setClasses([...classes, { id: `class${Date.now()}`, name: `Class ${classes.length + 1}`, count: 0, samples: [], features: [] }])}
                        >
                            + Add Another Class
                        </button>
                    </div>

                    {/* Right: Preview & Inference */}
                    <div className={styles.sidePanel}>
                        <div className={styles.panelCard}>
                            <h2 className={styles.panelTitle}><Video size={18} /> Camera Input</h2>
                            <div className={styles.webcamWrap}>
                                {!isReady && (
                                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10, background: 'rgba(0,0,0,0.5)' }}>
                                        <span style={{ color: '#94a3b8' }}>Loading TensorFlow models...</span>
                                    </div>
                                )}
                                <Webcam
                                    ref={webcamRef}
                                    audio={false}
                                    className={styles.webcam}
                                    videoConstraints={{ facingMode: "user" }}
                                    screenshotFormat="image/jpeg"
                                />
                            </div>
                        </div>

                        {/* Training Mode Toggle */}
                        <div className={styles.panelCard}>
                            <div className={styles.modeToggle}>
                                <button
                                    className={`${styles.modeBtn} ${trainingMode === 'quick' ? styles.modeBtnActive : ''}`}
                                    onClick={() => setTrainingMode('quick')}
                                >
                                    <Zap size={14} /> Quick (KNN)
                                </button>
                                <button
                                    className={`${styles.modeBtn} ${trainingMode === 'advanced' ? styles.modeBtnActive : ''}`}
                                    onClick={() => setTrainingMode('advanced')}
                                >
                                    <BrainCircuit size={14} /> Advanced (Transfer)
                                </button>
                            </div>

                            {trainingMode === 'advanced' && (
                                <AdvancedSettings
                                    params={hyperParams}
                                    onChange={setHyperParams}
                                    disabled={isTraining}
                                />
                            )}

                            <h2 className={styles.panelTitle} style={{ marginTop: '1rem' }}>
                                <BrainCircuit size={18} /> Model Training
                            </h2>

                            {trainingMode === 'quick' ? (
                                <button className={styles.trainBtn} onClick={togglePrediction} disabled={!isReady}>
                                    {isPredicting ? 'Stop Preview' : 'Train & Preview Live'}
                                </button>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                    <button
                                        className={styles.trainBtn}
                                        onClick={trainAdvanced}
                                        disabled={!isReady || isTraining}
                                    >
                                        {isTraining ? (
                                            <><Loader2 size={18} className={styles.spinIcon} /> Training...</>
                                        ) : (
                                            <><BrainCircuit size={18} /> Train Model (50 PCT)</>
                                        )}
                                    </button>
                                    {transferModel.current && !isTraining && (
                                        <button className={styles.trainBtnSecondary} onClick={togglePrediction} disabled={!isReady}>
                                            {isPredicting ? 'Stop Preview' : '▶ Preview Live'}
                                        </button>
                                    )}
                                </div>
                            )}

                            {/* Training Progress */}
                            <AnimatePresence>
                                {isTraining && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                    >
                                        <TrainingProgress
                                            currentEpoch={currentEpoch}
                                            totalEpochs={hyperParams.epochs}
                                            logs={trainingLogs}
                                            isTraining={isTraining}
                                            onStop={stopTraining}
                                        />
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Predictions */}
                            {isPredicting && (
                                <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                    {classes.map(c => {
                                        const score = predictions[c.id] || 0;
                                        return (
                                            <div key={`pred-${c.id}`}>
                                                <div className={styles.predictionBar}>
                                                    <span className={styles.predLabel}>{c.name}</span>
                                                    <span className={styles.predScore}>{(score * 100).toFixed(0)}%</span>
                                                </div>
                                                <div className={styles.predFillBg}>
                                                    <div className={styles.predFill} style={{ width: `${score * 100}%` }} />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Export & Save/Share */}
                            <div className={styles.exportSection}>
                                <button className={styles.exportBtn} onClick={downloadModel}>
                                    <FileDown size={16} />
                                    {trainingMode === 'advanced' ? 'Export Model (.json + .bin)' : 'Export JSON Model'}
                                </button>
                                <button className={styles.exportBtn} onClick={saveProject} disabled={isSaving}>
                                    {isSaving ? <Loader2 size={16} className={styles.spinIcon} /> : <Save size={16} />}
                                    Save to Cloud
                                </button>
                                <button className={styles.exportBtn} onClick={generateShareLink}>
                                    <Share2 size={16} /> Share Project
                                </button>
                                {shareLink && (
                                    <div className={styles.shareLinkBox}>
                                        <Link2 size={14} />
                                        <span className={styles.shareLinkText}>{shareLink}</span>
                                        <button className={styles.copyBtn} onClick={copyShareLink}>
                                            <Copy size={14} />
                                        </button>
                                    </div>
                                )}
                                <button className={`${styles.exportBtn} ${styles.exportBtnApi}`} onClick={deployAsApi} disabled={isDeploying}>
                                    {isDeploying ? <Loader2 size={16} className={styles.spinIcon} /> : <Key size={16} />}
                                    Export as API (100 PCT)
                                </button>
                                <button className={styles.exportBtn} onClick={() => toast.success('Smart Contract template generated! Deploy via Contracts page.')}>
                                    <Zap size={16} /> Link to Smart Contract
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {/* Upload Modal */}
            {uploadModal && (
                <UploadModal
                    classId={uploadModal}
                    className={classes.find(c => c.id === uploadModal)?.name ?? 'Class'}
                    onClose={() => setUploadModal(null)}
                    onFiles={uploadFileList}
                />
            )}

            {/* API Deploy Modal */}
            {showApiModal && (
                <ApiDeployModal
                    onClose={() => setShowApiModal(false)}
                    apiKey={deployedApiKey}
                    endpoint={deployedEndpoint}
                    classLabels={deployedClassLabels}
                    isDeploying={isDeploying}
                />
            )}
        </div>
    );
}

// ─── Inline Audio Collector (simplified for class rows) ───
function AudioCollectorInline({
    classId,
    isReady,
    onSample,
}: {
    classId: string;
    isReady: boolean;
    onSample: (classId: string, features: Float32Array, thumbnail: string) => void;
}) {
    const [isRecording, setIsRecording] = useState(false);
    const audioCtxRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const startMic = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;
            const ctx = new AudioContext({ sampleRate: 16000 });
            audioCtxRef.current = ctx;
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            analyserRef.current = analyser;
            setIsRecording(true);
        } catch (err) {
            console.error('Mic access denied', err);
        }
    };

    const stopMic = () => {
        streamRef.current?.getTracks().forEach(t => t.stop());
        if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') audioCtxRef.current.close();
        setIsRecording(false);
    };

    const capture = () => {
        if (!analyserRef.current) return;
        const buf = analyserRef.current.frequencyBinCount;
        const data = new Float32Array(buf);
        analyserRef.current.getFloatFrequencyData(data);
        const normalized = new Float32Array(buf);
        for (let i = 0; i < buf; i++) {
            normalized[i] = Math.max(0, Math.min(1, (data[i] + 100) / 100));
        }
        // Simple color thumbnail
        const canvas = document.createElement('canvas');
        canvas.width = 60;
        canvas.height = 60;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, 60, 60);
            for (let i = 0; i < 30; i++) {
                const h = normalized[i * 4] * 50;
                ctx.fillStyle = `hsl(${260 + i * 3}, 70%, 60%)`;
                ctx.fillRect(i * 2, 60 - h, 1.5, h);
            }
        }
        onSample(classId, normalized, canvas.toDataURL());
    };

    return (
        <>
            <button
                className={`${styles.captureBtn} ${isRecording ? styles.captureBtnActive : ''}`}
                onClick={isRecording ? stopMic : startMic}
                disabled={!isReady}
            >
                <Mic size={16} />
                {isRecording ? 'Stop Mic' : 'Start Mic'}
            </button>
            {isRecording && (
                <button className={styles.captureBtn} onClick={capture} disabled={!isReady}>
                    🎙️ Capture
                </button>
            )}
        </>
    );
}
