'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Send, Bot, User, Terminal, RefreshCw, Sparkles,
    Wallet, TrendingUp, TrendingDown, ShieldAlert,
    Zap, MessageCircle, BarChart3, DollarSign,
    Copy, Pencil, Trash2, Plus, FolderOpen, Star,
    Search, ChevronDown, AlertTriangle, Check
} from 'lucide-react';
import { tradingApi } from '@/services/tradingApi';
import styles from './ChatInterface.module.css';

/* ─── Types ──────────────────────────────────────────── */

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

interface PortfolioState {
    usdt_balance: number;
    total_value: number;
    positions_value?: number;
    positions: Record<string, any>;
    trades: any[];
}

type ChatModalState =
    | { type: 'delete_message'; messageId: string }
    | { type: 'delete_chat' }
    | { type: 'reset_sandbox' }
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

/* ─── Suggested Prompts ──────────────────────────────── */

const QUICK_PROMPTS = [
    { icon: <DollarSign className="w-4 h-4" />, label: 'Check HBAR Price', prompt: 'What is the current price of HBAR?' },
    { icon: <BarChart3 className="w-4 h-4" />, label: 'AI Prediction', prompt: 'What is the AI prediction for HBAR?' },
    { icon: <Zap className="w-4 h-4" />, label: 'Buy 500 HBAR', prompt: 'Buy 500 HBAR in my sandbox' },
    { icon: <TrendingUp className="w-4 h-4" />, label: 'My Portfolio', prompt: 'Show my portfolio' },
    { icon: <ShieldAlert className="w-4 h-4" />, label: 'Risk Analysis', prompt: 'What is the risk level for HBAR?' },
    { icon: <MessageCircle className="w-4 h-4" />, label: 'Explain Market', prompt: 'Explain the current HBAR market conditions' },
];

/* ─── Tool Badge Labels ──────────────────────────────── */

const TOOL_LABELS: Record<string, string> = {
    get_price: '💰 Price Lookup',
    buy: '🟢 Buy Order',
    sell: '🔴 Sell Order',
    portfolio: '👛 Portfolio',
    predict: '🧠 AI Prediction',
    risk: '🛡️ Risk Analysis',
    explain: '📊 Market Analysis',
};

