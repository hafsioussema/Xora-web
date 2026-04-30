import * as tf from '@tensorflow/tfjs';

/**
 * Model Interpretability Utilities
 * Generate saliency maps and attention visualizations
 */

export interface SaliencyResult {
  saliencyMap: Float32Array;
  width: number;
  height: number;
  maxActivation: number;
  minActivation: number;
}

/**
 * Compute gradient-based saliency map
 * Shows which input features most influence the prediction
 */
export async function computeSaliencyMap(
  model: tf.LayersModel | tf.Sequential,
  inputFeatures: Float32Array,
  targetClassIndex: number
): Promise<SaliencyResult | null> {
  try {
    const featureDim = inputFeatures.length;
    
    // Create input tensor with gradient tracking
    const inputTensor = tf.tensor2d([Array.from(inputFeatures)], [1, featureDim]);
    const gradInput = tf.variable(inputTensor);

    // Forward pass
    const predictions = model.apply(gradInput) as tf.Tensor;
    
    // Get the target class logit
    const targetLogit = tf.slice(predictions, [0, targetClassIndex], [1, 1]);

    // Compute gradients
    const grads = tf.grad((x) => {
      const preds = model.apply(x) as tf.Tensor;
      return tf.slice(preds, [0, targetClassIndex], [1, 1]);
    })(gradInput);

    // Get absolute gradient values as saliency
    const absGrads = tf.abs(grads);
    const saliencyData = await absGrads.data() as Float32Array;

    // Normalize
    const maxVal = Math.max(...saliencyData);
    const minVal = Math.min(...saliencyData);

    // Cleanup
    inputTensor.dispose();
    gradInput.dispose();
    predictions.dispose();
    targetLogit.dispose();
    grads.dispose();
    absGrads.dispose();

    return {
      saliencyMap: saliencyData,
      width: featureDim,
      height: 1,
      maxActivation: maxVal,
      minActivation: minVal,
    };
  } catch (error) {
    console.error('Saliency computation failed:', error);
    return null;
  }
}

/**
 * Compute saliency map for image-based models
 * Reshapes saliency to match image dimensions
 */
export async function computeImageSaliency(
  model: tf.LayersModel | tf.Sequential,
  inputImage: Float32Array,
  targetClassIndex: number,
  imageWidth: number = 224,
  imageHeight: number = 224
): Promise<SaliencyResult | null> {
  const result = await computeSaliencyMap(model, inputImage, targetClassIndex);
  if (!result) return null;

  // Reshape 1D saliency to 2D image shape
  const saliency2D = new Float32Array(imageWidth * imageHeight);
  
  // Simple reshaping - assumes flattened image was channel-last
  const pixelsPerChannel = imageWidth * imageHeight;
  
  // Average across RGB channels if present
  for (let i = 0; i < pixelsPerChannel; i++) {
    let sum = 0;
    let count = 0;
    for (let c = 0; c < 3; c++) {
      const idx = i + c * pixelsPerChannel;
      if (idx < result.saliencyMap.length) {
        sum += result.saliencyMap[idx];
        count++;
      }
    }
    saliency2D[i] = count > 0 ? sum / count : 0;
  }

  // Normalize 2D saliency
  const maxVal = Math.max(...saliency2D);
  const minVal = Math.min(...saliency2D);

  return {
    saliencyMap: saliency2D,
    width: imageWidth,
    height: imageHeight,
    maxActivation: maxVal,
    minActivation: minVal,
  };
}

/**
 * Generate a heatmap visualization from saliency data
 */
