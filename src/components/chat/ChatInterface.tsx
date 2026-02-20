'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Send, Bot, User, Terminal, RefreshCw, Sparkles,
    Wallet, TrendingUp, TrendingDown, Clock, ShieldAlert,
    Zap, MessageCircle, BarChart3, DollarSign, ArrowUpRight,
    Copy, Pencil, Trash2, Plus, FolderOpen, Star
} from 'lucide-react';
import { tradingApi } from '@/services/tradingApi';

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

interface ChatHistoryItem {
    id?: string;
    timestamp: string;
    user_message: string;
    assistant_response: string;
    engine?: 'ollama' | 'fallback' | 'unknown';
    confidence?: number;
    sources?: string[];
    tool?: string;
    tool_output?: any;
    thought?: string;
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
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const sanitizeAssistantText = (text: string) => {
        if (!text) return text;
        const trimmed = text.trimStart();
        const lines = trimmed.split('\n');
        const first = (lines[0] || '').trim();
        if (first.startsWith('TOOL:')) {
            return lines.slice(1).join('\n').trim();
        }

        // Remove leading JSON tool block, including pretty-printed multi-line JSON.
        if (trimmed.startsWith('{')) {
            let depth = 0;
            let end = -1;
            for (let i = 0; i < trimmed.length; i++) {
                const ch = trimmed[i];
                if (ch === '{') depth += 1;
                if (ch === '}') {
                    depth -= 1;
                    if (depth === 0) {
                        end = i;
                        break;
                    }
                }
            }
            if (end > 0) {
                const jsonPart = trimmed.slice(0, end + 1);
                try {
                    const parsed = JSON.parse(jsonPart);
                    if (parsed && typeof parsed === 'object' && parsed.tool && parsed.args) {
                        return trimmed.slice(end + 1).trim();
                    }
                } catch {
                    // Not JSON; keep original text
                }
            }
        }
        return trimmed;
    };

