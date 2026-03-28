'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { Camera, User } from 'lucide-react';
import * as poseDetection from '@tensorflow-models/pose-detection';
import '@tensorflow/tfjs-backend-webgl';
import styles from './teachable.module.css';

interface PoseCollectorProps {
    classId: string;
    isReady: boolean;
    webcamVideo: HTMLVideoElement | null;
    onSample: (classId: string, features: Float32Array, thumbnail: string) => void;
}

// MoveNet keypoint connections for skeleton drawing
const SKELETON_CONNECTIONS: [number, number][] = [
    [0, 1], [0, 2], [1, 3], [2, 4],     // head
    [5, 6],                                // shoulders
    [5, 7], [7, 9],                        // left arm
    [6, 8], [8, 10],                       // right arm
    [5, 11], [6, 12],                      // torso
    [11, 12],                              // hips
    [11, 13], [13, 15],                    // left leg
    [12, 14], [14, 16],                    // right leg
];

/**
 * Detects body poses from webcam using MoveNet, extracts keypoint features,
 * and overlays skeleton visualization.
 */
export default function PoseCollector({ classId, isReady, webcamVideo, onSample }: PoseCollectorProps) {
    const [detector, setDetector] = useState<poseDetection.PoseDetector | null>(null);
    const [keypoints, setKeypoints] = useState<poseDetection.Keypoint[]>([]);
    const [isDetecting, setIsDetecting] = useState(false);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const animFrameRef = useRef<number>();
    const isDetectingRef = useRef(false);

    // Load MoveNet detector
    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            try {
                const det = await poseDetection.createDetector(
                    poseDetection.SupportedModels.MoveNet,
                    {
                        modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
                    }
                );
                if (!cancelled) setDetector(det);
            } catch (err) {
                console.error('Failed to load MoveNet', err);
            }
        };
        load();
        return () => { cancelled = true; };
    }, []);

    // Detection loop
    useEffect(() => {
        isDetectingRef.current = isDetecting;

        if (!isDetecting || !detector || !webcamVideo) return;

        const detect = async () => {
            if (!isDetectingRef.current || !webcamVideo || webcamVideo.readyState !== 4) {
                animFrameRef.current = requestAnimationFrame(detect);
                return;
            }

            try {
                const poses = await detector.estimatePoses(webcamVideo);
                if (poses.length > 0 && poses[0].keypoints) {
                    setKeypoints(poses[0].keypoints);
                    drawSkeleton(poses[0].keypoints);
                }
            } catch (e) {
                // ignore transient errors
            }

            animFrameRef.current = requestAnimationFrame(detect);
        };

        detect();

        return () => {
            if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        };
    }, [isDetecting, detector, webcamVideo]);

    const drawSkeleton = (kps: poseDetection.Keypoint[]) => {
        const canvas = canvasRef.current;
        if (!canvas || !webcamVideo) return;

        canvas.width = webcamVideo.videoWidth;
        canvas.height = webcamVideo.videoHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw connections
        ctx.strokeStyle = '#8b5cf6';
        ctx.lineWidth = 3;
        for (const [i, j] of SKELETON_CONNECTIONS) {
            const kpA = kps[i];
            const kpB = kps[j];
            if (!kpA || !kpB) continue;
            if ((kpA.score || 0) > 0.3 && (kpB.score || 0) > 0.3) {
                ctx.beginPath();
                // Mirror X since webcam is mirrored
                ctx.moveTo(canvas.width - kpA.x, kpA.y);
                ctx.lineTo(canvas.width - kpB.x, kpB.y);
                ctx.stroke();
            }
        }

        // Draw keypoints
        for (const kp of kps) {
            if ((kp.score || 0) > 0.3) {
                ctx.beginPath();
                ctx.arc(canvas.width - kp.x, kp.y, 5, 0, 2 * Math.PI);
                ctx.fillStyle = '#00f0ff';
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }
        }
    };

    // Extract 51-dim feature vector: [x, y, score] × 17 keypoints (normalized)
    const capturePose = useCallback(() => {
        if (keypoints.length === 0 || !webcamVideo) return;

        const w = webcamVideo.videoWidth || 640;
        const h = webcamVideo.videoHeight || 480;

        // 17 keypoints × 3 values (x_norm, y_norm, score) = 51 features
        const features = new Float32Array(51);
        for (let i = 0; i < 17; i++) {
            const kp = keypoints[i];
            if (kp) {
                features[i * 3] = kp.x / w;
                features[i * 3 + 1] = kp.y / h;
                features[i * 3 + 2] = kp.score || 0;
            }
        }

        // Generate thumbnail from the skeleton canvas
        const thumbnail = canvasRef.current?.toDataURL('image/jpeg', 0.5) || '';

        onSample(classId, features, thumbnail);
    }, [classId, keypoints, webcamVideo, onSample]);

    return (
        <div className={styles.poseCollector}>
            {/* Skeleton overlay canvas — positioned over the webcam */}
            <canvas
                ref={canvasRef}
                className={styles.skeletonCanvas}
            />

            <div className={styles.poseControls}>
                <button
                    className={`${styles.micBtn} ${isDetecting ? styles.micActive : ''}`}
                    onClick={() => setIsDetecting(!isDetecting)}
                    disabled={!isReady || !detector}
                >
                    <User size={16} />
                    {!detector ? 'Loading MoveNet...' : isDetecting ? 'Stop Detection' : 'Start Detection'}
                </button>
                {isDetecting && keypoints.length > 0 && (
                    <button
                        className={styles.captureBtn}
                        onClick={capturePose}
                        disabled={!isReady}
                    >
                        <Camera size={16} /> Capture Pose
                    </button>
                )}
            </div>

            {/* Keypoint count indicator */}
            {isDetecting && (
                <div className={styles.poseStatus}>
                    <div className={`${styles.statusDot} ${keypoints.length > 0 ? styles.statusActive : ''}`} />
                    {keypoints.filter(k => (k.score || 0) > 0.3).length} / 17 keypoints detected
                </div>
            )}
        </div>
    );
}
