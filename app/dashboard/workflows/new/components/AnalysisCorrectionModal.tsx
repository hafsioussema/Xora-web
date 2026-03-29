'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import styles from './screenshots.module.css';

interface DetectedWorkflowStep {
  id: string;
  description: string;
  nodeType: string;
  suggestedServices?: string[];
  potentialIssues?: string[];
}

interface AnalysisCorrectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: {
    steps: DetectedWorkflowStep[];
    detectedServices: string[];
  };
  onApplyCorrections: (corrections: Record<string, any>) => Promise<void>;
  isRegenerating: boolean;
}

export function AnalysisCorrectionModal({
  isOpen,
  onClose,
  analysis,
  onApplyCorrections,
  isRegenerating,
}: AnalysisCorrectionModalProps) {
  const [corrections, setCorrections] = useState<Record<string, any>>({});
  const [expandedStep, setExpandedStep] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleApply = async () => {
    try {
      await onApplyCorrections(corrections);
      setCorrections({});
    } catch (error) {
      console.error('Error applying corrections:', error);
    }
  };

  const updateStepCorrection = (stepId: string, field: string, value: any) => {
    setCorrections({
      ...corrections,
      [stepId]: {
        ...corrections[stepId],
        [field]: value,
      },
    });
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
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <h2>Correct Workflow Analysis</h2>
          </div>
          <button className={styles.closeBtn} onClick={onClose} disabled={isRegenerating}>
            <X size={20} />
          </button>
        </div>

        <p style={{ color: '#aaa', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
          Review each step and make corrections. The workflow will be regenerated with your updates.
        </p>

        {/* Steps List */}
        <div style={{ marginBottom: '1.5rem' }}>
          {analysis.steps.map((step, idx) => (
            <div key={step.id} style={{ marginBottom: '0.75rem' }}>
              {/* Step Header */}
              <button
                onClick={() => setExpandedStep(expandedStep === step.id ? null : step.id)}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: '8px',
                  color: '#fff',
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontWeight: '500',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                  e.currentTarget.style.borderColor = 'rgba(0, 255, 136, 0.2)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
                }}
                disabled={isRegenerating}
              >
                <span>
                  <span style={{ color: '#00ff88', marginRight: '0.5rem' }}>Step {idx + 1}:</span>
                  {corrections[step.id]?.description || step.description}
                </span>
                <span
                  style={{
                    transform: expandedStep === step.id ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s',
                  }}
                >
                  ▼
                </span>
              </button>

              {/* Expanded Content */}
              {expandedStep === step.id && (
                <div
                  style={{
                    marginTop: '0.5rem',
                    padding: '1rem',
                    background: 'rgba(0, 255, 136, 0.04)',
                    border: '1px solid rgba(0, 255, 136, 0.1)',
                    borderRadius: '8px',
                  }}
                >
                  {/* Description */}
                  <div className={styles.formGroup} style={{ marginBottom: '1rem' }}>
                    <label className={styles.formLabel}>Description</label>
                    <textarea
                      className={styles.formInput}
                      value={corrections[step.id]?.description || step.description}
                      onChange={(e) => updateStepCorrection(step.id, 'description', e.target.value)}
                      rows={2}
                      placeholder="Describe what this step does..."
                      disabled={isRegenerating}
                      style={{ fontFamily: 'inherit' }}
                    />
                  </div>

                  {/* Node Type */}
                  <div className={styles.formGroup} style={{ marginBottom: '1rem' }}>
                    <label className={styles.formLabel}>Node Type</label>
                    <select
                      className={styles.formSelect}
                      value={corrections[step.id]?.nodeType || step.nodeType}
                      onChange={(e) => updateStepCorrection(step.id, 'nodeType', e.target.value)}
                      disabled={isRegenerating}
                    >
                      <option value="trigger">Trigger</option>
                      <option value="action">Action</option>
                      <option value="condition">Condition</option>
                      <option value="loop">Loop</option>
                      <option value="merge">Merge</option>
                      <option value="http">HTTP Request</option>
                      <option value="database">Database</option>
                      <option value="code">Code</option>
                    </select>
                  </div>

                  {/* Suggested Services */}
                  {step.suggestedServices && step.suggestedServices.length > 0 && (
                    <div className={styles.formGroup} style={{ marginBottom: '1rem' }}>
                      <label className={styles.formLabel}>Detected Services</label>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                        {step.suggestedServices.map((service) => (
                          <span key={service} className={styles.badge}>
                            {service}
                          </span>
                        ))}
                      </div>
                      <textarea
                        className={styles.formInput}
                        placeholder="Add or modify services..."
                        onChange={(e) => updateStepCorrection(step.id, 'services', e.target.value)}
                        value={corrections[step.id]?.services || ''}
                        rows={1}
                        disabled={isRegenerating}
                        style={{ marginTop: '0.5rem', fontFamily: 'inherit' }}
                      />
                    </div>
                  )}

                  {/* Issues */}
                  {step.potentialIssues && step.potentialIssues.length > 0 && (
                    <div style={{ marginBottom: '1rem' }}>
                      <label className={styles.formLabel} style={{ color: '#ffc107' }}>
                        ⚠️ Potential Issues
                      </label>
                      <ul style={{ margin: '0.5rem 0 0 1.2rem', paddingLeft: 0 }}>
                        {step.potentialIssues.map((issue, i) => (
                          <li key={i} style={{ fontSize: '0.85rem', color: '#ffc107', marginBottom: '0.2rem' }}>
                            {issue}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className={styles.buttonGroup}>
          <button className={styles.buttonSecondary} onClick={onClose} disabled={isRegenerating}>
            Cancel
          </button>
          <button className={styles.buttonPrimary} onClick={handleApply} disabled={isRegenerating}>
            {isRegenerating ? '🔄 Regenerating...' : '✨ Regenerate Workflow'}
          </button>
        </div>
      </div>
    </div>
  );
}
