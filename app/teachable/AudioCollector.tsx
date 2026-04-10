'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { Mic, Upload, Settings, X, Play, Square, Volume2 } from 'lucide-react';
import styles from './teachable.module.css';

export interface AudioSample {
    features: Float32Array;
    thumbnail: string;
    audioUrl: string;
    quality: 'good' | 'fair' | 'poor';
}

interface AudioCollectorProps {
    classId: string;
    isReady: boolean;
    onSamples: (classId: string, samples: AudioSample[]) => void;
    isPredicting?: boolean;
    onPredictionFeatures?: (features: Float32Array) => void;
    minSamples?: number;
    currentCount?: number;
    isBackground?: boolean;
}

export default function AudioCollector({ 
    classId, 
    isReady, 
    onSamples,
    isPredicting = false,
    onPredictionFeatures,
    minSamples = 8,
    currentCount = 0,
    isBackground = false
}: AudioCollectorProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [countdown, setCountdown] = useState(0);
    const [recordingProgress, setRecordingProgress] = useState(0);
    const [volume, setVolume] = useState(0);
    const [lastRecordingUrl, setLastRecordingUrl] = useState<string | null>(null);
    const [duration, setDuration] = useState(2);
    const [delay, setDelay] = useState(0);
    
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const animFrameRef = useRef<number>();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const recordedChunksRef = useRef<Blob[]>([]);
    const mimeTypeRef = useRef<string>('audio/webm');
    const framesRef = useRef<Float32Array[]>([]);
    const frameVolumesRef = useRef<number[]>([]);
    const melFiltersRef = useRef<number[][] | null>(null);
    const predictionBufferRef = useRef<Float32Array[]>([]);
    const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
    const spectrogramHistoryRef = useRef<Uint8Array[]>([]);
    const thumbnailCanvasRef = useRef<HTMLCanvasElement | null>(null);
    
    const SLICE_DURATION = 1000;
    const MIN_VOLUME_THRESHOLD = 0.003;
    const PREDICTION_BUFFER_SIZE = 5;

    const computeMelFilters = useCallback((fftBins: number, sampleRate: number, numMelBands: number): number[][] => {
        if (melFiltersRef.current) return melFiltersRef.current;
        const nyquist = sampleRate / 2;
        const melMin = 0;
        const melMax = 2595 * Math.log10(1 + nyquist / 700);
        const melPoints: number[] = [];
        for (let i = 0; i <= numMelBands + 1; i++) {
            const mel = melMin + (i / (numMelBands + 1)) * (melMax - melMin);
            melPoints.push(700 * (Math.pow(10, mel / 2595) - 1));
        }
        const filters: number[][] = [];
        for (let i = 1; i <= numMelBands; i++) {
            const filter: number[] = new Array(fftBins).fill(0);
            const fLeft = melPoints[i - 1];
            const fCenter = melPoints[i];
            const fRight = melPoints[i + 1];
            for (let j = 0; j < fftBins; j++) {
                const freq = (j / fftBins) * nyquist;
                if (freq >= fLeft && freq <= fCenter) filter[j] = (freq - fLeft) / (fCenter - fLeft);
                else if (freq > fCenter && freq <= fRight) filter[j] = (fRight - freq) / (fRight - fCenter);
            }
            filters.push(filter);
        }
        melFiltersRef.current = filters;
        return filters;
    }, []);

    const extractFeatures = (analyser: AnalyserNode): Float32Array | null => {
        const bufferLength = analyser.frequencyBinCount;
        const fftSize = analyser.fftSize;
        const freqData = new Float32Array(bufferLength);
        const timeData = new Float32Array(fftSize);
        analyser.getFloatFrequencyData(freqData);
        analyser.getFloatTimeDomainData(timeData);
        
        const magnitude = new Float32Array(bufferLength);
        for (let i = 0; i < bufferLength; i++) magnitude[i] = Math.pow(10, freqData[i] / 20);
        
        let rms = 0;
        for (let i = 0; i < timeData.length; i++) rms += timeData[i] * timeData[i];
        rms = Math.sqrt(rms / timeData.length);
        setVolume(Math.min(1, rms * 2));
        
        if (rms < MIN_VOLUME_THRESHOLD) return null;
        
        const features = new Float32Array(256);
        let idx = 0;
        
        const melFilters = melFiltersRef.current;
        if (melFilters) {
            for (let i = 0; i < 80; i++) {
                let energy = 0;
                for (let j = 0; j < bufferLength; j++) energy += magnitude[j] * melFilters[i][j];
                features[idx++] = Math.log(1 + energy * 1000);
            }
        } else {
            for (let i = 0; i < 80; i++) features[idx++] = 0;
        }
        
        const nyquist = 8000;
        const totalEnergy = magnitude.reduce((a, b) => a + b, 0);
        let centroidNum = 0;
        for (let i = 0; i < bufferLength; i++) centroidNum += ((i / bufferLength) * nyquist) * magnitude[i];
        features[idx++] = totalEnergy > 0 ? centroidNum / totalEnergy : 0;
        
        let cumSum = 0;
        const rolloffs = [0.85, 0.9, 0.95];
        let rIdx = 0;
        for (let i = 0; i < bufferLength; i++) {
            cumSum += magnitude[i];
            if (rIdx < 3 && cumSum >= totalEnergy * rolloffs[rIdx]) {
                features[idx++] = (i / bufferLength) * nyquist;
                rIdx++;
            }
        }
        while (rIdx++ < 3) features[idx++] = 0;
        
        const centroid = features[80];
        let spread = 0;
        for (let i = 0; i < bufferLength; i++) spread += Math.pow(((i / bufferLength) * nyquist) - centroid, 2) * magnitude[i];
        features[idx++] = totalEnergy > 0 ? Math.sqrt(spread / totalEnergy) : 0;
        
        for (let b = 0; b < 4; b++) {
            const start = Math.floor((b / 4) * bufferLength);
            const end = Math.floor(((b + 1) / 4) * bufferLength);
            let logSum = 0, arithSum = 0, count = 0;
            for (let j = start; j < end; j++) { logSum += Math.log(Math.max(1e-10, magnitude[j])); arithSum += magnitude[j]; count++; }
            features[idx++] = arithSum > 0 ? Math.exp(logSum / count) / (arithSum / count) : 0;
        }
        
        const avgMag = totalEnergy / bufferLength;
        let flux = 0;
        for (let i = 0; i < bufferLength; i++) { const d = magnitude[i] - avgMag; if (d > 0) flux += d; }
        features[idx++] = flux / bufferLength;
        
        for (let i = 0; i < 16; i++) {
            const start = Math.floor((i / 16) * bufferLength);
            const end = Math.floor(((i + 1) / 16) * bufferLength);
            let bandEnergy = 0;
            for (let j = start; j < end; j++) bandEnergy += magnitude[j];
            features[idx++] = bandEnergy / (end - start);
        }
        
        for (let i = 0; i < 8; i++) {
            const start = Math.floor((i / 8) * bufferLength);
            const end = Math.floor(((i + 1) / 8) * bufferLength);
            let peakMag = -Infinity, peakBin = 0;
            for (let j = start; j < end && j < bufferLength; j++) if (magnitude[j] > peakMag) { peakMag = magnitude[j]; peakBin = j; }
            features[idx++] = (peakBin / bufferLength) * nyquist;
            features[idx++] = Math.log(1 + peakMag * 100);
        }
        idx = 80 + 16 + 48;
        
        for (let i = 0; i < 6; i++) {
            const start = Math.floor((i / 6) * bufferLength);
            const end = Math.floor(((i + 1) / 6) * bufferLength);
            let peak = -Infinity, valley = Infinity;
            for (let j = start; j < end; j++) { peak = Math.max(peak, magnitude[j]); valley = Math.min(valley, magnitude[j]); }
            features[idx++] = valley > 0 ? Math.log(peak / valley) : 0;
        }
        
        let harmonicEnergy = 0, noiseEnergy = 0;
        for (let i = 0; i < bufferLength; i++) { if (i >= 10) harmonicEnergy += magnitude[i]; else noiseEnergy += magnitude[i]; }
        features[idx++] = Math.log(1 + harmonicEnergy);
        features[idx++] = noiseEnergy > 0 ? harmonicEnergy / noiseEnergy : 0;
        
        let lowE = 0, midE = 0, highE = 0;
        const lowSplit = Math.floor(bufferLength / 4);
        const midSplit = Math.floor(bufferLength / 2);
        for (let i = 0; i < lowSplit; i++) lowE += magnitude[i];
        for (let i = lowSplit; i < midSplit; i++) midE += magnitude[i];
        for (let i = midSplit; i < bufferLength; i++) highE += magnitude[i];
        features[idx++] = lowE > 0 ? Math.log(midE / lowE + 1) : 0;
        features[idx++] = midE > 0 ? Math.log(highE / midE + 1) : 0;
        
        const numSegments = 24;
        const segmentSize = Math.floor(timeData.length / numSegments);
        const rmsValues: number[] = [];
        for (let i = 0; i < numSegments; i++) {
            let sum = 0;
            for (let j = i * segmentSize; j < (i + 1) * segmentSize; j++) sum += timeData[j] * timeData[j];
            const segRms = Math.sqrt(sum / segmentSize);
            features[idx++] = segRms;
            rmsValues.push(segRms);
        }
        
        let peakAmp = 0;
        for (let i = 0; i < timeData.length; i++) peakAmp = Math.max(peakAmp, Math.abs(timeData[i]));
        features[idx++] = peakAmp;
        
        const zcrPerSeg = Math.floor(timeData.length / 4);
        let totalZcr = 0;
        for (let s = 0; s < 4; s++) {
            let segZcr = 0;
            const start = s * zcrPerSeg;
            const end = (s + 1) * zcrPerSeg;
            for (let i = start + 1; i < end; i++) if ((timeData[i] > 0) !== (timeData[i - 1] > 0)) segZcr++;
            features[idx++] = segZcr / zcrPerSeg;
            totalZcr += segZcr;
        }
        features[idx++] = totalZcr / timeData.length;
        
        const overallRMS = rmsValues.reduce((a, b) => a + b, 0) / rmsValues.length;
        features[idx++] = overallRMS > 0 ? peakAmp / overallRMS : 0;
        
        const attackThreshold = peakAmp * 0.8;
        let attackFrames = 0, decayFrames = 0;
        let reachedAttack = false, reachedDecay = false;
        for (let i = 0; i < rmsValues.length && !reachedAttack; i++) { if (rmsValues[i] >= attackThreshold) reachedAttack = true; else attackFrames++; }
        const maxIdx = rmsValues.indexOf(Math.max(...rmsValues));
        const decayThreshold = peakAmp * 0.2;
        for (let i = maxIdx; i < rmsValues.length && !reachedDecay; i++) { if (rmsValues[i] <= decayThreshold) reachedDecay = true; else decayFrames++; }
        features[idx++] = reachedAttack ? attackFrames / numSegments : 1;
        features[idx++] = reachedDecay ? decayFrames / numSegments : 0;
        
        const earlyE = rmsValues.slice(0, 6).reduce((a, b) => a + b, 0);
        const midE2 = rmsValues.slice(6, 12).reduce((a, b) => a + b, 0);
        const lateE = rmsValues.slice(-6).reduce((a, b) => a + b, 0);
        features[idx++] = earlyE > 0 ? Math.log(midE2 / earlyE + 1) : 0;
        features[idx++] = midE2 > 0 ? Math.log(lateE / midE2 + 1) : 0;
        
        const meanRMS = overallRMS;
        let variance = 0;
        for (const v of rmsValues) variance += Math.pow(v - meanRMS, 2);
        const stdRMS = Math.sqrt(variance / rmsValues.length);
        features[idx++] = stdRMS;
        features[idx++] = meanRMS > 0 ? stdRMS / meanRMS : 0;
        features[idx++] = maxIdx / rmsValues.length;
        
        for (let i = 1; i < 16; i++) {
            const j = Math.floor((i / 16) * rmsValues.length);
            features[idx++] = rmsValues[j] - (rmsValues[j - 1] || 0);
        }
        
        let skewNum = 0, skewDen = 0;
        for (const v of timeData) { const d = v - overallRMS; skewNum += Math.pow(d, 3); skewDen += Math.pow(d, 2); }
        features[idx++] = skewDen > 0 ? skewNum / Math.pow(skewDen / timeData.length, 1.5) : 0;
        let kurtNum = 0;
        for (const v of timeData) kurtNum += Math.pow(v - overallRMS, 4);
        features[idx++] = skewDen > 0 ? (kurtNum / Math.pow(skewDen / timeData.length, 2)) - 3 : 0;
        
        const sortedRMS = [...rmsValues].sort((a, b) => a - b);
        [0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99].forEach(p => {
            const i = Math.floor(p * sortedRMS.length);
            features[idx++] = sortedRMS[Math.min(i, sortedRMS.length - 1)];
        });
        
        const minRMS = Math.max(1e-10, Math.min(...rmsValues));
        const maxRMSVal = Math.max(...rmsValues);
        features[idx++] = Math.log(maxRMSVal / minRMS);
        const silenceThreshold = maxRMSVal * 0.05;
        const silentFrames = rmsValues.filter(v => v < silenceThreshold).length;
        features[idx++] = silentFrames / rmsValues.length;
        
        for (let lag = 1; lag <= 8; lag++) {
            let ac = 0;
            for (let i = lag; i < rmsValues.length; i++) ac += (rmsValues[i] - meanRMS) * (rmsValues[i - lag] - meanRMS);
            features[idx++] = variance > 0 ? ac / ((rmsValues.length - lag) * variance) : 0;
        }
        
        let maxAc = 0, dominantLag = 0;
        for (let lag = 2; lag <= 12; lag++) {
            let ac = 0;
            for (let i = lag; i < rmsValues.length; i++) ac += rmsValues[i] * rmsValues[i - lag];
            if (ac > maxAc) { maxAc = ac; dominantLag = lag; }
        }
        features[idx++] = dominantLag / 12;
        features[idx++] = Math.log(1 + maxAc);
        
        while (idx < 256) features[idx++] = 0;
        for (let i = 0; i < 256; i++) features[i] = Math.tanh(features[i] / 10) * 10;
        
        return features;
    };

    const startMic = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: { sampleRate: 16000, echoCancellation: true, noiseSuppression: false, autoGainControl: true }
            });
            streamRef.current = stream;
            const ctx = new AudioContext({ sampleRate: 16000 });
            audioContextRef.current = ctx;
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 2048;
            analyser.smoothingTimeConstant = 0.3;
            source.connect(analyser);
            analyserRef.current = analyser;
            computeMelFilters(1024, 16000, 80);
            
            const mimeTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
            let selectedMime = '';
            for (const mt of mimeTypes) {
                if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mt)) {
                    selectedMime = mt;
                    break;
                }
            }
            mimeTypeRef.current = selectedMime || 'audio/webm';
            
            if (selectedMime) {
                const recorder = new MediaRecorder(stream, { mimeType: selectedMime });
                mediaRecorderRef.current = recorder;
                recordedChunksRef.current = [];
                recorder.ondataavailable = (e) => { if (e.data.size > 0) recordedChunksRef.current.push(e.data); };
            }
            
            setIsExpanded(true);
            visualize();
        } catch (err) {
            console.error('Microphone access denied', err);
        }
    };

    const stopMic = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            try { mediaRecorderRef.current.stop(); } catch(e) { }
        }
        if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        if (recordingTimerRef.current) { clearInterval(recordingTimerRef.current); recordingTimerRef.current = null; }
        setIsExpanded(false);
        setIsRecording(false);
        setCountdown(0);
        setRecordingProgress(0);
        setVolume(0);
        framesRef.current = [];
        frameVolumesRef.current = [];
    };

    const startTimedRecording = () => {
        if (!analyserRef.current) return;
        framesRef.current = [];
        frameVolumesRef.current = [];
        recordedChunksRef.current = [];
        
        let delayRemaining = delay;
        if (delayRemaining > 0) {
            setCountdown(delayRemaining);
            const delayInterval = setInterval(() => {
                delayRemaining--;
                setCountdown(delayRemaining);
                if (delayRemaining <= 0) {
                    clearInterval(delayInterval);
                    beginRecording();
                }
            }, 1000);
        } else {
            beginRecording();
        }
    };

    const beginRecording = () => {
        if (!analyserRef.current || !mediaRecorderRef.current) return;
        setCountdown(0);
        setIsRecording(true);
        
        const recorder = mediaRecorderRef.current;
        recordedChunksRef.current = [];
        if (recorder.state === 'inactive') {
            try { recorder.start(100); } catch(e) { }
        }
        
        const sampleInterval = 33;
        const totalDuration = duration * 1000;
        
        recordingTimerRef.current = setInterval(() => {
            if (!analyserRef.current) return;
            const f = extractFeatures(analyserRef.current);
            if (f) {
                framesRef.current.push(f);
                let vol = 0;
                for (let i = 160; i < 184; i++) vol += f[i];
                frameVolumesRef.current.push(vol / 24);
            }
            const elapsed = framesRef.current.length * sampleInterval;
            const progress = Math.min(100, (elapsed / totalDuration) * 100);
            setRecordingProgress(progress);
            if (elapsed >= totalDuration) completeTimedRecording();
        }, sampleInterval);
    };

    const completeTimedRecording = () => {
        if (recordingTimerRef.current) { clearInterval(recordingTimerRef.current); recordingTimerRef.current = null; }
        setIsRecording(false);
        setRecordingProgress(0);
        
        const recorder = mediaRecorderRef.current;
        const allFrames = framesRef.current;
        const allVolumes = frameVolumesRef.current;
        
        if (allFrames.length === 0) return;
        
        const framesPerSlice = Math.floor(SLICE_DURATION / 33);
        const numSlices = Math.floor(allFrames.length / framesPerSlice);
        const samples: AudioSample[] = [];
        
        let fullAudioUrl = '';
        const finalizeSlices = (audioUrl: string) => {
            fullAudioUrl = audioUrl;
            for (let s = 0; s < numSlices; s++) {
                const startFrame = s * framesPerSlice;
                const endFrame = Math.min(startFrame + framesPerSlice, allFrames.length);
                const sliceFrames = allFrames.slice(startFrame, endFrame);
                const sliceVolumes = allVolumes.slice(startFrame, endFrame);
                if (sliceFrames.length === 0) continue;
                
                const avgFeatures = new Float32Array(256);
                for (const frame of sliceFrames) {
                    for (let i = 0; i < 256; i++) avgFeatures[i] += frame[i];
                }
                for (let i = 0; i < 256; i++) avgFeatures[i] /= sliceFrames.length;
                
                const avgVol = sliceVolumes.reduce((a, b) => a + b, 0) / sliceVolumes.length;
                const volVar = sliceVolumes.reduce((s, v) => s + Math.pow(v - avgVol, 2), 0) / sliceVolumes.length;
                const snr = volVar > 0 ? avgVol / Math.sqrt(volVar) : 0;
                let q: 'good' | 'fair' | 'poor';
                if (avgVol > 0.3 && snr > 2) q = 'good';
                else if (avgVol > 0.15 && snr > 1) q = 'fair';
                else q = 'poor';
                
                // Capture unique spectrogram thumbnail for this specific slice
                const thumbnail = captureSpectrogramThumbnail(s, numSlices);
                samples.push({ features: avgFeatures, thumbnail, audioUrl: fullAudioUrl, quality: q });
            }
            
            if (samples.length > 0) {
                onSamples(classId, samples);
                setLastRecordingUrl(fullAudioUrl);
            }
            
            if (recorder && recorder.state === 'inactive') {
                recordedChunksRef.current = [];
                try { recorder.start(100); } catch(e) { }
            }
        };
        
        if (recorder && recorder.state === 'recording') {
            recorder.addEventListener('stop', () => {
                let audioUrl = '';
                if (recordedChunksRef.current.length > 0) {
                    const blobType = mimeTypeRef.current?.split(';')[0] || 'audio/webm';
                    const blob = new Blob(recordedChunksRef.current, { type: blobType });
                    if (blob.size > 0) audioUrl = URL.createObjectURL(blob);
                }
                finalizeSlices(audioUrl);
            }, { once: true });
            try { recorder.stop(); } catch(e) { finalizeSlices(''); }
        } else {
            finalizeSlices('');
        }
        
        framesRef.current = [];
        frameVolumesRef.current = [];
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        alert('File upload feature: Audio files would be analyzed and sliced into 1-second samples. Coming soon!');
    };

    const visualize = () => {
        if (!analyserRef.current || !canvasRef.current) return;
        const analyser = analyserRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        // Rolling spectrogram parameters
        const historyLength = 60; // Number of FFT frames to show horizontally
        const freqBins = 64; // Number of frequency bins to show vertically
        
        const draw = () => {
            if (!analyserRef.current || !canvasRef.current) return;
            animFrameRef.current = requestAnimationFrame(draw);
            analyserRef.current.getByteFrequencyData(dataArray);
            
            // Add new frame to history (rightmost/newest)
            const frameData = new Uint8Array(dataArray.slice(0, freqBins));
            spectrogramHistoryRef.current.push(frameData);
            if (spectrogramHistoryRef.current.length > historyLength) {
                spectrogramHistoryRef.current.shift();
            }
            
            // Clear canvas
            ctx.fillStyle = '#0a0a0f';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            if (spectrogramHistoryRef.current.length === 0) return;
            
            const cellWidth = canvas.width / historyLength;
            const cellHeight = canvas.height / freqBins;
            
            // Draw spectrogram (right-to-left: newest on right)
            for (let x = 0; x < spectrogramHistoryRef.current.length; x++) {
                const frame = spectrogramHistoryRef.current[x];
                // Map x position (right-to-left: oldest on left, newest on right)
                const drawX = x * cellWidth;
                
                for (let y = 0; y < freqBins && y < frame.length; y++) {
                    const magnitude = frame[y];
                    // Invert y so low frequencies are at bottom
                    const drawY = canvas.height - (y + 1) * cellHeight;
                    
                    // Color mapping based on magnitude (0-255)
                    const intensity = magnitude / 255;
                    if (intensity < 0.05) continue; // Skip very quiet cells
                    
                    // Gradient: dark blue -> cyan -> purple -> white
                    let r, g, b;
                    if (intensity < 0.33) {
                        // Blue to Cyan
                        const t = intensity / 0.33;
                        r = Math.floor(59 * t);
                        g = Math.floor(130 + 100 * t);
                        b = Math.floor(246);
                    } else if (intensity < 0.66) {
                        // Cyan to Purple
                        const t = (intensity - 0.33) / 0.33;
                        r = Math.floor(59 + 180 * t);
                        g = Math.floor(230 - 100 * t);
                        b = Math.floor(246);
                    } else {
                        // Purple to White
                        const t = (intensity - 0.66) / 0.34;
                        r = Math.floor(239 + 16 * t);
                        g = Math.floor(130 + 125 * t);
                        b = Math.floor(246 + 9 * t);
                    }
                    
                    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.3 + intensity * 0.7})`;
                    ctx.fillRect(drawX, drawY, cellWidth + 0.5, cellHeight + 0.5);
                }
            }
            
            // Draw grid lines
            ctx.strokeStyle = 'rgba(139, 92, 246, 0.1)';
            ctx.lineWidth = 0.5;
            for (let i = 1; i < freqBins; i += 8) {
                const y = canvas.height - i * cellHeight;
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(canvas.width, y);
                ctx.stroke();
            }
        };
        draw();
    };
    
    // Capture spectrogram thumbnail for a specific slice
    const captureSpectrogramThumbnail = (sliceIndex: number, totalSlices: number): string => {
        if (!thumbnailCanvasRef.current) {
            thumbnailCanvasRef.current = document.createElement('canvas');
            thumbnailCanvasRef.current.width = 64;
            thumbnailCanvasRef.current.height = 64;
        }
        
        const thumbCanvas = thumbnailCanvasRef.current;
        const thumbCtx = thumbCanvas.getContext('2d');
        if (!thumbCtx) return '';
        
        // Calculate which frames in history belong to this slice
        const framesPerSlice = Math.floor(SLICE_DURATION / 33);
        const sliceStartFrame = Math.max(0, spectrogramHistoryRef.current.length - (totalSlices - sliceIndex) * framesPerSlice);
        const sliceEndFrame = Math.min(spectrogramHistoryRef.current.length, sliceStartFrame + framesPerSlice);
        const sliceFrames = spectrogramHistoryRef.current.slice(sliceStartFrame, sliceEndFrame);
        
        if (sliceFrames.length === 0) return '';
        
        // Clear
        thumbCtx.fillStyle = '#0a0a0f';
        thumbCtx.fillRect(0, 0, 64, 64);
        
        const freqBins = 32; // Reduced for thumbnail
        const cellWidth = 64 / sliceFrames.length;
        const cellHeight = 64 / freqBins;
        
        for (let x = 0; x < sliceFrames.length; x++) {
            const frame = sliceFrames[x];
            for (let y = 0; y < freqBins && y < frame.length / 2; y++) {
                const magnitude = frame[y * 2]; // Sample every other bin
                const intensity = magnitude / 255;
                if (intensity < 0.1) continue;
                
                const drawY = 64 - (y + 1) * cellHeight;
                
                // Simplified color
                const hue = 260 + intensity * 60;
                thumbCtx.fillStyle = `hsla(${hue}, 80%, ${50 + intensity * 30}%, ${intensity})`;
                thumbCtx.fillRect(x * cellWidth, drawY, cellWidth + 0.5, cellHeight + 0.5);
            }
        }
        
        return thumbCanvas.toDataURL('image/jpeg', 0.8);
    };

    useEffect(() => {
        return () => stopMic();
    }, []);

    useEffect(() => {
        if (isPredicting && isExpanded && onPredictionFeatures && analyserRef.current) {
            const extractForPrediction = () => {
                if (!analyserRef.current || !isPredicting) return;
                const features = extractFeatures(analyserRef.current);
                if (features && onPredictionFeatures) {
                    predictionBufferRef.current.push(features);
                    if (predictionBufferRef.current.length > PREDICTION_BUFFER_SIZE) predictionBufferRef.current.shift();
                    if (predictionBufferRef.current.length >= 3) {
                        const smoothed = new Float32Array(features.length);
                        let weightSum = 0;
                        predictionBufferRef.current.forEach((f, i) => {
                            const weight = Math.exp(i * 0.5);
                            weightSum += weight;
                            for (let j = 0; j < f.length; j++) smoothed[j] += f[j] * weight;
                        });
                        for (let j = 0; j < smoothed.length; j++) smoothed[j] /= weightSum;
                        onPredictionFeatures(smoothed);
                    }
                }
                if (isPredicting) requestAnimationFrame(extractForPrediction);
            };
            extractForPrediction();
        }
    }, [isPredicting, isExpanded, onPredictionFeatures]);

    const needsMore = currentCount < minSamples;
    const minLabel = `(${minSamples} minimum)`;

    if (!isExpanded) {
        return (
            <div className={styles.audioCollectorCollapsed}>
                <div className={styles.audioCollectorButtons}>
                    <button className={styles.audioMicBtn} onClick={startMic} disabled={!isReady}>
                        <Mic size={18} />
                        <span>Mic</span>
                    </button>
                    <label className={styles.audioUploadBtn}>
                        <Upload size={18} />
                        <span>Upload</span>
                        <input type="file" accept="audio/*" hidden onChange={handleFileUpload} />
                    </label>
                </div>
                {needsMore && <span className={styles.audioMinBadge}>{minLabel}</span>}
            </div>
        );
    }

    return (
        <div className={styles.audioRecordPanel}>
            <div className={styles.audioPanelHeader}>
                <span className={styles.audioPanelTitle}>Record Audio</span>
                <button className={styles.audioPanelClose} onClick={stopMic}><X size={16} /></button>
            </div>
            
            <div className={`${styles.audioWaveformContainer} ${isRecording ? styles.audioWaveformRecording : ''}`}>
                <canvas ref={canvasRef} width={280} height={80} className={styles.audioWaveformCanvas} />
                {countdown > 0 && (
                    <div className={styles.audioCountdownOverlay}>
                        <span className={styles.audioCountdownNumber}>{countdown}</span>
                    </div>
                )}
            </div>
            
            <div className={styles.audioVolumeBar}>
                <Volume2 size={14} />
                <div className={styles.audioVolumeTrack}>
                    <div className={styles.audioVolumeFill} style={{ width: `${volume * 100}%`, background: volume > 0.7 ? '#ef4444' : volume > 0.4 ? '#eab308' : '#22c55e' }} />
                </div>
                <span className={styles.audioVolumeText}>{Math.round(volume * 100)}%</span>
            </div>
            
            {isRecording && (
                <div className={styles.audioProgressContainer}>
                    <div className={styles.audioProgressBar}>
                        <div className={styles.audioProgressFill} style={{ width: `${recordingProgress}%` }} />
                    </div>
                    <span className={styles.audioProgressText}>{Math.round(recordingProgress)}%</span>
                </div>
            )}
            
            <button 
                className={`${styles.audioRecordBtn} ${isRecording ? styles.audioRecordBtnRecording : ''}`}
                onClick={isRecording ? completeTimedRecording : startTimedRecording}
                disabled={!isReady || countdown > 0}
            >
                {isRecording ? <><Square size={16} fill="currentColor" /> Stop</> : <><Mic size={18} /> Record {duration}s</>}
            </button>
            
            <button className={styles.audioSettingsCog} onClick={() => setShowSettings(!showSettings)}>
                <Settings size={14} /> Settings
            </button>
            
            {showSettings && (
                <div className={styles.audioSettingsPanel}>
                    <div className={styles.audioSettingRow}>
                        <label>Duration (2-20s)</label>
                        <input type="number" min={2} max={20} value={duration} onChange={(e) => setDuration(Math.max(2, Math.min(20, parseInt(e.target.value) || 2)))} />
                    </div>
                    <div className={styles.audioSettingRow}>
                        <label>Delay (0-5s)</label>
                        <input type="number" min={0} max={5} value={delay} onChange={(e) => setDelay(Math.max(0, Math.min(5, parseInt(e.target.value) || 0)))} />
                    </div>
                    <p className={styles.audioSettingsHint}>Longer recordings auto-slice into 1-second samples</p>
                </div>
            )}
            
            <div className={styles.audioSampleCount}>
                <span className={needsMore ? styles.audioCountNeeded : styles.audioCountMet}>
                    {currentCount} / {minSamples} samples {needsMore ? minLabel : '✓'}
                </span>
            </div>
            
            {lastRecordingUrl && (
                <button className={styles.audioPlayLast} onClick={() => new Audio(lastRecordingUrl).play().catch(() => {})}>
                    <Play size={14} /> Play last
                </button>
            )}
        </div>
    );
}
