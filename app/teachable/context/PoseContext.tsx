'use client';

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';

interface PoseContextType {
    isReady: boolean;
    landmarks: any[];
    features: Float32Array | null;
    error: string | null;
    // Drawing utilities
    drawSkeleton: (ctx: CanvasRenderingContext2D, landmarks: any[]) => void;
    drawPoints: (ctx: CanvasRenderingContext2D, landmarks: any[]) => void;
}

const PoseContext = createContext<PoseContextType | null>(null);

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

export function PoseProvider({ 
    children, 
    webcamVideo 
}: { 
    children: React.ReactNode;
    webcamVideo: HTMLVideoElement | null;
}) {
    const [isReady, setIsReady] = useState(false);
    const [landmarks, setLandmarks] = useState<any[]>([]);
    const [features, setFeatures] = useState<Float32Array | null>(null);
    const [error, setError] = useState<string | null>(null);
    const poseRef = useRef<any>(null);
    const cameraRef = useRef<any>(null);

    const drawSkeleton = useCallback((ctx: CanvasRenderingContext2D, landmarksToDraw: any[]) => {
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2;
        
        POSE_CONNECTIONS.forEach(([start, end]) => {
            const startLm = landmarksToDraw[start];
            const endLm = landmarksToDraw[end];
            if (startLm && endLm && startLm.visibility > 0.5 && endLm.visibility > 0.5) {
                ctx.beginPath();
                ctx.moveTo(startLm.x * ctx.canvas.width, startLm.y * ctx.canvas.height);
                ctx.lineTo(endLm.x * ctx.canvas.width, endLm.y * ctx.canvas.height);
                ctx.stroke();
            }
        });
    }, []);

    const drawPoints = useCallback((ctx: CanvasRenderingContext2D, landmarksToDraw: any[]) => {
        ctx.fillStyle = '#ff006e';
        
        landmarksToDraw.forEach((lm) => {
            if (lm.visibility > 0.5) {
                const x = lm.x * ctx.canvas.width;
                const y = lm.y * ctx.canvas.height;
                ctx.beginPath();
                ctx.arc(x, y, 3, 0, 2 * Math.PI);
                ctx.fill();
            }
        });
    }, []);

    // Extract normalized features from landmarks
    const extractFeatures = useCallback((landmarksData: any[]): Float32Array => {
        const feats: number[] = [];
        
        let minX = 1, maxX = 0, minY = 1, maxY = 0;
        landmarksData.forEach((lm) => {
            minX = Math.min(minX, lm.x);
            maxX = Math.max(maxX, lm.x);
            minY = Math.min(minY, lm.y);
            maxY = Math.max(maxY, lm.y);
        });
        
        const width = Math.max(maxX - minX, 0.001);
        const height = Math.max(maxY - minY, 0.001);
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;
        
        landmarksData.forEach((lm) => {
            feats.push((lm.x - centerX) / width);
            feats.push((lm.y - centerY) / height);
            feats.push(lm.z * 10);
            feats.push(lm.visibility || 0);
        });
        
        // Add joint angles
        const calculateAngle = (a: any, b: any, c: any): number => {
            const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
            let angle = Math.abs(radians * 180.0 / Math.PI);
            if (angle > 180.0) angle = 360 - angle;
            return angle;
        };
        
        const angles: number[] = [];
        angles.push(calculateAngle(landmarksData[11], landmarksData[13], landmarksData[15]));
        angles.push(calculateAngle(landmarksData[12], landmarksData[14], landmarksData[16]));
        angles.push(calculateAngle(landmarksData[23], landmarksData[11], landmarksData[13]));
        angles.push(calculateAngle(landmarksData[24], landmarksData[12], landmarksData[14]));
        angles.push(calculateAngle(landmarksData[11], landmarksData[23], landmarksData[25]));
        angles.push(calculateAngle(landmarksData[12], landmarksData[24], landmarksData[26]));
        angles.push(calculateAngle(landmarksData[23], landmarksData[25], landmarksData[27]));
        angles.push(calculateAngle(landmarksData[24], landmarksData[26], landmarksData[28]));
        
        feats.push(...angles.map(a => a / 180));
        
        while (feats.length < 140) feats.push(0);
        return new Float32Array(feats.slice(0, 140));
    }, []);

    // Initialize MediaPipe Pose once
    useEffect(() => {
        let isMounted = true;
        
        const initPose = async () => {
            try {
                const poseModule = await import('@mediapipe/pose');
                const { Pose } = poseModule;
                
                if (!isMounted) return;
                
                const pose = new Pose({
                    locateFile: (file: string) => {
                        return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
                    }
                });

                pose.setOptions({
                    modelComplexity: 1,
                    smoothLandmarks: true,
                    enableSegmentation: false,
                    minDetectionConfidence: 0.5,
                    minTrackingConfidence: 0.5
                });

                pose.onResults((results: any) => {
                    if (results.poseLandmarks) {
                        setLandmarks(results.poseLandmarks);
                        setFeatures(extractFeatures(results.poseLandmarks));
                        setIsReady(true);
                    }
                });

                poseRef.current = pose;
            } catch (err) {
                console.error('Failed to load MediaPipe Pose:', err);
                setError('Failed to load pose model');
            }
        };

        initPose();

        return () => {
            isMounted = false;
            if (poseRef.current) {
                poseRef.current.close();
            }
        };
    }, [extractFeatures]);

    // Start camera when video element is available
    useEffect(() => {
        let isMounted = true;
        
        const startCamera = async () => {
            if (!webcamVideo || !poseRef.current) return;
            
            try {
                const cameraModule = await import('@mediapipe/camera_utils');
                const Camera = (cameraModule as any).Camera || cameraModule.default || cameraModule;
                
                if (!isMounted) return;
                
                const camera = new (Camera as any)(webcamVideo, {
                    onFrame: async () => {
                        await poseRef.current?.send({ image: webcamVideo });
                    },
                    width: 640,
                    height: 480
                });
                
                await camera.start();
                cameraRef.current = camera;
            } catch (err) {
                console.error('Failed to start camera:', err);
            }
        };

        startCamera();

        return () => {
            isMounted = false;
            if (cameraRef.current) {
                cameraRef.current.stop?.();
            }
        };
    }, [webcamVideo]);

    return (
        <PoseContext.Provider value={{ 
            isReady, 
            landmarks, 
            features, 
            error,
            drawSkeleton,
            drawPoints
        }}>
            {children}
        </PoseContext.Provider>
    );
}

export function usePose() {
    const context = useContext(PoseContext);
    if (!context) {
        throw new Error('usePose must be used within PoseProvider');
    }
    return context;
}
