/**
 * InputBar Component
 * 
 * Handles user message input with quick prompts and send functionality.
 * 
 * Responsibilities:
 * - Text input for messages
 * - Quick prompt buttons
 * - Send message handling
 * - Loading state indication
 * - Keyboard shortcuts (Enter to send)
 */

import React, { useState, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Send, 
    Sparkles,
    Loader2,
    Zap,
    BarChart3,
    DollarSign,
    TrendingUp,
    ShieldAlert,
    MessageCircle
} from 'lucide-react';
import styles from './InputBar.module.css';

// Types
interface QuickPrompt {
    icon: React.ReactNode;
    label: string;
    prompt: string;
}

interface InputBarProps {
    onSendMessage: (message: string) => void;
    isLoading?: boolean;
    disabled?: boolean;
    placeholder?: string;
}

// Quick prompt templates — Multi-symbol (BTC, ETH, HBAR)
const QUICK_PROMPTS: QuickPrompt[] = [
    { 
        icon: <DollarSign className={styles.quickIcon} />, 
        label: 'BTC Price', 
        prompt: 'What is the current price of BTC?' 
    },
    { 
        icon: <BarChart3 className={styles.quickIcon} />, 
        label: 'ETH Prediction', 
        prompt: 'What is the AI prediction for ETH?' 
    },
    { 
        icon: <Zap className={styles.quickIcon} />, 
        label: 'Buy 500 HBAR', 
        prompt: 'Buy 500 HBAR' 
    },
    { 
        icon: <TrendingUp className={styles.quickIcon} />, 
        label: 'My Portfolio', 
        prompt: 'Show my portfolio' 
    },
    { 
        icon: <ShieldAlert className={styles.quickIcon} />, 
        label: 'BTC Risk', 
        prompt: 'What is the risk level for BTC?' 
    },
    { 
        icon: <MessageCircle className={styles.quickIcon} />, 
        label: 'HBAR Market', 
        prompt: 'Explain the current HBAR market conditions' 
    },
];

export const InputBar: React.FC<InputBarProps> = ({
    onSendMessage,
    isLoading = false,
    disabled = false,
    placeholder = 'Ask me anything about trading...',
}) => {
    const [inputValue, setInputValue] = useState('');
    const [showQuickPrompts, setShowQuickPrompts] = useState(true);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    // Auto-resize textarea
    const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setInputValue(e.target.value);
        
        // Show/hide quick prompts based on input
        setShowQuickPrompts(e.target.value.length === 0);
        
        // Auto-resize
        const textarea = textareaRef.current;
        if (textarea) {
            textarea.style.height = 'auto';
            textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
        }
    }, []);

    // Handle send
    const handleSend = useCallback(() => {
        if (inputValue.trim() && !isLoading && !disabled) {
            onSendMessage(inputValue.trim());
            setInputValue('');
            
            // Reset textarea height
            if (textareaRef.current) {
                textareaRef.current.style.height = 'auto';
            }
            
            // Hide quick prompts after sending
            setShowQuickPrompts(false);
        }
    }, [inputValue, isLoading, disabled, onSendMessage]);

    // Handle quick prompt click
    const handleQuickPrompt = useCallback((prompt: string) => {
        setInputValue(prompt);
        setShowQuickPrompts(false);
        
        // Focus textarea
        textareaRef.current?.focus();
    }, []);

    // Handle keyboard shortcuts
    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    }, [handleSend]);

    // Memoize quick prompts for performance
    const quickPromptsList = useMemo(() => 
        QUICK_PROMPTS.slice(0, 6), 
        []
    );

    return (
        <div className={styles.inputBar}>
            {/* Quick Prompts */}
            <AnimatePresence>
                {showQuickPrompts && !isLoading && (
                    <motion.div 
                        className={styles.quickPrompts}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                    >
                        <div className={styles.quickPromptsHeader}>
                            <Sparkles size={14} />
                            <span>Quick actions</span>
                        </div>
                        <div className={styles.quickPromptsList}>
                            {quickPromptsList.map((item, index) => (
                                <button
                                    key={index}
                                    onClick={() => handleQuickPrompt(item.prompt)}
                                    className={styles.quickPromptButton}
                                    disabled={disabled}
                                >
                                    {item.icon}
                                    <span>{item.label}</span>
                                </button>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Input Container */}
            <div className={styles.inputContainer}>
                <textarea
                    ref={textareaRef}
                    value={inputValue}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    disabled={disabled || isLoading}
                    className={styles.textarea}
                    rows={1}
                />
                
                <button
                    onClick={handleSend}
                    disabled={!inputValue.trim() || isLoading || disabled}
                    className={styles.sendButton}
                    title="Send message"
                >
                    {isLoading ? (
                        <Loader2 size={18} className={styles.spinner} />
                    ) : (
                        <Send size={18} />
                    )}
                </button>
            </div>

            {/* Hint */}
            <div className={styles.hint}>
                Press <kbd>Enter</kbd> to send, <kbd>shift + enter</kbd> for new line
            </div>
        </div>
    );
};

export default InputBar;
