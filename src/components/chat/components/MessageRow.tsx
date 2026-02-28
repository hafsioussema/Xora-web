/**
 * MessageRow Component
 * 
 * Displays a single chat message with appropriate styling based on role.
 * Handles markdown rendering, tool badges, and source indicators.
 * 
 * Responsibilities:
 * - Render user and assistant messages
 * - Display tool execution badges
 * - Show confidence scores and sources
 * - Handle message actions (copy, delete)
 */

import React, { useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { 
    Bot, 
    User, 
    Copy, 
    Trash2, 
    Check,
    AlertTriangle,
    Terminal
} from 'lucide-react';
import styles from './MessageRow.module.css';

// Types (should be in separate types file)
interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    engine?: 'ollama' | 'fallback' | 'unknown';
    confidence?: number;
    sources?: string[];
    tool?: string;
    toolOutput?: any;
    thought?: string;
    timestamp: Date;
}

interface MessageRowProps {
    message: Message;
    onDelete?: (messageId: string) => void;
    onCopy?: (content: string) => void;
}

// Source labels mapping
const SOURCE_LABELS: Record<string, string> = {
    greeting_response: 'Greeting',
    fallback_parser: 'Local parser',
    rag_history: 'RAG history',
    market_data: 'Market data',
    ml_prediction: 'Prediction',
    risk_engine: 'Risk',
};

// Tool badge labels
const TOOL_LABELS: Record<string, string> = {
    get_price: 'Price Lookup',
    buy: 'Buy Order',
    sell: 'Sell Order',
    portfolio: 'Portfolio',
    predict: 'AI Prediction',
    risk: 'Risk Analysis',
    explain: 'Market Analysis',
};

// Lightweight Markdown Renderer
function renderMarkdown(text: string): React.ReactNode {
    if (!text) return text;

    const lines = text.split('\n');
    const elements: React.ReactNode[] = [];
    let inCodeBlock = false;
    let codeLines: string[] = [];

    const processInline = (line: string): React.ReactNode => {
        const parts: React.ReactNode[] = [];
        const regex = /(\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`)/g;
        let lastIndex = 0;
        let match;

        while ((match = regex.exec(line)) !== null) {
            if (match.index > lastIndex) {
                parts.push(line.slice(lastIndex, match.index));
            }
            if (match[2]) {
                parts.push(<strong key={match.index}><em>{match[2]}</em></strong>);
            } else if (match[3]) {
                parts.push(<strong key={match.index}>{match[3]}</strong>);
            } else if (match[5]) {
                parts.push(<code key={match.index} className={styles.inlineCode}>{match[5]}</code>);
            }
            lastIndex = regex.lastIndex;
        }

        if (lastIndex < line.length) {
            parts.push(line.slice(lastIndex));
        }

        return parts.length > 0 ? <span>{parts}</span> : line;
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        if (line.startsWith('```')) {
            if (inCodeBlock) {
                elements.push(
                    <pre key={i} className={styles.codeBlock}>
                        <code>{codeLines.join('\n')}</code>
                    </pre>
                );
                codeLines = [];
            }
            inCodeBlock = !inCodeBlock;
            continue;
        }

        if (inCodeBlock) {
            codeLines.push(line);
            continue;
        }

        if (line.startsWith('• ') || line.startsWith('- ')) {
            elements.push(<li key={i}>{processInline(line.slice(2))}</li>);
            continue;
        }

        if (line.trim()) {
            elements.push(<p key={i}>{processInline(line)}</p>);
        }
    }

    return elements;
}

export const MessageRow: React.FC<MessageRowProps> = ({
    message,
    onDelete,
    onCopy,
}) => {
    const [copied, setCopied] = React.useState(false);

    const handleCopy = useCallback(() => {
        if (onCopy) {
            onCopy(message.content);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    }, [message.content, onCopy]);

    const handleDelete = useCallback(() => {
        if (onDelete) {
            onDelete(message.id);
        }
    }, [message.id, onDelete]);

    // Memoize rendered content
    const renderedContent = useMemo(() => 
        renderMarkdown(message.content), 
        [message.content]
    );

    const isAssistant = message.role === 'assistant';
    const showToolBadge = isAssistant && message.tool && message.tool !== 'none';

    return (
        <motion.div
            className={`${styles.messageRow} ${isAssistant ? styles.assistant : styles.user}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
        >
            {/* Avatar */}
            <div className={styles.avatar}>
                {isAssistant ? (
                    message.engine === 'fallback' ? (
                        <Terminal size={18} />
                    ) : (
                        <Bot size={18} />
                    )
                ) : (
                    <User size={18} />
                )}
            </div>

            {/* Content */}
            <div className={styles.content}>
                {/* Tool Badge */}
                {showToolBadge && (
                    <div className={styles.toolBadge}>
                        {message.tool && TOOL_LABELS[message.tool] || message.tool}
                    </div>
                )}

                {/* Message Text */}
                <div className={styles.text}>
                    {renderedContent}
                </div>

                {/* Metadata */}
                <div className={styles.metadata}>
                    {/* Confidence */}
                    {message.confidence !== undefined && (
                        <span className={styles.confidence}>
                            {message.confidence > 0.7 ? '🟢' : message.confidence > 0.4 ? '🟡' : '🔴'}
                            {' '}{Math.round(message.confidence * 100)}%
                        </span>
                    )}

                    {/* Sources */}
                    {message.sources && message.sources.length > 0 && (
                        <span className={styles.sources}>
                            {message.sources.map(source => 
                                SOURCE_LABELS[source] || source
                            ).join(', ')}
                        </span>
                    )}

                    {/* Timestamp */}
                    <span className={styles.timestamp}>
                        {new Date(message.timestamp).toLocaleTimeString()}
                    </span>
                </div>

                {/* Actions */}
                {isAssistant && (
                    <div className={styles.actions}>
                        <button 
                            onClick={handleCopy}
                            className={styles.actionButton}
                            title="Copy"
                        >
                            {copied ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                        <button 
                            onClick={handleDelete}
                            className={styles.actionButton}
                            title="Delete"
                        >
                            <Trash2 size={14} />
                        </button>
</div>
                )}
            </div>
        </motion.div>
    );
};

export default MessageRow;
