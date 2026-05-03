import * as tf from '@tensorflow/tfjs';

/**
 * TensorFlow utility functions
 */

/**
 * Check if WebGL backend is available
 */
export async function checkWebGLAvailability(): Promise<boolean> {
  try {
    // Ensure backend is initialized before checking (SES lockdown protection)
    await tf.ready();
    const backend = tf.getBackend();
    return backend === 'webgl';
  } catch {
    return false;
  }
}

/**
 * Initialize TensorFlow with WebGL backend
 */
export async function initTensorFlow(): Promise<void> {
  try {
    await tf.setBackend('webgl');
  } catch {
    await tf.setBackend('cpu');
  }
  await tf.ready();
}

/**
 * Dispose of a tensor safely
 */
export function safeDispose(tensor: tf.Tensor | null | undefined): void {
  if (tensor && !tensor.isDisposed) {
    tensor.dispose();
  }
}

/**
 * Get feature vector from image/video element
 */
export async function extractFeatures(
  video: HTMLVideoElement,
  featureExtractor: { infer: (img: tf.Tensor3D, embedding?: boolean) => tf.Tensor }
): Promise<Float32Array | null> {
  try {
    const img = tf.browser.fromPixels(video);
    const features = featureExtractor.infer(img, true);
    const data = features.dataSync() as Float32Array;
    
    safeDispose(img);
    safeDispose(features);
    
    return data;
  } catch (error) {
    console.error('Feature extraction failed:', error);
    return null;
  }
}

/**
 * Convert tensor to array
 */
export function tensorToArray(tensor: tf.Tensor): number[] {
  return Array.from(tensor.dataSync());
}

/**
 * Create input tensor from features
 */
export function createInputTensor(features: Float32Array): tf.Tensor2D {
  return tf.tensor2d([Array.from(features)]);
}
