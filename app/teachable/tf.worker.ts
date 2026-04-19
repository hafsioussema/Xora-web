import * as tf from '@tensorflow/tfjs';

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
    augmented.push({ features: Array.from(features, (f) => f * scaleFactor), labels: [label] });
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
    const { type, payload } = e.data;
    if (type === 'TRAIN') {
        try {
            const { features, labels, numClasses, featureDim, hyperParams } = payload;
            await tf.setBackend('cpu').catch(() => {});
            await tf.ready();

            // Augmentation for audio (256D)
            let augFeatures: number[] = [], augLabels: number[] = [];
            if (featureDim >= 128) {
                const numSamples = features.length / featureDim;
                for (let i = 0; i < numSamples; i++) {
                    const sample = new Float32Array(featureDim);
                    for (let j = 0; j < featureDim; j++) sample[j] = features[i * featureDim + j];
                    const a = augmentFeatures(sample, labels[i]);
                    a.forEach(x => { augFeatures.push(...x.features); augLabels.push(...x.labels); });
                }
            } else { augFeatures = features; augLabels = labels; }

            // Split
            const { trainFeatures, trainLabels, valFeatures, valLabels } = splitData(augFeatures, augLabels, augLabels.length, featureDim);
            const xs = tf.tensor2d(trainFeatures, [trainLabels.length, featureDim]);
            const ys = tf.oneHot(tf.tensor1d(trainLabels, 'int32'), numClasses);
            const valXs = valLabels.length > 0 ? tf.tensor2d(valFeatures, [valLabels.length, featureDim]) : null;
            const valYs = valLabels.length > 0 ? tf.oneHot(tf.tensor1d(valLabels, 'int32'), numClasses) : null;

            // Model
            const model = tf.sequential();
            if (featureDim >= 128) {
                model.add(tf.layers.reshape({ inputShape: [featureDim], targetShape: [featureDim, 1] }));
                model.add(tf.layers.conv1d({ filters: 32, kernelSize: 5, activation: 'relu', padding: 'same', kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }) }));
                model.add(tf.layers.batchNormalization());
                model.add(tf.layers.maxPooling1d({ poolSize: 2 }));
                model.add(tf.layers.conv1d({ filters: 64, kernelSize: 3, activation: 'relu', padding: 'same', kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }) }));
                model.add(tf.layers.batchNormalization());
                model.add(tf.layers.maxPooling1d({ poolSize: 2 }));
                model.add(tf.layers.flatten());
                model.add(tf.layers.dense({ units: 256, activation: 'relu', kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }) }));
                model.add(tf.layers.batchNormalization());
                model.add(tf.layers.dropout({ rate: 0.4 }));
                model.add(tf.layers.dense({ units: 128, activation: 'relu', kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }) }));
                model.add(tf.layers.dropout({ rate: 0.3 }));
                model.add(tf.layers.dense({ units: 64, activation: 'relu', kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }) }));
                model.add(tf.layers.dropout({ rate: 0.2 }));
            } else {
                model.add(tf.layers.dense({ inputShape: [featureDim], units: Math.max(128, featureDim * 2), activation: 'relu', kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }) }));
                model.add(tf.layers.batchNormalization());
                model.add(tf.layers.dropout({ rate: 0.25 }));
                model.add(tf.layers.dense({ units: 128, activation: 'relu', kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }) }));
                model.add(tf.layers.batchNormalization());
                model.add(tf.layers.dropout({ rate: 0.25 }));
                model.add(tf.layers.dense({ units: 64, activation: 'relu', kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }) }));
                model.add(tf.layers.dropout({ rate: 0.2 }));
            }
            model.add(tf.layers.dense({ units: numClasses, activation: 'softmax' }));

            model.compile({ optimizer: tf.train.adam(featureDim >= 128 ? hyperParams.learningRate * 0.6 : hyperParams.learningRate), loss: 'categoricalCrossentropy', metrics: ['accuracy'] });

            // Early stopping
            let bestValLoss = Infinity, epochsNoImprove = 0;
            let stopped = false;
            const stopListener = (event: MessageEvent) => { if (event.data.type === 'STOP_TRAINING') { stopped = true; model.stopTraining = true; } };
            self.addEventListener('message', stopListener);

            const history = await model.fit(xs, ys, {
                epochs: hyperParams.epochs,
                batchSize: Math.min(hyperParams.batchSize, trainLabels.length),
                shuffle: true,
                validationData: valXs && valYs ? [valXs, valYs] : undefined,
                callbacks: {
                    onEpochEnd: async (epoch, logs) => {
                        if (logs?.val_loss !== undefined) {
                            if (logs.val_loss < bestValLoss - 0.001) { bestValLoss = logs.val_loss; epochsNoImprove = 0; }
                            else { epochsNoImprove++; if (epochsNoImprove >= 5) model.stopTraining = true; }
                        }
                        self.postMessage({ type: 'EPOCH_END', payload: { epoch: epoch + 1, loss: logs?.loss || 0, accuracy: logs?.acc || 0, valLoss: logs?.val_loss || null, valAccuracy: logs?.val_acc || null, earlyStopped: epochsNoImprove >= 5 && !stopped } });
                        await new Promise(r => setTimeout(r, 0));
                    },
                },
            });

            self.removeEventListener('message', stopListener);
            xs.dispose(); ys.dispose(); if (valXs) valXs.dispose(); if (valYs) valYs.dispose();
            if (stopped) { self.postMessage({ type: 'TRAINING_STOPPED' }); return; }

            let modelTopology, weightSpecs, weightData;
            await model.save(tf.io.withSaveHandler(async (artifacts) => {
                modelTopology = artifacts.modelTopology;
                weightSpecs = artifacts.weightSpecs;
                if (artifacts.weightData) weightData = new Uint8Array(artifacts.weightData as ArrayBuffer);
                return { modelArtifactsInfo: { dateSaved: new Date(), modelTopologyType: 'JSON' } };
            }));

            self.postMessage({ type: 'TRAINING_COMPLETE', payload: { modelTopology, weightSpecs, weightData, finalLoss: history.history.loss[history.history.loss.length - 1], finalAccuracy: history.history.acc[history.history.acc.length - 1], finalValLoss: history.history.val_loss?.[history.history.val_loss.length - 1] || null, finalValAccuracy: history.history.val_acc?.[history.history.val_acc.length - 1] || null } });
        } catch (error: any) {
            self.postMessage({ type: 'TRAINING_ERROR', payload: error.message || 'Unknown error' });
        }
    }
});
