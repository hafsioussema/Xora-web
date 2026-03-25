'use client';

import { useEffect, useState } from 'react';
import AnimatedBackground from '@/app/components/AnimatedBackground';
import AgentInterface from '@/components/chat/AgentInterface';
import { Bot, Sparkles, ShieldCheck, Zap } from 'lucide-react';
import styles from './chat.module.css';

export default function ChatPage() {
  return (
    <div className={styles.pageContainer}>
      <AnimatedBackground />
      
      <main className={styles.main}>
        <header className={styles.header}>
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
          <div className={styles.badges}>
            <span className={styles.badge}><Sparkles size={14}/> LLM Powered</span>
            <span className={styles.badge}><ShieldCheck size={14}/> Auto-Audit</span>
            <span className={styles.badge}><Zap size={14}/> On-Chain Ready</span>
          </div>
        </header>

        <section className={styles.chatSection}>
          <AgentInterface />
        </section>
      </main>
    </div>
  );
}
