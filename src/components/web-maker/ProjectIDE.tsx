'use client';

import { useMemo, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Editor from '@monaco-editor/react';
import type { editor as MonacoEditor } from 'monaco-editor';
import {
  FolderOpen, FileCode, FileJson, FileText, File,
  Settings, Loader2, Check, Circle,
} from 'lucide-react';
import { useWebMakerStore, ProjectFile } from '@/src/store/webMakerStore';
import { findAppFilePath } from '@/src/lib/webMakerTemplates';
import styles from '@/app/web-maker/web-maker.module.css';

export interface ProjectIDEProps {
  /** Hors génération : éditer le fichier App.tsx et synchroniser la preview. */
  allowEditApp?: boolean;
  /** Masquer la barre de progression (mode bureau / post-génération). */
  hideProgress?: boolean;
}

function getFileIcon(path: string) {
  if (path.endsWith('.tsx') || path.endsWith('.ts')) return <FileCode size={13} />;
  if (path.endsWith('.json')) return <FileJson size={13} />;
  if (path.endsWith('.js') || path.endsWith('.mjs')) return <FileCode size={13} />;
  if (path.endsWith('.css')) return <Settings size={13} />;
  if (path.endsWith('.md') || path.endsWith('.yml')) return <FileText size={13} />;
  return <File size={13} />;
}

function getLanguage(path: string) {
  if (path.endsWith('.tsx') || path.endsWith('.ts')) return 'typescript';
  if (path.endsWith('.js') || path.endsWith('.mjs')) return 'javascript';
  if (path.endsWith('.json')) return 'json';
  if (path.endsWith('.css')) return 'css';
  if (path.endsWith('.yml') || path.endsWith('.yaml')) return 'yaml';
  if (path.endsWith('.md')) return 'markdown';
  if (path.endsWith('.prisma')) return 'prisma';
  return 'plaintext';
}

interface FolderGroup {
  folder: string;
  files: ProjectFile[];
}

function groupByFolder(files: ProjectFile[]): FolderGroup[] {
  const groups: Record<string, ProjectFile[]> = {};
  for (const file of files) {
    const parts = file.path.split('/');
    const folder = parts.length > 1 ? parts.slice(0, -1).join('/') : '/';
    if (!groups[folder]) groups[folder] = [];
    groups[folder].push(file);
  }
  return Object.entries(groups).map(([folder, files]) => ({ folder, files }));
}

export function ProjectIDE({ allowEditApp = false, hideProgress = false }: ProjectIDEProps) {
  const {
    projectFiles,
    activeFilePath,
    setActiveFilePath,
    streamBuffer,
    updateProjectFile,
    setGeneratedCodeDirect,
  } = useWebMakerStore();

  const monacoRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
  const fileItemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const appFilePath = useMemo(() => findAppFilePath(projectFiles), [projectFiles]);
  const folders = useMemo(() => groupByFolder(projectFiles), [projectFiles]);

  const activeFile = projectFiles.find(f => f.path === activeFilePath);

  const activeContent = useMemo(() => {
    if (!activeFile) return '// Select a file to view its content';
    if (activeFile.status === 'writing') {
      return streamBuffer || activeFile.content || '// Generating...';
    }
    if (activeFile.status === 'done') return activeFile.content;
    return '// Waiting...';
  }, [activeFile, streamBuffer]);

  const isAppEditable =
    allowEditApp &&
    !!appFilePath &&
    activeFilePath === appFilePath &&
    activeFile?.status === 'done';

  const handleEditorChange = useCallback(
    (value: string | undefined) => {
      if (value === undefined || !appFilePath || activeFilePath !== appFilePath) return;
      updateProjectFile(appFilePath, value, 'done');
      setGeneratedCodeDirect(value);
    },
    [appFilePath, activeFilePath, updateProjectFile, setGeneratedCodeDirect],
  );

  const writingFile = projectFiles.find(f => f.status === 'writing');
  const isStreamingThisFile = activeFile?.status === 'writing';

  /** Pendant la génération : suivre la fin du code dans Monaco (pas de scroll manuel). */
  useEffect(() => {
    if (!isStreamingThisFile) return;
    const ed = monacoRef.current;
    if (!ed) return;
    const tick = () => {
      const model = ed.getModel();
      if (!model) return;
      const line = Math.max(1, model.getLineCount());
      ed.revealLine(line);
      ed.setScrollTop(ed.getScrollHeight());
    };
    const id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [activeContent, isStreamingThisFile]);

  /** Arborescence : garder le fichier actif / en écriture visible. */
  useEffect(() => {
    const path = activeFilePath || writingFile?.path;
    if (!path) return;
    const el = fileItemRefs.current.get(path);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeFilePath, writingFile?.path]);

  const setFileTreeItemRef = useCallback((path: string, el: HTMLButtonElement | null) => {
    if (el) fileItemRefs.current.set(path, el);
    else fileItemRefs.current.delete(path);
  }, []);

  const doneCount = projectFiles.filter(f => f.status === 'done').length;
  const totalCount = projectFiles.length;
  const progress = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <div className={styles.ideContainer}>
      {/* File Tree */}
      <div className={styles.ideFileTree}>
        <div className={styles.ideFileTreeHeader}>
          <FolderOpen size={14} style={{ color: 'var(--neon-cyan)' }} />
          <span className={styles.ideFileTreeTitle}>Projet</span>
        </div>
        <div className={styles.ideFileTreeBody}>
          {folders.map((group) => (
            <div key={group.folder}>
              {group.folder !== '/' && (
                <div className={styles.ideFolderItem}>
                  <FolderOpen size={12} />
                  {group.folder}
                </div>
              )}
              <AnimatePresence>
                {group.files.map((file, i) => {
                  const fileName = file.path.split('/').pop() || file.path;
                  const isActive = activeFilePath === file.path;
                  const indent = group.folder !== '/' ? { paddingLeft: 36 } : {};

                  const statusClass = file.status === 'writing' ? styles.ideFileItemWriting
                    : file.status === 'done' ? styles.ideFileItemDone
                    : styles.ideFileItemPending;

                  return (
                    <motion.button
                      key={file.path}
                      ref={(el) => setFileTreeItemRef(file.path, el)}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.03, duration: 0.2 }}
                      className={`${styles.ideFileItem} ${isActive ? styles.ideFileItemActive : ''} ${statusClass}`}
                      style={indent}
                      onClick={() => setActiveFilePath(file.path)}
                    >
                      <span className={styles.ideFileIcon}>{getFileIcon(file.path)}</span>
                      <span className={styles.ideFileName}>{fileName}</span>
                      <span className={styles.ideFileStatus}>
                        {file.status === 'writing' && (
                          <span className={styles.ideStatusWriting} />
                        )}
                        {file.status === 'done' && (
                          <span className={styles.ideStatusDone} />
                        )}
                        {file.status === 'pending' && (
                          <span className={styles.ideStatusPending} />
                        )}
                      </span>
                    </motion.button>
                  );
                })}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>

      {/* Editor */}
      <div className={styles.ideEditor}>
        <div className={styles.ideEditorHeader}>
          <span className={styles.ideEditorTab}>
            {activeFile ? (
              <>
                {getFileIcon(activeFile.path)}
                {activeFile.path.split('/').pop()}
              </>
            ) : (
              'No file selected'
            )}
          </span>
          {activeFile?.status === 'writing' && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className={`${styles.ideEditorStatus} ${styles.ideEditorStatusWriting}`}
            >
              <Loader2 size={10} className="animate-spin" style={{ display: 'inline', marginRight: 4 }} />
              Writing
            </motion.span>
          )}
          {activeFile?.status === 'done' && (
            <span className={`${styles.ideEditorStatus} ${styles.ideEditorStatusDone}`}>
              <Check size={10} style={{ display: 'inline', marginRight: 4 }} />
              {isAppEditable ? 'Éditable' : 'Done'}
            </span>
          )}
        </div>

        <div className={styles.ideEditorBody}>
          <Editor
            key={activeFilePath ?? 'none'}
            height="100%"
            language={activeFile ? getLanguage(activeFile.path) : 'plaintext'}
            value={activeContent}
            onMount={(editor) => {
              monacoRef.current = editor;
            }}
            onChange={isAppEditable ? handleEditorChange : undefined}
            theme="vs-dark"
            options={{
              minimap: { enabled: false },
              fontSize: 13,
              readOnly: !isAppEditable,
              automaticLayout: true,
              fontFamily: 'JetBrains Mono, Fira Code, monospace',
              padding: { top: 16, bottom: 16 },
              lineNumbersMinChars: 3,
              wordWrap: 'on',
              scrollBeyondLastLine: false,
            }}
          />
        </div>

        {!hideProgress && (
          <div className={styles.ideProgress}>
            <span className={styles.ideProgressLabel}>
              {writingFile
                ? `Writing ${writingFile.path.split('/').pop()}...`
                : doneCount === totalCount && totalCount > 0
                  ? `${totalCount} files generated`
                  : `${doneCount}/${totalCount} files`
              }
            </span>
            <div className={styles.ideProgressBar}>
              <div
                className={styles.ideProgressBarInner}
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className={styles.ideProgressLabel}>{progress}%</span>
          </div>
        )}
      </div>
    </div>
  );
}
