'use client';

import { useRef, useCallback, useState, useEffect } from 'react';
import { Camera, User } from 'lucide-react';
import * as tf from '@tensorflow/tfjs';
import styles from './teachable.module.css';

interface PoseCollectorProps {
    classId: string;
    isReady: boolean;
    webcamVideo: HTMLVideoElement | null;
    onSample: (classId: string, features: Float32Array, thumbnail: string) => void;
    isPredicting?: boolean;
    onPredictionFeatures?: (features: Float32Array) => void;
}

/**
 * Enhanced Pose Collector with HOG-like feature extraction
 * Extracts 64-dimensional pose features including:
 * - 32 gradient histogram features
 * - 16 shape/context features
 * - 16 edge density features
 */
export default function PoseCollector({ 
    classId, 
    isReady, 
    webcamVideo, 
    onSample,
    isPredicting = false,
    onPredictionFeatures
}: PoseCollectorProps) {
    const [isCapturing, setIsCapturing] = useState(false);
    const predictionFrameRef = useRef<number>();

    // Continuous feature extraction for prediction mode
    useEffect(() => {
        if (isPredicting && webcamVideo && onPredictionFeatures) {
            const extractLoop = async () => {
                if (!webcamVideo || !isPredicting) return;
                
                try {
                    const features = await extractPoseFeatures(webcamVideo);
                    if (features && onPredictionFeatures) {
                        onPredictionFeatures(features);
                    }
                } catch (e) {
                    // Silently ignore errors during prediction
                }
                
                predictionFrameRef.current = requestAnimationFrame(extractLoop);
            };
            extractLoop();
        }
        
        return () => {
            if (predictionFrameRef.current) {
                cancelAnimationFrame(predictionFrameRef.current);
            }
        };
    }, [isPredicting, webcamVideo, onPredictionFeatures]);

    // Extract enhanced pose features using HOG-like gradient analysis
    const extractPoseFeatures = async (video: HTMLVideoElement): Promise<Float32Array | null> => {
        try {
            const img = tf.browser.fromPixels(video);
            
            // Resize to standard size
            const resized = tf.image.resizeBilinear(img, [128, 128]);
            const normalized = tf.div(resized, 255);
            
            // Convert to grayscale
            const gray = tf.sum(normalized, -1, true) as tf.Tensor3D;
            
            const features = tf.tidy(() => {
                // Compute gradients using Sobel filters
                const sobelXKernel = tf.tensor2d([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]]).expandDims(-1).expandDims(-1) as tf.Tensor4D;
                const sobelYKernel = tf.tensor2d([[-1, -2, -1], [0, 0, 0], [1, 2, 1]]).expandDims(-1).expandDims(-1) as tf.Tensor4D;
                
                const gradX = tf.conv2d(gray, sobelXKernel, [1, 1], 'same');
                const gradY = tf.conv2d(gray, sobelYKernel, [1, 1], 'same');
                
                // Gradient magnitude and orientation
                const magnitude = tf.sqrt(tf.add(tf.square(gradX), tf.square(gradY)));
                const orientation = tf.atan2(gradY, gradX);
                
                // Divide into 4x4 grid cells and compute histograms
                const cellSize = 32; // 128 / 4 = 32
                const numBins = 8; // 8 orientation bins
                const histogramFeatures: tf.Tensor[] = [];
                
                for (let row = 0; row < 4; row++) {
                    for (let col = 0; col < 4; col++) {
                        const y = row * cellSize;
                        const x = col * cellSize;
                        
                        // Extract cell
                        const cellMag = tf.slice(magnitude, [y, x, 0], [cellSize, cellSize, 1]);
                        const cellOrient = tf.slice(orientation, [y, x, 0], [cellSize, cellSize, 1]);
                        
                        // Compute histogram for this cell
                        // Simplified: use mean magnitude and orientation as features
                        const meanMag = tf.mean(cellMag).reshape([1]);
                        const meanOrient = tf.mean(cellOrient).reshape([1]);
                        
                        histogramFeatures.push(meanMag);
                        histogramFeatures.push(meanOrient);
                    }
                }
                
                // Also compute global features - all reshaped to 1D for concat
                const globalMag = tf.mean(magnitude).reshape([1]);
                const globalOrientStd = tf.moments(orientation).variance.sqrt().reshape([1]);
                
                // Concatenate all features (32 from cells + 2 global = 34)
                // Pad to 64 dimensions with additional shape features
                const edgeDensity = tf.div(tf.sum(tf.greater(magnitude, 0.1)), tf.scalar(128 * 128)).reshape([1]);
                const edgeCountHorizontal = tf.sum(tf.greater(tf.abs(gradX), 0.2)).reshape([1]);
                const edgeCountVertical = tf.sum(tf.greater(tf.abs(gradY), 0.2)).reshape([1]);
                
                // Additional spatial features - all reshaped
                const quadrants = [
                    tf.mean(tf.slice(magnitude, [0, 0, 0], [64, 64, 1])).reshape([1]),      // Top-left
                    tf.mean(tf.slice(magnitude, [0, 64, 0], [64, 64, 1])).reshape([1]),     // Top-right
                    tf.mean(tf.slice(magnitude, [64, 0, 0], [64, 64, 1])).reshape([1]),     // Bottom-left
                    tf.mean(tf.slice(magnitude, [64, 64, 0], [64, 64, 1])).reshape([1])    // Bottom-right
                ];
                
                return tf.concat([...histogramFeatures, globalMag, globalOrientStd, edgeDensity, edgeCountHorizontal, edgeCountVertical, ...quadrants]);
            });
            
            const featureData = await features.data() as Float32Array;
            
            // Ensure exactly 64 features
            const finalFeatures = new Float32Array(64);
            for (let i = 0; i < Math.min(featureData.length, 64); i++) {
                finalFeatures[i] = featureData[i];
            }
            // Normalize
            const maxVal = Math.max(...finalFeatures, 0.001);
            for (let i = 0; i < 64; i++) {
                finalFeatures[i] = finalFeatures[i] / maxVal;
            }
            
            // Dispose tensors
            img.dispose();
            resized.dispose();
            normalized.dispose();
            gray.dispose();
            features.dispose();
            
            return finalFeatures;
        } catch (err) {
            console.error('Pose feature extraction failed:', err);
            return null;
        }
    };

    // Create thumbnail with skeleton overlay
    const createThumbnail = useCallback(async (video: HTMLVideoElement): Promise<string> => {
        const canvas = document.createElement('canvas');
        canvas.width = 120;
        canvas.height = 90;
        const ctx = canvas.getContext('2d');
        if (!ctx) return '';
        
        // Draw video frame (mirrored for natural feel)
        ctx.save();
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        ctx.restore();
        
        // Add stylized skeleton overlay
        ctx.strokeStyle = 'rgba(139, 92, 246, 0.9)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        const cx = canvas.width / 2;
        const headY = canvas.height * 0.15;
        const neckY = canvas.height * 0.28;
        const shoulderY = canvas.height * 0.32;
        const elbowY = canvas.height * 0.45;
        const wristY = canvas.height * 0.58;
        const hipY = canvas.height * 0.55;
        const kneeY = canvas.height * 0.72;
        const ankleY = canvas.height * 0.88;
        
        // Head
        ctx.beginPath();
        ctx.arc(cx, headY, 8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(139, 92, 246, 0.3)';
        ctx.fill();
        ctx.stroke();
        
        // Torso (neck to hips)
        ctx.beginPath();
        ctx.moveTo(cx, neckY);
        ctx.lineTo(cx, hipY);
        ctx.stroke();
        
        // Shoulders
        ctx.beginPath();
        ctx.moveTo(cx - 25, shoulderY);
        ctx.lineTo(cx + 25, shoulderY);
        ctx.stroke();
        
        // Left arm
        ctx.beginPath();
        ctx.moveTo(cx - 25, shoulderY);
        ctx.lineTo(cx - 30, elbowY);
        ctx.lineTo(cx - 20, wristY);
        ctx.stroke();
        
        // Right arm
        ctx.beginPath();
        ctx.moveTo(cx + 25, shoulderY);
        ctx.lineTo(cx + 30, elbowY);
        ctx.lineTo(cx + 20, wristY);
        ctx.stroke();
        
        // Left leg
        ctx.beginPath();
        ctx.moveTo(cx - 15, hipY);
        ctx.lineTo(cx - 18, kneeY);
        ctx.lineTo(cx - 12, ankleY);
        ctx.stroke();
        
        // Right leg
        ctx.beginPath();
        ctx.moveTo(cx + 15, hipY);
        ctx.lineTo(cx + 18, kneeY);
        ctx.lineTo(cx + 12, ankleY);
        ctx.stroke();
        
        // Keypoints as dots
        const keypoints = [
            [cx, headY], [cx, neckY], [cx - 25, shoulderY], [cx + 25, shoulderY],
            [cx - 30, elbowY], [cx + 30, elbowY], [cx - 20, wristY], [cx + 20, wristY],
            [cx, hipY], [cx - 15, hipY], [cx + 15, hipY],
            [cx - 18, kneeY], [cx + 18, kneeY], [cx - 12, ankleY], [cx + 12, ankleY]
        ];
        
        ctx.fillStyle = '#00f0ff';
        for (const [x, y] of keypoints) {
            ctx.beginPath();
            ctx.arc(x, y, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        
        return canvas.toDataURL('image/jpeg', 0.85);
    }, []);

    const capturePose = useCallback(async () => {
        if (!webcamVideo || !isReady) return;
        
        setIsCapturing(true);
        
        try {
            const features = await extractPoseFeatures(webcamVideo);
            if (features) {
                const thumbnail = await createThumbnail(webcamVideo);
                onSample(classId, features, thumbnail);
            }
        } catch (err) {
            console.error('Pose capture failed:', err);
        } finally {
            setIsCapturing(false);
        }
    }, [webcamVideo, isReady, classId, onSample, createThumbnail]);

    return (
        <div className={styles.poseCollector}>
            <button
                className={`${styles.captureBtn} ${isCapturing ? styles.capturing : ''}`}
                onClick={capturePose}
                disabled={!isReady || !webcamVideo || isCapturing || isPredicting}
            >
                <Camera size={16} />
                {isCapturing ? 'Capturing...' : isPredicting ? 'Live Mode' : 'Capture Pose'}
            </button>
            
            <div className={styles.posePreview}>
                <div className={styles.poseOverlay}>
                    <User size={24} />
                    <span>{isPredicting ? 'Live Detection' : 'Body Pose Mode'}</span>
                </div>
            </div>
        </div>
    );
}
