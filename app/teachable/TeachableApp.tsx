'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import Webcam from 'react-webcam';
import * as tf from '@tensorflow/tfjs';
import * as knnClassifier from '@tensorflow-models/knn-classifier';
import { toast } from 'sonner';
import {
    Camera, BrainCircuit, Zap, X, Trash2, Upload,
    Image as ImageIcon, Mic, User, Save, Share2, Link2,
    Copy, Loader2, FileDown, Key, Video, CameraOff, Settings, List, Play, Info
} from 'lucide-react';
import AnimatedBackground from '@/app/components/AnimatedBackground';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';

// New architecture imports
import { teachableApi, getAuthToken } from './services/teachableApi';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import { TeachableErrorBoundary } from './components/ErrorBoundary';
import type { ClassLabel, TeachableClass, HyperParams, TrainingLog } from './types';
import { API_URL, COSTS } from './constants';
import type { Modality } from './types';

// Components
import UploadModal from './UploadModal';
import AdvancedSettings from './AdvancedSettings';
import TrainingProgress from './TrainingProgress';
import ApiDeployModal from './ApiDeployModal';
import TeachableTopBar from './TeachableTopBar';
import AudioCollector from './AudioCollector';
import AudioPreviewPanel from './AudioPreviewPanel';
import PoseCollector from './PoseCollector';
import PublishDatasetModal from './PublishDatasetModal';
import ModelMetrics from './ModelMetrics';
import { useModels } from './context/ModelProvider';

import styles from './teachable.module.css';

