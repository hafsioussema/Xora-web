'use client';

import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import styles from '../editor.module.css';
import { AnalysisSummary } from './AnalysisSummary';
import { RecommendationsCarousel } from './RecommendationsCarousel';

interface WorkflowAnalysisModalProps {
  isOpen: boolean;
  isLoading: boolean;
  result: any | null;
  error?: string | null;
  onClose: () => void;
  onApplyAll: () => Promise<void>;
  onApplySingle: (rec: any) => Promise<void>;
  onGeneratePDF: () => Promise<void>;
}

export function WorkflowAnalysisModal({
  isOpen,
  isLoading,
  result,
  error,
  onClose,
  onApplyAll,
  onApplySingle,
  onGeneratePDF,
}: WorkflowAnalysisModalProps) {
  const [currentView, setCurrentView] = useState<'summary' | 'carousel'>('summary');
  const [applying, setApplying] = useState(false);

  if (!isOpen) return null;

  return (
    <div className={styles.analysisModalBackdrop} onClick={onClose}>
      <div className={styles.analysisModalContent} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.analysisModalHeader}>
          <div className={styles.analysisModalTitle}>
            {isLoading ? 'Analyzing Workflow...' : 'Workflow Analysis'}
          </div>
          <button
            className={styles.analysisModalClose}
            onClick={onClose}
            disabled={isLoading || applying}
            aria-label="Close workflow analysis modal"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className={styles.analysisModalBody}>
          {isLoading ? (
            // Loading State
            <div className={styles.analysisLoadingState}>
              <div className={styles.analysisSpinner}>
                <Loader2 size={40} className="animate-spin" />
              </div>
              <p className={styles.analysisLoadingText}>
                Analyzing your workflow...
              </p>
              <p className={styles.analysisLoadingSubtext}>
                Detecting optimizations, checking performance, and assessing costs
              </p>
            </div>
          ) : result ? (
            // Results State
            <>
              {error && (
                <div className={`${styles.analysisErrorMessage} ${styles.analysisInlineError}`}>
                  {error}
                </div>
              )}

              {/* View Toggle */}
              <div className={styles.analysisViewToggle}>
                <button
                  className={`${styles.analysisViewBtn} ${currentView === 'summary' ? styles.active : ''}`}
                  onClick={() => setCurrentView('summary')}
                >
                  Summary
                </button>
                <button
                  className={`${styles.analysisViewBtn} ${currentView === 'carousel' ? styles.active : ''}`}
                  onClick={() => setCurrentView('carousel')}
                >
                  Recommendations
                </button>
              </div>

              {/* Content */}
              {currentView === 'summary' ? (
                <AnalysisSummary
                  result={result}
                  onGeneratePDF={onGeneratePDF}
                />
              ) : (
                <RecommendationsCarousel
                  categorized={result.categorized}
                  onApplySingle={onApplySingle}
                />
              )}
            </>
          ) : error ? (
            // Error State
            <div className={styles.analysisErrorState}>
              <div className={styles.analysisErrorIcon}>⚠️</div>
              <p className={styles.analysisErrorTitle}>Analysis Failed</p>
              <p className={styles.analysisErrorMessage}>{error}</p>
              <button
                className={styles.analysisRetryBtn}
                onClick={onClose}
              >
                Close
              </button>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        {result && !isLoading && (
          <div className={styles.analysisModalFooter}>
            <button
              className={styles.analysisSecondaryBtn}
              onClick={onClose}
              disabled={applying}
            >
              Close
            </button>
            <button
              className={styles.analysisPrimaryBtn}
              onClick={async () => {
                setApplying(true);
                try {
                  await onApplyAll();
                } finally {
                  setApplying(false);
                }
              }}
              disabled={applying || result.recommendations.length === 0}
            >
              {applying ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Applying...
                </>
              ) : (
                'Apply All Recommendations'
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
