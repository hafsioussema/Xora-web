import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-cpu';

// ═══════════════════════════════════════════════════════════════════════════
// Data Augmentation Functions
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Image data augmentation using TensorFlow.js
 * Applies: rotation, horizontal flip, zoom, brightness/contrast jitter
 */
function augmentImage(
    imageData: Float32Array, 
    width: number, 
    height: number, 
    label: number,
    numAugmentations: number = 3
): { features: number[], labels: number[] }[] {
    const augmented: { features: number[], labels: number[] }[] = [];
    const original = { features: Array.from(imageData), labels: [label] };
    augmented.push(original);

    // Convert to tensor for augmentation
    const imgTensor = tf.tensor3d(imageData, [height, width, 3]);

    for (let i = 0; i < numAugmentations; i++) {
        // Add batch dimension for image ops
        let augTensor = imgTensor.expandDims(0) as tf.Tensor4D;

        // Random rotation (-15 to +15 degrees)
        const rotation = (Math.random() - 0.5) * 30 * (Math.PI / 180);
        if (Math.abs(rotation) > 0.01) {
            augTensor = tf.image.rotateWithOffset(augTensor, rotation, 0, 0.5);
        }

        // Random horizontal flip (50% chance)
        if (Math.random() > 0.5) {
            augTensor = tf.image.flipLeftRight(augTensor);
        }

        // Random zoom (0.9x to 1.1x scale) via crop and resize
        const zoomFactor = 0.9 + Math.random() * 0.2;
        const cropSize = [Math.floor(height * zoomFactor), Math.floor(width * zoomFactor)];
        const startY = Math.floor((height - cropSize[0]) * Math.random());
        const startX = Math.floor((width - cropSize[1]) * Math.random());
        augTensor = tf.image.cropAndResize(
            augTensor,
            [[startY / height, startX / width, (startY + cropSize[0]) / height, (startX + cropSize[1]) / width]],
            [0],
            [height, width]
        );

        // Remove batch dimension for pixel ops
        let augTensor3D = augTensor.squeeze([0]) as tf.Tensor3D;

        // Random brightness jitter (-20% to +20%)
        const brightnessDelta = (Math.random() - 0.5) * 0.4;
        augTensor3D = tf.add(augTensor3D, brightnessDelta);

        // Random contrast jitter (0.8x to 1.2x)
        const contrastFactor = 0.8 + Math.random() * 0.4;
        const mean = tf.mean(augTensor3D);
        augTensor3D = tf.add(tf.mul(tf.sub(augTensor3D, mean), contrastFactor), mean);

        // Clip to valid range
        augTensor3D = tf.clipByValue(augTensor3D, 0, 1);

        // Convert back to array
        const augData = Array.from(augTensor3D.dataSync());
        augmented.push({ features: augData, labels: [label] });
        
        augTensor.dispose();
        augTensor3D.dispose();
    }

    imgTensor.dispose();
    return augmented;
}

// Data augmentation for audio features
function augmentFeatures(features: Float32Array, label: number): { features: number[], labels: number[] }[] {
    const augmented: { features: number[], labels: number[] }[] = [{ features: Array.from(features), labels: [label] }];
    // Add random noise (±5%)
    const noiseAug = new Float32Array(features.length);
    for (let j = 0; j < features.length; j++) {
        noiseAug[j] = features[j] * (1 + (Math.random() - 0.5) * 0.1);
    }
    augmented.push({ features: Array.from(noiseAug), labels: [label] });
    // Random scaling (±10%)
    const scaleFactor = 0.9 + Math.random() * 0.2;
    augmented.push({ features: Array.from(features).map(f => f * scaleFactor), labels: [label] });
    return augmented;
}

