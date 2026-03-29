'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, ChevronDown, ChevronUp, Clock3, GitBranch, RotateCcw, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { workflowsApi } from '@/lib/api/workflows';
import styles from './versioning.module.css';

interface WorkflowVersion {
  id?: string;
  versionNumber?: number;
  message: string;
  author: string;
  type: 'major' | 'minor';
  changes: {
    nodesAdded: number;
    nodesRemoved: number;
    connectionsChanged: number;
  };
  createdAt: string;
  tags: string[];
  isCurrent: boolean;
}

function getVersionApiSelector(version: WorkflowVersion, index: number): string {
  const rawId = typeof version.id === 'string' ? version.id.trim() : '';
  if (rawId.length > 0) return rawId;

  if (typeof version.versionNumber === 'number') {
    return `v${version.versionNumber}`;
  }

  return `version-${index + 1}`;
}

function getVersionRowKey(version: WorkflowVersion, index: number): string {
  const base = getVersionApiSelector(version, index);
  const createdAt = typeof version.createdAt === 'string' ? version.createdAt : 'no-date';
  return `${base}-${createdAt}-${index}`;
}

interface VersionHistoryPanelProps {
  workflowId: string;
  token?: string;
  reloadKey?: number;
  onRestore: (versionId: string, versionNumber: number) => Promise<void>;
  isLoading?: boolean;
  onClose?: () => void;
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

export function VersionHistoryPanel({
  workflowId,
  token,
  reloadKey = 0,
  onRestore,
  isLoading: externalLoading = false,
  onClose,
}: VersionHistoryPanelProps) {
  const [versions, setVersions] = useState<WorkflowVersion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [expandedVersion, setExpandedVersion] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadVersionHistory = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await workflowsApi.getVersionHistory(workflowId, token);
      setVersions(data.data.versions || []);
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Failed to load versions'));
    } finally {
      setIsLoading(false);
    }
  }, [workflowId, token]);

  useEffect(() => {
    loadVersionHistory();
  }, [reloadKey, loadVersionHistory]);

  const effectiveCurrentRowKey = useMemo(() => {
    if (versions.length === 0) return null;

    const firstMarkedCurrentIndex = versions.findIndex((version) => version.isCurrent);
    const currentIndex = firstMarkedCurrentIndex >= 0 ? firstMarkedCurrentIndex : 0;

    return getVersionRowKey(versions[currentIndex], currentIndex);
  }, [versions]);

  const handleRestore = async (versionId: string, versionNumber: number) => {
    setRestoringId(versionId);

    try {
      await onRestore(versionId, versionNumber);
      // Reload history after restore
      await loadVersionHistory();
    } finally {
      setRestoringId(null);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.loadingCard}>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-cyan-300" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.errorCard}>
        <div className={styles.errorInline}>
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.historyPanel}>
      <div className={styles.historyHeader}>
        <div>
          <h3 className={styles.historyTitle}>
            <GitBranch className="h-5 w-5 text-cyan-300" /> Version History
          </h3>
          <p className={styles.historySub}>
            {versions.length} version{versions.length !== 1 ? 's' : ''} saved
          </p>
        </div>
        <div className={styles.historyHeaderActions}>
          <Button
            size="sm"
            variant="outline"
            onClick={loadVersionHistory}
            disabled={isLoading || externalLoading}
            className={styles.refreshButton}
          >
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Refresh
          </Button>
          {onClose && (
            <button
              type="button"
              className={styles.historyCloseButton}
              onClick={onClose}
              aria-label="Close history"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className={styles.historyContent}>
        {versions.length === 0 ? (
          <p className={styles.emptyState}>No versions saved yet. Save your first version above.</p>
        ) : (
          <div className={styles.versionList}>
            {versions.map((version, index) => {
              const rowKey = getVersionRowKey(version, index);
              const versionSelector = getVersionApiSelector(version, index);
              const isCurrent = effectiveCurrentRowKey === rowKey;
              const displayVersionNumber =
                typeof version.versionNumber === 'number' ? version.versionNumber : index + 1;

              return (
                <div
                  key={rowKey}
                  className={`${styles.versionCard} ${isCurrent ? styles.versionCardCurrent : ''}`}
                >
                  <button
                    type="button"
                    className={styles.versionToggle}
                    onClick={() =>
                      setExpandedVersion(
                        expandedVersion === rowKey
                          ? null
                          : rowKey,
                      )
                    }
                  >
                    <div className={styles.versionTop}>
                      <div>
                        <div className={styles.versionMeta}>
                          <span className={styles.versionNumber}>v{displayVersionNumber}</span>
                          <span
                            className={`${styles.versionType} ${
                              version.type === 'major' ? styles.versionTypeMajor : styles.versionTypeMinor
                            }`}
                          >
                            {version.type}
                          </span>
                          {isCurrent && (
                            <span className={styles.currentBadge}>
                              Current
                            </span>
                          )}
                        </div>

                        <p className={styles.versionMessage}>{version.message}</p>
                        <p className={styles.versionTime}>
                          <Clock3 className="h-3.5 w-3.5" />
                          {formatDistanceToNow(new Date(version.createdAt), { addSuffix: true })}
                        </p>
                      </div>

                      {expandedVersion === rowKey ? (
                        <ChevronUp className={`${styles.expandIcon} h-5 w-5`} />
                      ) : (
                        <ChevronDown className={`${styles.expandIcon} h-5 w-5`} />
                      )}
                    </div>
                  </button>

                  {expandedVersion === rowKey && (
                    <div className={styles.versionExpanded}>
                      <div className={styles.statsRow}>
                        <div>
                          Nodes: <span className={styles.statsPositive}>+{version.changes.nodesAdded}</span>{' '}
                          <span className={styles.statsNegative}>-{version.changes.nodesRemoved}</span>
                        </div>
                        <div>
                          Connections changed:{' '}
                          <span className={styles.statsMono}>{version.changes.connectionsChanged}</span>
                        </div>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRestore(versionSelector, displayVersionNumber)}
                        disabled={restoringId !== null || externalLoading}
                        className={styles.restoreButton}
                      >
                        {restoringId === versionSelector ? (
                          <>
                            <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                            Restoring...
                          </>
                        ) : (
                          'Restore to this version'
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
