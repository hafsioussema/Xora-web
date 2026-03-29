'use client';

import { useState, useRef } from 'react';
import { Upload, X, AlertCircle, CheckCircle } from 'lucide-react';
import styles from './screenshots.module.css';

interface ScreenshotUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAnalyze: (file: File, notes: string) => Promise<void>;
  isAnalyzing: boolean;
}

export function ScreenshotUploadModal({
  isOpen,
  onClose,
  onAnalyze,
  isAnalyzing,
}: ScreenshotUploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [preview, setPreview] = useState<string>('');
  const [qualityWarning, setQualityWarning] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(e.type === 'dragenter' || e.type === 'dragover');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = e.dataTransfer.files;
    if (files && files[0]) {
      handleFile(files[0]);
    }
  };

  const handleFile = async (selectedFile: File) => {
    // Validate file type
    const validTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!validTypes.includes(selectedFile.type)) {
      setQualityWarning('Only PNG, JPG, and WebP images are supported');
      return;
    }

    // Validate file size (50MB)
    if (selectedFile.size > 50 * 1024 * 1024) {
      setQualityWarning('File too large. Maximum size: 50MB');
      return;
    }

    // Warning for smaller files
    const sizeInMB = selectedFile.size / (1024 * 1024);
    if (sizeInMB < 0.5) {
      setQualityWarning('⚠️ Image resolution is low - accuracy may be affected');
    } else if (sizeInMB < 0.2) {
      setQualityWarning('❌ Image resolution is too low - AI may struggle to analyze');
    } else {
      setQualityWarning('');
    }

    setFile(selectedFile);

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreview(e.target?.result as string);
    };
    reader.readAsDataURL(selectedFile);
  };

  const handleAnalyze = async () => {
    if (!file) return;
    try {
      await onAnalyze(file, notes);
    } catch (error) {
      console.error('Analysis failed:', error);
    }
  };

  const handleClose = () => {
    setFile(null);
    setNotes('');
    setPreview('');
    setQualityWarning('');
    onClose();
  };

  return (
    <div className={styles.modalBackdrop} onClick={handleClose}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2>Upload Workflow Screenshot</h2>
          <button className={styles.closeBtn} onClick={handleClose}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.modalBody}>
          {!file ? (
            <div
              className={`${styles.dropZone} ${dragActive ? styles.dragActive : ''}`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <Upload size={48} className={styles.uploadIcon} />
              <h3>Drag and drop your screenshot here</h3>
              <p>or click to browse</p>
              <p className={styles.supportedFormats}>PNG, JPG, WebP (max 50MB)</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => e.target.files && handleFile(e.target.files[0])}
                className={styles.fileInput}
              />
              <button
                className={styles.browseBtn}
                onClick={() => fileInputRef.current?.click()}
              >
                Browse Files
              </button>
            </div>
          ) : (
            <div className={styles.previewContainer}>
              <div className={styles.preview}>
                <img src={preview} alt="Screenshot preview" />
              </div>

              {qualityWarning && (
                <div className={`${styles.warning} ${qualityWarning.includes('❌') ? styles.error : ''}`}>
                  <AlertCircle size={16} />
                  <span>{qualityWarning}</span>
                </div>
              )}

              <div className={styles.notesContainer}>
                <label>Additional Notes (optional)</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe the workflow or specific elements... (e.g., 'This is a CRM data sync workflow')"
                  rows={3}
                  disabled={isAnalyzing}
                />
              </div>

              <div className={styles.fileInfo}>
                <p>
                  <strong>File:</strong> {file.name}
                </p>
                <p>
                  <strong>Size:</strong> {(file.size / (1024 * 1024)).toFixed(2)}MB
                </p>
              </div>

              <div className={styles.actions}>
                <button
                  className={styles.changeBtn}
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isAnalyzing}
                >
                  Change File
                </button>
                <button
                  className={styles.analyzeBtn}
                  onClick={handleAnalyze}
                  disabled={isAnalyzing}
                >
                  {isAnalyzing ? '🔄 Analyzing...' : '✨ Analyze'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
