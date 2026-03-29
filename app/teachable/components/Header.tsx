'use client';

import { memo } from 'react';
import { BrainCircuit, Zap } from 'lucide-react';
import type { HeaderProps } from '../types';
import { Home } from 'lucide-react';
import styles from '../teachable.module.css';

/**
 * Page Header Component
 * Contains navigation, title, subtitle, and modality selector
 */
export const Header = memo(function Header({
  projectName,
  modality,
  onProjectNameChange,
  onModalityChange,
}: HeaderProps) {
  return (
    <header className={styles.header}>
      {/* Navigation Bar */}
      <div className={styles.navBar}>
        <a
          href="/dashboard"
          className={styles.dashboardLink}
        >
          <Home size={18} strokeWidth={2.5} /> Dashboard
        </a>

        {/* Toggle Pill */}
        <div className={styles.togglePill}>
          <div className={styles.toggleActive}>
            <BrainCircuit size={16} /> Free Teachable
          </div>
          <a href="/nft-generator" className={styles.toggleInactive}>
            <Zap size={16} /> Pre-Trained
          </a>
        </div>
      </div>

      {/* Title & Subtitle */}
      <div className={styles.titleSection}>
        <input
          type="text"
          value={projectName}
          onChange={(e) => onProjectNameChange(e.target.value)}
          className={styles.projectNameInput}
          placeholder="Untitled Project"
          aria-label="Project name"
        />
        <p className={styles.subtitle}>
          Train a custom AI directly in your browser without writing code.
        </p>
      </div>

      {/* Modality Selector */}
      <div className={styles.modalitySelector}>
        {[
          { key: 'image' as const, icon: '📷', label: 'Image' },
          { key: 'audio' as const, icon: '🎤', label: 'Audio' },
          { key: 'pose' as const, icon: '🧍', label: 'Pose' },
        ].map(m => (
          <button
            key={m.key}
            className={`${styles.modalityTab} ${modality === m.key ? styles.modalityActive : ''}`}
            onClick={() => onModalityChange(m.key)}
            aria-label={`Select ${m.label} modality`}
            aria-pressed={modality === m.key}
          >
            <span className={styles.modalityIcon}>{m.icon}</span>
            {m.label}
          </button>
        ))}
      </div>
    </header>
  );
});

// Additional CSS for new styles
export const headerStyles = `
.navBar {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 2rem;
  position: relative;
}

.dashboardLink {
  position: absolute;
  left: 0;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  color: #00f0ff;
  text-decoration: none;
  font-weight: 600;
  font-size: 0.95rem;
  padding: 0.5rem 1rem;
  border-radius: 12px;
  background: transparent;
  border: 1px solid #1e293b;
  transition: all 0.2s;
}

.dashboardLink:hover {
  border-color: #00f0ff;
  background: rgba(0, 240, 255, 0.05);
}

.togglePill {
  display: flex;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.05);
  padding: 4px;
  border-radius: 99px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(10px);
  position: relative;
  z-index: 10;
}

.toggleActive {
  padding: 8px 24px;
  border-radius: 99px;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: default;
  background: linear-gradient(135deg, #8b5cf6 0%, #00f0ff 100%);
  color: white;
  display: flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 2px 10px rgba(139, 92, 246, 0.3);
}

.toggleInactive {
  padding: 8px 24px;
  border-radius: 99px;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  color: #94a3b8;
  display: flex;
  align-items: center;
  gap: 8px;
  text-decoration: none;
  transition: color 0.2s;
}

.toggleInactive:hover {
  color: #e2e8f0;
}

.titleSection {
  text-align: center;
  margin-bottom: 1.5rem;
}

.projectNameInput {
  font-size: 2rem;
  font-weight: 800;
  background: transparent;
  border: none;
  border-bottom: 2px dashed rgba(255, 255, 255, 0.2);
  color: white;
  text-align: center;
  width: 100%;
  max-width: 400px;
  padding: 0.5rem;
  margin-bottom: 0.5rem;
  outline: none;
  transition: border-color 0.2s;
}

.projectNameInput:focus {
  border-bottom-color: #8b5cf6;
}

.projectNameInput::placeholder {
  color: rgba(255, 255, 255, 0.3);
}

.modalityIcon {
  font-size: 1.1em;
}
`;
