'use client';

import { useState } from 'react';
import { X, AlertCircle, ChevronRight } from 'lucide-react';
import styles from './screenshots.module.css';

interface DetectedWorkflowStep {
  id: string;
  description: string;
  nodeType: string;
  suggestedServices?: string[];
  potentialIssues?: string[];
}

interface AnalysisPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEdit: (corrections: Record<string, string>) => void;
  onApply: () => void;
  analysis: {
    steps: DetectedWorkflowStep[];
    detectedServices: string[];
    qualityScore: number;
    ambiguities?: string[];
  } | null;
  isLoading: boolean;
  isApplying: boolean;
}

export function AnalysisPreviewModal({
  isOpen,
  onClose,
  onEdit,
  onApply,
  analysis,
  isLoading,
  isApplying,
}: AnalysisPreviewModalProps) {
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);

  if (!isOpen) return null;

  if (isLoading) {
    return (
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
          <div className={styles.loadingContainer}>
            <div className={styles.spinner} />
            <p className={styles.loadingText}>Analyzing workflow...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
          <div className={styles.header}>
            <div className={styles.headerLeft}>
              <AlertCircle className={styles.headerIcon} size={24} />
              <h2>Analysis Failed</h2>
            </div>
            <button className={styles.closeBtn} onClick={onClose}>
              <X size={20} />
            </button>
          </div>
          <p style={{ color: '#aaa', marginBottom: '1rem' }}>
            Unable to analyze the workflow. Please try again with a clearer image.
          </p>
          <div className={styles.buttonGroup}>
            <button className={styles.buttonSecondary} onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <ChevronRight className={styles.headerIcon} size={24} />
            <h2>Workflow Analysis</h2>
          </div>
          <button className={styles.closeBtn} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Quality Score */}
        <div style={{ marginBottom: '1rem' }}>
          <div style={{ fontSize: '0.9rem', marginBottom: '0.5rem' }}>
            <span style={{ color: '#aaa' }}>Analysis Confidence: </span>
            <span
              style={{
                color: analysis.qualityScore > 0.8 ? '#00ff88' : analysis.qualityScore > 0.6 ? '#ffc107' : '#ff6b6b',
                fontWeight: '600',
              }}
            >
              {Math.round(analysis.qualityScore * 100)}%
            </span>
          </div>
          <div
            style={{
              width: '100%',
              height: '6px',
              background: 'rgba(255, 255, 255, 0.08)',
              borderRadius: '3px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${analysis.qualityScore * 100}%`,
                background:
                  analysis.qualityScore > 0.8 ? '#00ff88' : analysis.qualityScore > 0.6 ? '#ffc107' : '#ff6b6b',
              }}
            />
          </div>
        </div>

        {/* Ambiguities/Issues */}
        {analysis.ambiguities && analysis.ambiguities.length > 0 && (
          <div className={styles.warning} style={{ marginBottom: '1rem' }}>
            <AlertCircle size={16} className={styles.warningIcon} />
            <div className={styles.warningContent}>
              <div className={styles.warningTitle}>Analysis Notes</div>
              <ul style={{ margin: '0.3rem 0 0 1.2rem', paddingLeft: 0, fontSize: '0.85rem', color: '#aaa' }}>
                {analysis.ambiguities.map((issue, idx) => (
                  <li key={idx} style={{ margin: '0.2rem 0' }}>
                    {issue}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Detected Steps */}
        <div style={{ marginBottom: '1rem' }}>
          <h3 className={styles.sectionTitle}>Detected Workflow Steps ({analysis.steps.length})</h3>
          <ul className={styles.stepsList}>
            {analysis.steps.map((step, idx) => (
              <li key={step.id} className={styles.stepItem}>
                <div className={styles.stepNumber}>{idx + 1}</div>
                <div className={styles.stepContent}>
                  <div className={styles.stepTitle}>{step.description}</div>
                  <div style={{ marginBottom: '0.3rem' }}>
                    <div className={styles.stepDescription}>Type: {step.nodeType}</div>
                  </div>
                  {step.suggestedServices && step.suggestedServices.length > 0 && (
                    <div>
                      <div className={styles.stepDescription} style={{ marginBottom: '0.2rem' }}>
                        Services:
                      </div>
                      <div className={styles.stepBadges}>
                        {step.suggestedServices.map((service) => (
                          <span key={service} className={styles.badge}>
                            {service}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {step.potentialIssues && step.potentialIssues.length > 0 && (
                    <div style={{ marginTop: '0.4rem' }}>
                      <div style={{ fontSize: '0.8rem', color: '#ffc107', fontWeight: '500' }}>
                        ⚠️ Check:
                      </div>
                      <ul
                        style={{
                          margin: '0.2rem 0 0 1.2rem',
                          paddingLeft: 0,
                          fontSize: '0.8rem',
                          color: '#ffc107',
                        }}
                      >
                        {step.potentialIssues.map((issue, i) => (
                          <li key={i}>{issue}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Detected Services */}
        {analysis.detectedServices && analysis.detectedServices.length > 0 && (
          <div style={{ marginBottom: '1rem' }}>
            <h3 className={styles.sectionTitle}>Detected Services</h3>
            <ul className={styles.servicesList}>
              {analysis.detectedServices.map((service) => (
                <li key={service} className={styles.serviceItem}>
                  {service}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Actions */}
        <div className={styles.buttonGroup}>
          <button
            className={styles.buttonSecondary}
            onClick={() => setShowCorrectionModal(true)}
            disabled={isApplying}
          >
            ✏️ Edit Analysis
          </button>
          <button className={styles.buttonPrimary} onClick={onApply} disabled={isApplying}>
            {isApplying ? '💾 Creating...' : '✨ Create Workflow'}
          </button>
        </div>

        {/* Correction Modal */}
        {showCorrectionModal && (
          <AnalysisCorrectionModal
            isOpen={showCorrectionModal}
            onClose={() => setShowCorrectionModal(false)}
            analysis={analysis}
            onApplyCorrections={(corrections) => {
              onEdit(corrections);
              setShowCorrectionModal(false);
            }}
          />
        )}
      </div>
    </div>
  );
}

/* ============= INLINE CORRECTION MODAL ============= */

interface AnalysisCorrectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: {
    steps: DetectedWorkflowStep[];
    detectedServices: string[];
  };
  onApplyCorrections: (corrections: Record<string, string>) => void;
}

function AnalysisCorrectionModal({
  isOpen,
  onClose,
  analysis,
  onApplyCorrections,
}: AnalysisCorrectionModalProps) {
  const [corrections, setCorrections] = useState<Record<string, string>>({});

  if (!isOpen) return null;

  const handleApply = () => {
    onApplyCorrections(corrections);
    setCorrections({});
  };

  return (
    <div
      className={styles.overlay}
      style={{ zIndex: 1001 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <h2>Correct Analysis</h2>
          </div>
          <button className={styles.closeBtn} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <p style={{ color: '#aaa', fontSize: '0.9rem', marginBottom: '1rem' }}>
          Review and edit the detected workflow steps. Changes will be used to regenerate the workflow.
        </p>

        <div className={styles.correctionForm}>
          {analysis.steps.map((step, idx) => (
            <div key={step.id} className={styles.formGroup} style={{ marginBottom: '1rem' }}>
              <label className={styles.formLabel}>
                Step {idx + 1}: {step.description}
              </label>
              <textarea
                className={styles.formInput}
                value={corrections[step.id] || step.description}
                onChange={(e) =>
                  setCorrections({
                    ...corrections,
                    [step.id]: e.target.value,
                  })
                }
                rows={2}
                placeholder="Correct this step description if needed..."
                style={{ fontFamily: 'inherit' }}
              />
            </div>
          ))}
        </div>

        <div className={styles.buttonGroup}>
          <button className={styles.buttonSecondary} onClick={onClose}>
            Cancel
          </button>
          <button className={styles.buttonPrimary} onClick={handleApply}>
            ✨ Regenerate Workflow
          </button>
        </div>
      </div>
    </div>
  );
}