export function generateHeatmapCanvas(
  saliencyResult: SaliencyResult,
  canvas: HTMLCanvasElement,
  overlayOriginal?: ImageData
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { width, height, saliencyMap, maxActivation, minActivation } = saliencyResult;
  
  canvas.width = width;
  canvas.height = height;

  const imageData = ctx.createImageData(width, height);
  const data = imageData.data;

  const range = maxActivation - minActivation || 1;

  for (let i = 0; i < saliencyMap.length; i++) {
    // Normalize to 0-1
    const normalized = (saliencyMap[i] - minActivation) / range;
    
    // Apply jet colormap
    const [r, g, b] = jetColormap(normalized);
    
    const pixelIndex = i * 4;
    data[pixelIndex] = r;     // R
    data[pixelIndex + 1] = g; // G
    data[pixelIndex + 2] = b; // B
    data[pixelIndex + 3] = 200; // Alpha
  }

  ctx.putImageData(imageData, 0, 0);

  // Blend with original if provided
  if (overlayOriginal) {
    ctx.globalCompositeOperation = 'overlay';
    ctx.putImageData(overlayOriginal, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
}

/**
 * Jet colormap for visualization
 * Maps 0-1 values to RGB colors (blue -> cyan -> yellow -> red)
 */
function jetColormap(value: number): [number, number, number] {
  // Clamp to 0-1
  const v = Math.max(0, Math.min(1, value));
  
  let r: number, g: number, b: number;
  
  if (v < 0.125) {
    // Dark blue to blue
    r = 0; g = 0; b = Math.floor(128 + 127 * (v / 0.125));
  } else if (v < 0.375) {
    // Blue to cyan
    r = 0; 
    g = Math.floor(255 * ((v - 0.125) / 0.25));
    b = 255;
  } else if (v < 0.625) {
    // Cyan to yellow
    r = Math.floor(255 * ((v - 0.375) / 0.25));
    g = 255;
    b = Math.floor(255 - 255 * ((v - 0.375) / 0.25));
  } else if (v < 0.875) {
    // Yellow to red
    r = 255;
    g = Math.floor(255 - 255 * ((v - 0.625) / 0.25));
    b = 0;
  } else {
    // Red to dark red
    r = Math.floor(255 - 127 * ((v - 0.875) / 0.125));
    g = 0;
    b = 0;
  }
  
  return [r, g, b];
}

/**
 * Get feature importance scores for interpretable layers
 */
export async function computeFeatureImportance(
  model: tf.LayersModel | tf.Sequential,
  inputFeatures: Float32Array
): Promise<Array<{ featureIndex: number; importance: number }>> {
  try {
    const featureDim = inputFeatures.length;
    const importances: number[] = [];

    // Compute saliency for each feature
    for (let i = 0; i < featureDim; i++) {
      const modifiedInput = new Float32Array(inputFeatures);
      modifiedInput[i] = 0; // Zero out this feature

      const originalTensor = tf.tensor2d([Array.from(inputFeatures)], [1, featureDim]);
      const modifiedTensor = tf.tensor2d([Array.from(modifiedInput)], [1, featureDim]);

      const originalPred = model.predict(originalTensor) as tf.Tensor;
      const modifiedPred = model.predict(modifiedTensor) as tf.Tensor;

      const originalData = await originalPred.data();
      const modifiedData = await modifiedPred.data();

      // Measure change in predictions
      let maxDiff = 0;
      for (let j = 0; j < originalData.length; j++) {
        maxDiff = Math.max(maxDiff, Math.abs(originalData[j] - modifiedData[j]));
      }

      importances.push(maxDiff);

      originalTensor.dispose();
      modifiedTensor.dispose();
      originalPred.dispose();
      modifiedPred.dispose();
    }

    // Normalize importances
    const maxImportance = Math.max(...importances) || 1;
    
    return importances.map((imp, idx) => ({
      featureIndex: idx,
      importance: imp / maxImportance,
    })).sort((a, b) => b.importance - a.importance);
  } catch (error) {
    console.error('Feature importance computation failed:', error);
    return [];
  }
}

/**
 * Explain prediction in human-readable format
 */
export function explainPrediction(
  predictions: Record<string, number>,
  classNames: string[],
  topK: number = 3
): {
  topPredictions: Array<{ class: string; confidence: number; explanation: string }>;
  summary: string;
} {
  const sorted = Object.entries(predictions)
    .sort(([, a], [, b]) => b - a)
    .slice(0, topK);

  const topPredictions = sorted.map(([cls, conf], index) => {
    let explanation = '';
    if (index === 0) {
      if (conf > 0.9) explanation = 'Very high confidence prediction';
      else if (conf > 0.7) explanation = 'High confidence prediction';
      else if (conf > 0.5) explanation = 'Moderate confidence - consider collecting more training data';
      else explanation = 'Low confidence - model is uncertain';
    } else {
      const diff = sorted[0][1] - conf;
      if (diff < 0.1) explanation = 'Close contender - nearly tied with top prediction';
      else if (diff < 0.3) explanation = 'Possible alternative';
      else explanation = 'Unlikely';
    }

    return {
      class: cls,
      confidence: conf,
      explanation,
    };
  });

  const summary = topPredictions.length > 0
    ? `The model predicts "${topPredictions[0].class}" with ${(topPredictions[0].confidence * 100).toFixed(1)}% confidence.`
    : 'No prediction available.';

  return { topPredictions, summary };
}

/**
 * Attention weight visualization for transformer/attention-based models
 * Extracts attention weights from multi-head attention layers
 */
export interface AttentionResult {
  layerName: string;
  headIndex: number;
  attentionWeights: Float32Array;
  numTokens: number;
}

/**
 * Extract attention weights from attention-based models
 * Works with custom attention layers in TensorFlow.js
 */
export async function extractAttentionWeights(
  model: tf.LayersModel | tf.Sequential,
  inputFeatures: Float32Array
): Promise<AttentionResult[] | null> {
  // Check for attention layers
  const attentionLayers = model.layers.filter(l => {
    const className = l.getClassName().toLowerCase();
    return className.includes('attention') || 
           className.includes('multihead') ||
           className.includes('selfattention');
  });

  if (attentionLayers.length === 0) {
    return null;
  }

  const results: AttentionResult[] = [];

  try {
    // Create input tensor
    const inputShape = model.inputs[0].shape;
    const inputTensor = tf.tensor2d([Array.from(inputFeatures)], 
      [1, inputShape[1] || inputFeatures.length]);

    // For each attention layer, extract weights
    for (const layer of attentionLayers) {
      // Create a sub-model that outputs this layer's activations
      const layerModel = tf.model({
        inputs: model.inputs,
        outputs: layer.output
      });

      // Get layer output (should include attention weights if layer is configured properly)
      const layerOutput = layerModel.predict(inputTensor) as tf.Tensor;
      
      // Attention weights are typically [batch, heads, query_seq, key_seq]
      const outputShape = layerOutput.shape;
      
      // Check if output has attention shape (4D with heads dimension)
      if (outputShape.length === 4 && outputShape[1] !== undefined) {
        const numHeads = outputShape[1];
        const numTokens = outputShape[2] || 1;
        
        const data = await layerOutput.data() as Float32Array;
        
        // Extract per-head attention weights
        for (let h = 0; h < numHeads; h++) {
          const headStart = h * numTokens * numTokens;
          const headWeights = data.slice(headStart, headStart + numTokens * numTokens);
          
          results.push({
            layerName: layer.name,
            headIndex: h,
            attentionWeights: headWeights,
            numTokens
          });
        }
      }

      layerOutput.dispose();
      layerModel.dispose();
    }

    inputTensor.dispose();
    
    return results.length > 0 ? results : null;
  } catch (error) {
    console.error('Attention extraction failed:', error);
    return null;
  }
}

/**
 * Generate attention heatmap visualization
 */
export function generateAttentionHeatmap(
  attentionResult: AttentionResult,
  canvas: HTMLCanvasElement,
  tokenLabels?: string[]
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { attentionWeights, numTokens } = attentionResult;
  const cellSize = Math.min(30, Math.floor(300 / numTokens));
  
  canvas.width = cellSize * numTokens;
  canvas.height = cellSize * numTokens;

  // Draw heatmap cells
  for (let i = 0; i < numTokens; i++) {
    for (let j = 0; j < numTokens; j++) {
      const weight = attentionWeights[i * numTokens + j];
      const intensity = Math.max(0, Math.min(1, weight));
      
      // Blue (low) to red (high) gradient
      const r = Math.floor(intensity * 255);
      const b = Math.floor((1 - intensity) * 255);
      
      ctx.fillStyle = `rgb(${r}, 50, ${b})`;
      ctx.fillRect(j * cellSize, i * cellSize, cellSize, cellSize);
    }
  }

  // Draw grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= numTokens; i++) {
    ctx.beginPath();
    ctx.moveTo(i * cellSize, 0);
    ctx.lineTo(i * cellSize, numTokens * cellSize);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(0, i * cellSize);
    ctx.lineTo(numTokens * cellSize, i * cellSize);
    ctx.stroke();
  }
}
