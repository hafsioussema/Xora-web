'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AnimatedBackground from '@/app/components/AnimatedBackground';
import AgentInterface from '@/components/chat/AgentInterface';
import { Bot, Sparkles, ShieldCheck, Zap, ArrowLeft, Trash2 } from 'lucide-react';
import { apiService } from '@/services/api';
import { toast } from 'sonner';
import styles from './chat.module.css';

export default function ChatPage() {
  const router = useRouter();

  const handleClearHistory = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to clear all chat history? This action cannot be undone.'
    );
    if (!confirmed) return;

    try {
      await apiService.clearOmniChatHistory();
      toast.success('Chat history cleared successfully');
      // Reload page to show welcome message
      window.location.reload();
    } catch (error) {
      toast.error('Failed to clear chat history');
    }
  };

  return (
    <div className={styles.pageContainer}>
      <AnimatedBackground />
      
      <main className={styles.main}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <button 
              className={styles.backButton}
              onClick={() => router.push('/dashboard')}
              title="Back to Dashboard"
            >
              <ArrowLeft size={20} />
              <span>Dashboard</span>
            </button>
          </div>

          <div className={styles.titleWrapper}>
            <div className={styles.iconBox}>
              <Bot size={28} className={styles.iconGlow} />
            </div>
            <div>
              <h1 className={styles.title}>
                Omni-Chain <span className={styles.gradientText}>AI Agent</span>
              </h1>
              <p className={styles.subtitle}>
                Your autonomous Web3 assistant. Ask it to generate, audit, or deploy contracts.
              </p>
            </div>
          </div>

          <div className={styles.headerRight}>
            <button 
              className={styles.clearButton}
              onClick={handleClearHistory}
              title="Clear Chat History"
            >
              <Trash2 size={18} />
              <span>Clear</span>
            </button>
          </div>
        </header>

        <section className={styles.chatSection}>
          <AgentInterface />
        </section>
      </main>
    </div>
  );
}
