'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Wand2, ArrowUp } from 'lucide-react';
import { useWebMakerStore } from '@/src/store/webMakerStore';
import { WEBMAKER_CODEGEN_MODELS } from '@/src/lib/webMakerModels';
import { apiService, WebMakerBillingStatus } from '@/src/services/api';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
import { v4 as uuidv4 } from 'uuid';
import styles from '@/app/web-maker/web-maker.module.css';

interface ChatPanelProps {
  onSendMessage: (message: string) => void;
}

const PROMPT_SUGGESTIONS: { prompt: string; label: string; icon: string }[] = [
  { prompt: 'E-commerce application', label: 'E-commerce app', icon: '🛒' },
  { prompt: 'Dashboard analytics SaaS', label: 'Analytics dashboard', icon: '📊' },
  { prompt: 'Project management platform', label: 'Project management', icon: '📋' },
  { prompt: 'Enterprise CRM', label: 'Enterprise CRM', icon: '🏢' },
  { prompt: 'SaaS landing page with pricing and testimonials', label: 'SaaS landing page', icon: '🚀' },
  { prompt: 'Personal portfolio with projects and contact form', label: 'Portfolio site', icon: '✨' },
  { prompt: 'Restaurant menu and table booking UI', label: 'Restaurant / booking', icon: '🍽️' },
  { prompt: 'Fitness tracker with workouts and progress charts', label: 'Fitness tracker', icon: '💪' },
  { prompt: 'Crypto wallet dashboard with balances and history', label: 'Crypto dashboard', icon: '₿' },
  { prompt: 'Social feed with posts, likes, and comments', label: 'Social feed', icon: '💬' },
  { prompt: 'Real estate listings with map and filters', label: 'Real estate', icon: '🏠' },
  { prompt: 'Learning platform with courses and progress', label: 'Online courses', icon: '📚' },
  { prompt: 'Music player with playlist and queue', label: 'Music player', icon: '🎵' },
  { prompt: 'Weather app with weekly forecast', label: 'Weather app', icon: '🌤️' },
  { prompt: 'Invoice and billing admin for freelancers', label: 'Invoicing', icon: '🧾' },
];

export function ChatPanel({ onSendMessage }: ChatPanelProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState('');
  const [billing, setBilling] = useState<WebMakerBillingStatus | null>(null);
  const [billingLoading, setBillingLoading] = useState(false);
  const { isGenerating, messages, addMessage, codegenModelId, setCodegenModelId } =
    useWebMakerStore();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const refreshBillingStatus = useCallback(() => {
    setBillingLoading(true);
    apiService
      .getWebMakerBillingStatus()
      .then((status) => setBilling(status))
      .catch(() => setBilling(null))
      .finally(() => setBillingLoading(false));
  }, []);

  useEffect(() => {
    refreshBillingStatus();
  }, [refreshBillingStatus]);

  useEffect(() => {
    if (!isGenerating) {
      refreshBillingStatus();
    }
  }, [isGenerating, messages.length, refreshBillingStatus]);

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
            <p className={styles.chatHeaderTitle}>UI Creator</p>
            <p className={styles.chatHeaderSub}>Describe & Generate</p>
          </div>
        </div>
        {billing && (
          <div className={styles.billingBadge}>
            {billingLoading
              ? 'Updating...'
              : billing.nextChargeType === 'trial'
                ? `Free trial: ${billing.freeTrialUsed}/${billing.freeTrialLimit}`
                : `Next: ${billing.pcttCost} ${TOKEN_SYMBOL}`}
          </div>
        )}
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
              <h3 className={styles.emptyTitle}>Welcome to Web Creator</h3>
              <p className={styles.emptyDesc}>
                Describe the interface you want to build and let the AI handle the rest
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
        {!isGenerating && !input.trim() && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={styles.suggestions}
          >
            <p className={styles.suggestionsHint}>Try an idea or describe your own</p>
            {PROMPT_SUGGESTIONS.map(({ prompt, label, icon }) => (
              <button
                key={prompt}
                type="button"
                className={styles.suggestionBtn}
                onClick={() => handleSuggestion(prompt)}
              >
                <span className={styles.suggestionIcon}>{icon}</span>
                {label}
              </button>
            ))}
          </motion.div>
        )}

        <form onSubmit={handleSubmit}>
          <div className={styles.modelSelectRow}>
            <label className={styles.modelSelectLabel} htmlFor="webmaker-gemini-model">
              Gemini model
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
              placeholder="Describe your interface..."
              disabled={isGenerating}
              rows={1}
              className={styles.inputField}
            />
            <button
              type="submit"
              disabled={isGenerating || !input.trim() || (billing ? !billing.canGenerate : false)}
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
          <kbd>Enter</kbd> to send
          {billing && ` · Balance: ${billing.pcttBalance} ${TOKEN_SYMBOL}`}
        </p>
      </div>
    </div>
  );
}
