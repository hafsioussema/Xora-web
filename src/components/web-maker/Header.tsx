'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Zap, Layout, Code, Split, Download, X, ArrowLeft,
  Undo2, Redo2, Monitor, Tablet, Smartphone, RotateCcw, FolderDown,
} from 'lucide-react';
import { useWebMakerStore, ViewMode, DeviceFrame } from '@/src/store/webMakerStore';
import { findAppFilePath } from '@/src/lib/webMakerTemplates';
import { ExportModal } from './ExportModal';
import Link from 'next/link';
import styles from '@/app/web-maker/web-maker.module.css';

interface WebMakerHeaderProps {
  onClose?: () => void;
}

export function WebMakerHeader({ onClose }: WebMakerHeaderProps) {
  const {
    viewMode, setViewMode,
    deviceFrame, setDeviceFrame,
    generatedCode,
    projectFiles,
    activeFilePath,
    undo, redo, canUndo, canRedo,
    reset,
    isGenerating,
  } = useWebMakerStore();

  const [exportOpen, setExportOpen] = useState(false);

  const exportSingleFile = () => {
    let content = generatedCode;
    let filename = 'App.js';

    if (projectFiles.length > 0) {
      const byActive =
        activeFilePath && projectFiles.find((f) => f.path === activeFilePath);
      if (byActive) {
        content = byActive.content;
        filename = activeFilePath.split('/').pop() || filename;
      } else {
        const appPath = findAppFilePath(projectFiles);
        const byApp = appPath ? projectFiles.find((f) => f.path === appPath) : null;
        if (byApp && appPath) {
          content = byApp.content;
          filename = appPath.split('/').pop() || filename;
        }
      }
    }

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const viewModes: { mode: ViewMode; icon: React.ReactNode; label: string }[] = [
    { mode: 'preview', icon: <Layout size={14} />, label: 'Preview' },
    { mode: 'split', icon: <Split size={14} />, label: 'Split' },
    { mode: 'code', icon: <Code size={14} />, label: 'Code' },
  ];

  const deviceFrames: { frame: DeviceFrame; icon: React.ReactNode; title: string }[] = [
    { frame: 'desktop', icon: <Monitor size={14} />, title: 'Desktop' },
    { frame: 'tablet', icon: <Tablet size={14} />, title: 'Tablet' },
    { frame: 'mobile', icon: <Smartphone size={14} />, title: 'Mobile' },
  ];

  return (
    <>
      <motion.header
        initial={{ y: -10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className={styles.headerBar}
      >
        {/* Left: Logo & Branding */}
        <div className={styles.headerLeft}>
          <Link href="/dashboard" className={styles.backBtn}>
            <ArrowLeft size={16} />
          </Link>
          <div className={styles.headerLogo}>
            <Zap size={18} />
          </div>
          <div>
            <h1 className={styles.headerTitle}>
              Prompt<span className={styles.headerAccent}>Chain</span>
            </h1>
            <p className={styles.headerSub}>Web Studio</p>
          </div>
        </div>

        {/* Center: View Toggle + Device Frames */}
        <div className={styles.headerCenter}>
          <motion.div
            className={styles.viewToggle}
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.15 }}
          >
            {viewModes.map(({ mode, icon, label }) => {
              const lockedDuringGen = isGenerating && mode !== 'code';
              return (
                <button
                  key={mode}
                  type="button"
                  disabled={lockedDuringGen}
                  title={
                    lockedDuringGen
                      ? 'Available when generation finishes'
                      : undefined
                  }
                  onClick={() => setViewMode(mode)}
                  className={`${styles.viewBtn} ${viewMode === mode ? styles.viewBtnActive : ''} ${lockedDuringGen ? styles.viewBtnLocked : ''}`}
                >
                  {icon}
                  {label}
                </button>
              );
            })}
          </motion.div>

          {viewMode !== 'code' && (
            <motion.div
              className={styles.deviceToggle}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              {deviceFrames.map(({ frame, icon, title }) => (
                <button
                  key={frame}
                  onClick={() => setDeviceFrame(frame)}
                  className={`${styles.deviceBtn} ${deviceFrame === frame ? styles.deviceBtnActive : ''}`}
                  title={title}
                >
                  {icon}
                </button>
              ))}
            </motion.div>
          )}
        </div>

        {/* Right: Actions */}
        <div className={styles.headerActions}>
          <button
            onClick={undo}
            disabled={!canUndo()}
            className={styles.historyBtn}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={15} />
          </button>
          <button
            onClick={redo}
            disabled={!canRedo()}
            className={styles.historyBtn}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 size={15} />
          </button>

          <div className={styles.historyDivider} />

          <button
            onClick={reset}
            className={styles.historyBtn}
            title="Reset"
          >
            <RotateCcw size={14} />
          </button>

          {viewMode === 'code' && (
            <>
              <div className={styles.historyDivider} />
              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={exportSingleFile}
                className={styles.historyBtn}
                title="Download the file open in the editor"
              >
                <Download size={15} />
              </motion.button>
            </>
          )}

          {viewMode !== 'code' && <div className={styles.historyDivider} />}

          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setExportOpen(true)}
            className={styles.exportBtn}
          >
            <FolderDown size={15} />
            Project ZIP
          </motion.button>

          {onClose && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={onClose}
              className={styles.closeBtn}
            >
              <X size={18} />
            </motion.button>
          )}
        </div>
      </motion.header>

      <ExportModal isOpen={exportOpen} onClose={() => setExportOpen(false)} />
    </>
  );
}
