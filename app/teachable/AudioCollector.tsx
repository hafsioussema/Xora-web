'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import styles from './teachable.module.css';

interface AudioCollectorProps {
    classId: string;
    isReady: boolean;
    onSample: (classId: string, features: Float32Array, thumbnail: string) => void;
    isPredicting?: boolean;
    onPredictionFeatures?: (features: Float32Array) => void;
}

/**
 * Enhanced Audio Collector with 64-dimensional feature extraction:
 * - 32 frequency bands (mel-spaced)
 * - 16 spectral statistics
 * - 16 temporal features
 */
export default function AudioCollector({ 
    classId, 
    isReady, 
    onSample,
    isPredicting = false,
    onPredictionFeatures
}: AudioCollectorProps) {
    const [isRecording, setIsRecording] = useState(false);
    const [analyserData, setAnalyserData] = useState<number[]>([]);
    const [volume, setVolume] = useState(0);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const animFrameRef = useRef<number>();
    const canvasRef = useRef<HTMLCanvasElement>(null);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopMic();
            if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        };
    }, []);

    // Handle prediction mode - continuous feature extraction
    useEffect(() => {
        if (isPredicting && isRecording && onPredictionFeatures) {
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
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false
                } 
            });
            streamRef.current = stream;

            const ctx = new AudioContext({ sampleRate: 16000 });
            audioContextRef.current = ctx;

            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 512; // More bins for better frequency resolution
            analyser.smoothingTimeConstant = 0.3;
            source.connect(analyser);
            analyserRef.current = analyser;

            setIsRecording(true);
            visualize();
        } catch (err) {
            console.error('Microphone access denied', err);
        }
    };

    const stopMic = () => {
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

    // Extract comprehensive 64-dimensional audio features
    const extractAudioFeatures = (): Float32Array | null => {
        if (!analyserRef.current) return null;

        const bufferLength = analyserRef.current.frequencyBinCount; // 256
        const freqData = new Float32Array(bufferLength);
        const timeData = new Float32Array(analyserRef.current.fftSize);
        
        analyserRef.current.getFloatFrequencyData(freqData);
        analyserRef.current.getFloatTimeDomainData(timeData);

        // 64-dimensional feature vector
        const features = new Float32Array(64);
        
        // 1. Mel-spaced frequency bands (32 features) - indices 0-31
        const melBands = 32;
        for (let i = 0; i < melBands; i++) {
            const startBin = Math.floor((i / melBands) * bufferLength * 0.8);
            const endBin = Math.floor(((i + 1) / melBands) * bufferLength * 0.8);
            let sum = 0;
            for (let j = startBin; j < endBin && j < bufferLength; j++) {
                sum += Math.pow(10, freqData[j] / 20); // dB to linear
            }
            features[i] = sum / Math.max(1, endBin - startBin);
        }
        const maxBand = Math.max(...features.slice(0, melBands), 0.001);
        for (let i = 0; i < melBands; i++) features[i] /= maxBand;

        // 2. Spectral statistics (16 features: indices 32-47)
        // Spectral centroid
        let centroidNum = 0, centroidDen = 0;
        for (let i = 0; i < bufferLength; i++) {
            const mag = Math.pow(10, freqData[i] / 20);
            centroidNum += i * mag;
            centroidDen += mag;
        }
        features[32] = centroidDen > 0 ? centroidNum / centroidDen / bufferLength : 0;

        // Spectral rolloff (85% energy)
        let cumSum = 0;
        for (let i = 0; i < bufferLength; i++) {
            cumSum += Math.pow(10, freqData[i] / 20);
            if (cumSum >= centroidDen * 0.85) {
                features[33] = i / bufferLength;
                break;
            }
        }

        // Spectral spread
        let spread = 0;
        const centroid = features[32] * bufferLength;
        for (let i = 0; i < bufferLength; i++) {
            spread += Math.pow(i - centroid, 2) * Math.pow(10, freqData[i] / 20);
        }
        features[34] = centroidDen > 0 ? Math.sqrt(spread / centroidDen) / bufferLength : 0;

        // Energy bands: sub-bass, bass, mid, treble (indices 35-38)
        const ranges = [[0, 10], [10, 40], [40, 100], [100, 200]];
        ranges.forEach((range, idx) => {
            let sum = 0;
            for (let i = range[0]; i < range[1] && i < bufferLength; i++) {
                sum += Math.pow(10, freqData[i] / 20);
            }
            features[35 + idx] = sum / (range[1] - range[0]);
        });

        // Peak frequencies in 8 bands (indices 39-46)
        for (let i = 0; i < 8; i++) {
            const start = Math.floor((i / 8) * bufferLength);
            const end = Math.floor(((i + 1) / 8) * bufferLength);
            let peak = -Infinity;
            for (let j = start; j < end && j < bufferLength; j++) {
                peak = Math.max(peak, freqData[j]);
            }
            features[39 + i] = (peak + 100) / 100;
        }
        features[47] = 0; // Reserved

        // 3. Temporal features (16 features: indices 48-63)
        // RMS energy
        let rms = 0;
        for (let i = 0; i < timeData.length; i++) rms += timeData[i] * timeData[i];
        features[48] = Math.sqrt(rms / timeData.length);

        // Peak amplitude
        let peak = 0;
        for (let i = 0; i < timeData.length; i++) peak = Math.max(peak, Math.abs(timeData[i]));
        features[49] = peak;

        // Zero crossing rate
        let zcr = 0;
        for (let i = 1; i < timeData.length; i++) {
            if ((timeData[i] > 0) !== (timeData[i - 1] > 0)) zcr++;
        }
        features[50] = zcr / timeData.length;

        // Crest factor
        features[51] = features[48] > 0 ? peak / features[48] : 0;

        // 12 energy segments (indices 52-63)
        const segmentSize = Math.floor(timeData.length / 12);
        for (let i = 0; i < 12; i++) {
            let segRms = 0;
            for (let j = i * segmentSize; j < (i + 1) * segmentSize; j++) {
                segRms += timeData[j] * timeData[j];
            }
            features[52 + i] = Math.sqrt(segRms / segmentSize);
        }

        // Normalize temporal features
        const maxTemp = Math.max(...features.slice(48, 64), 0.001);
        for (let i = 48; i < 64; i++) features[i] = Math.min(1, features[i] / maxTemp);

        setVolume(Math.min(1, features[48] * 2));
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

            if (canvasRef.current) {
                const canvas = canvasRef.current;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(0, 0, canvas.width, canvas.height);

                const barW = canvas.width / bufferLength;
                for (let i = 0; i < bufferLength; i++) {
                    const barH = (dataArray[i] / 255) * canvas.height;
                    const hue = 260 + (i / bufferLength) * 60;
                    ctx.fillStyle = `hsl(${hue}, 70%, 60%)`;
                    ctx.fillRect(i * barW, canvas.height - barH, barW - 1, barH);
                }
            }
        };
        draw();
    };

    const captureSample = useCallback(() => {
        const features = extractAudioFeatures();
        if (!features) return;
        const thumbnail = canvasRef.current?.toDataURL('image/jpeg', 0.5) || '';
        onSample(classId, features, thumbnail);
    }, [classId, onSample]);

    return (
        <div className={styles.audioCollector}>
            {/* Volume indicator */}
            <div className={styles.audioVolumeBar}>
                <Volume2 size={14} />
                <div className={styles.volumeTrack}>
                    <div 
                        className={styles.volumeFill} 
                        style={{ width: `${volume * 100}%`, 
                            background: volume > 0.7 ? '#ef4444' : volume > 0.4 ? '#eab308' : '#22c55e'
                        }} 
                    />
                </div>
                <span className={styles.volumeText}>{Math.round(volume * 100)}%</span>
            </div>

            {/* Waveform visualizer */}
            <div className={styles.waveformContainer}>
                {analyserData.length > 0 ? (
                    <svg viewBox="0 0 128 40" className={styles.waveformSvg} preserveAspectRatio="none">
                        {analyserData.slice(0, 64).map((val, i) => (
                            <rect
                                key={i}
                                x={i * 2}
                                y={40 - (val / 255) * 40}
                                width={1.5}
                                height={(val / 255) * 40}
                                fill={`hsl(${260 + (i / 64) * 60}, 70%, 60%)`}
                                rx={0.5}
                            />
                        ))}
                    </svg>
                ) : (
                    <div className={styles.waveformPlaceholder}>
                        <Mic size={20} />
                        <span>Click Start to enable microphone</span>
                    </div>
                )}
            </div>

            {/* Controls */}
            <div className={styles.audioControls}>
                <button
                    className={`${styles.micBtn} ${isRecording ? styles.micActive : ''}`}
                    onClick={isRecording ? stopMic : startMic}
                    disabled={!isReady}
                >
                    {isRecording ? <MicOff size={16} /> : <Mic size={16} />}
                    {isRecording ? 'Stop Mic' : 'Start Mic'}
                </button>
                {isRecording && !isPredicting && (
                    <button
                        className={styles.captureBtn}
                        onMouseDown={captureSample}
                        disabled={!isReady}
                    >
                        🎙️ Capture Sound
                    </button>
                )}
            </div>
        </div>
    );
}