/* ─── Lightweight Markdown Renderer ──────────────────── */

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

        if (line.startsWith('- ') || line.startsWith('• ')) {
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

/* ─── Date Grouping Helpers ──────────────────────────── */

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

/* ─── Component ──────────────────────────────────────── */

export default function ChatInterface() {
    const USER_ID = 'default';
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [portfolio, setPortfolio] = useState<PortfolioState | null>(null);
    const [showSandbox, setShowSandbox] = useState(true);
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

    /* ─ Scroll Logic ─ */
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

    /* ─ Textarea Auto-Grow ─ */
    const autoGrow = useCallback(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = Math.min(el.scrollHeight, 140) + 'px';
    }, []);

    useEffect(() => { autoGrow(); }, [input, autoGrow]);

    /* ─ Data Fetching ─ */
    const refreshPortfolio = useCallback(async () => {
        try {
            const data = await tradingApi.getSandboxPortfolio();
            setPortfolio(data);
        } catch { /* silently fail */ }
    }, []);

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

    /* ─ Handlers ─ */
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

            if (['buy', 'sell', 'portfolio', 'reset'].includes(res.tool)) {
                refreshPortfolio();
            }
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

    const handleReset = () => setChatModal({ type: 'reset_sandbox' });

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
            try {
                await tradingApi.deleteChatMessage(sessionId, chatModal.messageId, USER_ID);
                setMessages(prev => prev.filter(m => m.id !== chatModal.messageId));
                await loadSessions();
            } catch (err) {
                console.warn('[ChatInterface] Failed to delete message:', err);
            } finally {
                setChatModal(null);
            }
            return;
        }

        if (chatModal.type === 'delete_chat') {
            if (!sessionId) return;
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
            } finally {
                setChatModal(null);
            }
            return;
        }

        if (chatModal.type === 'reset_sandbox') {
            try {
                await tradingApi.resetSandbox();
                await refreshPortfolio();
                setMessages(prev => [...prev, {
                    id: `s-${Date.now()}`,
                    role: 'assistant',
                    content: '✅ Sandbox portfolio has been reset to **$10,000 USDT**. Ready for a fresh start!',
                    timestamp: new Date(),
                }]);
            } catch { /* ignore */ }
            finally { setChatModal(null); }
            return;
        }

        if (chatModal.type === 'rename_chat') {
            if (!sessionId) return;
            const next = chatModal.value.trim();
            if (!next) return;
            try {
                await tradingApi.renameChatSession(sessionId, next, USER_ID);
                await loadSessions();
            } catch (err) {
                console.warn('[ChatInterface] Failed to rename chat:', err);
            } finally {
                setChatModal(null);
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
            await refreshPortfolio();
            const items = await loadSessions();
            if (items.length > 0) {
                await openSession(items[0].session_id);
            } else {
                await createNewChat();
            }
        };
        boot();
    }, [refreshPortfolio, loadSessions, openSession, createNewChat]);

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

    /* ─ Textarea key handler ─ */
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

    /* ─ Derived State ─ */
    const pnl = portfolio ? portfolio.total_value - 10000 : 0;
    const pnlPct = portfolio ? ((portfolio.total_value / 10000 - 1) * 100) : 0;
    const positionCount = portfolio ? Object.keys(portfolio.positions).filter(k => portfolio.positions[k]?.amount > 0).length : 0;
    const hasRecentFallback = messages.slice(-4).some(m => m.role === 'assistant' && m.engine === 'fallback');

    /* ─ Filtered & grouped sessions ─ */
    const filteredSessions = useMemo(() => {
        if (!sidebarSearch.trim()) return sessions;
        const q = sidebarSearch.toLowerCase();
        return sessions.filter(s =>
            (s.title || '').toLowerCase().includes(q) ||
            (s.preview || '').toLowerCase().includes(q)
        );
    }, [sessions, sidebarSearch]);

    const sessionGroups = useMemo(() => groupSessions(filteredSessions), [filteredSessions]);

    /* ─ Should show grouped timestamp ─ */
    const shouldShowTimestamp = (msg: Message, idx: number): boolean => {
        if (idx === messages.length - 1) return true;
        const next = messages[idx + 1];
        if (!next) return true;
        if (next.role !== msg.role) return true;
        const diff = next.timestamp.getTime() - msg.timestamp.getTime();
        return diff > 2 * 60 * 1000; // 2 min gap
    };

    /* ─── Render ─────────────────────────────────────────── */
    return (
        <div className={styles.root}>
            {/* ════════ SIDEBAR ════════ */}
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

            {/* ════════ CHAT AREA ════════ */}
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
                    <button
                        onClick={() => setShowSandbox(!showSandbox)}
                        className={`${styles.portfolioToggle} ${showSandbox ? styles.portfolioToggleActive : styles.portfolioToggleInactive}`}
                    >
                        <Wallet style={{ width: 14, height: 14 }} />
                        Portfolio
                    </button>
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
                                                {msg.sources.slice(0, 2).map(s => SOURCE_LABELS[s] || s).join(' • ')}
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

                {/* ─── Input ──────────────────────────────────── */}
                <div className={styles.inputBar}>
                    {editingMessageId && (
                        <div className={styles.editBanner}>
                            <Pencil style={{ width: 12, height: 12 }} />
                            Editing message — Enter to resend, Esc to cancel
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
                            placeholder={editingMessageId ? 'Edit your message and resend...' : 'Ask about prices, predictions, or trade in sandbox...'}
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
                        <span>Shift+Enter new line · Ctrl+K focus · Ctrl+N new chat</span>
                        <span className={`${styles.charCount} ${input.length > 900 ? styles.charCountWarn : ''}`}>
                            {input.length > 0 && `${input.length} / 1000`}
                        </span>
                    </div>
                </div>
            </div>

            {/* ════════ PORTFOLIO SIDEBAR ════════ */}
            <AnimatePresence>
                {showSandbox && (
                    <motion.div
                        initial={{ width: 0, opacity: 0 }}
                        animate={{ width: 300, opacity: 1 }}
                        exit={{ width: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className={styles.portfolioSidebar}
                    >
                        <div className={styles.portfolioHeader}>
                            <span className={styles.portfolioTitle}>
                                <Terminal style={{ width: 14, height: 14, color: '#34d399' }} />
                                Sandbox Portfolio
                            </span>
                            <div style={{ display: 'flex', gap: 4 }}>
                                <button onClick={refreshPortfolio} title="Refresh" className={styles.iconBtn}>
                                    <RefreshCw style={{ width: 14, height: 14 }} />
                                </button>
                                <button onClick={handleReset} title="Reset to $10k" className={styles.iconBtn}>
                                    <ShieldAlert style={{ width: 14, height: 14 }} />
                                </button>
                            </div>
                        </div>

                        <div className={styles.portfolioContent}>
                            {/* Total Equity Card */}
                            <div className={styles.equityCard}>
                                <div className={styles.equityLabel}>Total Equity</div>
                                <div className={styles.equityValue}>
                                    ${portfolio ? portfolio.total_value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '10,000.00'}
                                </div>
                                <div className={styles.pnlRow}>
                                    <span className={`${styles.pnlBadge} ${pnl >= 0 ? styles.pnlPositive : styles.pnlNegative}`}>
                                        {pnl >= 0 ? <TrendingUp style={{ width: 12, height: 12 }} /> : <TrendingDown style={{ width: 12, height: 12 }} />}
                                        {pnl >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%
                                    </span>
                                    <span className={styles.pnlLabel}>Paper Trading</span>
                                </div>
                            </div>

                            {/* Assets */}
                            <div style={{ marginBottom: 20 }}>
                                <div className={styles.sectionLabel}>Assets</div>

                                {/* USDT */}
                                <div className={styles.assetRow}>
                                    <div className={styles.assetInfo}>
                                        <div className={`${styles.assetIcon} ${styles.assetIconUSD}`}>$</div>
                                        <div>
                                            <div className={styles.assetName}>USDT</div>
                                            <div className={styles.assetSub}>Available</div>
                                        </div>
                                    </div>
                                    <div className={styles.assetValue}>
                                        <div className={styles.assetValueMain}>
                                            ${portfolio?.usdt_balance?.toLocaleString(undefined, { minimumFractionDigits: 2 }) ?? '10,000.00'}
                                        </div>
                                    </div>
                                </div>

                                {/* Positions */}
                                {portfolio && Object.entries(portfolio.positions)
                                    .filter(([_, d]) => d.amount > 0)
                                    .map(([sym, data]) => (
                                        <div key={sym} className={styles.assetRow}>
                                            <div className={styles.assetInfo}>
                                                <div className={`${styles.assetIcon} ${styles.assetIconCrypto}`}>{sym[0]}</div>
                                                <div>
                                                    <div className={styles.assetName}>{sym}</div>
                                                    <div className={styles.assetSub}>{data.amount.toLocaleString()} units</div>
                                                </div>
                                            </div>
                                            <div className={styles.assetValue}>
                                                <div className={styles.assetValueMain}>
                                                    ${data.current_value?.toLocaleString(undefined, { minimumFractionDigits: 2 }) ?? '—'}
                                                </div>
                                                <div className={styles.assetPnl} style={{ color: (data.pnl ?? 0) >= 0 ? '#34d399' : '#f87171' }}>
                                                    {(data.pnl ?? 0) >= 0 ? '+' : ''}{(data.pnl_pct ?? 0).toFixed(2)}%
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                {positionCount === 0 && (
                                    <div className={styles.emptyState}>
                                        No crypto positions yet.
                                        <br />
                                        <span className={styles.emptyHint}>Try: &quot;Buy 500 HBAR&quot;</span>
                                    </div>
                                )}
                            </div>

                            {/* Recent Trades */}
                            <div>
                                <div className={styles.sectionLabel}>Recent Trades</div>
                                {portfolio?.trades && portfolio.trades.length > 0 ? (
                                    portfolio.trades.slice().reverse().slice(0, 5).map((t, i) => (
                                        <div key={i} className={`${styles.tradeRow} ${i < 4 ? styles.tradeRowBorder : ''}`}>
                                            <div className={styles.tradeInfo}>
                                                <div className={`${styles.tradeDot} ${t.action === 'buy' ? styles.tradeBuy : styles.tradeSell}`} />
                                                <span className={styles.tradeAction} style={{ color: t.action === 'buy' ? '#34d399' : '#f87171' }}>
                                                    {t.action}
                                                </span>
                                                <span className={styles.tradeSymbol}>{t.symbol?.split('/')[0]}</span>
                                            </div>
                                            <div className={styles.tradeDetail}>
                                                {t.amount} @ ${t.price?.toFixed?.(4) ?? '—'}
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className={styles.emptyState}>No trades yet</div>
                                )}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ─── Modal ─── */}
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
                                {chatModal.type === 'reset_sandbox' && 'Reset sandbox portfolio?'}
                                {chatModal.type === 'rename_chat' && 'Rename chat'}
                            </div>
                            <div className={styles.modalDesc}>
                                {chatModal.type === 'delete_message' && 'This message will be permanently removed.'}
                                {chatModal.type === 'delete_chat' && 'This chat and all its messages will be deleted permanently.'}
                                {chatModal.type === 'reset_sandbox' && 'Portfolio will return to $10,000 USDT and current paper positions will be reset.'}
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
                                    {chatModal.type === 'rename_chat' ? 'Save' : chatModal.type === 'reset_sandbox' ? 'Reset' : 'Delete'}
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
