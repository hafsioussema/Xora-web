'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, X, Save, Tag } from 'lucide-react';
import styles from './versioning.module.css';

interface SaveVersionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (message: string, type: 'major' | 'minor') => Promise<void>;
  workflowName: string;
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object') {
    const candidate = error as {
      response?: { data?: { message?: string } };
      message?: string;
    };

    return candidate.response?.data?.message || candidate.message || fallback;
  }

  return fallback;
}

export function SaveVersionModal({
  isOpen,
  onClose,
  onSave,
  workflowName,
}: SaveVersionModalProps) {
  const [message, setMessage] = useState('');
  const [type, setType] = useState<'major' | 'minor'>('minor');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (!message.trim()) {
      setError('Please enter a version message');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await onSave(message, type);
      setMessage('');
      setType('minor');
      setError(null);
      onClose();
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Failed to save version'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div className={styles.modalTitleWrap}>
            <h2 className={styles.modalTitle}>
              <Save className="h-5 w-5 text-cyan-300" /> Save Version
            </h2>
            <p className={styles.modalSub}>
              Save a snapshot of {workflowName} and describe what changed.
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={isLoading}
            className={styles.modalClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.modalBody}>
          {error && (
            <div className={styles.modalError}>
              {error}
            </div>
          )}

          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="version-message">
              What changed?
            </label>
            <textarea
              id="version-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Added Slack alert after webhook validation"
              disabled={isLoading}
              rows={4}
              className={styles.textArea}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="version-type">
              <Tag className="h-4 w-4 text-slate-300" />
              Version Type
            </label>
            <div className={styles.selectWrap}>
              <select
                id="version-type"
                value={type}
                onChange={(e) => setType(e.target.value as 'major' | 'minor')}
                disabled={isLoading}
                className={styles.select}
              >
                <option value="minor">Minor - bug fixes and small improvements</option>
                <option value="major">Major - new capabilities or breaking changes</option>
              </select>
            </div>
            <p className={styles.helper}>Use major only when behavior meaningfully changes.</p>
          </div>

          <div className={styles.modalActions}>
            <Button
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
              className={styles.modalSecondaryBtn}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={isLoading || !message.trim()}
              className={styles.modalPrimaryBtn}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Version'
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
