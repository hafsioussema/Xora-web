import * as tf from '@tensorflow/tfjs';

// Setup message listener
self.addEventListener('message', async (e) => {
    const { type, payload } = e.data;

    if (type === 'TRAIN') {
        try {
            const { features, labels, numClasses, featureDim, hyperParams } = payload;
            
            // Set backend to WASM or CPU since WebGL is often not available/stable in Web Workers without OffscreenCanvas
            // We use standard webgl if possible, but fallback is fine for training small simple transfer models
            await tf.setBackend('cpu').catch(() => {});
            await tf.ready();

            // features is a flat array: numSamples * featureDim values
            const numSamples = features.length / featureDim;

            // Create tensors
            const xs = tf.tensor2d(features, [numSamples, featureDim]);
            const ys = tf.oneHot(tf.tensor1d(labels, 'int32'), numClasses);

            // Build model
            const model = tf.sequential();
            model.add(tf.layers.dense({ inputShape: [featureDim], units: 128, activation: 'relu' }));
            model.add(tf.layers.dropout({ rate: 0.3 }));
            model.add(tf.layers.dense({ units: 64, activation: 'relu' }));
            model.add(tf.layers.dense({ units: numClasses, activation: 'softmax' }));

            model.compile({
                optimizer: tf.train.adam(hyperParams.learningRate),
                loss: 'categoricalCrossentropy',
                metrics: ['accuracy'],
            });

            // Handle Stop Request
            let stopped = false;
            const stopListener = (event: MessageEvent) => {
                if (event.data.type === 'STOP_TRAINING') {
                    stopped = true;
                    model.stopTraining = true;
                }
            };
            self.addEventListener('message', stopListener);

            // Train model
            await model.fit(xs, ys, {
                epochs: hyperParams.epochs,
                batchSize: Math.min(hyperParams.batchSize, numSamples),
                shuffle: true,
                callbacks: {
                    onEpochEnd: async (epoch, logs) => {
                        self.postMessage({
                            type: 'EPOCH_END',
                            payload: {
                                epoch: epoch + 1,
                                loss: logs?.loss || 0,
                                accuracy: logs?.acc || 0,
                            }
                        });

                        // Small yield to ensure messages are processed
                        await new Promise(r => setTimeout(r, 0));
                    },
                },
            });

            self.removeEventListener('message', stopListener);
            xs.dispose();
            ys.dispose();

            if (stopped) {
                self.postMessage({ type: 'TRAINING_STOPPED' });
                return;
            }

            // Export model data to send back to main thread
            let modelTopology;
            let weightSpecs;
            let weightData;

            await model.save(tf.io.withSaveHandler(async (artifacts) => {
                modelTopology = artifacts.modelTopology;
                weightSpecs = artifacts.weightSpecs;
                if (artifacts.weightData) {
                    weightData = new Uint8Array(artifacts.weightData as ArrayBuffer);
                }
                return { modelArtifactsInfo: { dateSaved: new Date(), modelTopologyType: 'JSON' } };
            }));

            // Send model artifacts to main thread
            self.postMessage({
                type: 'TRAINING_COMPLETE',
                payload: {
                    modelTopology,
                    weightSpecs,
                    weightData
                }
            });

        } catch (error: any) {
            self.postMessage({
                type: 'TRAINING_ERROR',
                payload: error.message || 'Unknown error during training'
            });
        }
    }
});
