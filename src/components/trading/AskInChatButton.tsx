'use client';

import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useTradingStore } from '@/store/useTradingStore';
import type { PendingPromptMode } from '@/store/useTradingStore';
import styles from './trading.module.css';

interface AskInChatButtonProps {
    /** The dynamic prompt to send to chat — should include live data */
    prompt: string;
    /** Accessibility label */
    label?: string;
    mode?: PendingPromptMode;
}

export default function AskInChatButton({
    prompt,
    label = 'Ask AI',
    mode = 'continue',
}: AskInChatButtonProps) {
    const { setActiveTab, setPendingPrompt } = useTradingStore();
    const [sent, setSent] = useState(false);

    useEffect(() => {
        if (!sent) return;
        const timer = window.setTimeout(() => setSent(false), 1200);
        return () => window.clearTimeout(timer);
    }, [sent]);

    const handleClick = () => {
        setPendingPrompt({ prompt, mode });
        setActiveTab('chat');
        setSent(true);
    };

    const compactLabel =
        /^ask ai\s+(about|to)\b/i.test(label) ? 'Ask AI' : label;

    return (
        <span className={styles.askAiWrap}>
            <button
                className={styles.askAiActionButton}
                onClick={handleClick}
                title={label}
                aria-label={label}
                type="button"
            >
                <MessageCircle size={13} />
                <span>{sent ? 'Sent to AI' : compactLabel}</span>
            </button>
        </span>
    );
}
