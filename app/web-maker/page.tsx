'use client';

import { useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import { WebMakerHeader } from '@/src/components/web-maker/Header';
import { ChatPanel } from '@/src/components/web-maker/ChatPanel';
import { PreviewPanel } from '@/src/components/web-maker/PreviewPanel';
import { ConfigModal } from '@/src/components/web-maker/ConfigModal';
import { useWebMakerStore } from '@/src/store/webMakerStore';
import { useWebMakerSocket } from '@/src/hooks/useWebMakerSocket';
import styles from './web-maker.module.css';

export default function WebMakerPage() {
  const { viewMode, undo, redo } = useWebMakerStore();
  const { sendPrompt } = useWebMakerSocket();

  const handleSendMessage = useCallback((message: string) => {
    const context = '';
    sendPrompt(message, context);
  }, [sendPrompt]);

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
    </div>
  );
}