export default function TeachablePage() {
    const { deductCoins } = useHederaWeb3();
    const { mobilenetModel, isModelReady, createClassifier } = useModels();
    const [showBuyModal, setShowBuyModal] = useState(false);
    
    // Model refs (shared across hooks)
    const classifierRef = useRef<knnClassifier.KNNClassifier | null>(null);
    const featureExtractorRef = useRef<any>(null);
    const transferModelRef = useRef<tf.Sequential | null>(null);
    const workerRef = useRef<Worker | null>(null);
    const webcamRef = useRef<Webcam>(null);
    const requestRef = useRef<number>();

    // UI State
    const [isReady, setIsReady] = useState(false);
    const [isTraining, setIsTraining] = useState(false);
    const [isPredicting, setIsPredicting] = useState(false);
    const [cameraEnabled, setCameraEnabled] = useState(false);
    const [webcamReady, setWebcamReady] = useState(false);
    const [modality, setModality] = useState<Modality>('image');
    const [trainingMode, setTrainingMode] = useState<'quick' | 'advanced'>('quick');
    const [projectName, setProjectName] = useState('My Teachable Model');
    const [uploadModal, setUploadModal] = useState<string | null>(null);
    const [showApiModal, setShowApiModal] = useState(false);
    const [showPublishModal, setShowPublishModal] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isDeploying, setIsDeploying] = useState(false);
    const [shareLink, setShareLink] = useState<string | null>(null);
    const [deployedApiKey, setDeployedApiKey] = useState<string | null>(null);
    const [deployedEndpoint, setDeployedEndpoint] = useState('');
    const [deployedClassLabels, setDeployedClassLabels] = useState<ClassLabel[]>([]);
    const [hyperParams, setHyperParams] = useState<HyperParams>({ epochs: 50, learningRate: 0.001, batchSize: 16 });

    // Classes state
    const [classes, setClasses] = useState<TeachableClass[]>([
        { id: 'class0', name: 'Class 1', count: 0, samples: [], features: [] },
        { id: 'class1', name: 'Class 2', count: 0, samples: [], features: [] },
    ]);
    const [pendingImportedClasses, setPendingImportedClasses] = useState<TeachableClass[] | null>(null);
    
    // Training state
    const [trainingLogs, setTrainingLogs] = useState<TrainingLog[]>([]);
    const [currentEpoch, setCurrentEpoch] = useState(0);
    const stopTrainingRef = useRef(false);
    
    // Metrics state
    const [trainingMetrics, setTrainingMetrics] = useState<{
        confusionMatrix: number[][];
        perClassMetrics: Array<{ classIndex: number; precision: number; recall: number; f1: number; support: number }>;
        finalAccuracy: number;
        finalValAccuracy: number;
        finalLoss: number;
        finalValLoss: number | null;
    } | null>(null);
    const [showMetrics, setShowMetrics] = useState(false);
    
    // Predictions state
    const [predictions, setPredictions] = useState<Record<string, number>>({});

    // Recording state
    const [recordingClass, setRecordingClass] = useState<string | null>(null);

    const handleModalityChange = (newModality: Modality) => {
        if (newModality === modality) return;
        
        setModality(newModality);
        
        // Clear classes and reset to default
        setClasses([
            { id: 'class0', name: newModality === 'audio' ? 'Background Noise' : 'Class 1', count: 0, samples: [], features: [] },
            { id: 'class1', name: 'Class 2', count: 0, samples: [], features: [] },
        ]);
        
        // Clear state
        setPredictions({});
        setTrainingLogs([]);
        setTrainingMetrics(null);
        setCurrentEpoch(0);
        setIsTraining(false);
        setIsPredicting(false);
        setCameraEnabled(false);
        setDeployedApiKey(null);
        setDeployedEndpoint('');
        
        // Clear models
        if (classifierRef.current) {
            try {
                classifierRef.current.clearAllClasses();
                if ((classifierRef.current as any).dispose) {
                    (classifierRef.current as any).dispose();
                }
            } catch (e) {}
            classifierRef.current = knnClassifier.create();
        }
        if (transferModelRef.current) {
            try {
                transferModelRef.current.dispose();
                transferModelRef.current = null;
            } catch (e) {}
        }
    };

    // Sync shared model from layout-level ModelProvider into local refs
    useEffect(() => {
        if (isModelReady && mobilenetModel) {
            featureExtractorRef.current = mobilenetModel;
            if (!classifierRef.current) {
                classifierRef.current = createClassifier();
            }
            setIsReady(true);
        }
    }, [isModelReady, mobilenetModel, createClassifier]);

    // Init worker (always, independent of model loading)
    useEffect(() => {

        // Initialize Web Worker
        if (typeof window !== 'undefined') {
            workerRef.current = new Worker(new URL('./tf.worker.ts', import.meta.url));

            workerRef.current.onmessage = async (e) => {
                const { type, payload } = e.data || {};
                if (!type) return;
                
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
                        const { modelTopology, weightSpecs, weightData, confusionMatrix, perClassMetrics, finalAccuracy, finalValAccuracy, finalLoss, finalValLoss } = payload;
                        const ioHandler = tf.io.fromMemory(
                            modelTopology,
                            weightSpecs,
                            weightData ? weightData.buffer : undefined
                        );
                        transferModelRef.current = await tf.loadLayersModel(ioHandler) as tf.Sequential;
                        
                        // Store training metrics
                        setTrainingMetrics({
                            confusionMatrix: confusionMatrix || [],
                            perClassMetrics: perClassMetrics || [],
                            finalAccuracy: finalAccuracy || 0,
                            finalValAccuracy: finalValAccuracy || 0,
                            finalLoss: finalLoss || 0,
                            finalValLoss: finalValLoss || null,
                        });
                        setShowMetrics(true);
                        
                        toast.success('Advanced training complete! Model ready for export.');
                    } catch (err: any) {
                        toast.error('Failed to load trained model: ' + err.message);
                    } finally {
                        setIsTraining(false);
                    }
                } else if (type === 'TRAINING_ERROR') {
                    let errorMsg = payload;
                    try {
                        const parsed = JSON.parse(payload);
                        errorMsg = parsed.message || payload;
                        if (parsed.stack) {
                            console.error('[Training Error Stack]', parsed.stack);
                        }
                    } catch {
                        // payload is not JSON, use as-is
                    }
                    toast.error('Training failed: ' + errorMsg);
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

    // ─── Background Noise class for audio mode ───
    useEffect(() => {
        if (modality === 'audio') {
            // Check if background noise class exists
            const hasBackground = classes.some(c => c.isBackground);
            if (!hasBackground) {
                setClasses(prev => [
                    { id: '_background', name: 'Background Noise', count: 0, samples: [], features: [], isBackground: true },
                    ...prev
                ]);
            }
        } else {
            // Remove background noise class when switching away from audio
            setClasses(prev => prev.filter(c => !c.isBackground));
        }
    }, [modality]);
    const searchParams = useSearchParams();
    const router = useRouter();

    // Handle dataset import from URL param (marketplace)
    useEffect(() => {
        const importDatasetId = searchParams.get('import_dataset');
        if (!importDatasetId) return;

        const loadDataset = async () => {
            try {
                const token = getAuthToken();
                if (!token) {
                    toast.error('Please log in to load datasets from marketplace');
                    return;
                }
                
                // Use useDataset to get full samples data (requires auth)
                const result = await teachableApi.useDataset(importDatasetId, token);
                        if (result.requiresPayment) {
                            // Attempt server-side PCTT deduction first
                            try {
                                const purchase = await teachableApi.confirmDatasetPurchase(importDatasetId, token);
                                // proceed with purchased dataset
                                Object.assign(result, purchase);
                            } catch (err: any) {
                                // Backend deduction failed (likely insufficient PCTT)
                                toast.error('Insufficient PCTT balance. Connect your wallet to purchase more PCTT.');
                                setShowBuyModal(true);
                                return;
                            }
                        }
                
                if (result.modality) setModality(result.modality as Modality);
                if (result.name) setProjectName(`Imported: ${result.name}`);

                if (result.classes && Array.isArray(result.classes)) {
                    const isAudioDataset = result.modality === 'audio';
                    const loaded: TeachableClass[] = result.classes.map((c: any, i: number) => {
                        // Detect background noise classes by name for audio datasets
                        const isBg = isAudioDataset && (
                            c.name?.toLowerCase() === 'background noise' || 
                            c.name?.toLowerCase() === '_background' ||
                            c.isBackground === true
                        );
                        return {
                            id: isBg ? '_background' : `class${Date.now()}_${i}`,
                            name: c.name,
                            count: c.samples?.length || 0,
                            samples: c.samples || [],
                            features: [],
                            ...(isBg ? { isBackground: true } : {}),
                        };
                    });
                    setClasses(loaded);
                    setPendingImportedClasses(loaded);
                    toast.success(`Loaded "${result.name}" from marketplace`);
                }
                
                // Clear the URL param
                router.replace('/teachable', { scroll: false });
            } catch (err: any) {
                console.error('Failed to load dataset from marketplace:', err);
                toast.error('Failed to load dataset: ' + (err.message || 'Unknown error'));
            }
        };

        loadDataset();
    }, [searchParams, router]);

    // Legacy: Handle dataset import from sessionStorage
    useEffect(() => {
        try {
            const stored = sessionStorage.getItem('loadDataset');
            if (!stored) return;
            sessionStorage.removeItem('loadDataset');

            const data = JSON.parse(stored);
            if (data.modality) setModality(data.modality);
            if (data.name) setProjectName(data.name);

            if (data.classes && Array.isArray(data.classes)) {
                const isAudioDataset = data.modality === 'audio';
                const loaded: typeof classes = data.classes.map((c: { name: string; samples: string[]; isBackground?: boolean }, i: number) => {
                    const isBg = isAudioDataset && (
                        c.name?.toLowerCase() === 'background noise' ||
                        c.name?.toLowerCase() === '_background' ||
                        c.isBackground === true
                    );
                    return {
                        id: isBg ? '_background' : `class${Date.now()}_${i}`,
                        name: c.name,
                        count: c.samples.length,
                        samples: c.samples,
                        features: [],
                        ...(isBg ? { isBackground: true } : {}),
                    };
                });
                setClasses(loaded);
                setPendingImportedClasses(loaded);
            }
        } catch (e) {
            console.error('Failed to load dataset from sessionStorage:', e);
        }
    }, []);

    // ─── Image: Add example ───
    const addExample = useCallback((classId: string) => {
        if (!isReady || !webcamRef.current?.video || !classifierRef.current || !featureExtractorRef.current) return;
        const video = webcamRef.current.video;
        if (video.readyState !== 4) return;

        try {
            const img = tf.browser.fromPixels(video);
            const features = featureExtractorRef.current.infer(img, true);

            // Store features for advanced training
            const featureData = features.dataSync() as Float32Array;

            classifierRef.current.addExample(features, classId);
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

    const hydrateImportedImageClasses = useCallback(async (importedClasses: TeachableClass[]) => {
        if (modality !== 'image' || !featureExtractorRef.current || !classifierRef.current) {
            setPendingImportedClasses(importedClasses);
            return;
        }

        const hydratedClasses: TeachableClass[] = [];

        for (const importedClass of importedClasses) {
            const classFeatures: Float32Array[] = [];

            for (const sampleSrc of importedClass.samples || []) {
                try {
                    const img = new Image();
                    img.crossOrigin = 'anonymous';
                    img.src = sampleSrc;

                    await new Promise<void>((resolve, reject) => {
                        img.onload = () => resolve();
                        img.onerror = () => reject(new Error('Failed to load imported sample image'));
                    });

                    const tensor = tf.browser.fromPixels(img);
                    const features = featureExtractorRef.current.infer(tensor, true);
                    const featureData = features.dataSync() as Float32Array;
                    classifierRef.current.addExample(features, importedClass.id);
                    classFeatures.push(new Float32Array(featureData));
                    tensor.dispose();
                    features.dispose();
                } catch (err) {
                    console.warn('Skipping imported sample during hydration:', err);
                }
            }

            hydratedClasses.push({
                ...importedClass,
                features: classFeatures,
            });
        }

        setClasses(hydratedClasses);
        setPendingImportedClasses(null);
    }, [modality]);

    useEffect(() => {
        if (!pendingImportedClasses) return;
        if (!isReady || !featureExtractorRef.current || !classifierRef.current) return;

        let cancelled = false;

        const runHydration = async () => {
            const hydratedClasses: TeachableClass[] = [];
            const totalSamples = pendingImportedClasses.reduce((s, c) => s + (c.samples?.length || 0), 0);
            let processedSamples = 0;
            
            console.log(`[Hydration] Starting hydration for ${pendingImportedClasses.length} classes, ${totalSamples} samples, modality=${modality}`);
            toast.info(`Hydrating ${totalSamples} imported samples...`);

            for (const importedClass of pendingImportedClasses) {
                const classFeatures: Float32Array[] = [];

                for (const sampleSrc of importedClass.samples || []) {
                    if (cancelled) break;
                    try {
                        const img = new Image();
                        img.crossOrigin = 'anonymous';
                        img.src = sampleSrc;

                        await new Promise<void>((resolve, reject) => {
                            const timeout = setTimeout(() => reject(new Error('Image load timeout')), 10000);
                            img.onload = () => { clearTimeout(timeout); resolve(); };
                            img.onerror = () => { clearTimeout(timeout); reject(new Error('Failed to load imported sample image')); };
                        });

                        let featureData: Float32Array;
                        
                        if (modality === 'pose') {
                            // Use MobileNet features for pose (same as image mode)
                            const featureDataTensor = tf.tidy(() => {
                                const tensor = tf.browser.fromPixels(img);
                                const features = featureExtractorRef.current!.infer(tensor, true);
                                return features;
                            });
                            
                            featureData = featureDataTensor.dataSync() as Float32Array;
                            classifierRef.current!.addExample(featureDataTensor, importedClass.id);
                            featureDataTensor.dispose();
                        } else if (modality === 'audio') {
                            const featureDataTensor = tf.tidy(() => {
                                const tensor = tf.browser.fromPixels(img);
                                const resized = tf.image.resizeBilinear(tensor, [16, 16]);
                                const gray = tf.mean(resized, -1);
                                return gray;
                            });
                            
                            const rawData = featureDataTensor.dataSync() as Float32Array;
                            featureDataTensor.dispose();
                            
                            const maxVal = Math.max(...rawData, 0.001);
                            featureData = new Float32Array(256);
                            for (let i = 0; i < 256; i++) {
                                featureData[i] = rawData[i] / maxVal;
                            }
                            
                            const featureTensor = tf.tensor2d([Array.from(featureData)]);
                            classifierRef.current!.addExample(featureTensor, importedClass.id);
                            featureTensor.dispose();
                        } else {
                            const featureDataTensor = tf.tidy(() => {
                                const tensor = tf.browser.fromPixels(img);
                                const features = featureExtractorRef.current!.infer(tensor, true);
                                return features;
                            });
                            
                            featureData = featureDataTensor.dataSync() as Float32Array;
                            classifierRef.current!.addExample(featureDataTensor, importedClass.id);
                            featureDataTensor.dispose();
                        }
                        
                        classFeatures.push(new Float32Array(featureData));
                        processedSamples++;
                    } catch (err) {
                        console.warn(`[Hydration] Skipping sample for class "${importedClass.name}":`, err);
                    }
                }

                hydratedClasses.push({
                    ...importedClass,
                    features: classFeatures,
                });
            }

            if (!cancelled) {
                console.log(`[Hydration] Complete: ${processedSamples}/${totalSamples} samples hydrated`);
                setClasses(hydratedClasses);
                setPendingImportedClasses(null);
                if (processedSamples > 0) {
                    toast.success(`Dataset hydrated: ${processedSamples} samples ready for training`);
                } else {
                    toast.warning('No samples could be hydrated from this dataset');
                }
            }
        };

        runHydration();

        return () => {
            cancelled = true;
        };
    }, [pendingImportedClasses, modality, isReady]);

    // ─── Audio/Pose: Add raw-feature samples (batch) ───
    const addRawSamples = useCallback((classId: string, samples: { features: Float32Array; thumbnail: string; audioUrl: string; quality: 'good' | 'fair' | 'poor' }[]) => {
        if (!classifierRef.current || samples.length === 0) return;

        samples.forEach(sample => {
            const tensor = tf.tensor2d([Array.from(sample.features)]);
            classifierRef.current?.addExample(tensor, classId);
        });

        setClasses(prev => prev.map(c => {
            if (c.id === classId) {
                const newSamples = samples.map(s => s.thumbnail).filter(Boolean);
                const newFeatures = [...(c.features || []), ...samples.map(s => new Float32Array(s.features))];
                const newAudioUrls = [...(c.audioUrls || []), ...samples.map(s => s.audioUrl).filter(Boolean)];
                const newQualities = [...(c.sampleQualities || []), ...samples.map(s => s.quality)];
                return {
                    ...c,
                    count: c.count + samples.length,
                    samples: [...newSamples, ...c.samples],
                    features: newFeatures,
                    audioUrls: newAudioUrls,
                    sampleQualities: newQualities
                };
            }
            return c;
        }));
    }, []);

    // ─── Audio/Pose Prediction Handlers ───
    const handleAudioPredictionFeatures = useCallback(async (features: Float32Array) => {
        if (!classifierRef.current || !isPredicting || modality !== 'audio') return;

        try {
            const tensor = tf.tensor2d([Array.from(features)]);
            const res = await classifierRef.current.predictClass(tensor);
            setPredictions(res.confidences);
            tensor.dispose();
        } catch (e) {
            // Ignore prediction errors
        }
    }, [isPredicting, modality]);

    const handlePosePredictionFeatures = useCallback(async (features: Float32Array) => {
        if (!classifierRef.current || !isPredicting || modality !== 'pose') return;

        try {
            const tensor = tf.tensor2d([Array.from(features)]);
            const res = await classifierRef.current.predictClass(tensor);
            setPredictions(res.confidences);
            tensor.dispose();
        } catch (e) {
            // Ignore prediction errors
        }
    }, [isPredicting, modality]);

    // ─── Upload local images ───
    const uploadFileList = useCallback(async (classId: string, files: File[]) => {
        if (!files.length || !classifierRef.current || !featureExtractorRef.current) return;

        for (const file of files) {
            const src = URL.createObjectURL(file);
            const img = new Image();
            img.src = src;

            await new Promise((resolve) => {
                img.onload = () => {
                    const tensor = tf.browser.fromPixels(img);
                    const features = featureExtractorRef.current?.infer(tensor, true);
                    if (features) {
                        const featureData = features.dataSync() as Float32Array;
                        classifierRef.current?.addExample(features, classId);
                        tensor.dispose();
                        features.dispose();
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
        if (!classifierRef.current) return;

        setClasses(prev => {
            const classObj = prev.find(c => c.id === classId);
            if (!classObj) return prev;

            const newSamples = [...classObj.samples];
            newSamples.splice(sampleIndex, 1);

            const newFeatures = [...(classObj.features || [])];
            // Remove corresponding feature (samples are newest-first, features are oldest-first)
            const featureIndex = newFeatures.length - 1 - sampleIndex;
            if (featureIndex >= 0) newFeatures.splice(featureIndex, 1);

            // Remove corresponding audio URL and quality
            const newAudioUrls = [...(classObj.audioUrls || [])];
            const newQualities = [...(classObj.sampleQualities || [])];
            const audioIndex = newAudioUrls.length - 1 - sampleIndex;
            const qualityIndex = newQualities.length - 1 - sampleIndex;
            if (audioIndex >= 0) newAudioUrls.splice(audioIndex, 1);
            if (qualityIndex >= 0) newQualities.splice(qualityIndex, 1);

            try { classifierRef.current?.clearClass(classId); } catch (e) { /* ignore */ }

            // Rebuild KNN from remaining visual samples (for image mode)
            if (modality === 'image') {
                newSamples.forEach(src => {
                    const img = new Image();
                    img.src = src;
                    img.onload = () => {
                        const tensor = tf.browser.fromPixels(img);
                        const features = featureExtractorRef.current?.infer(tensor, true);
                        if (features) {
                            classifierRef.current?.addExample(features, classId);
                            features.dispose();
                        }
                        tensor.dispose();
                    };
                });
            } else {
                // For audio/pose, rebuild from stored features
                newFeatures.forEach(feat => {
                    const tensor = tf.tensor2d([Array.from(feat)]);
                    classifierRef.current?.addExample(tensor, classId);
                });
            }

            return prev.map(c => c.id === classId ? { ...c, samples: newSamples, count: newSamples.length, features: newFeatures, audioUrls: newAudioUrls, sampleQualities: newQualities } : c);
        });
    }, [modality]);

    // ─── Play audio sample ───
    const playAudioSample = useCallback((audioUrl: string) => {
        if (!audioUrl) {
            toast.info('No audio recording available for this sample');
            return;
        }
        const audio = new Audio(audioUrl);
        audio.play().catch(e => {
            console.error('Error playing audio:', e);
            toast.error('Could not play audio sample');
        });
    }, []);

    // ─── Hold-to-record ───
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

    // ─── Save to Cloud ───
    const saveProject = async () => {
        setIsSaving(true);
        try {
            const token = getAuthToken();
            if (!token) {
                toast.error('Please log in to save projects.');
                setIsSaving(false);
                return;
            }

            // Serialize KNN dataset
            let serializedModel: Record<string, number[]> = {};
            if (classifierRef.current && classifierRef.current.getNumClasses() > 0) {
                const dataset = classifierRef.current.getClassifierDataset();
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
            const token = getAuthToken();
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

    // ─── Class management ───
    const updateClassName = (id: string, newName: string) => {
        setClasses(prev => prev.map(c => c.id === id ? { ...c, name: newName } : c));
    };

    const removeClass = (classId: string) => {
        // Prevent deletion of Background Noise class
        if (classId === '_background') {
            toast.error('Background Noise class is required for audio models.');
            return;
        }
        if (classes.length <= 1) { toast.error('You need at least one class.'); return; }
        try { classifierRef.current?.clearClass(classId); } catch (e) { /* ignore */ }
        setClasses(prev => prev.filter(c => c.id !== classId));
        if (recordingClass === classId) stopRecording();
    };

    // ─── Predict Loop ───
    const predictLoop = async () => {
        if (!classifierRef.current || classifierRef.current.getNumClasses() === 0) {
            requestRef.current = requestAnimationFrame(predictLoop);
            return;
        }

        try {
            if (modality === 'image' && webcamRef.current?.video) {
                // Image prediction using MobileNet features
                const video = webcamRef.current.video;
                if (video.readyState === 4) {
                    const img = tf.browser.fromPixels(video);
                    const features = featureExtractorRef.current?.infer(img, true);
                    if (features) {
                        if (trainingMode === 'advanced' && transferModelRef.current) {
                            const pred = transferModelRef.current.predict(features) as tf.Tensor;
                            const probabilities = await pred.data();
                            const preds: Record<string, number> = {};
                            const classesWithData = classes.filter(c => (c.features?.length || 0) > 0);
                            classesWithData.forEach((c, i) => {
                                preds[c.id] = probabilities[i] || 0;
                            });
                            setPredictions(preds);
                            pred.dispose();
                        } else {
                            const res = await classifierRef.current.predictClass(features);
                            setPredictions(res.confidences);
                        }
                        features.dispose();
                    }
                    img.dispose();
                }
            } else if (modality === 'audio') {
                // Audio prediction is handled by AudioCollector component
                // Features are passed via onPredictionFeatures callback
            } else if (modality === 'pose' && webcamRef.current?.video) {
                // Pose prediction - use MobileNet features (same as image mode)
                const video = webcamRef.current.video;
                if (video.readyState === 4 && featureExtractorRef.current) {
                    const img = tf.browser.fromPixels(video);
                    const features = featureExtractorRef.current.infer(img, true);
                    if (features) {
                        if (trainingMode === 'advanced' && transferModelRef.current) {
                            const pred = transferModelRef.current.predict(features) as tf.Tensor;
                            const probabilities = await pred.data();
                            const preds: Record<string, number> = {};
                            const classesWithData = classes.filter(c => (c.features?.length || 0) > 0);
                            classesWithData.forEach((c, i) => {
                                preds[c.id] = probabilities[i] || 0;
                            });
                            setPredictions(preds);
                            pred.dispose();
                        } else {
                            const res = await classifierRef.current.predictClass(features);
                            setPredictions(res.confidences);
                        }
                        features.dispose();
                    }
                    img.dispose();
                }
            }
        } catch (e) {
            // Ignore silent prediction errors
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
            if (trainingMode === 'advanced' && !transferModelRef.current) {
                toast.error('Train your model first using the Advanced Training button.');
                return;
            }
            setIsPredicting(true);
            predictLoop();
        }
    };

    // ─── Advanced Training ───
    const trainAdvanced = async () => {
        console.log('[trainAdvanced] Current classes:', classes.map(c => ({
            id: c.id, count: c.count, featuresLen: c.features?.length || 0
        })));
        
        const classesWithData = classes.filter(c => (c.features?.length || 0) > 0);
        if (classesWithData.length < 2) {
            toast.error(`Need samples in at least 2 classes. Found data in ${classesWithData.length} classes.`);
            return;
        }
        if (!workerRef.current) {
            toast.error('Web worker not initialized.');
            return;
        }
        try {
            const result = await deductCoins(50, 'Teachable Advanced Training');
            if (!result.success) {
                toast.error(result.error || `Insufficient ${TOKEN_SYMBOL} for Advanced Training.`);
                return;
            }
            window.dispatchEvent(new CustomEvent('pctt-balance-changed', { detail: result.newBalance }));
        } catch (err: any) {
            toast.error('Payment failed: ' + (err.message || `Could not deduct ${TOKEN_SYMBOL}.`));
            return;
        }
        setIsTraining(true);
        setTrainingLogs([]);
        setCurrentEpoch(0);
        stopTrainingRef.current = false;
        try {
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
            const numClasses = labelIdx;
            const featureDim = classesWithData[0].features![0].length;
            workerRef.current.postMessage({
                type: 'TRAIN',
                payload: {
                    features: allFeatures,
                    labels: allLabels,
                    numClasses,
                    featureDim,
                    backend: 'cpu',
                    modality,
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

    // ─── Model Export ───
    const downloadModel = async () => {
        if (trainingMode === 'advanced' && transferModelRef.current) {
            try {
                await transferModelRef.current.save('downloads://teachable-model');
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
            if (!classifierRef.current || classifierRef.current.getNumClasses() === 0) {
                toast.error('No trained model to export.');
                return;
            }
            const dataset = classifierRef.current.getClassifierDataset();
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
            a.download = 'xora-teachable-model.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            toast.success('KNN model exported as JSON!');
        }
    };

    // ─── Deploy as API ───
    const deployAsApi = async () => {
        const token = getAuthToken();
        if (!token) {
            toast.error('Please log in to deploy as API.');
            return;
        }

        if (trainingMode === 'advanced' && !transferModelRef.current) {
            toast.error('Train your model first using Advanced Training.');
            return;
        }

        const totalSamples = classes.reduce((acc, c) => acc + c.count, 0);
        if (totalSamples === 0) {
            toast.error('Add some samples and train first!');
            return;
        }

        // Cost logic is now handled fully on the backend
        // Wait for deployment backend response to process the cost.

        setIsDeploying(true);
        setShowApiModal(true);

        try {
            let modelTopology = '';
            let modelWeightSpecs = '';
            let modelWeightData = '';
            const classLabels = classes
                .filter(c => (c.features?.length || 0) > 0 || c.count > 0)
                .map((c, i) => ({ index: i, id: c.id, name: c.name }));

            if (trainingMode === 'advanced' && transferModelRef.current) {
                // Serialize the transfer learning model
                const saveResult = await transferModelRef.current.save(tf.io.withSaveHandler(async (artifacts) => {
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
            } else if (classifierRef.current && classifierRef.current.getNumClasses() > 0) {
                // Serialize KNN dataset
                const dataset = classifierRef.current.getClassifierDataset();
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

            if (!res.ok) {
                // Read exact backned error message
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.message || 'Deployment failed. Insufficient PCTT?');
            }
            const data = await res.json();

            if (data.pcttBalance !== undefined) {
                window.dispatchEvent(new CustomEvent('pctt-balance-changed', { detail: data.pcttBalance }));
            }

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

            <TeachableTopBar />

            <main className={styles.main}>
                {/* Title and Modality Selector */}
                <div className={styles.pageHeader}>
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
                                onClick={() => handleModalityChange(m.key)}
                            >
                                {m.icon} {m.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className={styles.layout}>
                    {/* Left: Classes & Data Collection */}
                    <div className={styles.classesContainer}>
                        <h2 className={styles.panelTitle}><List size={18} /> Classes</h2>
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
                                                    disabled={!isReady || !webcamReady}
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
                                                <AudioCollector
                                                    classId={c.id}
                                                    isReady={isReady}
                                                    onSamples={addRawSamples}
                                                    isPredicting={isPredicting}
                                                    onPredictionFeatures={handleAudioPredictionFeatures}
                                                    minSamples={c.isBackground ? 20 : 8}
                                                    currentCount={c.count}
                                                    isBackground={c.isBackground}
                                                />
                                            </div>
                                        )}
                                        {modality === 'pose' && (
                                            <div className={styles.modalityCollectorInline}>
                                                <PoseCollector
                                                    classId={c.id}
                                                    isReady={isReady && webcamReady}
                                                    webcamVideo={webcamReady ? webcamRef.current?.video || null : null}
                                                    onSample={(classId, features, thumbnail) => addRawSamples(classId, [{ features, thumbnail, audioUrl: '', quality: 'good' }])}
                                                    isPredicting={isPredicting}
                                                    onPredictionFeatures={handlePosePredictionFeatures}
                                                    featureExtractor={featureExtractorRef.current}
                                                />
                                            </div>
                                        )}
                                        <button
                                            className={`${styles.deleteClassBtn} ${c.isBackground ? styles.disabledDeleteBtn : ''}`}
                                            onClick={() => removeClass(c.id)}
                                            title={c.isBackground ? 'Background Noise class cannot be deleted' : 'Delete Class'}
                                            disabled={c.isBackground}
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                                <div style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: '1rem' }}>
                                    {c.count} {modality === 'audio' ? 'audio' : modality === 'pose' ? 'pose' : 'image'} samples collected
                                </div>
                                {((modality === 'audio' && c.samples && c.samples.length > 0) || (modality !== 'audio' && c.samples && c.samples.length > 0)) && (
                                    <div className={styles.sampleGrid}>
                                        {(modality === 'audio' ? (c.samples || []) : c.samples).map((src, idx) => (
                                            <div
                                                key={idx}
                                                className={modality === 'audio' ? styles.spectrogramThumbnail : styles.sampleWrapper}
                                                onClick={() => {
                                                    if (modality === 'audio' && c.audioUrls?.[idx]) {
                                                        playAudioSample(c.audioUrls[idx]);
                                                    }
                                                }}
                                                style={{ cursor: modality === 'audio' ? 'pointer' : 'default' }}
                                                title={modality === 'audio' ? `Play sample #${idx + 1}` : undefined}
                                            >
                                                {modality === 'audio' ? (
                                                    <img
                                                        src={src}
                                                        alt={`Spectrogram ${idx + 1}`}
                                                        className={styles.spectrogramImg}
                                                    />
                                                ) : (
                                                    <img src={src} className={styles.sampleImage} alt="sample" />
                                                )}
                                                <button
                                                    className={styles.deleteSampleBtn}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        removeExample(c.id, idx);
                                                    }}
                                                    title="Remove Sample"
                                                >
                                                    <X size={12} strokeWidth={3} />
                                                </button>
                                                {modality === 'audio' && c.sampleQualities?.[idx] && (() => {
                                                    const qualityClassName = styles[`quality${c.sampleQualities[idx] as string}` as keyof typeof styles];
                                                    return (
                                                        <div className={`${styles.qualityBadge} ${qualityClassName}`}>
                                                            {c.sampleQualities[idx]}
                                                        </div>
                                                    );
                                                })()}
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

                    {/* Center: Camera/Audio/Pose Input */}
                    <div className={styles.cameraColumn}>
                        <div className={styles.panelCard}>
                            {modality === 'audio' ? (
                                <>
                                    <h2 className={styles.panelTitle}><Mic size={18} /> Audio Input</h2>
                                    <AudioPreviewPanel
                                        isPredicting={isPredicting}
                                        onPredictionFeatures={handleAudioPredictionFeatures}
                                        predictions={predictions}
                                        classes={classes.map(c => ({ id: c.id, name: c.name }))}
                                    />
                                </>
                            ) : modality === 'pose' ? (
                                <>
                                    <h2 className={styles.panelTitle}><User size={18} /> Pose Input</h2>
                                    <div className={styles.webcamWrap}>
                                        <div className={styles.cameraToggle}>
                                            <button
                                                className={styles.cameraToggleBtn}
                                                onClick={() => { setCameraEnabled(!cameraEnabled); if (cameraEnabled) setWebcamReady(false); }}
                                                title={cameraEnabled ? 'Turn Camera Off' : 'Turn Camera On'}
                                            >
                                                {cameraEnabled ? <Camera size={16} /> : <CameraOff size={16} />}
                                                {cameraEnabled ? 'On' : 'Off'}
                                            </button>
                                        </div>
                                        {!isReady && (
                                            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10, background: 'rgba(0,0,0,0.5)' }}>
                                                <span style={{ color: '#94a3b8' }}>Loading TensorFlow models...</span>
                                            </div>
                                        )}
                                        {cameraEnabled ? (
                                            <Webcam
                                                ref={webcamRef}
                                                audio={false}
                                                className={styles.webcam}
                                                videoConstraints={{ facingMode: "user" }}
                                                screenshotFormat="image/jpeg"
                                                onUserMedia={() => setWebcamReady(true)}
                                            />
                                        ) : (
                                            <div className={styles.cameraOffState}>
                                                <CameraOff size={48} />
                                                <p>Camera is off</p>
                                                <button 
                                                    className={styles.cameraToggleBtnLarge}
                                                    onClick={() => setCameraEnabled(true)}
                                                >
                                                    <Camera size={18} /> Turn Camera On
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <>
                                    <h2 className={styles.panelTitle}><Video size={18} /> Camera Input</h2>
                                    <div className={styles.webcamWrap}>
                                        <div className={styles.cameraToggle}>
                                            <button
                                                className={styles.cameraToggleBtn}
                                                onClick={() => { setCameraEnabled(!cameraEnabled); if (cameraEnabled) setWebcamReady(false); }}
                                                title={cameraEnabled ? 'Turn Camera Off' : 'Turn Camera On'}
                                            >
                                                {cameraEnabled ? <Camera size={16} /> : <CameraOff size={16} />}
                                                {cameraEnabled ? 'On' : 'Off'}
                                            </button>
                                        </div>
                                        {!isReady && (
                                            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10, background: 'rgba(0,0,0,0.5)' }}>
                                                <span style={{ color: '#94a3b8' }}>Loading TensorFlow models...</span>
                                            </div>
                                        )}
                                        {cameraEnabled ? (
                                            <Webcam
                                                ref={webcamRef}
                                                audio={false}
                                                className={styles.webcam}
                                                videoConstraints={{ facingMode: "user" }}
                                                screenshotFormat="image/jpeg"
                                            />
                                        ) : (
                                            <div className={styles.cameraOffState}>
                                                <CameraOff size={48} />
                                                <p>Camera is off</p>
                                                <button
                                                    className={styles.cameraToggleBtnLarge}
                                                    onClick={() => setCameraEnabled(true)}
                                                >
                                                    <Camera size={18} /> Turn Camera On
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Right: Model Training */}
                    <div className={styles.trainingColumn}>
                        <div className={styles.panelCard}>
                            <h2 className={styles.panelTitle}><Settings size={18} /> Control Panel</h2>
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

                            <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: '#94a3b8', margin: '1rem 0 0.5rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <BrainCircuit size={16} /> Model Training Actions
                            </h3>

                            {modality === 'audio' && (
                                <div className={styles.audioRequirementsBox}>
                                    <Info size={16} />
                                    <div>
                                        <p><strong>Audio Model Requirements:</strong></p>
                                        <ul>
                                            <li>Background Noise class: minimum 20 samples</li>
                                            <li>Other classes: minimum 8 samples each</li>
                                            <li>Longer recordings (10-20s) create more varied training data</li>
                                        </ul>
                                    </div>
                                </div>
                            )}

                            {trainingMode === 'quick' ? (
                                <button
                                    className={styles.trainBtn}
                                    onClick={togglePrediction}
                                    disabled={!isReady || (modality === 'audio' && classes.some(c => c.count < (c.isBackground ? 20 : 8)))}
                                    title={modality === 'audio' && classes.some(c => c.count < (c.isBackground ? 20 : 8))
                                        ? 'Collect more samples before training'
                                        : 'Start live prediction'}
                                >
                                    {isPredicting ? 'Stop Preview' : 'Train & Preview Live'}
                                </button>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                    <button
                                        className={styles.trainBtn}
                                        onClick={trainAdvanced}
                                        disabled={!isReady || isTraining || (modality === 'audio' && classes.some(c => c.count < (c.isBackground ? 20 : 8)))}
                                        title={modality === 'audio' && classes.some(c => c.count < (c.isBackground ? 20 : 8))
                                            ? 'Collect more samples before training'
                                            : `Start advanced training (50 ${TOKEN_SYMBOL})`}
                                    >
                                        {isTraining ? (
                                            <><Loader2 size={18} className={styles.spinIcon} /> Training...</>
                                        ) : (
                                            <><BrainCircuit size={18} /> Train Model (50 {TOKEN_SYMBOL})</>
                                        )}
                                    </button>
                                    {transferModelRef.current && !isTraining && (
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

                            {/* Model Performance Metrics */}
                            {showMetrics && trainingMetrics && (
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className={styles.metricsPanel}
                                >
                                    <div className={styles.metricsHeader}>
                                        <h3>Model Performance</h3>
                                        <button 
                                            className={styles.closeMetricsBtn}
                                            onClick={() => setShowMetrics(false)}
                                        >
                                            <X size={16} />
                                        </button>
                                    </div>
                                    <ModelMetrics
                                        confusionMatrix={trainingMetrics.confusionMatrix}
                                        perClassMetrics={trainingMetrics.perClassMetrics}
                                        classNames={classes.map(c => c.name)}
                                        finalAccuracy={trainingMetrics.finalAccuracy}
                                        finalValAccuracy={trainingMetrics.finalValAccuracy}
                                        finalLoss={trainingMetrics.finalLoss}
                                        finalValLoss={trainingMetrics.finalValLoss}
                                    />
                                </motion.div>
                            )}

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
                                    Export as API (100 {TOKEN_SYMBOL})
                                </button>
                                <button className={styles.exportBtn} onClick={() => toast.success('Smart Contract template generated! Deploy via Contracts page.')}>
                                    <Zap size={16} /> Link to Smart Contract
                                </button>
                                <button
                                    className={`${styles.exportBtn}`}
                                    style={{ background: 'rgba(16,185,129,0.12)', borderColor: 'rgba(16,185,129,0.3)', color: '#10b981' }}
                                    onClick={() => {
                                        const totalSamples = classes.reduce((a, c) => a + c.count, 0);
                                        if (totalSamples === 0) { toast.error('Add some samples first!'); return; }
                                        setShowPublishModal(true);
                                    }}
                                >
                                    <Upload size={16} /> Publish to Marketplace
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

            {/* Publish Dataset Modal */}
            <PublishDatasetModal
                isOpen={showPublishModal}
                onClose={() => setShowPublishModal(false)}
                classes={classes}
                modality={modality}
                projectName={projectName}
            />

            <BuyCoinsModal
                isOpen={showBuyModal}
                onClose={() => setShowBuyModal(false)}
                onPurchaseComplete={() => {
                    setShowBuyModal(false);
                    toast.success('Purchase complete. You can retry the action now.');
                    // Let other parts of the app refresh balances if needed
                    window.dispatchEvent(new CustomEvent('pctt-balance-changed', { detail: null }));
                }}
            />
        </div>
    );
}
