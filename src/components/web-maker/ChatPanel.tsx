'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Wand2, ArrowUp } from 'lucide-react';
import { useWebMakerStore } from '@/src/store/webMakerStore';
import { WEBMAKER_CODEGEN_MODELS } from '@/src/lib/webMakerModels';
import { v4 as uuidv4 } from 'uuid';
import styles from '@/app/web-maker/web-maker.module.css';

interface ChatPanelProps {
  onSendMessage: (message: string) => void;
}

export function ChatPanel({ onSendMessage }: ChatPanelProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState('');
  const { isGenerating, messages, addMessage, codegenModelId, setCodegenModelId } =
    useWebMakerStore();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isGenerating) return;

    const userMessage = {
      id: uuidv4(),
      role: 'user' as const,
      content: input.trim(),
      timestamp: Date.now(),
    };

    addMessage(userMessage);
    onSendMessage(input.trim());
    setInput('');
  }, [input, isGenerating, onSendMessage, addMessage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as any);
    }
  };

  const handleSuggestion = (prompt: string) => {
    onSendMessage(prompt);
    addMessage({
      id: uuidv4(),
      role: 'user',
      content: prompt,
      timestamp: Date.now(),
    });
  };

  return (
    <div className={styles.chatInner}>
      {/* Header */}
      <div className={styles.chatHeader}>
        <div className={styles.chatHeaderLeft}>
          <div className={styles.chatHeaderIcon}>
            <Wand2 size={18} />
          </div>
          <div>
            <p className={styles.chatHeaderTitle}>Créateur UI</p>
            <p className={styles.chatHeaderSub}>Describe & Generate</p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className={styles.messagesArea}>
        <AnimatePresence initial={false}>
          {messages.length === 0 && !isGenerating && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className={styles.emptyState}
            >
              <div className={styles.emptyIcon}>
                <Wand2 size={28} />
              </div>
              <h3 className={styles.emptyTitle}>Bienvenue au Web Creator</h3>
              <p className={styles.emptyDesc}>
                Décrivez l&apos;interface que vous souhaitez créer et laissez l&apos;IA se charger du reste
              </p>
            </motion.div>
          )}

          {messages.map((message) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, x: message.role === 'user' ? 20 : -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 120, damping: 18 }}
              className={`${styles.messageRow} ${message.role === 'user' ? styles.messageRowUser : ''}`}
            >
              <div
                className={`${styles.messageAvatar} ${
                  message.role === 'user' ? styles.messageAvatarUser : styles.messageAvatarAi
                }`}
              >
                {message.role === 'user' ? 'U' : 'AI'}
              </div>
              <div
                className={`${styles.messageBubble} ${
                  message.role === 'user' ? styles.messageBubbleUser : styles.messageBubbleAi
                }`}
              >
                {message.content}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Streaming */}
        {isGenerating && (
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className={styles.messageRow}
          >
            <div className={`${styles.messageAvatar} ${styles.messageAvatarAi}`}>
              <Loader2 size={14} className="animate-spin" />
            </div>
            <div className={`${styles.messageBubble} ${styles.messageBubbleAi}`}>
              <div className={styles.streamingDots}>
                <span className={styles.streamDot} />
                <span className={styles.streamDot} />
                <span className={styles.streamDot} />
              </div>
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className={styles.inputArea}>
        {!isGenerating && messages.length < 2 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={styles.suggestions}
          >
            <button
              className={styles.suggestionBtn}
              onClick={() => handleSuggestion('Application e-commerce')}
            >
              <span className={styles.suggestionIcon}>🛒</span>
              Application e-commerce
            </button>
            <button
              className={styles.suggestionBtn}
              onClick={() => handleSuggestion('Dashboard analytics SaaS')}
            >
              <span className={styles.suggestionIcon}>📊</span>
              Dashboard analytics SaaS
            </button>
            <button
              className={styles.suggestionBtn}
              onClick={() => handleSuggestion('Plateforme de gestion de projets')}
            >
              <span className={styles.suggestionIcon}>📋</span>
              Gestion de projets
            </button>
            <button
              className={styles.suggestionBtn}
              onClick={() => handleSuggestion('CRM pour entreprise')}
            >
              <span className={styles.suggestionIcon}>🏢</span>
              CRM entreprise
            </button>
          </motion.div>
        )}

        <form onSubmit={handleSubmit}>
          <div className={styles.modelSelectRow}>
            <label className={styles.modelSelectLabel} htmlFor="webmaker-gemini-model">
              Modèle Gemini
            </label>
            <select
              id="webmaker-gemini-model"
              className={styles.modelSelect}
              value={codegenModelId}
              onChange={(e) => setCodegenModelId(e.target.value)}
              disabled={isGenerating}
            >
              {WEBMAKER_CODEGEN_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.inputWrapper}>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Décrivez votre interface..."
              disabled={isGenerating}
              rows={1}
              className={styles.inputField}
            />
            <button
              type="submit"
              disabled={isGenerating || !input.trim()}
              className={styles.sendBtn}
            >
              {isGenerating ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <ArrowUp size={16} />
              )}
            </button>
          </div>
        </form>

        <p className={styles.inputHint}>
          <kbd>Enter</kbd> pour envoyer
        </p>
      </div>
    </div>
  );
}
