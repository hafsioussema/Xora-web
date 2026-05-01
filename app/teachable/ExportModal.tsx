'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { X, Download, FileJson, Box, Smartphone, Apple, Brain } from 'lucide-react';
import * as tf from '@tensorflow/tfjs';
import styles from './teachable.module.css';
import {
  exportSavedModel,
  exportONNX,
  exportTFLite,
  exportCoreML,
  exportKNNModel,
  downloadBlob
} from './utils/modelExport';
import type { HyperParams, ClassLabel } from './types';

type ExportFormat = 'savedmodel' | 'onnx' | 'tflite' | 'coreml' | 'knn' | 'json';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  model: tf.LayersModel | tf.Sequential | null;
  knnDataset: Record<string, number[][]> | null;
  trainingMode: 'quick' | 'advanced';
  modelName: string;
  modality: string;
  classLabels: ClassLabel[];
  hyperparameters: HyperParams;
  featureShape?: number[];
}

const exportOptions: Array<{
  id: ExportFormat;
  label: string;
  description: string;
  icon: React.ReactNode;
  compatibleWith: ('quick' | 'advanced')[];
}> = [
  {
    id: 'savedmodel',
    label: 'TensorFlow SavedModel',
    description: 'Standard TensorFlow format for Python deployment',
    icon: <Brain size={20} />,
    compatibleWith: ['advanced']
  },
  {
    id: 'onnx',
    label: 'ONNX',
    description: 'Open standard for cross-platform deployment',
    icon: <Box size={20} />,
    compatibleWith: ['advanced']
  },
  {
    id: 'tflite',
    label: 'TensorFlow Lite',
    description: 'Optimized for mobile and edge devices',
    icon: <Smartphone size={20} />,
    compatibleWith: ['advanced']
  },
  {
    id: 'coreml',
    label: 'Core ML',
    description: 'Apple ecosystem format for iOS/macOS',
    icon: <Apple size={20} />,
    compatibleWith: ['advanced']
  },
  {
    id: 'knn',
    label: 'KNN Dataset',
    description: 'Quick training model data with samples',
    icon: <FileJson size={20} />,
    compatibleWith: ['quick']
  },
  {
    id: 'json',
    label: 'JSON (Legacy)',
    description: 'Original Xora format',
    icon: <FileJson size={20} />,
    compatibleWith: ['quick', 'advanced']
  }
];

export default function ExportModal({
  isOpen,
  onClose,
  model,
  knnDataset,
  trainingMode,
  modelName,
  modality,
  classLabels,
  hyperparameters,
  featureShape = [1024]
}: ExportModalProps) {
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('savedmodel');
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string>('');

  const handleExport = async () => {
    setIsExporting(true);
    setExportStatus('Preparing export...');

    try {
      let blob: Blob;
      let filename: string;
      const timestamp = new Date().toISOString().split('T')[0];
      const safeName = modelName.replace(/[^a-z0-9]/gi, '_').toLowerCase();

      switch (selectedFormat) {
        case 'savedmodel':
          if (!model) throw new Error('No trained model available');
          blob = await exportSavedModel(model, { modelName, modality, classLabels, hyperparameters });
          filename = `${safeName}_savedmodel_${timestamp}.json`;
          break;

        case 'onnx':
          if (!model) throw new Error('No trained model available');
          blob = await exportONNX(model, { modelName, modality, classLabels, hyperparameters });
          filename = `${safeName}_onnx_${timestamp}.json`;
          break;

        case 'tflite':
          if (!model) throw new Error('No trained model available');
          blob = await exportTFLite(model, { modelName, modality, classLabels, hyperparameters });
          filename = `${safeName}_tflite_${timestamp}.json`;
          break;

        case 'coreml':
          if (!model) throw new Error('No trained model available');
          blob = await exportCoreML(model, { modelName, modality, classLabels, hyperparameters });
          filename = `${safeName}_coreml_${timestamp}.json`;
          break;

        case 'knn':
          if (!knnDataset) throw new Error('No KNN dataset available');
          blob = exportKNNModel(knnDataset, featureShape, classLabels, modality);
          filename = `${safeName}_knn_${timestamp}.json`;
          break;

        case 'json':
        default:
          // Legacy JSON export
          if (trainingMode === 'quick' && knnDataset) {
            blob = exportKNNModel(knnDataset, featureShape, classLabels, modality);
          } else if (model) {
            const artifacts: any = await model.save(tf.io.withSaveHandler(async (a) => {
              return { modelArtifactsInfo: { dateSaved: new Date(), modelTopologyType: 'JSON' } };
            }));
            blob = new Blob([JSON.stringify({
              modelType: 'transfer-learning',
              modality,
              modelTopology: artifacts.modelTopology,
              weightSpecs: artifacts.weightSpecs,
              classLabels,
              hyperparameters,
              exportedAt: new Date().toISOString()
            }, null, 2)], { type: 'application/json' });
          } else {
            throw new Error('No model available to export');
          }
          filename = `${safeName}_model_${timestamp}.json`;
          break;
      }

      downloadBlob(blob, filename);
      setExportStatus('Export complete!');
      setTimeout(() => onClose(), 1000);
    } catch (error: any) {
      setExportStatus(`Error: ${error.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  if (!isOpen) return null;

  const compatibleOptions = exportOptions.filter(opt => 
    opt.compatibleWith.includes(trainingMode)
  );

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <motion.div
        className={styles.exportModal}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        onClick={e => e.stopPropagation()}
      >
        <div className={styles.modalHeader}>
          <h3>Export Model</h3>
          <button className={styles.closeBtn} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.exportOptions}>
          <p className={styles.exportSubtitle}>
            Choose a format for deploying your model:
          </p>
          
          {compatibleOptions.map(option => (
            <div
              key={option.id}
              className={`${styles.exportOption} ${selectedFormat === option.id ? styles.selected : ''}`}
              onClick={() => setSelectedFormat(option.id)}
            >
              <div className={styles.exportIcon}>{option.icon}</div>
              <div className={styles.exportInfo}>
                <span className={styles.exportLabel}>{option.label}</span>
                <span className={styles.exportDescription}>{option.description}</span>
              </div>
              <div className={styles.exportRadio}>
                {selectedFormat === option.id && <div className={styles.exportRadioInner} />}
              </div>
            </div>
          ))}
        </div>

        {exportStatus && (
          <div className={`${styles.exportStatus} ${exportStatus.includes('Error') ? styles.error : ''}`}>
            {exportStatus}
          </div>
        )}

        <div className={styles.modalFooter}>
          <button className={styles.cancelBtn} onClick={onClose}>
            Cancel
          </button>
          <button
            className={styles.exportBtn}
            onClick={handleExport}
            disabled={isExporting}
          >
            {isExporting ? (
              <>
                <span className={styles.spinner} /> Exporting...
              </>
            ) : (
              <>
                <Download size={16} /> Export
              </>
            )}
          </button>
        </div>

        <div className={styles.exportNote}>
          <p>Note: Some formats require additional conversion tools. See the exported file for instructions.</p>
        </div>
      </motion.div>
    </div>
  );
}