// Train/validation split
function splitData(features: number[], labels: number[], numSamples: number, featureDim: number, valRatio: number = 0.15) {
    const indices = Array.from({ length: numSamples }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const valSize = Math.floor(numSamples * valRatio);
    const trainIndices = indices.slice(0, numSamples - valSize);
    const valIndices = indices.slice(numSamples - valSize);
    const trainFeatures: number[] = [], trainLabels: number[] = [];
    const valFeatures: number[] = [], valLabels: number[] = [];
    trainIndices.forEach(idx => {
        for (let i = 0; i < featureDim; i++) trainFeatures.push(features[idx * featureDim + i]);
        trainLabels.push(labels[idx]);
    });
    valIndices.forEach(idx => {
        for (let i = 0; i < featureDim; i++) valFeatures.push(features[idx * featureDim + i]);
        valLabels.push(labels[idx]);
    });
    return { trainFeatures: new Float32Array(trainFeatures), trainLabels, valFeatures: new Float32Array(valFeatures), valLabels };
}

self.addEventListener('message', async (e) => {
    const { type, payload } = e.data || {};
    if (type === 'TRAIN') {
        try {
            if (!payload) {
                throw new Error('Missing payload in TRAIN message');
            }
            const { features, labels, numClasses, featureDim, hyperParams, modality, backend } = payload;
            const backendType = backend === 'webgl' ? 'webgl' : 'cpu';
            
            // Debug: Log TF.js state before backend setup
            console.log('[Worker] TF.js version:', tf.version_core);
            console.log('[Worker] Requested backend:', backendType);
            
            try {
                await tf.setBackend(backendType);
            } catch (backendErr) {
                console.warn('[Worker] Failed to set backend to', backendType, ', falling back to CPU:', backendErr);
                await tf.setBackend('cpu');
            }
            await tf.ready();
            console.log('[Worker] Backend ready:', tf.getBackend());

            // Use lightweight augmentation for image embeddings only when needed.
            let augFeatures: number[] = [], augLabels: number[] = [];
            if (modality === 'audio') {
                const numSamples = features.length / featureDim;
                for (let i = 0; i < numSamples; i++) {
                    const sample = new Float32Array(featureDim);
                    for (let j = 0; j < featureDim; j++) sample[j] = features[i * featureDim + j];
                    const a = augmentFeatures(sample, labels[i]);
                    a.forEach(x => { augFeatures.push(...x.features); augLabels.push(...x.labels); });
                }
            } else {
                augFeatures = features;
                augLabels = labels;
            }

            // Split
            const { trainFeatures, trainLabels, valFeatures, valLabels } = splitData(augFeatures, augLabels, augLabels.length, featureDim);
            const xs = tf.tensor2d(trainFeatures, [trainLabels.length, featureDim]);
            const ys = tf.oneHot(tf.tensor1d(trainLabels, 'int32'), numClasses);
            const valXs = valLabels.length > 0 ? tf.tensor2d(valFeatures, [valLabels.length, featureDim]) : null;
            const valYs = valLabels.length > 0 ? tf.oneHot(tf.tensor1d(valLabels, 'int32'), numClasses) : null;

            // Model
            const model = tf.sequential();
            const hidden1 = featureDim >= 512 ? 256 : Math.max(128, Math.floor(featureDim / 2));
            const hidden2 = featureDim >= 512 ? 128 : Math.max(64, Math.floor(featureDim / 4));
            model.add(tf.layers.dense({ inputShape: [featureDim], units: hidden1, activation: 'relu', kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }) }));
            model.add(tf.layers.batchNormalization());
            model.add(tf.layers.dropout({ rate: 0.25 }));
            model.add(tf.layers.dense({ units: hidden2, activation: 'relu', kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }) }));
            model.add(tf.layers.batchNormalization());
            model.add(tf.layers.dropout({ rate: 0.2 }));
            model.add(tf.layers.dense({ units: 64, activation: 'relu', kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }) }));
            model.add(tf.layers.dropout({ rate: 0.15 }));
            model.add(tf.layers.dense({ units: numClasses, activation: 'softmax' }));

            const effectiveEpochs = modality === 'image' ? Math.min(hyperParams.epochs, 20) : hyperParams.epochs;
            model.compile({ optimizer: tf.train.adam(hyperParams.learningRate), loss: 'categoricalCrossentropy', metrics: ['accuracy'] });

            // Early stopping
            let bestValLoss = Infinity, epochsNoImprove = 0;
            let stopped = false;
            const stopListener = (event: MessageEvent) => { if (event.data.type === 'STOP_TRAINING') { stopped = true; model.stopTraining = true; } };
            self.addEventListener('message', stopListener);

            // Disable validation during fit to avoid SES lockdown bug with slice kernel
            // We'll compute validation metrics manually after training
            const useValidation = valXs && valYs && valLabels.length > 0;
            
            const history = await model.fit(xs, ys, {
                epochs: effectiveEpochs,
                batchSize: Math.min(hyperParams.batchSize, trainLabels.length),
                shuffle: true,
                validationData: undefined, // Disable to avoid SES lockdown bug
                callbacks: {
                    onEpochEnd: async (epoch, logs) => {
                        // Simplified early stopping based on training loss only
                        if (logs?.loss !== undefined && epoch > 0) {
                            // Use training loss for early stopping (validation disabled)
                            if (logs.loss < bestValLoss - 0.001) { 
                                bestValLoss = logs.loss; 
                                epochsNoImprove = 0; 
                            } else { 
                                epochsNoImprove++; 
                                if (epochsNoImprove >= 7) model.stopTraining = true; 
                            }
                        }
                        // Normalize metric keys (tfjs may use 'acc' or 'accuracy')
                        const acc = (logs as any)?.accuracy ?? (logs as any)?.acc ?? 0;
                        self.postMessage({ type: 'EPOCH_END', payload: { epoch: epoch + 1, loss: logs?.loss || 0, accuracy: acc, valLoss: null, valAccuracy: null, earlyStopped: epochsNoImprove >= 7 && !stopped } });
                        await new Promise(r => setTimeout(r, 0));
                    },
                },
            });

            self.removeEventListener('message', stopListener);
            
            // Clean up training tensors
            try { xs.dispose(); } catch {}
            try { ys.dispose(); } catch {}
            
            if (stopped) { 
                try { if (valXs) valXs.dispose(); } catch {}
                try { if (valYs) valYs.dispose(); } catch {}
                self.postMessage({ type: 'TRAINING_STOPPED' }); 
                return; 
            }

            // ═══ Calculate Confusion Matrix on Validation Set ═══
            let confusionMatrix: number[][] = [];
            let perClassMetrics: Array<{ classIndex: number; precision: number; recall: number; f1: number; support: number }> = [];
            let finalValLoss: number | null = null;
            let finalValAccuracy: number | null = null;
            
            // Calculate validation metrics manually after training to avoid SES lockdown bug
            if (useValidation && valXs && valYs) {
                try {
                    // Use a synchronous scope for predictions to avoid async/await issues with tidy
                    let valPreds: tf.Tensor | null = null;
                    tf.tidy(() => {
                        valPreds = model.predict(valXs!) as tf.Tensor;
                        // Keep the tensor alive by returning it from tidy
                        return valPreds;
                    });
                    
                    if (!valPreds) {
                        throw new Error('Failed to get predictions');
                    }
                    
                    const valPredLabels = tf.argMax(valPreds, 1).dataSync();
                    const valTrueLabels = tf.argMax(valYs, 1).dataSync();
                    
                    // Initialize confusion matrix [true][pred]
                    confusionMatrix = Array(numClasses).fill(0).map(() => Array(numClasses).fill(0));
                    for (let i = 0; i < valTrueLabels.length; i++) {
                        confusionMatrix[valTrueLabels[i]][valPredLabels[i]]++;
                    }
                    
                    // Calculate per-class metrics
                    for (let c = 0; c < numClasses; c++) {
                        let tp = confusionMatrix[c][c];  // True Positives
                        let fp = 0, fn = 0;
                        for (let i = 0; i < numClasses; i++) {
                            if (i !== c) {
                                fp += confusionMatrix[i][c];  // False Positives (predicted c, actually i)
                                fn += confusionMatrix[c][i];  // False Negatives (actually c, predicted i)
                            }
                        }
                        const support = tp + fn;
                        const precision = tp / (tp + fp + 0.0001);
                        const recall = tp / (tp + fn + 0.0001);
                        const f1 = 2 * (precision * recall) / (precision + recall + 0.0001);
                        
                        perClassMetrics.push({ classIndex: c, precision, recall, f1, support });
                    }
                    
                    // Calculate validation accuracy
                    let correct = 0;
                    for (let i = 0; i < valTrueLabels.length; i++) {
                        if (valTrueLabels[i] === valPredLabels[i]) correct++;
                    }
                    finalValAccuracy = correct / valTrueLabels.length;
                    
                    // Note: Computing validation loss requires running through loss function
                    // which may trigger the SES bug, so we skip it for now
                    finalValLoss = null;
                    
                    try { (valPreds as tf.Tensor).dispose(); } catch {}
                } catch (valErr) {
                    console.warn('[Worker] Validation computation failed (SES lockdown):', valErr);
                    // Continue without validation metrics
                }
                try { valXs.dispose(); } catch {}
                try { valYs.dispose(); } catch {}
            }

            let modelTopology, weightSpecs, weightData;
            await model.save(tf.io.withSaveHandler(async (artifacts) => {
                modelTopology = artifacts.modelTopology;
                weightSpecs = artifacts.weightSpecs;
                if (artifacts.weightData) weightData = new Uint8Array(artifacts.weightData as ArrayBuffer);
                return { modelArtifactsInfo: { dateSaved: new Date(), modelTopologyType: 'JSON' } };
            }));

            // Safely extract final metrics from history (acct for different key names)
            const finalLoss = Array.isArray(history.history.loss) ? history.history.loss[history.history.loss.length - 1] : (history.history['loss'] ?? null);
            const finalAccuracy = (history.history['accuracy'] && Array.isArray(history.history['accuracy'])) ? history.history['accuracy'][history.history['accuracy'].length - 1] : ((history.history['acc'] && Array.isArray(history.history['acc'])) ? history.history['acc'][history.history['acc'].length - 1] : null);
            // finalValLoss and finalValAccuracy are set during validation computation above

            self.postMessage({ type: 'TRAINING_COMPLETE', payload: { modelTopology, weightSpecs, weightData, finalLoss, finalAccuracy, finalValLoss, finalValAccuracy, confusionMatrix, perClassMetrics } });
        } catch (error: any) {
            console.error('[Worker] Training error:', error);
            const errorDetails = {
                message: error?.message || 'Unknown error',
                stack: error?.stack || '',
                type: error?.constructor?.name || 'Error'
            };
            self.postMessage({ type: 'TRAINING_ERROR', payload: JSON.stringify(errorDetails) });
        }
    }
});
