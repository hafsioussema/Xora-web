'use client';

import { useRef, useCallback, useState, useEffect } from 'react';
import { Camera, User, Activity } from 'lucide-react';
import { usePose } from './context/PoseContext';
import styles from './teachable.module.css';

interface PoseCollectorProps {
    classId: string;
    isReady: boolean;
    webcamVideo: HTMLVideoElement | null;
    onSample: (classId: string, features: Float32Array, thumbnail: string) => void;
    isPredicting?: boolean;
    onPredictionFeatures?: (features: Float32Array) => void;
    onPredictions?: (predictions: Record<string, number>) => void;
}

// 33 MediaPipe Pose landmarks
const POSE_LANDMARKS = [
    'nose', 'left_eye_inner', 'left_eye', 'left_eye_outer',
    'right_eye_inner', 'right_eye', 'right_eye_outer',
    'left_ear', 'right_ear',
    'mouth_left', 'mouth_right',
    'left_shoulder', 'right_shoulder',
    'left_elbow', 'right_elbow',
    'left_wrist', 'right_wrist',
    'left_pinky', 'right_pinky',
    'left_index', 'right_index',
    'left_thumb', 'right_thumb',
    'left_hip', 'right_hip',
    'left_knee', 'right_knee',
    'left_ankle', 'right_ankle',
    'left_heel', 'right_heel',
    'left_foot_index', 'right_foot_index',
];

// Pose skeleton connections (pairs of landmark indices)
const POSE_CONNECTIONS: Array<[number, number]> = [
    // Torso
    [11, 12], [11, 23], [12, 24], [23, 24],
    // Arms
    [11, 13], [13, 15], [15, 17], [15, 19], [15, 21],
    [12, 14], [14, 16], [16, 18], [16, 20], [16, 22],
    // Legs
    [23, 25], [25, 27], [27, 29], [27, 31],
    [24, 26], [26, 28], [28, 30], [28, 32],
    // Face
    [0, 1], [1, 3], [3, 7], [0, 2], [2, 4], [4, 8],
    [0, 9], [0, 10], [9, 10],
];

/**
 * MediaPipe Pose Collector with Real Body Keypoint Detection
 * Extracts 99-dimensional feature vector (33 landmarks × 3 coordinates)
 * Plus 33 visibility scores = 132 total features
 */
