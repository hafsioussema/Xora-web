'use client';

import { useRef, useState, useEffect, useCallback } from 'react';
import { Mic, MicOff, Volume2, Play, Pause } from 'lucide-react';
import styles from './teachable.module.css';

interface AudioPreviewPanelProps {
    isPredicting: boolean;
    onPredictionFeatures: (features: Float32Array) => void;
    predictions?: Record<string, number>;
    classes?: { id: string; name: string }[];
}

export default function AudioPreviewPanel({ 
    isPredicting, 
    onPredictionFeatures,
    predictions = {},
    classes = []
}: AudioPreviewPanelProps) {
    const [isRecording, setIsRecording] = useState(false);
    const [analyserData, setAnalyserData] = useState<number[]>([]);
    const [volume, setVolume] = useState(0);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const animFrameRef = useRef<number>();
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const recordedChunksRef = useRef<Blob[]>([]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopMic();
            if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        };
    }, []);

    // Handle prediction mode - continuous feature extraction
    useEffect(() => {
        if (isPredicting && isRecording) {
            const extractForPrediction = () => {
                if (!analyserRef.current || !isPredicting) return;
                const features = extractAudioFeatures();
                if (features && onPredictionFeatures) {
                    onPredictionFeatures(features);
                }
                if (isPredicting) {
                    requestAnimationFrame(extractForPrediction);
                }
            };
            extractForPrediction();
        }
    }, [isPredicting, isRecording, onPredictionFeatures]);

    const startMic = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ 
                audio: { 
                    sampleRate: 16000,
                    echoCancellation: true,
                    noiseSuppression: false,
                    autoGainControl: true
                } 
            });
            streamRef.current = stream;

            const ctx = new AudioContext({ sampleRate: 16000 });
            audioContextRef.current = ctx;

            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 512;
            analyser.smoothingTimeConstant = 0.3;
            source.connect(analyser);
            analyserRef.current = analyser;

            // Setup MediaRecorder for actual audio recording
            const mediaRecorder = new MediaRecorder(stream, {
                mimeType: 'audio/webm;codecs=opus'
            });
            mediaRecorderRef.current = mediaRecorder;
            recordedChunksRef.current = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    recordedChunksRef.current.push(e.data);
                }
            };

            mediaRecorder.start(100); // Collect data every 100ms

            setIsRecording(true);
            visualize();
        } catch (err) {
            console.error('Microphone access denied', err);
        }
    };

    const stopMic = () => {
        // Stop recording
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }

        if (streamRef.current) {
            streamRef.current.getTracks().forEach(t => t.stop());
            streamRef.current = null;
        }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        setIsRecording(false);
        setAnalyserData([]);
        setVolume(0);
    };

    // Extract 128-dimensional audio features
    const extractAudioFeatures = (): Float32Array | null => {
        if (!analyserRef.current) return null;

        const bufferLength = analyserRef.current.frequencyBinCount;
        const fftSize = analyserRef.current.fftSize;
        const freqData = new Float32Array(bufferLength);
        const timeData = new Float32Array(fftSize);
        
        analyserRef.current.getFloatFrequencyData(freqData);
        analyserRef.current.getFloatTimeDomainData(timeData);

        const magnitude = new Float32Array(bufferLength);
        for (let i = 0; i < bufferLength; i++) {
            magnitude[i] = Math.pow(10, freqData[i] / 20);
        }

        const features = new Float32Array(128);
        let featureIdx = 0;

        // === 1. MFCC-like features (40 coefficients) ===
        const melBands = 40;
        const melMin = 0;
        const melMax = 2595 * Math.log10(1 + 8000 / 700);
        
        for (let i = 0; i < melBands; i++) {
            const melCenter = melMin + (i / (melBands - 1)) * (melMax - melMin);
            const hzCenter = 700 * (Math.pow(10, melCenter / 2595) - 1);
            const bin = Math.floor((hzCenter / 8000) * bufferLength);
            
            const binRange = 2;
            let energy = 0;
            let count = 0;
            for (let b = Math.max(0, bin - binRange); b <= Math.min(bufferLength - 1, bin + binRange); b++) {
                energy += magnitude[b];
                count++;
            }
            
            features[featureIdx++] = count > 0 ? Math.log(1 + energy / count) : 0;
        }

        // === 2. Spectral features (40 features) ===
        const totalEnergy = magnitude.reduce((a, b) => a + b, 0);
        const nyquist = 8000;
        
        // Spectral centroid
        let centroidNum = 0;
        for (let i = 0; i < bufferLength; i++) {
            const freq = (i / bufferLength) * nyquist;
            centroidNum += freq * magnitude[i];
        }
        features[featureIdx++] = totalEnergy > 0 ? centroidNum / totalEnergy : 0;

        // Spectral rolloff (95% energy)
        let cumSum = 0;
        for (let i = 0; i < bufferLength; i++) {
            cumSum += magnitude[i];
            if (cumSum >= totalEnergy * 0.95) {
                features[featureIdx++] = (i / bufferLength) * nyquist;
                break;
            }
        }
        if (featureIdx === 41) features[featureIdx++] = 0;

        // Spectral spread
        const centroid = features[40];
        let spread = 0;
        for (let i = 0; i < bufferLength; i++) {
            const freq = (i / bufferLength) * nyquist;
            spread += Math.pow(freq - centroid, 2) * magnitude[i];
        }
        features[featureIdx++] = totalEnergy > 0 ? Math.sqrt(spread / totalEnergy) : 0;

        // Spectral flatness
        let logSum = 0;
        for (let i = 0; i < bufferLength; i++) {
            logSum += Math.log(Math.max(1e-10, magnitude[i]));
        }
        const geometricMean = Math.exp(logSum / bufferLength);
        const arithmeticMean = totalEnergy / bufferLength;
        features[featureIdx++] = arithmeticMean > 0 ? geometricMean / arithmeticMean : 0;

        // Spectral flux
        const avgMagnitude = totalEnergy / bufferLength;
        let flux = 0;
        for (let i = 0; i < bufferLength; i++) {
            const diff = magnitude[i] - avgMagnitude;
            if (diff > 0) flux += diff;
        }
        features[featureIdx++] = flux;

        // Energy in frequency bands (12 bands)
        const numBands = 12;
        for (let i = 0; i < numBands; i++) {
            const start = Math.floor((i / numBands) * bufferLength);
            const end = Math.floor(((i + 1) / numBands) * bufferLength);
            let bandEnergy = 0;
            for (let j = start; j < end; j++) {
                bandEnergy += magnitude[j];
            }
            features[featureIdx++] = bandEnergy / (end - start);
        }

        // Peak frequencies in 20 sub-bands
        const numSubBands = 20;
        for (let i = 0; i < numSubBands; i++) {
            const start = Math.floor((i / numSubBands) * bufferLength);
            const end = Math.floor(((i + 1) / numSubBands) * bufferLength);
            let peak = -Infinity;
            for (let j = start; j < end && j < bufferLength; j++) {
                peak = Math.max(peak, freqData[j]);
            }
            features[featureIdx++] = (peak + 100) / 100;
        }

        // Harmonic features
        const noiseThreshold = 5;
        let harmonicEnergy = 0;
        for (let i = noiseThreshold; i < bufferLength; i++) {
            harmonicEnergy += magnitude[i];
        }
        features[featureIdx++] = harmonicEnergy;

        // Perceptual spread
        let lowEnergy = 0, highEnergy = 0;
        const splitPoint = Math.floor(bufferLength / 3);
        for (let i = 0; i < splitPoint; i++) lowEnergy += magnitude[i];
        for (let i = splitPoint; i < bufferLength; i++) highEnergy += magnitude[i];
        features[featureIdx++] = lowEnergy > 0 ? highEnergy / lowEnergy : 0;

        // === 3. Temporal features (32 features) ===
        const numSegments = 16;
        const segmentSize = Math.floor(timeData.length / numSegments);
        const rmsValues: number[] = [];
        
        for (let i = 0; i < numSegments; i++) {
            let sum = 0;
            for (let j = i * segmentSize; j < (i + 1) * segmentSize; j++) {
                sum += timeData[j] * timeData[j];
            }
            const rms = Math.sqrt(sum / segmentSize);
            features[featureIdx++] = rms;
            rmsValues.push(rms);
        }

        // Peak amplitude
        let peak = 0;
        for (let i = 0; i < timeData.length; i++) {
            peak = Math.max(peak, Math.abs(timeData[i]));
        }
        features[featureIdx++] = peak;

        // Zero crossing rate
        let zcr = 0;
        for (let i = 1; i < timeData.length; i++) {
            if ((timeData[i] > 0) !== (timeData[i - 1] > 0)) zcr++;
        }
        features[featureIdx++] = zcr / timeData.length;

        // Crest factor
        const overallRMS = rmsValues.reduce((a, b) => a + b, 0) / rmsValues.length;
        features[featureIdx++] = overallRMS > 0 ? peak / overallRMS : 0;

        // Attack time
        const attackThreshold = peak * 0.9;
        let attackFrames = 0;
        let reachedThreshold = false;
        for (let i = 0; i < rmsValues.length && !reachedThreshold; i++) {
            if (rmsValues[i] >= attackThreshold) {
                reachedThreshold = true;
            } else {
                attackFrames++;
            }
        }
        features[featureIdx++] = reachedThreshold ? attackFrames / numSegments : 1;

        // Decay characteristics
        const earlyEnergy = rmsValues.slice(0, 4).reduce((a, b) => a + b, 0);
        const lateEnergy = rmsValues.slice(-4).reduce((a, b) => a + b, 0);
        features[featureIdx++] = earlyEnergy > 0 ? lateEnergy / earlyEnergy : 0;

        // Envelope shape features
        const meanRMS = rmsValues.reduce((a, b) => a + b, 0) / rmsValues.length;
        let variance = 0;
        for (const v of rmsValues) variance += Math.pow(v - meanRMS, 2);
        features[featureIdx++] = Math.sqrt(variance / rmsValues.length);

        // Max position
        const maxRMS = Math.max(...rmsValues);
        const maxIndex = rmsValues.indexOf(maxRMS);
        features[featureIdx++] = maxIndex / rmsValues.length;

        // Onset detection function
        for (let i = 1; i < 11; i++) {
            const idx = Math.floor((i / 11) * rmsValues.length);
            features[featureIdx++] = rmsValues[idx] - (rmsValues[idx - 1] || 0);
        }

        // === 4. Rhythmic/Statistical features (16 features) ===
        // Skewness
        let skewNum = 0, skewDen = 0;
        for (const v of timeData) {
            const diff = v - overallRMS;
            skewNum += Math.pow(diff, 3);
            skewDen += Math.pow(diff, 2);
        }
        features[featureIdx++] = skewDen > 0 ? skewNum / Math.pow(skewDen / timeData.length, 1.5) : 0;

        // Kurtosis
        let kurtNum = 0, kurtDen = 0;
        for (const v of timeData) {
            const diff = v - overallRMS;
            kurtNum += Math.pow(diff, 4);
            kurtDen += Math.pow(diff, 2);
        }
        features[featureIdx++] = kurtDen > 0 ? (kurtNum / Math.pow(kurtDen / timeData.length, 2)) - 3 : 0;

        // Energy percentiles
        const sortedRMS = [...rmsValues].sort((a, b) => a - b);
        [0.25, 0.5, 0.75, 0.9, 0.95].forEach(p => {
            const idx = Math.floor(p * sortedRMS.length);
            features[featureIdx++] = sortedRMS[Math.min(idx, sortedRMS.length - 1)];
        });

        // Dynamic range
        const minRMS = Math.max(1e-10, Math.min(...rmsValues));
        const maxRMSVal = Math.max(...rmsValues);
        features[featureIdx++] = maxRMSVal / minRMS;

        // Silence ratio
        const silenceThreshold = maxRMSVal * 0.1;
        const silentFrames = rmsValues.filter(v => v < silenceThreshold).length;
        features[featureIdx++] = silentFrames / rmsValues.length;

        // Autocorrelation features
        for (let lag = 1; lag <= 4; lag++) {
            let ac = 0;
            for (let i = lag; i < rmsValues.length; i++) {
                ac += (rmsValues[i] - meanRMS) * (rmsValues[i - lag] - meanRMS);
            }
            features[featureIdx++] = variance > 0 ? ac / ((rmsValues.length - lag) * variance) : 0;
        }

        // Fill remaining
        while (featureIdx < 128) {
            features[featureIdx++] = 0;
        }

        // Z-Score Normalization
        let sum = 0, sumSq = 0;
        for (let i = 0; i < 128; i++) {
            sum += features[i];
            sumSq += features[i] * features[i];
        }
        const mean = sum / 128;
        const std = Math.sqrt((sumSq / 128) - mean * mean) || 1;
        
        for (let i = 0; i < 128; i++) {
            features[i] = (features[i] - mean) / (std + 1e-8);
        }

        setVolume(Math.min(1, overallRMS * 2));
        
        return features;
    };

    const visualize = () => {
        if (!analyserRef.current) return;
        const bufferLength = analyserRef.current.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const draw = () => {
            if (!analyserRef.current) return;
            animFrameRef.current = requestAnimationFrame(draw);
            analyserRef.current.getByteFrequencyData(dataArray);
            setAnalyserData(Array.from(dataArray));
        };
        draw();
    };

    return (
        <div className={styles.audioPreviewPanel}>
            {/* Volume indicator */}
            <div className={styles.audioVolumeBar}>
                <Volume2 size={14} />
                <div className={styles.volumeTrack}>
                    <div 
                        className={styles.volumeFill} 
                        style={{ 
                            width: `${volume * 100}%`, 
                            background: volume > 0.7 ? '#ef4444' : volume > 0.4 ? '#eab308' : '#22c55e'
                        }} 
                    />
                </div>
                <span className={styles.volumeText}>{Math.round(volume * 100)}%</span>
            </div>

            {/* Waveform visualizer */}
            <div className={styles.waveformContainer}>
                {analyserData.length > 0 ? (
                    <svg viewBox="0 0 128 60" className={styles.waveformSvg} preserveAspectRatio="none">
                        {analyserData.slice(0, 64).map((val, i) => (
                            <rect
                                key={i}
                                x={i * 2}
                                y={60 - (val / 255) * 60}
                                width={1.5}
                                height={(val / 255) * 60}
                                fill={`hsl(${260 + (i / 64) * 60}, 70%, 60%)`}
                                rx={0.5}
                            />
                        ))}
                    </svg>
                ) : (
                    <div className={styles.waveformPlaceholder}>
                        <Mic size={32} />
                        <span>Click Start to enable microphone and see audio preview</span>
                    </div>
                )}
            </div>

            {/* Controls */}
            <div className={styles.audioPreviewControls}>
                <button
                    className={`${styles.micBtn} ${isRecording ? styles.micActive : ''}`}
                    onClick={isRecording ? stopMic : startMic}
                >
                    {isRecording ? <MicOff size={18} /> : <Mic size={18} />}
                    {isRecording ? 'Stop Listening' : 'Start Listening'}
                </button>
                {isRecording && isPredicting && (
                    <div className={styles.listeningIndicator}>
                        <span className={styles.listeningPulse}></span>
                        Listening for predictions...
                    </div>
                )}
            </div>

            {/* Prediction Confidence Bars */}
            {isPredicting && classes.length > 0 && (
                <div className={styles.predictionMeter}>
                    <h4 style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.5rem' }}>Predictions</h4>
                    {classes.map(c => {
                        const score = predictions[c.id] || 0;
                        return (
                            <div key={`pred-${c.id}`} className={styles.predictionRow}>
                                <span className={styles.predictionLabel}>{c.name}</span>
                                <div className={styles.predictionBarContainer}>
                                    <div 
                                        className={styles.predictionBarFill} 
                                        style={{ width: `${score * 100}%` }} 
                                    />
                                </div>
                                <span className={styles.predictionScore}>{(score * 100).toFixed(0)}%</span>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
