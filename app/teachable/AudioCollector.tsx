'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { Mic, MicOff } from 'lucide-react';
import styles from './teachable.module.css';

interface AudioCollectorProps {
    classId: string;
    isReady: boolean;
    onSample: (classId: string, features: Float32Array, thumbnail: string) => void;
}

/**
 * Collects 1-second audio clips, converts them to mel-spectrogram-like feature vectors
 * using Web Audio API, and provides them for classification.
 */
export default function AudioCollector({ classId, isReady, onSample }: AudioCollectorProps) {
    const [isRecording, setIsRecording] = useState(false);
    const [analyserData, setAnalyserData] = useState<number[]>([]);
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

    const startMic = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            const ctx = new AudioContext({ sampleRate: 16000 });
            audioContextRef.current = ctx;

            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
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

            // Draw waveform to canvas for thumbnails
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
        if (!analyserRef.current || !isRecording) return;

        // Capture a snapshot of the frequency data as the feature vector
        const bufferLength = analyserRef.current.frequencyBinCount;
        const dataArray = new Float32Array(bufferLength);
        analyserRef.current.getFloatFrequencyData(dataArray);

        // Normalize to 0-1 range (dB values are typically -100 to 0)
        const normalized = new Float32Array(bufferLength);
        for (let i = 0; i < bufferLength; i++) {
            normalized[i] = Math.max(0, Math.min(1, (dataArray[i] + 100) / 100));
        }

        // Generate thumbnail from canvas
        const thumbnail = canvasRef.current?.toDataURL('image/jpeg', 0.5) || '';

        onSample(classId, normalized, thumbnail);
    }, [classId, isRecording, onSample]);

    return (
        <div className={styles.audioCollector}>
            {/* Hidden canvas for waveform thumbnails */}
            <canvas ref={canvasRef} width={120} height={60} style={{ display: 'none' }} />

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
                {isRecording && (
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