    /* ─ Data Fetching ─ */
    const refreshPortfolio = useCallback(async () => {
        try {
            const data = await tradingApi.getSandboxPortfolio();
            setPortfolio(data);
        } catch {
            // Silently fail — sidebar will show placeholder
        }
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
    }, []);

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
            // Keep only recent turns to reduce payload size and backend latency.
            const history = messages.slice(-12).map(m => ({ role: m.role, content: m.content }));
            const res = await tradingApi.sendMessage(trimmed, history, USER_ID, sessionId);
            if (res?.session_id && !sessionId) {
                setSessionId(res.session_id);
            }
            const activeSessionId = res?.session_id || sessionId;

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
            if (activeSessionId) {
                openSession(activeSessionId);
            }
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
            inputRef.current?.focus();
        }
    };

    const handleReset = async () => {
        setChatModal({ type: 'reset_sandbox' });
    };

    const copyMessage = async (content: string) => {
        try {
            await navigator.clipboard.writeText(content);
        } catch {
            // ignore
        }
    };

    const deleteMessage = async (messageId: string) => {
        setChatModal({ type: 'delete_message', messageId });
    };

    const editAndResend = async (msg: Message) => {
        setInput(msg.content);
        setEditingMessageId(msg.id);
        inputRef.current?.focus();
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

    const renameCurrentChat = async () => {
        if (!sessionId) return;
        const current = sessions.find(s => s.session_id === sessionId);
        setChatModal({ type: 'rename_chat', value: current?.title || '' });
    };

    const deleteCurrentChat = async () => {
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
            } catch {
                // ignore
            } finally {
                setChatModal(null);
            }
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
                inputRef.current?.focus();
            }
            if (ctrl && e.key.toLowerCase() === 'n') {
                e.preventDefault();
                createNewChat();
            }
            if (ctrl && e.key === 'Enter') {
                e.preventDefault();
                if (editingMessageId) {
                    applyEditAndResend();
                } else {
                    sendMessage(input);
                }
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
    }, [applyEditAndResend, chatModal, createNewChat, editingMessageId, input, sendMessage]);

    const pnl = portfolio ? portfolio.total_value - 10000 : 0;
    const pnlPct = portfolio ? ((portfolio.total_value / 10000 - 1) * 100) : 0;
    const positionCount = portfolio ? Object.keys(portfolio.positions).filter(k => portfolio.positions[k]?.amount > 0).length : 0;
    const hasRecentFallback = messages.slice(-4).some(m => m.role === 'assistant' && m.engine === 'fallback');

    /* ─── Render ─────────────────────────────────────────── */
    return (
        <div style={{
            display: 'flex',
            height: '82vh',
            width: '100%',
            position: 'relative',
            background: '#0a0b0e',
            borderRadius: 16,
            overflow: 'hidden',
            border: '1px solid rgba(255,255,255,0.06)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
        }}>
            <div style={{
                width: 250,
                borderRight: '1px solid rgba(255,255,255,0.06)',
                background: '#0c0d10',
                display: 'flex',
                flexDirection: 'column',
                flexShrink: 0,
            }}>
                <div style={{
                    height: 56,
                    borderBottom: '1px solid rgba(255,255,255,0.06)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0 12px',
                }}>
                    <span style={{ color: '#fff', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <FolderOpen style={{ width: 14, height: 14, color: '#60a5fa' }} />
                        Chats
                    </span>
                    <button onClick={createNewChat} title='New Chat (Ctrl/Cmd+N)' style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer' }}>
                        <Plus style={{ width: 16, height: 16 }} />
                    </button>
                </div>
                <div style={{ padding: 8, overflowY: 'auto', flex: 1 }}>
                    {sessions.map((s) => (
                        <div key={s.session_id} style={{
                            width: '100%',
                            marginBottom: 6,
                            borderRadius: 8,
                            border: sessionId === s.session_id ? '1px solid rgba(99,102,241,0.35)' : '1px solid rgba(255,255,255,0.06)',
                            background: sessionId === s.session_id ? 'rgba(99,102,241,0.12)' : 'rgba(255,255,255,0.02)',
                        }}>
                            <button
                                onClick={() => openSession(s.session_id)}
                                style={{
                                    width: '100%',
                                    textAlign: 'left',
                                    padding: '10px 10px',
                                    borderRadius: 8,
                                    border: 'none',
                                    background: 'transparent',
                                    color: '#d1d5db',
                                    cursor: 'pointer',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                    <div style={{ fontSize: 12, fontWeight: 600, color: '#e5e7eb', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {s.title || 'New chat'}
                                    </div>
                                    {s.pinned && <Star style={{ width: 12, height: 12, color: '#f59e0b', fill: '#f59e0b' }} />}
                                </div>
                                <div style={{ fontSize: 11, color: '#6b7280', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.preview || 'No messages'}</div>
                            </button>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '0 8px 6px' }}>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        togglePinSession(s.session_id, !s.pinned);
                                    }}
                                    title={s.pinned ? 'Unpin chat' : 'Pin chat'}
                                    style={{
                                        border: 'none',
                                        background: 'transparent',
                                        color: s.pinned ? '#f59e0b' : '#6b7280',
                                        cursor: 'pointer',
                                        padding: 0,
                                        display: 'flex',
                                        alignItems: 'center',
                                    }}
                                >
                                    <Star style={{ width: 12, height: 12, fill: s.pinned ? '#f59e0b' : 'none' }} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
                <div style={{ padding: 8, borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', gap: 8 }}>
                    <button onClick={renameCurrentChat} title='Rename chat' style={{ flex: 1, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: '#9ca3af', borderRadius: 8, cursor: 'pointer', padding: '6px 8px' }}>
                        <Pencil style={{ width: 13, height: 13, display: 'inline' }} />
                    </button>
                    <button onClick={deleteCurrentChat} title='Delete chat' style={{ flex: 1, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', borderRadius: 8, cursor: 'pointer', padding: '6px 8px' }}>
                        <Trash2 style={{ width: 13, height: 13, display: 'inline' }} />
                    </button>
                </div>
            </div>
            {/* ════════ CHAT AREA ════════ */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                {/* Header */}
                <div style={{
                    height: 56, borderBottom: '1px solid rgba(255,255,255,0.06)',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '0 20px', background: 'rgba(255,255,255,0.02)',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                            width: 32, height: 32, borderRadius: 10,
                            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                            <Bot style={{ width: 18, height: 18, color: '#fff' }} />
                        </div>
                        <div>
                            <div style={{ color: '#fff', fontSize: 14, fontWeight: 600 }}>MarketMind AI</div>
                            <div style={{ color: '#6b7280', fontSize: 11 }}>Powered by Ollama</div>
                        </div>
                    </div>
                    <button
                        onClick={() => setShowSandbox(!showSandbox)}
                        style={{
                            padding: '6px 12px', borderRadius: 8, border: 'none', cursor: 'pointer',
                            fontSize: 12, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6,
                            background: showSandbox ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.05)',
                            color: showSandbox ? '#818cf8' : '#9ca3af',
                            transition: 'all 0.2s',
                        }}
                    >
                        <Wallet style={{ width: 14, height: 14 }} />
                        Portfolio
                    </button>
                </div>
                {hasRecentFallback && (
                    <div style={{
                        padding: '8px 16px',
                        fontSize: 12,
                        color: '#f59e0b',
                        background: 'rgba(245,158,11,0.08)',
                        borderBottom: '1px solid rgba(245,158,11,0.2)',
                    }}>
                        Running in local fallback for some messages. Start/recheck Ollama to get full AI responses.
                    </div>
                )}

                {/* Messages Area */}
                <div style={{
                    flex: 1, overflowY: 'auto', padding: 20,
                    display: 'flex', flexDirection: 'column', gap: 16,
                }}>
                    {/* Welcome State */}
                    {messages.length === 0 && !isLoading && (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, gap: 24 }}
                        >
                            <div style={{
                                width: 64, height: 64, borderRadius: 20,
                                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                boxShadow: '0 0 40px rgba(99,102,241,0.3)',
                            }}>
                                <Sparkles style={{ width: 28, height: 28, color: '#fff' }} />
                            </div>
                            <div style={{ textAlign: 'center' }}>
                                <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: '0 0 8px' }}>
                                    Welcome to MarketMind
                                </h2>
                                <p style={{ color: '#6b7280', fontSize: 14, maxWidth: 400, lineHeight: 1.6 }}>
                                    Your AI trading companion. Ask about prices, get predictions,
                                    analyze risk, or practice trading with virtual money.
                                </p>
                            </div>

                            {/* Quick Prompts */}
                            <div style={{
                                display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)',
                                gap: 10, maxWidth: 480, width: '100%',
                            }}>
                                {QUICK_PROMPTS.map((qp, i) => (
                                    <motion.button
                                        key={i}
                                        whileHover={{ scale: 1.02, y: -1 }}
                                        whileTap={{ scale: 0.98 }}
                                        onClick={() => sendMessage(qp.prompt)}
                                        style={{
                                            display: 'flex', alignItems: 'center', gap: 10,
                                            padding: '12px 14px', borderRadius: 12,
                                            background: 'rgba(255,255,255,0.04)',
                                            border: '1px solid rgba(255,255,255,0.06)',
                                            color: '#d1d5db', fontSize: 13, fontWeight: 500,
                                            cursor: 'pointer', textAlign: 'left',
                                            transition: 'background 0.2s, border-color 0.2s',
                                        }}
                                        onMouseEnter={e => {
                                            (e.target as HTMLElement).style.background = 'rgba(99,102,241,0.08)';
                                            (e.target as HTMLElement).style.borderColor = 'rgba(99,102,241,0.2)';
                                        }}
                                        onMouseLeave={e => {
                                            (e.target as HTMLElement).style.background = 'rgba(255,255,255,0.04)';
                                            (e.target as HTMLElement).style.borderColor = 'rgba(255,255,255,0.06)';
                                        }}
                                    >
                                        <span style={{ color: '#818cf8', flexShrink: 0 }}>{qp.icon}</span>
                                        {qp.label}
                                    </motion.button>
                                ))}
                            </div>
                        </motion.div>
                    )}

                    {/* Message Bubbles */}
                    {messages.map(msg => (
                        <motion.div
                            key={msg.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            style={{
                                display: 'flex', gap: 12,
                                justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                            }}
                        >
                            {msg.role === 'assistant' && (
                                <div style={{
                                    width: 32, height: 32, borderRadius: 10, flexShrink: 0,
                                    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}>
                                    <Bot style={{ width: 16, height: 16, color: '#fff' }} />
                                </div>
                            )}

                            <div style={{ maxWidth: '75%' }}>
                                {/* Engine badge */}
                                {msg.role === 'assistant' && msg.engine && (
                                    <div style={{
                                        display: 'inline-flex', alignItems: 'center', gap: 6,
                                        fontSize: 10, fontWeight: 700,
                                        color: msg.engine === 'ollama' ? '#60a5fa' : '#f59e0b',
                                        background: msg.engine === 'ollama' ? 'rgba(96,165,250,0.10)' : 'rgba(245,158,11,0.12)',
                                        border: msg.engine === 'ollama'
                                            ? '1px solid rgba(96,165,250,0.25)'
                                            : '1px solid rgba(245,158,11,0.25)',
                                        padding: '2px 8px', borderRadius: 6, marginBottom: 6, marginRight: 6,
                                    }}>
                                        {msg.engine === 'ollama' ? 'AI' : msg.engine === 'fallback' ? 'LOCAL' : 'UNKNOWN'}
                                    </div>
                                )}

                                {/* Tool badge */}
                                {msg.tool && (
                                    <div style={{
                                        display: 'inline-flex', alignItems: 'center', gap: 6,
                                        fontSize: 11, fontWeight: 600, color: '#34d399',
                                        background: 'rgba(52,211,153,0.08)',
                                        border: '1px solid rgba(52,211,153,0.15)',
                                        padding: '3px 10px', borderRadius: 6, marginBottom: 6,
                                    }}>
                                        <Terminal style={{ width: 11, height: 11 }} />
                                        {TOOL_LABELS[msg.tool] || msg.tool}
                                    </div>
                                )}
                                {msg.role === 'assistant' && (typeof msg.confidence === 'number' || (msg.sources && msg.sources.length > 0)) && (
                                    <div style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        fontSize: 10,
                                        color: '#9ca3af',
                                        marginBottom: 6,
                                    }}>
                                        {typeof msg.confidence === 'number' && (
                                            <span>{Math.round(msg.confidence * 100)}% confidence</span>
                                        )}
                                        {msg.sources && msg.sources.length > 0 && (
                                            <span>
                                                {msg.sources.slice(0, 2).map((s) => SOURCE_LABELS[s] || s).join(' • ')}
                                            </span>
                                        )}
                                    </div>
                                )}

                                {/* Bubble */}
                                <div style={{
                                    padding: '12px 16px', borderRadius: 16,
                                    fontSize: 14, lineHeight: 1.65, whiteSpace: 'pre-wrap',
                                    ...(msg.role === 'user'
                                        ? {
                                            background: 'linear-gradient(135deg, #4f46e5, #6366f1)',
                                            color: '#fff', borderBottomRightRadius: 4,
                                        }
                                        : {
                                            background: 'rgba(255,255,255,0.04)',
                                            color: '#e5e7eb',
                                            border: '1px solid rgba(255,255,255,0.06)',
                                            borderBottomLeftRadius: 4,
                                        }),
                                }}>
                                    {msg.content}
                                </div>

                                <div style={{
                                    display: 'flex',
                                    gap: 6,
                                    marginTop: 6,
                                    justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                                }}>
                                    <button title="Copy message" onClick={() => copyMessage(msg.content)} style={{ border: 'none', background: 'transparent', color: '#6b7280', cursor: 'pointer' }}>
                                        <Copy style={{ width: 12, height: 12 }} />
                                    </button>
                                    {msg.role === 'user' && (
                                        <button title="Edit & resend" onClick={() => editAndResend(msg)} style={{ border: 'none', background: 'transparent', color: '#6b7280', cursor: 'pointer' }}>
                                            <Pencil style={{ width: 12, height: 12 }} />
                                        </button>
                                    )}
                                    <button title="Delete message" onClick={() => deleteMessage(msg.id)} style={{ border: 'none', background: 'transparent', color: '#ef4444', cursor: 'pointer' }}>
                                        <Trash2 style={{ width: 12, height: 12 }} />
                                    </button>
                                </div>

                                {/* Timestamp */}
                                <div style={{
                                    fontSize: 10, color: '#4b5563', marginTop: 4,
                                    textAlign: msg.role === 'user' ? 'right' : 'left',
                                }}>
                                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                            </div>

                            {msg.role === 'user' && (
                                <div style={{
                                    width: 32, height: 32, borderRadius: 10, flexShrink: 0,
                                    background: 'rgba(255,255,255,0.08)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}>
                                    <User style={{ width: 16, height: 16, color: '#9ca3af' }} />
                                </div>
                            )}
                        </motion.div>
                    ))}

                    {/* Typing indicator */}
                    {isLoading && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            style={{ display: 'flex', gap: 12 }}
                        >
                            <div style={{
                                width: 32, height: 32, borderRadius: 10,
                                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                                <Bot style={{ width: 16, height: 16, color: '#fff' }} />
                            </div>
                            <div style={{
                                display: 'flex', alignItems: 'center', gap: 5,
                                padding: '12px 16px', borderRadius: 16, borderBottomLeftRadius: 4,
                                background: 'rgba(255,255,255,0.04)',
                                border: '1px solid rgba(255,255,255,0.06)',
                            }}>
                                {[0, 1, 2].map(i => (
                                    <div key={i} style={{
                                        width: 7, height: 7, borderRadius: '50%', background: '#818cf8',
                                        animation: `bounce 1.4s ease-in-out ${i * 0.16}s infinite`,
                                    }} />
                                ))}
                            </div>
                        </motion.div>
                    )}

                    <div ref={messagesEndRef} />
                </div>

                {/* ─── Input ──────────────────────────────────── */}
                <div style={{
                    padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,0.06)',
                    background: 'rgba(255,255,255,0.02)',
                }}>
                    {editingMessageId && (
                        <div style={{ maxWidth: 800, margin: '0 auto 8px', fontSize: 11, color: '#fbbf24' }}>
                            Editing message. Press Ctrl/Cmd+Enter to resend, Esc to cancel.
                        </div>
                    )}
                    <form
                        onSubmit={e => { e.preventDefault(); editingMessageId ? applyEditAndResend() : sendMessage(input); }}
                        style={{ display: 'flex', gap: 10, maxWidth: 800, margin: '0 auto' }}
                    >
                        <input
                            ref={inputRef}
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            placeholder={editingMessageId ? 'Edit your message and resend...' : 'Ask about prices, predictions, or trade in sandbox...'}
                            style={{
                                flex: 1, background: 'rgba(0,0,0,0.3)',
                                border: '1px solid rgba(255,255,255,0.08)',
                                borderRadius: 12, padding: '12px 16px',
                                color: '#fff', fontSize: 14, outline: 'none',
                                transition: 'border-color 0.2s',
                            }}
                            onFocus={e => e.target.style.borderColor = 'rgba(99,102,241,0.4)'}
                            onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.08)'}
                        />
                        <button
                            type="submit"
                            disabled={!input.trim() || isLoading}
                            style={{
                                padding: '0 20px', borderRadius: 12, border: 'none',
                                background: input.trim() ? 'linear-gradient(135deg, #4f46e5, #6366f1)' : 'rgba(255,255,255,0.05)',
                                color: '#fff', cursor: input.trim() ? 'pointer' : 'not-allowed',
                                opacity: input.trim() && !isLoading ? 1 : 0.4,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                transition: 'all 0.2s',
                                boxShadow: input.trim() ? '0 4px 12px rgba(79,70,229,0.3)' : 'none',
                            }}
                        >
                            <Send style={{ width: 18, height: 18 }} />
                        </button>
                    </form>
                    <div style={{ maxWidth: 800, margin: '8px auto 0', fontSize: 10, color: '#6b7280' }}>
                        Shortcuts: Ctrl/Cmd+K focus, Ctrl/Cmd+N new chat, Ctrl/Cmd+Enter send, Esc cancel edit.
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
                        style={{
                            borderLeft: '1px solid rgba(255,255,255,0.06)',
                            background: '#0c0d10', display: 'flex', flexDirection: 'column',
                            flexShrink: 0, overflow: 'hidden',
                        }}
                    >
                        {/* Sidebar Header */}
                        <div style={{
                            height: 56, borderBottom: '1px solid rgba(255,255,255,0.06)',
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            padding: '0 16px', background: 'rgba(255,255,255,0.02)',
                        }}>
                            <span style={{ fontWeight: 600, color: '#fff', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                                <Terminal style={{ width: 14, height: 14, color: '#34d399' }} />
                                Sandbox Portfolio
                            </span>
                            <div style={{ display: 'flex', gap: 4 }}>
                                <button onClick={refreshPortfolio} title="Refresh"
                                    style={{ padding: 6, borderRadius: 6, border: 'none', cursor: 'pointer', background: 'transparent', color: '#6b7280' }}>
                                    <RefreshCw style={{ width: 14, height: 14 }} />
                                </button>
                                <button onClick={handleReset} title="Reset to $10k"
                                    style={{ padding: 6, borderRadius: 6, border: 'none', cursor: 'pointer', background: 'transparent', color: '#6b7280' }}>
                                    <ShieldAlert style={{ width: 14, height: 14 }} />
                                </button>
                            </div>
                        </div>

                        {/* Portfolio Content */}
                        <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
                            {/* Total Equity Card */}
                            <div style={{
                                background: 'linear-gradient(135deg, rgba(99,102,241,0.12), rgba(139,92,246,0.08))',
                                border: '1px solid rgba(99,102,241,0.15)',
                                borderRadius: 14, padding: 16, marginBottom: 16,
                            }}>
                                <div style={{ color: '#9ca3af', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>
                                    Total Equity
                                </div>
                                <div style={{ color: '#fff', fontSize: 26, fontWeight: 700 }}>
                                    ${portfolio ? portfolio.total_value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '10,000.00'}
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                                    <span style={{
                                        display: 'inline-flex', alignItems: 'center', gap: 4,
                                        fontSize: 12, fontWeight: 600, padding: '2px 8px', borderRadius: 6,
                                        color: pnl >= 0 ? '#34d399' : '#f87171',
                                        background: pnl >= 0 ? 'rgba(52,211,153,0.1)' : 'rgba(248,113,113,0.1)',
                                    }}>
                                        {pnl >= 0 ? <TrendingUp style={{ width: 12, height: 12 }} /> : <TrendingDown style={{ width: 12, height: 12 }} />}
                                        {pnl >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%
                                    </span>
                                    <span style={{ color: '#6b7280', fontSize: 11 }}>Paper Trading</span>
                                </div>
                            </div>

                            {/* Assets */}
                            <div style={{ marginBottom: 20 }}>
                                <div style={{ color: '#6b7280', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>
                                    Assets
                                </div>

                                {/* USDT always shown */}
                                <div style={{
                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                    padding: '10px 12px', borderRadius: 10,
                                    background: 'rgba(255,255,255,0.03)', marginBottom: 6,
                                    border: '1px solid rgba(255,255,255,0.04)',
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                        <div style={{
                                            width: 30, height: 30, borderRadius: 8,
                                            background: 'rgba(52,211,153,0.12)', display: 'flex',
                                            alignItems: 'center', justifyContent: 'center',
                                            color: '#34d399', fontWeight: 700, fontSize: 12,
                                        }}>$</div>
                                        <div>
                                            <div style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>USDT</div>
                                            <div style={{ color: '#6b7280', fontSize: 11 }}>Available</div>
                                        </div>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <div style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>
                                            ${portfolio?.usdt_balance?.toLocaleString(undefined, { minimumFractionDigits: 2 }) ?? '10,000.00'}
                                        </div>
                                    </div>
                                </div>

                                {/* Positions */}
                                {portfolio && Object.entries(portfolio.positions)
                                    .filter(([_, d]) => d.amount > 0)
                                    .map(([sym, data]) => (
                                        <div key={sym} style={{
                                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                            padding: '10px 12px', borderRadius: 10,
                                            background: 'rgba(255,255,255,0.03)', marginBottom: 6,
                                            border: '1px solid rgba(255,255,255,0.04)',
                                        }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                <div style={{
                                                    width: 30, height: 30, borderRadius: 8,
                                                    background: 'rgba(99,102,241,0.12)', display: 'flex',
                                                    alignItems: 'center', justifyContent: 'center',
                                                    color: '#818cf8', fontWeight: 700, fontSize: 12,
                                                }}>{sym[0]}</div>
                                                <div>
                                                    <div style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>{sym}</div>
                                                    <div style={{ color: '#6b7280', fontSize: 11 }}>{data.amount.toLocaleString()} units</div>
                                                </div>
                                            </div>
                                            <div style={{ textAlign: 'right' }}>
                                                <div style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>
                                                    ${data.current_value?.toLocaleString(undefined, { minimumFractionDigits: 2 }) ?? '—'}
                                                </div>
                                                <div style={{
                                                    fontSize: 11, fontWeight: 600,
                                                    color: (data.pnl ?? 0) >= 0 ? '#34d399' : '#f87171',
                                                }}>
                                                    {(data.pnl ?? 0) >= 0 ? '+' : ''}{(data.pnl_pct ?? 0).toFixed(2)}%
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                {positionCount === 0 && (
                                    <div style={{
                                        textAlign: 'center', color: '#4b5563', fontSize: 12,
                                        padding: '16px 0', fontStyle: 'italic',
                                    }}>
                                        No crypto positions yet.
                                        <br />
                                        <span style={{ color: '#6b7280' }}>Try: &quot;Buy 500 HBAR&quot;</span>
                                    </div>
                                )}
                            </div>

                            {/* Recent Trades */}
                            <div>
                                <div style={{ color: '#6b7280', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>
                                    Recent Trades
                                </div>
                                {portfolio?.trades && portfolio.trades.length > 0 ? (
                                    portfolio.trades.slice().reverse().slice(0, 5).map((t, i) => (
                                        <div key={i} style={{
                                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                            padding: '8px 0', borderBottom: i < 4 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                                        }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                <div style={{
                                                    width: 6, height: 6, borderRadius: '50%',
                                                    background: t.action === 'buy' ? '#34d399' : '#f87171',
                                                }} />
                                                <span style={{
                                                    fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                                                    color: t.action === 'buy' ? '#34d399' : '#f87171',
                                                }}>{t.action}</span>
                                                <span style={{ color: '#9ca3af', fontSize: 11 }}>{t.symbol?.split('/')[0]}</span>
                                            </div>
                                            <div style={{ textAlign: 'right' }}>
                                                <div style={{ color: '#d1d5db', fontSize: 11 }}>
                                                    {t.amount} @ ${t.price?.toFixed?.(4) ?? '—'}
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div style={{
                                        textAlign: 'center', color: '#4b5563', fontSize: 12,
                                        padding: '16px 0', fontStyle: 'italic',
                                    }}>
                                        No trades yet
                                    </div>
                                )}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ─── Keyframe animation ─── */}
            <style>{`
                @keyframes bounce {
                    0%, 80%, 100% { transform: translateY(0); }
                    40% { transform: translateY(-6px); }
                }
            `}</style>

            <AnimatePresence>
                {chatModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        style={{
                            position: 'absolute',
                            inset: 0,
                            background: 'rgba(0,0,0,0.55)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 50,
                        }}
                    >
                        <motion.div
                            initial={{ scale: 0.96, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.96, opacity: 0 }}
                            style={{
                                width: 360,
                                maxWidth: '92vw',
                                background: '#0f1115',
                                border: '1px solid rgba(255,255,255,0.08)',
                                borderRadius: 12,
                                padding: 16,
                                boxShadow: '0 20px 48px rgba(0,0,0,0.45)',
                            }}
                        >
                            <div style={{ color: '#fff', fontSize: 15, fontWeight: 700, marginBottom: 8 }}>
                                {chatModal.type === 'delete_message' && 'Delete message?'}
                                {chatModal.type === 'delete_chat' && 'Delete chat?'}
                                {chatModal.type === 'reset_sandbox' && 'Reset sandbox portfolio?'}
                                {chatModal.type === 'rename_chat' && 'Rename chat'}
                            </div>
                            <div style={{ color: '#9ca3af', fontSize: 13, marginBottom: 16 }}>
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
                                    style={{
                                        width: '100%',
                                        marginBottom: 16,
                                        background: 'rgba(0,0,0,0.35)',
                                        border: '1px solid rgba(255,255,255,0.12)',
                                        color: '#fff',
                                        borderRadius: 8,
                                        padding: '10px 12px',
                                        outline: 'none',
                                    }}
                                />
                            )}
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                                <button
                                    onClick={() => setChatModal(null)}
                                    style={{
                                        border: '1px solid rgba(255,255,255,0.12)',
                                        background: 'transparent',
                                        color: '#d1d5db',
                                        borderRadius: 8,
                                        padding: '8px 12px',
                                        cursor: 'pointer',
                                    }}
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmChatModal}
                                    style={{
                                        border: chatModal.type === 'rename_chat'
                                            ? '1px solid rgba(99,102,241,0.35)'
                                            : '1px solid rgba(239,68,68,0.35)',
                                        background: chatModal.type === 'rename_chat'
                                            ? 'rgba(99,102,241,0.15)'
                                            : 'rgba(239,68,68,0.12)',
                                        color: chatModal.type === 'rename_chat' ? '#a5b4fc' : '#f87171',
                                        borderRadius: 8,
                                        padding: '8px 12px',
                                        cursor: 'pointer',
                                        fontWeight: 600,
                                    }}
                                >
                                    {chatModal.type === 'rename_chat' ? 'Save' : chatModal.type === 'reset_sandbox' ? 'Reset' : 'Delete'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}


