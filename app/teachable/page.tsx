'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import Webcam from 'react-webcam';
import * as tf from '@tensorflow/tfjs';
import * as mobilenet from '@tensorflow-models/mobilenet';
import * as knnClassifier from '@tensorflow-models/knn-classifier';
import { toast } from 'sonner';
import { AlertCircle, Camera, Check, Download, Video, BrainCircuit, Zap, X, Trash2, Home, Upload } from 'lucide-react';
import AnimatedBackground from '@/app/components/AnimatedBackground';
import UploadModal from './UploadModal';
import styles from './teachable.module.css';

// Ensure WebGL backend is initialized
tf.setBackend('webgl').then(() => tf.ready());

export default function TeachablePage() {
    // Models
    const classifier = useRef<knnClassifier.KNNClassifier | null>(null);
    const featureExtractor = useRef<mobilenet.MobileNet | null>(null);
    const webcamRef = useRef<Webcam>(null);

    // State
    const [isReady, setIsReady] = useState(false);
    const [isTraining, setIsTraining] = useState(false);
    const [isPredicting, setIsPredicting] = useState(false);

    // Classes
    const [classes, setClasses] = useState<{ id: string; name: string; count: number; samples: string[] }[]>([
        { id: 'class0', name: 'Class 1', count: 0, samples: [] },
        { id: 'class1', name: 'Class 2', count: 0, samples: [] },
    ]);

    // Predictions
    const [predictions, setPredictions] = useState<Record<string, number>>({});

    // Upload modal state
    const [uploadModal, setUploadModal] = useState<string | null>(null); // classId when open

    // Loop ref
    const requestRef = useRef<number>();

    // Init models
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
        return () => {
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
        };
    }, []);

    // Add example
    const addExample = useCallback((classId: string) => {
        if (!isReady || !webcamRef.current?.video || !classifier.current || !featureExtractor.current) return;

        const video = webcamRef.current.video;
        if (video.readyState !== 4) return; // not ready

        try {
            // Get image tensor from webcam
            const img = tf.browser.fromPixels(video);

            // Extract features through mobilenet (without the top classification layer)
            const features = featureExtractor.current.infer(img, true);

            // Add to KNN
            classifier.current.addExample(features, classId);

            // Cleanup tensor to avoid memory leaks
            img.dispose();

            // Get a visual thumbnail!
            const dataUrl = webcamRef.current.getScreenshot();

            // Update counter and store thumbnail
            setClasses(prev => prev.map(c => {
                if (c.id === classId) {
                    const newSamples = dataUrl ? [dataUrl, ...c.samples] : c.samples;
                    return { ...c, count: c.count + 1, samples: newSamples };
                }
                return c;
            }));
        } catch (e) {
            console.error('Add example error', e);
        }
    }, [isReady]);

    // Upload local images
    const uploadFiles = useCallback(async (classId: string, e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.length || !classifier.current || !featureExtractor.current) return;

        const files = Array.from(e.target.files);

        for (const file of files) {
            const src = URL.createObjectURL(file);
            const img = new Image();
            img.src = src;

            await new Promise((resolve) => {
                img.onload = () => {
                    const tensor = tf.browser.fromPixels(img);
                    const features = featureExtractor.current?.infer(tensor, true);
                    if (features) {
                        classifier.current?.addExample(features, classId);
                    }
                    tensor.dispose();

                    setClasses(prev => prev.map(c => {
                        if (c.id === classId) {
                            return { ...c, count: c.count + 1, samples: [src, ...c.samples] };
                        }
                        return c;
                    }));
                    resolve(null);
                };
            });
        }

        // Reset input
        e.target.value = '';
    }, [isReady]);

    // Upload files from modal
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
                        classifier.current?.addExample(features, classId);
                    }
                    tensor.dispose();

                    setClasses(prev => prev.map(c => {
                        if (c.id === classId) {
                            return { ...c, count: c.count + 1, samples: [src, ...c.samples] };
                        }
                        return c;
                    }));
                    resolve(null);
                };
            });
        }
    }, [isReady]);

    // Remove example
    const removeExample = useCallback((classId: string, sampleIndex: number) => {
        if (!classifier.current) return;

        // Note: KNN Classifier api doesn't natively support removing *specific* samples easily
        // once they are merged into the tensor. The proper way requires rebuilding the class tensor.
        // For this simple UI, we will clear the *entire* class memory and rebuild it from the remaining visual samples.
        // This is computationally fine for small datasets in the browser.

        setClasses(prev => {
            const classObj = prev.find(c => c.id === classId);
            if (!classObj) return prev;

            // 1. Remove the visual sample
            const newSamples = [...classObj.samples];
            newSamples.splice(sampleIndex, 1);

            // 2. Clear KNN memory for this class
            try {
                classifier.current?.clearClass(classId);
            } catch (e) {
                console.warn('Class already empty or invalid', e);
            }

            // 3. Re-train KNN on the remaining samples for this class
            // Since we only have Data URLs (images) in state, not the raw tensors, 
            // we have to briefly convert them back to tensors to re-add to KNN
            newSamples.forEach(src => {
                const img = new Image();
                img.src = src;
                img.onload = () => {
                    const tensor = tf.browser.fromPixels(img);
                    const features = featureExtractor.current?.infer(tensor, true);
                    if (features) {
                        classifier.current?.addExample(features, classId);
                    }
                    tensor.dispose();
                };
            });

            return prev.map(c => c.id === classId ? { ...c, samples: newSamples, count: newSamples.length } : c);
        });

    }, [isReady]);

    const removeClass = (classId: string) => {
        if (classes.length <= 1) {
            toast.error('You need at least one class.');
            return;
        }

        // Clear KNN memory
        try {
            classifier.current?.clearClass(classId);
        } catch (e) {
            console.warn('Class already empty or invalid', e);
        }

        // Remove from state
        setClasses(prev => prev.filter(c => c.id !== classId));

        // If it was the recording class, stop recording
        if (recordingClass === classId) {
            stopRecording();
        }
    };

    // Hold-to-record hook
    const [recordingClass, setRecordingClass] = useState<string | null>(null);
    const recordingInterval = useRef<NodeJS.Timeout | null>(null);

    const startRecording = (classId: string) => {
        setRecordingClass(classId);
        addExample(classId); // capture first frame immediately
        recordingInterval.current = setInterval(() => addExample(classId), 100); // capture ~10fps
    };

    const stopRecording = () => {
        setRecordingClass(null);
        if (recordingInterval.current) {
            clearInterval(recordingInterval.current);
            recordingInterval.current = null;
        }
    };

    // Predict Loop
    const predictLoop = async () => {
        if (!classifier.current || !featureExtractor.current || !webcamRef.current?.video) return;
        const video = webcamRef.current.video;

        if (video.readyState === 4 && classifier.current.getNumClasses() > 0) {
            try {
                const img = tf.browser.fromPixels(video);
                const features = featureExtractor.current.infer(img, true);
                const res = await classifier.current.predictClass(features);

                setPredictions(res.confidences);

                img.dispose();
            } catch (e) {
                // Ignore silent prediction errors usually caused by unmounting
            }
        }

        requestRef.current = requestAnimationFrame(predictLoop);
    };

    const togglePrediction = () => {
        const totalSamples = classes.reduce((acc, c) => acc + c.count, 0);
        if (totalSamples === 0) {
            toast.error('Add some image samples to your classes first!');
            return;
        }

        if (isPredicting) {
            setIsPredicting(false);
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
            setPredictions({});
        } else {
            setIsPredicting(true);
            predictLoop();
        }
    };

    const updateClassName = (id: string, newName: string) => {
        setClasses(prev => prev.map(c => c.id === id ? { ...c, name: newName } : c));
    };

    const downloadModel = async () => {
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

        const jsonStr = JSON.stringify({ dataset: datasetObj, shape: dataset[Object.keys(dataset)[0]].shape, classes });
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = 'promptchain-teachable-model.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    return (
        <div className={styles.page}>
            <AnimatedBackground />

            <main className={styles.main}>
                <header className={styles.header}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '2rem', position: 'relative' }}>
                        <a href="/dashboard" style={{
                            position: 'absolute',
                            left: 0,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.6rem',
                            color: '#00f0ff',
                            textDecoration: 'none',
                            fontWeight: 600,
                            fontSize: '0.95rem',
                            padding: '0.5rem 1rem',
                            borderRadius: '12px',
                            background: 'transparent',
                            border: '1px solid #1e293b',
                            transition: 'all 0.2s',
                        }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.borderColor = '#00f0ff';
                                e.currentTarget.style.background = 'rgba(0, 240, 255, 0.05)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.borderColor = '#1e293b';
                                e.currentTarget.style.background = 'transparent';
                            }}>
                            <Home size={18} strokeWidth={2.5} /> Dashboard
                        </a>

                        {/* Toggle Pill */}
                        <div style={{
                            display: 'flex',
                            background: 'rgba(15,23,42,0.6)',
                            border: '1px solid rgba(255,255,255,0.05)',
                            padding: '4px',
                            borderRadius: '99px',
                            boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
                            backdropFilter: 'blur(10px)',
                            position: 'relative',
                            zIndex: 10
                        }}>
                            <div style={{
                                padding: '8px 24px',
                                borderRadius: '99px',
                                fontSize: '0.95rem',
                                fontWeight: 600,
                                cursor: 'default',
                                background: 'linear-gradient(135deg, #8b5cf6 0%, #00f0ff 100%)',
                                color: 'white',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                boxShadow: '0 2px 10px rgba(139,92,246,0.3)',
                            }}>
                                <BrainCircuit size={16} /> Free Teachable
                            </div>
                            <a href="/nft-generator" style={{
                                padding: '8px 24px',
                                borderRadius: '99px',
                                fontSize: '0.95rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                color: '#94a3b8',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                textDecoration: 'none',
                                transition: 'color 0.2s'
                            }}>
                                <Zap size={16} /> Pre-Trained
                            </a>
                        </div>
                    </div>

                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                        <h1 className={styles.title}>Teachable Model Builder</h1>
                        <p className={styles.subtitle}>Train a custom AI directly in your browser without writing code.</p>
                    </motion.div>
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
                                    {c.count} image samples collected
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
                            onClick={() => setClasses([...classes, { id: `class${classes.length}`, name: `Class ${classes.length + 1}`, count: 0, samples: [] }])}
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

                        <div className={styles.panelCard}>
                            <h2 className={styles.panelTitle}><BrainCircuit size={18} /> Model Training</h2>
                            <button
                                className={styles.trainBtn}
                                onClick={togglePrediction}
                                disabled={!isReady}
                            >
                                {isPredicting ? 'Stop Preview' : 'Train & Preview Live'}
                            </button>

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

                            {/* Export */}
                            <div className={styles.exportSection}>
                                <button className={styles.exportBtn} onClick={downloadModel}>
                                    <Download size={16} /> Export JSON Model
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
        </div>
    );
}
