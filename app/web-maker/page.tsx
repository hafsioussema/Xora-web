'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { WebMakerHeader } from '@/src/components/web-maker/Header';
import { ChatPanel } from '@/src/components/web-maker/ChatPanel';
import { PreviewPanel } from '@/src/components/web-maker/PreviewPanel';
import { ConfigModal } from '@/src/components/web-maker/ConfigModal';
import { useWebMakerStore } from '@/src/store/webMakerStore';
import { useWebMakerSocket } from '@/src/hooks/useWebMakerSocket';
import styles from './web-maker.module.css';

interface GithubPublishResult {
  repoName: string;
  repoUrl: string;
  visibility: 'public' | 'private';
  defaultBranch: string;
  publishedAt: string;
}

export default function WebMakerPage() {
  const { viewMode, undo, redo } = useWebMakerStore();
  const { sendPrompt } = useWebMakerSocket();
  const [githubPublishResult, setGithubPublishResult] = useState<GithubPublishResult | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const repoUrl = params.get('github_repo_url');
    const repoName = params.get('github_repo_name');
    const visibilityParam = params.get('github_repo_visibility');
    const branchParam = params.get('github_repo_branch');
    const githubConnected = params.get('github_connected');
    if (githubConnected === 'true' && repoUrl) {
      return {
        repoName: repoName || 'New repository',
        repoUrl,
        visibility: visibilityParam === 'private' ? 'private' : 'public',
        defaultBranch: branchParam || 'main',
        publishedAt: new Date().toISOString(),
      };
    }
    return null;
  });

  const handleSendMessage = useCallback((message: string) => {
    const context = '';
    sendPrompt(message, context);
  }, [sendPrompt]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const repoUrl = params.get('github_repo_url');
    const githubConnected = params.get('github_connected');
    const error = params.get('error');

    const hasGithubParams = githubConnected !== null || !!repoUrl || !!error;
    if (!hasGithubParams) return;

    if (!(githubConnected === 'true' && repoUrl) && error) {
      toast.error('GitHub publish failed', {
        description: 'We could not complete repository creation. Please retry in a few seconds.',
        duration: 7000,
      });
    }

    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.delete('github_repo_url');
    nextUrl.searchParams.delete('github_repo_name');
    nextUrl.searchParams.delete('github_repo_visibility');
    nextUrl.searchParams.delete('github_repo_branch');
    nextUrl.searchParams.delete('github_connected');
    nextUrl.searchParams.delete('error');
    window.history.replaceState({}, '', nextUrl.toString());
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  const handleCopyGithubLink = useCallback(async () => {
    if (!githubPublishResult?.repoUrl) return;
    try {
      await navigator.clipboard.writeText(githubPublishResult.repoUrl);
      toast.success('Repository link copied');
    } catch {
      toast.error('Unable to copy repository link');
    }
  }, [githubPublishResult]);

  return (
    <div className={styles.shell}>
      {/* Ambient Background */}
      <div className={styles.bgOrb1} />
      <div className={styles.bgOrb2} />
      <div className={styles.bgGrid} />

      {/* Left Sidebar: Chat */}
      <motion.div
        initial={{ x: -40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className={
          viewMode === 'code'
            ? styles.chatSidebarClosed
            : `${styles.chatSidebar} ${styles.chatSidebarOpen}`
        }
      >
        <ChatPanel onSendMessage={handleSendMessage} />
      </motion.div>

      {/* Right Area: Header + Preview/Code */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.15 }}
        className={styles.mainArea}
      >
        <WebMakerHeader />
        <div className={styles.previewArea}>
          <PreviewPanel />
        </div>
      </motion.div>
      <ConfigModal />

      {githubPublishResult && (
        <motion.div
          className={styles.modalOverlay}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setGithubPublishResult(null)}
        >
          <motion.div
            className={styles.modalContent}
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div>
                <h2 className={styles.modalTitle}>Published to GitHub</h2>
                <p className={styles.modalSub}>
                  Your generated project is now online and ready to share.
                </p>
              </div>
            </div>

            <div className={styles.modalBody}>
              <div className={styles.exportSummary}>
                <div>
                  <strong>Repository:</strong> {githubPublishResult.repoName}
                </div>
                <div>
                  <strong>Visibility:</strong>{' '}
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '2px 8px',
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: 700,
                      letterSpacing: '0.03em',
                      color: githubPublishResult.visibility === 'private' ? '#fecaca' : '#bbf7d0',
                      background: githubPublishResult.visibility === 'private'
                        ? 'rgba(127, 29, 29, 0.35)'
                        : 'rgba(20, 83, 45, 0.35)',
                      border: githubPublishResult.visibility === 'private'
                        ? '1px solid rgba(248,113,113,0.45)'
                        : '1px solid rgba(74,222,128,0.45)',
                    }}
                  >
                    {githubPublishResult.visibility === 'private' ? 'PRIVATE' : 'PUBLIC'}
                  </span>
                </div>
                <div>
                  <strong>Default branch:</strong> {githubPublishResult.defaultBranch}
                </div>
                <div><strong>Published at:</strong> {new Date(githubPublishResult.publishedAt).toLocaleString()}</div>
                <div style={{ wordBreak: 'break-all' }}>
                  <strong>URL:</strong>{' '}
                  <a href={githubPublishResult.repoUrl} target="_blank" rel="noopener noreferrer">
                    {githubPublishResult.repoUrl}
                  </a>
                </div>
              </div>
              <p className={styles.exportHint}>
                Next step: open the repository to review files, then clone it locally if needed.
              </p>
            </div>

            <div className={styles.modalFooter}>
              <button
                className={styles.secondaryBtn}
                onClick={() => setGithubPublishResult(null)}
              >
                Close
              </button>
              <button
                className={styles.secondaryBtn}
                onClick={() => handleCopyGithubLink()}
              >
                Copy Repository URL
              </button>
              <button
                className={styles.primaryBtn}
                onClick={() => window.open(githubPublishResult.repoUrl, '_blank', 'noopener,noreferrer')}
              >
                Open Repository
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
