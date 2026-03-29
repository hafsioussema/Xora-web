'use client';

import { useState } from 'react';
import { SaveVersionModal } from './SaveVersionModal';
import { VersionHistoryPanel } from './VersionHistoryPanel';
import { RestoreConfirmDialog } from './RestoreConfirmDialog';
import { workflowsApi } from '@/lib/api/workflows';
import { Button } from '@/components/ui/button';
import { Save, History, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import styles from './versioning.module.css';

interface WorkflowVersioningProps {
  workflowId: string;
  workflowName: string;
  currentWorkflow: Record<string, unknown>;
  token?: string;
  onVersionRestored?: () => void;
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

export function WorkflowVersioning({
  workflowId,
  workflowName,
  currentWorkflow,
  token,
  onVersionRestored,
}: WorkflowVersioningProps) {
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historyReloadKey, setHistoryReloadKey] = useState(0);
  const [restoreDialog, setRestoreDialog] = useState<{
    isOpen: boolean;
    versionNumber: number;
    versionId: string;
  }>({
    isOpen: false,
    versionNumber: 0,
    versionId: '',
  });
  const [isRestoring, setIsRestoring] = useState(false);

  const handleSaveVersion = async (message: string, type: 'major' | 'minor') => {
    if (!token) throw new Error('No authentication token');

    try {
      await workflowsApi.saveVersion(
        workflowId,
        currentWorkflow,
        message,
        type,
        token
      );
      toast.success('Version saved');
      setHistoryReloadKey((k) => k + 1);
      setIsHistoryModalOpen(true);
    } catch (error: unknown) {
      toast.error(extractErrorMessage(error, 'Failed to save version'));
      throw error;
    }
  };

  const handleRestoreClick = (versionNumber: number, versionId: string) => {
    setRestoreDialog({
      isOpen: true,
      versionNumber,
      versionId,
    });
  };

  const handleConfirmRestore = async () => {
    if (!token) throw new Error('No authentication token');

    setIsRestoring(true);
    try {
      await workflowsApi.restoreVersion(workflowId, restoreDialog.versionId, token);
      setRestoreDialog({ isOpen: false, versionNumber: 0, versionId: '' });
      setHistoryReloadKey((k) => k + 1);
      toast.success(`Restored to version v${restoreDialog.versionNumber}`);
      onVersionRestored?.();
    } catch (error: unknown) {
      toast.error(extractErrorMessage(error, 'Failed to restore version'));
      throw error;
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <>
      <div className={styles.root}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarBadge}>
            <Sparkles className="h-3.5 w-3.5" />
            Version Control
          </div>

          <div className={styles.toolbarActions}>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsSaveModalOpen(true)}
              title="Save a version snapshot"
              className={`${styles.toolbarButton} ${styles.toolbarButtonPrimary}`}
            >
              <Save className="h-4 w-4 mr-1.5" />
              Save Version
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsHistoryModalOpen(true)}
              title="View version history"
              className={`${styles.toolbarButton} ${styles.toolbarButtonSecondary} ${isHistoryModalOpen ? styles.toolbarButtonActive : ''}`}
            >
              <History className="h-4 w-4 mr-1.5" />
              History
            </Button>
          </div>
        </div>
      </div>

      {isHistoryModalOpen && (
        <div className={styles.modalBackdrop} onClick={() => setIsHistoryModalOpen(false)}>
          <div
            className={`${styles.modalCard} ${styles.historyModalCard}`}
            onClick={(e) => e.stopPropagation()}
          >
            <VersionHistoryPanel
              workflowId={workflowId}
              token={token}
              reloadKey={historyReloadKey}
              onRestore={async (versionId: string, versionNumber: number) => {
                handleRestoreClick(versionNumber, versionId);
              }}
              isLoading={isRestoring}
              onClose={() => setIsHistoryModalOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Modals */}
      <SaveVersionModal
        isOpen={isSaveModalOpen}
        onClose={() => setIsSaveModalOpen(false)}
        onSave={handleSaveVersion}
        workflowName={workflowName}
      />

      <RestoreConfirmDialog
        isOpen={restoreDialog.isOpen}
        versionNumber={restoreDialog.versionNumber}
        onConfirm={handleConfirmRestore}
        onCancel={() => setRestoreDialog({ ...restoreDialog, isOpen: false })}
        isLoading={isRestoring}
      />
    </>
  );
}
