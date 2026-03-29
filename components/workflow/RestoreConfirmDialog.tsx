'use client';

import { AlertTriangle, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import styles from './versioning.module.css';

interface RestoreConfirmDialogProps {
  isOpen: boolean;
  versionNumber: number;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

export function RestoreConfirmDialog({
  isOpen,
  versionNumber,
  onConfirm,
  onCancel,
  isLoading = false,
}: RestoreConfirmDialogProps) {
  if (!isOpen) return null;

  return (
    <div className={styles.modalBackdrop} onClick={onCancel}>
      <div
        className={`${styles.modalCard} ${styles.modalCardRestore}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`${styles.modalHeader} ${styles.modalHeaderRestore}`}>
          <div className={styles.modalTitleWrap}>
            <h2 className={styles.modalTitle}>
              <AlertTriangle className="h-5 w-5 text-amber-300" />
              Restore to Version {versionNumber}
            </h2>
            <p className={styles.modalSub}>
              Your current editor state will be backed up automatically first.
            </p>
          </div>
          <button
            onClick={onCancel}
            disabled={isLoading}
            className={styles.modalClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.modalBody}>
          <p className={styles.restoreBodyText}>
            You are about to restore your workflow to version <strong>v{versionNumber}</strong>. The current state in the editor will be replaced.
          </p>
          <p className={styles.restoreMutedText}>
            This restore action cannot be undone directly, but you can still move to another saved version from history.
          </p>

          <div className={styles.modalActions}>
            <Button
              variant="outline"
              onClick={onCancel}
              disabled={isLoading}
              className={styles.modalSecondaryBtn}
            >
              Cancel
            </Button>
            <Button
              onClick={onConfirm}
              disabled={isLoading}
              className={styles.restorePrimaryBtn}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Restoring...
                </>
              ) : (
                'Restore Version'
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