export default function PoseCollectorMediaPipe({ 
    classId, 
    isReady, 
    webcamVideo, 
    onSample,
    isPredicting = false,
    onPredictionFeatures
}: PoseCollectorProps) {
    const [isCapturing, setIsCapturing] = useState(false);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const featuresRef = useRef<Float32Array | null>(null);
    
    // Use shared pose context (single MediaPipe instance for all classes)
    const { isReady: poseReady, landmarks, features, drawSkeleton, drawPoints } = usePose();

    // Update features ref when pose features change
    useEffect(() => {
        featuresRef.current = features;
        
        // Send features for prediction if in predicting mode
        if (isPredicting && onPredictionFeatures && features) {
            onPredictionFeatures(features);
        }
    }, [features, isPredicting, onPredictionFeatures]);

    // Draw landmarks on canvas when they change
    useEffect(() => {
        if (!canvasRef.current || landmarks.length === 0) return;
        
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawSkeleton(ctx, landmarks);
        drawPoints(ctx, landmarks);
    }, [landmarks, drawSkeleton, drawPoints]);

    // Extract normalized features from landmarks
    const extractFeatures = (landmarks: any[]): Float32Array => {
        const features: number[] = [];
        
        // Get bounding box for normalization
        let minX = 1, maxX = 0, minY = 1, maxY = 0;
        landmarks.forEach((lm) => {
            minX = Math.min(minX, lm.x);
            maxX = Math.max(maxX, lm.x);
            minY = Math.min(minY, lm.y);
            maxY = Math.max(maxY, lm.y);
        });
        
        const width = Math.max(maxX - minX, 0.001);
        const height = Math.max(maxY - minY, 0.001);
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;
        
        // Normalize landmarks relative to center and scale
        landmarks.forEach((lm) => {
            features.push((lm.x - centerX) / width);  // normalized x
            features.push((lm.y - centerY) / height);  // normalized y
            features.push(lm.z * 10);                  // depth (scaled up)
            features.push(lm.visibility || 0);         // visibility confidence
        });
        
        // Add 8 angle features (joint angles)
        const angles = calculateJointAngles(landmarks);
        features.push(...angles);
        
        // Pad to 140 dimensions for consistent model input
        while (features.length < 140) {
            features.push(0);
        }
        
        return new Float32Array(features.slice(0, 140));
    };

    // Calculate joint angles for additional pose features
    const calculateJointAngles = (landmarks: any[]): number[] => {
        const angles: number[] = [];
        
        // Left elbow angle (shoulder - elbow - wrist)
        angles.push(calculateAngle(landmarks[11], landmarks[13], landmarks[15]));
        // Right elbow angle
        angles.push(calculateAngle(landmarks[12], landmarks[14], landmarks[16]));
        // Left shoulder angle (hip - shoulder - elbow)
        angles.push(calculateAngle(landmarks[23], landmarks[11], landmarks[13]));
        // Right shoulder angle
        angles.push(calculateAngle(landmarks[24], landmarks[12], landmarks[14]));
        // Left hip angle (shoulder - hip - knee)
        angles.push(calculateAngle(landmarks[11], landmarks[23], landmarks[25]));
        // Right hip angle
        angles.push(calculateAngle(landmarks[12], landmarks[24], landmarks[26]));
        // Left knee angle (hip - knee - ankle)
        angles.push(calculateAngle(landmarks[23], landmarks[25], landmarks[27]));
        // Right knee angle
        angles.push(calculateAngle(landmarks[24], landmarks[26], landmarks[28]));
        
        return angles.map(a => a / 180); // Normalize to 0-1
    };

    const calculateAngle = (a: any, b: any, c: any): number => {
        const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
        let angle = Math.abs(radians * 180.0 / Math.PI);
        if (angle > 180.0) angle = 360 - angle;
        return angle;
    };

    // Create thumbnail with pose overlay
    const createThumbnail = useCallback(async (): Promise<string> => {
        if (!canvasRef.current) return '';
        
        const canvas = document.createElement('canvas');
        canvas.width = 240;
        canvas.height = 180;
        const ctx = canvas.getContext('2d');
        if (!ctx) return '';
        
        // Draw skeleton on dark background
        ctx.fillStyle = '#0a0a0f';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        if (landmarks.length > 0) {
            // Scale landmarks to canvas
            const scaledLandmarks = landmarks.map(lm => ({
                x: lm.x * canvas.width,
                y: lm.y * canvas.height,
                z: lm.z,
                visibility: lm.visibility
            }));
            
            // Draw connectors manually
            ctx.strokeStyle = '#00f0ff';
            ctx.lineWidth = 3;
            POSE_CONNECTIONS.forEach(([start, end]) => {
                const startLm = scaledLandmarks[start];
                const endLm = scaledLandmarks[end];
                if (startLm && endLm && startLm.visibility > 0.5 && endLm.visibility > 0.5) {
                    ctx.beginPath();
                    ctx.moveTo(startLm.x, startLm.y);
                    ctx.lineTo(endLm.x, endLm.y);
                    ctx.stroke();
                }
            });
            
            // Draw landmarks manually
            ctx.fillStyle = '#ff006e';
            scaledLandmarks.forEach((lm) => {
                if (lm.visibility > 0.5) {
                    ctx.beginPath();
                    ctx.arc(lm.x, lm.y, 5, 0, 2 * Math.PI);
                    ctx.fill();
                }
            });
        }
        
        return canvas.toDataURL('image/jpeg', 0.9);
    }, [landmarks]);

    const capturePose = useCallback(async () => {
        if (!featuresRef.current || !isReady) return;
        
        setIsCapturing(true);
        
        try {
            const thumbnail = await createThumbnail();
            onSample(classId, featuresRef.current, thumbnail);
        } catch (err) {
            console.error('Pose capture failed:', err);
        } finally {
            setIsCapturing(false);
        }
    }, [featuresRef.current, isReady, classId, onSample, createThumbnail]);

    return (
        <div className={styles.poseCollector}>
            <div className={styles.poseCanvasContainer}>
                <canvas 
                    ref={canvasRef} 
                    width={320} 
                    height={240}
                    className={styles.poseCanvas}
                />
                {!poseReady && (
                    <div className={styles.poseLoading}>
                        <Activity size={24} className={styles.loadingIcon} />
                        <span>Loading pose model...</span>
                    </div>
                )}
                {poseReady && landmarks.length === 0 && (
                    <div className={styles.poseOverlay}>
                        <User size={24} />
                        <span>Stand in frame</span>
                    </div>
                )}
            </div>
            
            <button
                className={`${styles.captureBtn} ${isCapturing ? styles.capturing : ''}`}
                onClick={capturePose}
                disabled={!isReady || !poseReady || landmarks.length === 0 || isPredicting}
            >
                <Camera size={16} />
                {isCapturing ? 'Capturing...' : isPredicting ? 'Live Detection' : 'Capture Pose'}
            </button>
            
            {landmarks.length > 0 && (
                <div className={styles.poseStatus}>
                    <Activity size={12} className={styles.pulseIcon} />
                    <span>{33} keypoints detected</span>
                </div>
            )}
        </div>
    );
}
