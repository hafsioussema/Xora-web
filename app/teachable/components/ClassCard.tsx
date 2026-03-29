'use client';

import { memo } from 'react';
import { motion } from 'framer-motion';
import { Camera, Upload, Trash2, X, Mic } from 'lucide-react';
import type { ClassCardProps } from '../types';
import styles from '../teachable.module.css';

/**
 * ClassCard Component
 * Displays a single class with its samples and actions
 */
export const ClassCard = memo(function ClassCard({
  classData,
  index,
  modality,
  isReady,
  recordingClass,
  onUpdateName,
  onDelete,
  onRemoveSample,
  onStartRecording,
  onStopRecording,
  onOpenUpload,
  onAddRawSample,
  onCapturePose,
}: ClassCardProps) {
  const isRecording = recordingClass === classData.id;

  return (
    <motion.div
      className={styles.classBlock}
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
    >
      {/* Header */}
      <div className={styles.classHeader}>
        <div className={styles.classTitle}>
          <input
            value={classData.name}
            onChange={(e) => onUpdateName(classData.id, e.target.value)}
            placeholder={`Class ${index + 1}`}
            aria-label={`Class ${index + 1} name`}
          />
        </div>

        <div className={styles.classActions}>
          {modality === 'image' && (
            <>
              <button
                className={`${styles.captureBtn} ${isRecording ? styles.captureBtnActive : ''}`}
                onMouseDown={() => onStartRecording(classData.id)}
                onMouseUp={onStopRecording}
                onMouseLeave={onStopRecording}
                onTouchStart={(e) => { e.preventDefault(); onStartRecording(classData.id); }}
                onTouchEnd={(e) => { e.preventDefault(); onStopRecording(); }}
                disabled={!isReady}
                aria-label={isRecording ? 'Recording samples' : 'Hold to record samples'}
              >
                <Camera size={16} />
                {isRecording ? 'Recording...' : 'Hold to Record'}
              </button>

              <button
                className={styles.uploadBtnLabel}
                title="Upload Images"
                disabled={!isReady}
                onClick={() => onOpenUpload(classData.id)}
                aria-label="Upload images"
              >
                <Upload size={16} />
              </button>
            </>
          )}

          {modality === 'audio' && (
            <AudioCollectorInline
              classId={classData.id}
              isReady={isReady}
              onSample={onAddRawSample}
            />
          )}

          {modality === 'pose' && (
            <button
              className={styles.captureBtn}
              onClick={() => onCapturePose(classData.id)}
              disabled={!isReady}
              aria-label="Capture pose"
            >
              <Camera size={16} /> Capture Pose
            </button>
          )}

          <button
            className={styles.deleteClassBtn}
            onClick={() => onDelete(classData.id)}
            title="Delete Class"
            aria-label={`Delete ${classData.name}`}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Sample Count */}
      <div className={styles.sampleCount}>
        {classData.count} {modality} {classData.count === 1 ? 'sample' : 'samples'} collected
      </div>

      {/* Sample Grid */}
      {classData.samples.length > 0 && (
        <div className={styles.sampleGrid}>
          {classData.samples.map((src, idx) => (
            <div key={idx} className={styles.sampleWrapper}>
              <img
                src={src}
                className={styles.sampleImage}
                alt={`Sample ${idx + 1}`}
                loading="lazy"
              />
              <button
                className={styles.deleteSampleBtn}
                onClick={() => onRemoveSample(classData.id, idx)}
                title="Remove Sample"
                aria-label={`Remove sample ${idx + 1}`}
              >
                <X size={12} strokeWidth={3} />
              </button>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
});

// Add missing styles
const additionalStyles = `
.sampleCount {
  font-size: 0.85rem;
  color: #94a3b8;
  margin-bottom: 1rem;
}
`;

/**
 * Inline Audio Collector Component
 */
function AudioCollectorInline({
  classId,
  isReady,
  onSample,
}: {
  classId: string;
  isReady: boolean;
  onSample: (classId: string, features: Float32Array, thumbnail: string) => void;
}) {
  return (
    <button
      className={styles.captureBtn}
      disabled={!isReady}
      aria-label="Start microphone recording"
    >
      <Mic size={16} /> Record Audio
    </button>
  );
}
