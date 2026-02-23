'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Send, Bot, User, Terminal, Sparkles,
    TrendingUp, ShieldAlert,
    Zap, MessageCircle, BarChart3, DollarSign,
    Copy, Pencil, Trash2, Plus, FolderOpen, Star,
    Search, ChevronDown, AlertTriangle, Check
} from 'lucide-react';
import { tradingApi } from '@/services/tradingApi';
import styles from './ChatInterface.module.css';

/* â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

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

interface ChatSession {
    session_id: string;
    title: string;
    updated_at?: string;
    preview?: string;
    message_count?: number;
    pinned?: boolean;
}

type ChatModalState =
    | { type: 'delete_message'; messageId: string }
    | { type: 'delete_chat' }
    | { type: 'rename_chat'; value: string }
    | null;

const SOURCE_LABELS: Record<string, string> = {
    greeting_response: 'Greeting',
    fallback_parser: 'Local parser',
    rag_history: 'RAG history',
    market_data: 'Market data',
    ml_prediction: 'Prediction',
    risk_engine: 'Risk',
};

/* â”€â”€â”€ Suggested Prompts â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

const QUICK_PROMPTS = [
    { icon: <DollarSign className="w-4 h-4" />, label: 'Check HBAR Price', prompt: 'What is the current price of HBAR?' },
    { icon: <BarChart3 className="w-4 h-4" />, label: 'AI Prediction', prompt: 'What is the AI prediction for HBAR?' },
    { icon: <Zap className="w-4 h-4" />, label: 'Buy 500 HBAR', prompt: 'Buy 500 HBAR' },
    { icon: <TrendingUp className="w-4 h-4" />, label: 'My Portfolio', prompt: 'Show my portfolio' },
    { icon: <ShieldAlert className="w-4 h-4" />, label: 'Risk Analysis', prompt: 'What is the risk level for HBAR?' },
    { icon: <MessageCircle className="w-4 h-4" />, label: 'Explain Market', prompt: 'Explain the current HBAR market conditions' },
];

/* â”€â”€â”€ Tool Badge Labels â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

const TOOL_LABELS: Record<string, string> = {
    get_price: 'Price Lookup',
    buy: 'Buy Order',
    sell: 'Sell Order',
    portfolio: 'Portfolio',
    predict: 'AI Prediction',
    risk: 'Risk Analysis',
    explain: 'Market Analysis',
};

/* â”€â”€â”€ Lightweight Markdown Renderer â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

function renderMarkdown(text: string): React.ReactNode {
    if (!text) return text;

    const lines = text.split('\n');
    const elements: React.ReactNode[] = [];
    let inCodeBlock = false;
    let codeLines: string[] = [];

    const processInline = (line: string): React.ReactNode => {
        const parts: React.ReactNode[] = [];
        // Match **bold**, *italic*, `code`
        const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`)/g;
        let lastIndex = 0;
        let match;

        while ((match = regex.exec(line)) !== null) {
            if (match.index > lastIndex) {
                parts.push(line.slice(lastIndex, match.index));
            }
            if (match[2]) {
                parts.push(<strong key={match.index}>{match[2]}</strong>);
            } else if (match[3]) {
                parts.push(<em key={match.index}>{match[3]}</em>);
            } else if (match[4]) {
                parts.push(<code key={match.index}>{match[4]}</code>);
            }
            lastIndex = match.index + match[0].length;
        }

        if (lastIndex < line.length) {
            parts.push(line.slice(lastIndex));
        }

        return parts.length > 0 ? parts : line;
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        if (line.startsWith('```')) {
            if (inCodeBlock) {
                elements.push(<pre key={`code-${i}`}>{codeLines.join('\n')}</pre>);
                codeLines = [];
                inCodeBlock = false;
            } else {
                inCodeBlock = true;
            }
            continue;
        }

        if (inCodeBlock) {
            codeLines.push(line);
            continue;
        }

        if (line.startsWith('- ') || line.startsWith('* ')) {
            elements.push(<li key={i}>{processInline(line.slice(2))}</li>);
        } else if (/^\d+\.\s/.test(line)) {
            elements.push(<li key={i}>{processInline(line.replace(/^\d+\.\s/, ''))}</li>);
        } else {
            elements.push(
                <React.Fragment key={i}>
                    {processInline(line)}
                    {i < lines.length - 1 && <br />}
                </React.Fragment>
            );
        }
    }

    if (inCodeBlock && codeLines.length > 0) {
        elements.push(<pre key="code-end">{codeLines.join('\n')}</pre>);
    }

    return elements;
}

/* â”€â”€â”€ Date Grouping Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

function getDateGroup(dateStr?: string): string {
    if (!dateStr) return 'Older';
    const d = new Date(dateStr);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    if (d >= today) return 'Today';
    if (d >= yesterday) return 'Yesterday';
    if (d >= weekAgo) return 'This Week';
    return 'Older';
}

function groupSessions(sessions: ChatSession[]): { label: string; items: ChatSession[] }[] {
    const groups: Record<string, ChatSession[]> = {};
    const order = ['Today', 'Yesterday', 'This Week', 'Older'];

    for (const s of sessions) {
        const g = getDateGroup(s.updated_at);
        if (!groups[g]) groups[g] = [];
        groups[g].push(s);
    }

    return order.filter(l => groups[l]?.length).map(label => ({ label, items: groups[label] }));
}

/* â”€â”€â”€ Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

export default function ChatInterface() {
    const USER_ID = 'default';
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [sessions, setSessions] = useState<ChatSession[]>([]);
    const [sessionId, setSessionId] = useState<string | undefined>(undefined);
    const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
    const [chatModal, setChatModal] = useState<ChatModalState>(null);
    const [sidebarSearch, setSidebarSearch] = useState('');
    const [showScrollFab, setShowScrollFab] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [copiedToast, setCopiedToast] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messageListRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const isNearBottomRef = useRef(true);

    const sanitizeAssistantText = (text: string) => {
        if (!text) return text;
        const trimmed = text.trimStart();
        const lines = trimmed.split('\n');
        const first = (lines[0] || '').trim();
        if (first.startsWith('TOOL:')) {
            return lines.slice(1).join('\n').trim();
        }
        if (trimmed.startsWith('{')) {
            let depth = 0;
            let end = -1;
            for (let i = 0; i < trimmed.length; i++) {
                const ch = trimmed[i];
                if (ch === '{') depth += 1;
                if (ch === '}') {
                    depth -= 1;
                    if (depth === 0) { end = i; break; }
                }
            }
            if (end > 0) {
                const jsonPart = trimmed.slice(0, end + 1);
                try {
                    const parsed = JSON.parse(jsonPart);
                    if (parsed && typeof parsed === 'object' && parsed.tool && parsed.args) {
                        return trimmed.slice(end + 1).trim();
                    }
                } catch { /* not JSON */ }
            }
        }
        return trimmed;
    };

    /* â”€ Scroll Logic â”€ */
    const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
        messagesEndRef.current?.scrollIntoView({ behavior });
        setShowScrollFab(false);
        setUnreadCount(0);
    }, []);

    const handleScroll = useCallback(() => {
        const el = messageListRef.current;
        if (!el) return;
        const threshold = 120;
        const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
        isNearBottomRef.current = nearBottom;
        setShowScrollFab(!nearBottom && messages.length > 3);
        if (nearBottom) setUnreadCount(0);
    }, [messages.length]);

    /* Auto-scroll on new messages if near bottom */
    useEffect(() => {
        if (isNearBottomRef.current) {
            scrollToBottom('smooth');
        } else {
            setUnreadCount(prev => prev + 1);
        }
    }, [messages.length, scrollToBottom]);

    /* â”€ Textarea Auto-Grow â”€ */
    const autoGrow = useCallback(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = Math.min(el.scrollHeight, 140) + 'px';
    }, []);

    useEffect(() => { autoGrow(); }, [input, autoGrow]);

    /* â”€ Data Fetching â”€ */
    const hydrateFromSession = useCallback((session: any) => {
        const msgs = Array.isArray(session?.messages) ? session.messages : [];
        const hydrated: Message[] = msgs
            .filter((m: any) => m && typeof m.role === 'string' && typeof m.content === 'string')
            .map((m: any, idx: number) => ({
                id: m.id || `${m.role}-${idx}-${Date.now()}`,
                role: m.role === 'assistant' ? 'assistant' : 'user',
                content: m.content,
                engine: m.engine || (m.role === 'assistant' ? 'unknown' : undefined),
                confidence: typeof m.confidence === 'number' ? m.confidence : undefined,
                sources: Array.isArray(m.sources) ? m.sources : [],
                tool: m.tool && m.tool !== 'none' ? m.tool : undefined,
                toolOutput: m.tool_output || m.toolOutput,
                thought: m.thought,
                timestamp: m.timestamp ? new Date(m.timestamp) : new Date(),
            }));
        setMessages(hydrated);
        // Scroll to bottom after hydration
        setTimeout(() => scrollToBottom('auto'), 50);
    }, [scrollToBottom]);

    const loadSessions = useCallback(async () => {
        try {
            const res = await tradingApi.listChatSessions(USER_ID);
            const items: ChatSession[] = Array.isArray(res?.items) ? res.items : [];
            setSessions(items);
            return items;
        } catch (err) {
            console.warn('[ChatInterface] Failed to load sessions:', err);
            setSessions([]);
            return [] as ChatSession[];
        }
    }, [USER_ID]);

    const openSession = useCallback(async (nextSessionId: string) => {
        if (!nextSessionId) return;
        try {
            const session = await tradingApi.getChatSession(nextSessionId, USER_ID);
            setSessionId(nextSessionId);
            hydrateFromSession(session);
        } catch (err) {
            console.warn('[ChatInterface] Failed to open session:', err);
        }
    }, [USER_ID, hydrateFromSession]);

    const createNewChat = useCallback(async () => {
        try {
            const created = await tradingApi.createChatSession(USER_ID);
            const nextSessionId = created?.session_id;
            if (nextSessionId) {
                setSessionId(nextSessionId);
                setMessages([]);
                await loadSessions();
            }
        } catch (err) {
            console.warn('[ChatInterface] Failed to create session:', err);
        }
    }, [USER_ID, loadSessions]);

    /* â”€ Handlers â”€ */
    const sendMessage = async (text: string) => {
        const trimmed = text.trim();
        if (!trimmed || isLoading) return;

        const userMsg: Message = {
            id: `u-${Date.now()}`,
            role: 'user',
            content: trimmed,
            timestamp: new Date(),
        };

        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setIsLoading(true);

        try {
            const history = messages.slice(-12).map(m => ({ role: m.role, content: m.content }));
            const res = await tradingApi.sendMessage(trimmed, history, USER_ID, sessionId);
            if (res?.session_id && !sessionId) {
                setSessionId(res.session_id);
            }

            setMessages(prev => [...prev, {
                id: `a-${Date.now()}`,
                role: 'assistant',
                content: sanitizeAssistantText(res.response || 'I received your message but had trouble responding.'),
                engine: res.engine || 'unknown',
                confidence: typeof res.confidence === 'number' ? res.confidence : undefined,
                sources: Array.isArray(res.sources) ? res.sources : [],
                tool: res.tool !== 'none' ? res.tool : undefined,
                toolOutput: res.tool_output,
                thought: res.thought,
                timestamp: new Date(),
            }]);
            loadSessions();
        } catch (err) {
            console.error('[ChatInterface] sendMessage error:', err);
            const e = err as any;
            let content = 'The backend returned an error while processing your message.';

            if (!e?.response) {
                content = 'Network error: unable to contact backend API.';
            } else {
                const detail = e.response?.data?.detail;
                if (typeof detail === 'string' && detail.trim()) {
                    content = `Backend error: ${detail}`;
                } else if (Array.isArray(detail) && detail[0]?.msg) {
                    content = `Backend validation error: ${detail[0].msg}`;
                } else if (e.response?.status) {
                    content = `Backend error (HTTP ${e.response.status}).`;
                }
            }

            setMessages(prev => [...prev, {
                id: `e-${Date.now()}`,
                role: 'assistant',
                content,
                timestamp: new Date(),
            }]);
        } finally {
            setIsLoading(false);
            textareaRef.current?.focus();
        }
    };

    const copyMessage = async (content: string) => {
        try {
            await navigator.clipboard.writeText(content);
            setCopiedToast(true);
            setTimeout(() => setCopiedToast(false), 1500);
        } catch { /* ignore */ }
    };

    const deleteMessage = (messageId: string) => setChatModal({ type: 'delete_message', messageId });

    const editAndResend = (msg: Message) => {
        setInput(msg.content);
        setEditingMessageId(msg.id);
        textareaRef.current?.focus();
    };

    const applyEditAndResend = async () => {
        if (!editingMessageId) return;
        const edited = input.trim();
        if (!edited) return;
        if (sessionId) {
            try {
                await tradingApi.updateChatMessage(sessionId, editingMessageId, edited, USER_ID);
            } catch (err) {
                console.warn('[ChatInterface] Failed to edit message:', err);
            }
        }
        setMessages(prev => prev.filter(m => m.id !== editingMessageId));
        setEditingMessageId(null);
        await sendMessage(edited);
    };

    const renameCurrentChat = () => {
        if (!sessionId) return;
        const current = sessions.find(s => s.session_id === sessionId);
        setChatModal({ type: 'rename_chat', value: current?.title || '' });
    };

    const deleteCurrentChat = () => {
        if (!sessionId) return;
        setChatModal({ type: 'delete_chat' });
    };

    const confirmChatModal = async () => {
        if (!chatModal) return;

        if (chatModal.type === 'delete_message') {
            if (!sessionId) return;
            const messageId = chatModal.messageId;
            setChatModal(null);
            try {
                await tradingApi.deleteChatMessage(sessionId, messageId, USER_ID);
                setMessages(prev => prev.filter(m => m.id !== messageId));
                await loadSessions();
            } catch (err) {
                console.warn('[ChatInterface] Failed to delete message:', err);
            }
            return;
        }

        if (chatModal.type === 'delete_chat') {
            if (!sessionId) return;
            setChatModal(null);
            try {
                await tradingApi.deleteChatSession(sessionId, USER_ID);
                setMessages([]);
                setSessionId(undefined);
                const items = await loadSessions();
                if (items.length > 0) {
                    await openSession(items[0].session_id);
                } else {
                    await createNewChat();
                }
            } catch (err) {
                console.warn('[ChatInterface] Failed to delete chat:', err);
            }
            return;
        }

        if (chatModal.type === 'rename_chat') {
            if (!sessionId) return;
            const next = chatModal.value.trim();
            setChatModal(null);
            if (!next) return;
            try {
                await tradingApi.renameChatSession(sessionId, next, USER_ID);
                await loadSessions();
            } catch (err) {
                console.warn('[ChatInterface] Failed to rename chat:', err);
            }
        }
    };

    const togglePinSession = async (targetSessionId: string, pinned: boolean) => {
        try {
            await tradingApi.setChatSessionPinned(targetSessionId, pinned, USER_ID);
            await loadSessions();
        } catch (err) {
            console.warn('[ChatInterface] Failed to toggle pin:', err);
        }
    };

    useEffect(() => {
        const boot = async () => {
            const items = await loadSessions();
            if (items.length > 0) {
                await openSession(items[0].session_id);
            } else {
                await createNewChat();
            }
        };
        boot();
    }, [loadSessions, openSession, createNewChat]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const ctrl = e.ctrlKey || e.metaKey;
            if (ctrl && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                textareaRef.current?.focus();
            }
            if (ctrl && e.key.toLowerCase() === 'n') {
                e.preventDefault();
                createNewChat();
            }
            if (e.key === 'Escape' && editingMessageId) {
                setEditingMessageId(null);
                setInput('');
                return;
            }
            if (e.key === 'Escape' && chatModal) {
                setChatModal(null);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [chatModal, createNewChat, editingMessageId]);

    /* â”€ Textarea key handler â”€ */
    const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (editingMessageId) {
                applyEditAndResend();
            } else {
                sendMessage(input);
            }
        }
    };

    /* â”€ Derived State â”€ */
    const hasRecentFallback = messages.slice(-4).some(m => m.role === 'assistant' && m.engine === 'fallback');

    /* â”€ Filtered & grouped sessions â”€ */
    const filteredSessions = useMemo(() => {
        if (!sidebarSearch.trim()) return sessions;
        const q = sidebarSearch.toLowerCase();
        return sessions.filter(s =>
            (s.title || '').toLowerCase().includes(q) ||
            (s.preview || '').toLowerCase().includes(q)
        );
    }, [sessions, sidebarSearch]);

    const sessionGroups = useMemo(() => groupSessions(filteredSessions), [filteredSessions]);

    /* â”€ Should show grouped timestamp â”€ */
    const shouldShowTimestamp = (msg: Message, idx: number): boolean => {
        if (idx === messages.length - 1) return true;
        const next = messages[idx + 1];
        if (!next) return true;
        if (next.role !== msg.role) return true;
        const diff = next.timestamp.getTime() - msg.timestamp.getTime();
        return diff > 2 * 60 * 1000; // 2 min gap
    };

    /* â”€â”€â”€ Render â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
    return (
        <div className={styles.root}>
            {/* â•â•â•â•â•â•â•â• SIDEBAR â•â•â•â•â•â•â•â• */}
            <div className={styles.sidebar}>
                <div className={styles.sidebarHeader}>
                    <span className={styles.sidebarTitle}>
                        <FolderOpen style={{ width: 14, height: 14, color: '#60a5fa' }} />
                        Chats
                    </span>
                    <button onClick={createNewChat} title='New Chat (Ctrl/Cmd+N)' className={styles.iconBtn}>
                        <Plus style={{ width: 16, height: 16 }} />
                    </button>
                </div>

                {/* Search */}
                <div className={styles.sidebarSearch}>
                    <div className={styles.searchWrap}>
                        <Search className={styles.searchIcon} style={{ width: 13, height: 13 }} />
                        <input
                            className={styles.searchInput}
                            placeholder="Search chats..."
                            value={sidebarSearch}
                            onChange={e => setSidebarSearch(e.target.value)}
                        />
                    </div>
                </div>

                {/* Session List */}
                <div className={styles.sessionList}>
                    {sessionGroups.map(group => (
                        <div key={group.label} className={styles.sessionGroup}>
                            <div className={styles.sessionGroupLabel}>{group.label}</div>
                            {group.items.map(s => (
                                <div
                                    key={s.session_id}
                                    className={`${styles.sessionItem} ${sessionId === s.session_id ? styles.sessionItemActive : ''}`}
                                >
                                    <button
                                        onClick={() => openSession(s.session_id)}
                                        className={styles.sessionBtn}
                                    >
                                        <div className={styles.sessionMeta}>
                                            <div className={styles.sessionTitle}>
                                                {s.title || 'New chat'}
                                            </div>
                                            {s.pinned && <Star className={styles.pinIcon} />}
                                        </div>
                                        <div className={styles.sessionPreview}>{s.preview || 'No messages'}</div>
                                    </button>
                                    <div className={styles.sessionActions}>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); togglePinSession(s.session_id, !s.pinned); }}
                                            title={s.pinned ? 'Unpin chat' : 'Pin chat'}
                                            className={styles.pinBtn}
                                        >
                                            <Star style={{ width: 12, height: 12, color: s.pinned ? '#f59e0b' : '#6b7280', fill: s.pinned ? '#f59e0b' : 'none' }} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ))}
                    {filteredSessions.length === 0 && (
                        <div className={styles.emptyState} style={{ padding: '24px 12px' }}>
                            {sidebarSearch ? 'No matching chats' : 'No chats yet'}
                        </div>
                    )}
                </div>

                {/* Sidebar footer */}
                <div className={styles.sidebarFooter}>
                    <button onClick={renameCurrentChat} title='Rename chat' className={styles.sidebarFooterBtn}>
                        <Pencil style={{ width: 13, height: 13 }} />
                    </button>
                    <button onClick={deleteCurrentChat} title='Delete chat' className={styles.sidebarFooterBtnDanger}>
                        <Trash2 style={{ width: 13, height: 13 }} />
                    </button>
                </div>
            </div>

            {/* â•â•â•â•â•â•â•â• CHAT AREA â•â•â•â•â•â•â•â• */}
            <div className={styles.chatArea}>
                {/* Header */}
                <div className={styles.chatHeader}>
                    <div className={styles.chatHeaderLeft}>
                        <div className={styles.avatarBot}>
                            <Bot style={{ width: 18, height: 18, color: '#fff' }} />
                        </div>
                        <div className={styles.chatHeaderInfo}>
                            <h3>MarketMind AI</h3>
                            <p><span className={styles.onlineDot} /> Powered by Ollama</p>
                        </div>
                    </div>
                </div>

                {hasRecentFallback && (
                    <div className={styles.fallbackBanner}>
                        <AlertTriangle style={{ width: 14, height: 14 }} />
                        Running in local fallback for some messages. Start/recheck Ollama to get full AI responses.
                    </div>
                )}

                {/* Messages Area */}
                <div
                    className={styles.messageList}
                    ref={messageListRef}
                    onScroll={handleScroll}
                >
                    {/* Welcome State */}
                    {messages.length === 0 && !isLoading && (
                        <div className={styles.welcomeWrap}>
                            <div className={styles.welcomeIcon}>
                                <Sparkles style={{ width: 30, height: 30, color: '#fff' }} />
                            </div>
                            <div>
                                <h2 className={styles.welcomeTitle}>Welcome to MarketMind</h2>
                                <p className={styles.welcomeSubtitle}>
                                    Your AI trading companion. Ask about prices, get predictions,
                                    analyze risk, or practice trading with virtual money.
                                </p>
                            </div>
                            <div className={styles.quickGrid}>
                                {QUICK_PROMPTS.map((qp, i) => (
                                    <button
                                        key={i}
                                        onClick={() => sendMessage(qp.prompt)}
                                        className={styles.quickCard}
                                    >
                                        <span className={styles.quickCardIcon}>{qp.icon}</span>
                                        {qp.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Message Bubbles */}
                    {messages.map((msg, idx) => (
                        <div
                            key={msg.id}
                            className={`${styles.messageRow} ${msg.role === 'user' ? styles.messageRowUser : styles.messageRowAssistant}`}
                        >
                            {msg.role === 'assistant' && (
                                <div className={`${styles.avatarSmall} ${styles.avatarAssistant}`}>
                                    <Bot style={{ width: 15, height: 15, color: '#fff' }} />
                                </div>
                            )}

                            <div className={styles.messageContent}>
                                {/* Metadata badges */}
                                {msg.role === 'assistant' && (msg.engine || msg.tool || typeof msg.confidence === 'number' || (msg.sources && msg.sources.length > 0)) && (
                                    <div className={styles.badgeRow}>
                                        {msg.engine && (
                                            <span className={`${styles.engineBadge} ${msg.engine === 'ollama' ? styles.engineOllama
                                                : msg.engine === 'fallback' ? styles.engineFallback
                                                    : styles.engineUnknown
                                                }`}>
                                                {msg.engine === 'ollama' ? 'AI' : msg.engine === 'fallback' ? 'LOCAL' : 'UNKNOWN'}
                                            </span>
                                        )}
                                        {msg.tool && (
                                            <span className={styles.toolBadge}>
                                                <Terminal style={{ width: 11, height: 11 }} />
                                                {TOOL_LABELS[msg.tool] || msg.tool}
                                            </span>
                                        )}
                                        {typeof msg.confidence === 'number' && (
                                            <span className={styles.confidenceRow}>
                                                {Math.round(msg.confidence * 100)}% confidence
                                            </span>
                                        )}
                                        {msg.sources && msg.sources.length > 0 && (
                                            <span className={styles.confidenceRow}>
                                                {msg.sources.slice(0, 2).map(s => SOURCE_LABELS[s] || s).join(' | ')}
                                            </span>
                                        )}
                                    </div>
                                )}

                                {/* Bubble */}
                                <div className={`${styles.bubble} ${msg.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant}`}>
                                    {msg.role === 'assistant' ? renderMarkdown(msg.content) : msg.content}
                                </div>

                                {/* Hover actions */}
                                <div className={styles.messageActions} style={{ justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                                    <button title="Copy" onClick={() => copyMessage(msg.content)} className={styles.actionBtn}>
                                        <Copy style={{ width: 12, height: 12 }} />
                                    </button>
                                    {msg.role === 'user' && (
                                        <button title="Edit & resend" onClick={() => editAndResend(msg)} className={styles.actionBtn}>
                                            <Pencil style={{ width: 12, height: 12 }} />
                                        </button>
                                    )}
                                    <button title="Delete" onClick={() => deleteMessage(msg.id)} className={styles.actionBtnDanger}>
                                        <Trash2 style={{ width: 12, height: 12 }} />
                                    </button>
                                </div>

                                {/* Timestamp (grouped) */}
                                {shouldShowTimestamp(msg, idx) && (
                                    <div className={`${styles.timestamp} ${msg.role === 'user' ? styles.timestampRight : styles.timestampLeft}`}>
                                        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                )}
                            </div>

                            {msg.role === 'user' && (
                                <div className={`${styles.avatarSmall} ${styles.avatarUser}`}>
                                    <User style={{ width: 15, height: 15, color: '#9ca3af' }} />
                                </div>
                            )}
                        </div>
                    ))}

                    {/* Shimmer Typing Skeleton */}
                    {isLoading && (
                        <div className={styles.typingRow}>
                            <div className={`${styles.avatarSmall} ${styles.avatarAssistant}`}>
                                <Bot style={{ width: 15, height: 15, color: '#fff' }} />
                            </div>
                            <div className={styles.skeletonWrap}>
                                <div className={`${styles.skeletonLine} ${styles.skeletonLong}`} />
                                <div className={`${styles.skeletonLine} ${styles.skeletonShort}`} />
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />

                    {/* Scroll-to-bottom FAB */}
                    {showScrollFab && (
                        <button className={styles.scrollFab} onClick={() => scrollToBottom()}>
                            <ChevronDown style={{ width: 14, height: 14 }} />
                            Scroll to bottom
                            {unreadCount > 0 && <span className={styles.unreadBadge}>{unreadCount}</span>}
                        </button>
                    )}
                </div>

                {/* â”€â”€â”€ Input â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
                <div className={styles.inputBar}>
                    {editingMessageId && (
                        <div className={styles.editBanner}>
                            <Pencil style={{ width: 12, height: 12 }} />
                            Editing message â€” Enter to resend, Esc to cancel
                        </div>
                    )}
                    <form
                        onSubmit={e => { e.preventDefault(); editingMessageId ? applyEditAndResend() : sendMessage(input); }}
                        className={styles.inputForm}
                    >
                        <textarea
                            ref={textareaRef}
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            onKeyDown={handleTextareaKeyDown}
                            placeholder={editingMessageId ? 'Edit your message and resend...' : 'Ask about prices, predictions, risk, or market analysis...'}
                            className={styles.textarea}
                            rows={1}
                        />
                        <button
                            type="submit"
                            disabled={!input.trim() || isLoading}
                            className={`${styles.sendBtn} ${input.trim() && !isLoading ? styles.sendBtnActive : styles.sendBtnDisabled}`}
                        >
                            <Send style={{ width: 18, height: 18 }} />
                        </button>
                    </form>
                    <div className={styles.inputHints}>
                        <span>Shift+Enter new line Â· Ctrl+K focus Â· Ctrl+N new chat</span>
                        <span className={`${styles.charCount} ${input.length > 900 ? styles.charCountWarn : ''}`}>
                            {input.length > 0 && `${input.length} / 1000`}
                        </span>
                    </div>
                </div>
            </div>


            {/* â”€â”€â”€ Modal â”€â”€â”€ */}
            <AnimatePresence>
                {chatModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className={styles.modalOverlay}
                    >
                        <motion.div
                            initial={{ scale: 0.96, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.96, opacity: 0 }}
                            className={styles.modalCard}
                        >
                            <div className={styles.modalTitle}>
                                {chatModal.type === 'delete_message' && 'Delete message?'}
                                {chatModal.type === 'delete_chat' && 'Delete chat?'}
                                {chatModal.type === 'rename_chat' && 'Rename chat'}
                            </div>
                            <div className={styles.modalDesc}>
                                {chatModal.type === 'delete_message' && 'This message will be permanently removed.'}
                                {chatModal.type === 'delete_chat' && 'This chat and all its messages will be deleted permanently.'}
                                {chatModal.type === 'rename_chat' && 'Set a new name for this chat session.'}
                            </div>
                            {chatModal.type === 'rename_chat' && (
                                <input
                                    value={chatModal.value}
                                    onChange={(e) => setChatModal({ type: 'rename_chat', value: e.target.value })}
                                    placeholder='Chat title'
                                    className={styles.modalInput}
                                    autoFocus
                                />
                            )}
                            <div className={styles.modalFooter}>
                                <button onClick={() => setChatModal(null)} className={styles.modalBtnCancel}>
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmChatModal}
                                    className={`${styles.modalBtnConfirm} ${chatModal.type === 'rename_chat' ? styles.modalBtnPrimary : styles.modalBtnDanger
                                        }`}
                                >
                                    {chatModal.type === 'rename_chat' ? 'Save' : 'Delete'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Copied toast */}
            <AnimatePresence>
                {copiedToast && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className={styles.copiedToast}
                    >
                        <Check style={{ width: 12, height: 12, display: 'inline', marginRight: 4 }} />
                        Copied to clipboard
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
