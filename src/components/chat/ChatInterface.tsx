'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Send, Bot, User, Terminal, Sparkles,
    TrendingUp, ShieldAlert,
    MessageCircle, BarChart3, DollarSign,
    Copy, Pencil, Trash2, Plus, FolderOpen, Star,
    Search, ChevronDown, AlertTriangle, Check, Coins, Clock
} from 'lucide-react';
import { tradingApi } from '@/services/tradingApi';
import { useTradingStore } from '@/store/useTradingStore';
import { useHederaWeb3 } from '@/context/hedera-web3';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import { toast } from 'sonner';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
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

interface PendingSuggestion {
    id: string;
    text: string;
}

interface NLStrategyPreview {
    rawText: string;
    symbol: string;
    timeframe: string;
    parsed: any;
    running: boolean;
    error?: string;
}

const NL_BACKTEST_FEE = 6;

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
    { icon: <DollarSign className="w-4 h-4" />, label: 'BTC Price', prompt: 'What is the current price of BTC?' },
    { icon: <BarChart3 className="w-4 h-4" />, label: 'ETH Prediction', prompt: 'What is the AI prediction for ETH?' },
    { icon: <TrendingUp className="w-4 h-4" />, label: 'My Portfolio', prompt: 'Show my portfolio' },
    { icon: <ShieldAlert className="w-4 h-4" />, label: 'BTC Risk', prompt: 'What is the risk level for BTC?' },
    { icon: <MessageCircle className="w-4 h-4" />, label: 'HBAR Market', prompt: 'Explain the current HBAR market conditions' },
    { icon: <MessageCircle className="w-4 h-4" />, label: 'Should I Buy?', prompt: 'Should I buy ETH now? Explain the setup, risk, and what would invalidate it.' },
];

/* â”€â”€â”€ Tool Badge Labels â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

const TOOL_LABELS: Record<string, string> = {
    get_price: 'Price Lookup',
    portfolio: 'Portfolio',
    predict: 'AI Prediction',
    risk: 'Risk Analysis',
    explain: 'Market Analysis',
};

/* â”€â”€â”€ Lightweight Markdown Renderer â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

function renderMarkdown(text: string): React.ReactNode {
    if (!text) return text;

    const safeText = text
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
        .replace(/javascript:/gi, '');

    const lines = safeText.split('\n');
    const elements: React.ReactNode[] = [];
    let inCodeBlock = false;
    let codeLines: string[] = [];
    let paragraphLines: string[] = [];
    let listType: 'ul' | 'ol' | null = null;
    let listItems: string[] = [];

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

    const flushParagraph = (keySeed: number) => {
        if (paragraphLines.length === 0) return;
        elements.push(
            <p key={`p-${keySeed}-${elements.length}`} className={styles.mdParagraph}>
                {paragraphLines.map((part, index) => (
                    <React.Fragment key={`pf-${index}`}>
                        {processInline(part)}
                        {index < paragraphLines.length - 1 && <br />}
                    </React.Fragment>
                ))}
            </p>
        );
        paragraphLines = [];
    };

    const flushList = (keySeed: number) => {
        if (!listType || listItems.length === 0) return;
        const items = listItems.map((item, index) => (
            <li key={`li-${index}`}>{processInline(item)}</li>
        ));
        elements.push(
            listType === 'ul'
                ? <ul key={`ul-${keySeed}-${elements.length}`}>{items}</ul>
                : <ol key={`ol-${keySeed}-${elements.length}`}>{items}</ol>
        );
        listType = null;
        listItems = [];
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();

        if (line.startsWith('```')) {
            flushParagraph(i);
            flushList(i);
            if (inCodeBlock) {
                elements.push(
                    <pre key={`code-${i}`} className={styles.mdCodeBlock}>
                        <code>{codeLines.join('\n')}</code>
                    </pre>
                );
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

        if (!trimmed) {
            flushParagraph(i);
            flushList(i);
            continue;
        }

        const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
        if (headingMatch) {
            flushParagraph(i);
            flushList(i);
            const level = headingMatch[1].length;
            const headingText = headingMatch[2];
            const headingClass = level === 1
                ? styles.mdH1
                : level === 2
                    ? styles.mdH2
                    : level === 3
                        ? styles.mdH3
                        : styles.mdH4;

            if (level === 1) {
                elements.push(<h1 key={`h1-${i}`} className={headingClass}>{processInline(headingText)}</h1>);
            } else if (level === 2) {
                elements.push(<h2 key={`h2-${i}`} className={headingClass}>{processInline(headingText)}</h2>);
            } else if (level === 3) {
                elements.push(<h3 key={`h3-${i}`} className={headingClass}>{processInline(headingText)}</h3>);
            } else {
                elements.push(<h4 key={`h4-${i}`} className={headingClass}>{processInline(headingText)}</h4>);
            }
            continue;
        }

        const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);
        if (bulletMatch) {
            flushParagraph(i);
            if (listType && listType !== 'ul') {
                flushList(i);
            }
            listType = 'ul';
            listItems.push(bulletMatch[1]);
            continue;
        }

        const orderedMatch = trimmed.match(/^\d+\.\s+(.+)$/);
        if (orderedMatch) {
            flushParagraph(i);
            if (listType && listType !== 'ol') {
                flushList(i);
            }
            listType = 'ol';
            listItems.push(orderedMatch[1]);
            continue;
        }

        if (listType) {
            flushList(i);
        }
        paragraphLines.push(line);
    }

    if (inCodeBlock && codeLines.length > 0) {
        elements.push(
            <pre key="code-end" className={styles.mdCodeBlock}>
                <code>{codeLines.join('\n')}</code>
            </pre>
        );
    }

    flushParagraph(lines.length);
    flushList(lines.length);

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

function getUserIdFromStoredToken(): string {
    if (typeof window === 'undefined') return '';
    const token = sessionStorage.getItem('access_token') || localStorage.getItem('access_token') || '';
    if (!token) return '';

    try {
        const parts = token.split('.');
        if (parts.length < 2) return '';
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
        const payload = JSON.parse(atob(padded));

        const direct = payload?.user_id || payload?.userId || payload?.sub || payload?.id;
        if (typeof direct === 'string' && direct.trim()) return direct.trim();

        const nested = payload?.user?.user_id || payload?.user?.userId || payload?.user?.sub || payload?.user?.id;
        if (typeof nested === 'string' && nested.trim()) return nested.trim();
    } catch {
        return '';
    }

    return '';
}

function looksLikeNlBacktestPrompt(text: string): boolean {
    const t = text.toLowerCase();
    const hasIndicator = /\b(rsi|macd|ema|sma|bollinger|volume|cross|overbought|oversold)\b/.test(t);
    const hasIntent = /\b(backtest|strategy|simulate|run test|entry|exit|buy when|sell when)\b/.test(t);
    return hasIndicator && hasIntent;
}

function extractSymbolAndTimeframe(text: string): { symbol: string; timeframe: string } {
    const symbolMatch = text.match(/\b([A-Za-z0-9]{2,12})\s*\/\s*([A-Za-z0-9]{2,12})\b/);
    const timeframeMatch = text.match(/\b(1m|5m|15m|30m|1h|4h|1d)\b/i);
    const symbol = symbolMatch ? `${symbolMatch[1].toUpperCase()}/${symbolMatch[2].toUpperCase()}` : 'HBAR/USDT';
    const timeframe = timeframeMatch ? timeframeMatch[1].toLowerCase() : '1h';
    return { symbol, timeframe };
}

function formatStrategyPreviewMarkdown(parsed: any): string {
    const strategy = parsed?.strategy || {};
    const conditions = Array.isArray(strategy.entry_conditions) ? strategy.entry_conditions : [];
    const lines = conditions.map((c: any, idx: number) => {
        const indicator = String(c?.indicator || 'indicator');
        const operator = String(c?.operator || 'op');
        const value = c?.value ?? 'n/a';
        const period = c?.period != null ? ` (period ${c.period})` : '';
        return `${idx + 1}. ${indicator} ${operator} ${value}${period}`;
    });

    return [
        '### NL Strategy Parsed',
        `- Symbol: ${strategy.symbol || 'HBAR/USDT'}`,
        `- Timeframe: ${strategy.timeframe || '1h'}`,
        `- Entry logic: ${strategy.entry_logic || 'all'}`,
        `- Stop loss: ${strategy?.exit?.stop_loss_pct ?? 2}%`,
        `- Take profit: ${strategy?.exit?.take_profit_pct ?? 5}%`,
        '',
        '**Extracted conditions**',
        ...(lines.length > 0 ? lines : ['1. No explicit conditions found (fallback defaults applied).']),
        '',
        'Review below, then click **Confirm Run** to execute backtest.',
    ].join('\n');
}

/* â”€â”€â”€ Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

interface ChatInterfaceProps {
    compact?: boolean;
}

export default function ChatInterface({ compact = false }: ChatInterfaceProps) {
    const { wallet, getAccountBalance, deductCoins } = useHederaWeb3();
    const USER_ID = useMemo(() => getUserIdFromStoredToken(), []);
    const { pendingPrompt, setPendingPrompt } = useTradingStore();
    
    // PCTT Tracking
    const [pcttBalance, setPcttBalance] = useState<number>(0);
    const [showBuyModal, setShowBuyModal] = useState(false);

    const refreshPctBalance = useCallback(async () => {
        try {
            const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/$/, '');
            if (wallet?.isConnected && wallet?.accountId) {
                const bal = await getAccountBalance();
                setPcttBalance(Number(bal.pcttBalance) || 0);
                return;
            }
            const token = sessionStorage.getItem('access_token') || localStorage.getItem('access_token');
            if (!token) {
                setPcttBalance(0);
                return;
            }
            const meRes = await fetch(`${apiBase}/api/users/me`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!meRes.ok) {
                setPcttBalance(0);
                return;
            }
            const me = await meRes.json();
            const linked = typeof me.walletAddress === 'string' ? me.walletAddress.trim() : '';
            if (linked) {
                const balRes = await fetch(`${apiBase}/api/exchange/balance/${encodeURIComponent(linked)}`);
                if (balRes.ok) {
                    const onChain = await balRes.json();
                    setPcttBalance(Number(onChain.pcttBalance) || 0);
                    return;
                }
            }
            setPcttBalance(0);
        } catch {
            setPcttBalance(0);
        }
    }, [wallet?.isConnected, wallet?.accountId, getAccountBalance]);

    useEffect(() => {
        refreshPctBalance();
    }, [refreshPctBalance, showBuyModal]);
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [sessions, setSessions] = useState<ChatSession[]>([]);
    const [sessionsLoading, setSessionsLoading] = useState(true);
    const [sessionId, setSessionId] = useState<string | undefined>(undefined);
    const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
    const [chatModal, setChatModal] = useState<ChatModalState>(null);
    const [sidebarSearch, setSidebarSearch] = useState('');
    const [showScrollFab, setShowScrollFab] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [copiedToast, setCopiedToast] = useState(false);
    const [suggestedPrompts, setSuggestedPrompts] = useState<PendingSuggestion[]>([]);
    const [showHistorySidebar, setShowHistorySidebar] = useState(false);
    const [nlStrategyPreview, setNlStrategyPreview] = useState<NLStrategyPreview | null>(null);
    const [nlAutoRunEnabled, setNlAutoRunEnabled] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messageListRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const isNearBottomRef = useRef(true);
    const messagesRef = useRef<Message[]>([]);
    const isMountedRef = useRef(true);
    const sendAbortRef = useRef<AbortController | null>(null);
    const sendMessageRef = useRef<(
        text: string,
        options?: { historyOverride?: Array<{ role: string; content: string }>; sessionIdOverride?: string }
    ) => Promise<void>>(async () => { });
    const sessionsRequestIdRef = useRef(0);
    const sessionDetailRequestIdRef = useRef(0);
    const sessionsRef = useRef<ChatSession[]>([]);

    useEffect(() => {
        messagesRef.current = messages;
    }, [messages]);

    useEffect(() => {
        sessionsRef.current = sessions;
    }, [sessions]);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
            if (sendAbortRef.current) {
                sendAbortRef.current.abort('component unmounted');
                sendAbortRef.current = null;
            }
        };
    }, []);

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

    const safeString = (value: unknown): string => {
        if (typeof value === 'string') return value;
        if (value === null || value === undefined) return '';
        return String(value);
    };

    const safeDate = (value: unknown): Date => {
        const d = value instanceof Date ? value : new Date(value as any);
        return Number.isNaN(d.getTime()) ? new Date() : d;
    };

    const resolveUserId = useCallback(() => getUserIdFromStoredToken(), []);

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
                engine: m.role === 'assistant' && (m.engine === 'ollama' || m.engine === 'fallback')
                    ? m.engine
                    : undefined,
                confidence: typeof m.confidence === 'number' ? m.confidence : undefined,
                sources: Array.isArray(m.sources) ? m.sources : [],
                tool: m.tool && m.tool !== 'none' ? m.tool : undefined,
                toolOutput: m.tool_output || m.toolOutput,
                thought: m.thought,
                timestamp: safeDate(m.timestamp),
            }));
        setMessages(hydrated);
        setSuggestedPrompts([]);
        // Scroll to bottom after hydration
        setTimeout(() => scrollToBottom('auto'), 50);
    }, [scrollToBottom]);

    const loadSessions = useCallback(async () => {
        const userId = resolveUserId();
        const requestId = ++sessionsRequestIdRef.current;
        setSessionsLoading(true);
        try {
            const res = await tradingApi.listChatSessions(userId);
            const items: ChatSession[] = Array.isArray(res?.items) ? res.items : [];
            if (!isMountedRef.current || requestId !== sessionsRequestIdRef.current) {
                return items;
            }
            setSessions(items);
            return items;
        } catch (err) {
            console.warn('[ChatInterface] Failed to load sessions:', err);
            return sessionsRef.current;
        } finally {
            if (isMountedRef.current && requestId === sessionsRequestIdRef.current) {
                setSessionsLoading(false);
            }
        }
    }, [resolveUserId]);

    const openSession = useCallback(async (nextSessionId: string) => {
        if (!nextSessionId) return;
        const userId = resolveUserId();
        const requestId = ++sessionDetailRequestIdRef.current;
        try {
            const session = await tradingApi.getChatSession(nextSessionId, userId);
            if (!isMountedRef.current || requestId !== sessionDetailRequestIdRef.current) {
                return;
            }
            setSessionId(nextSessionId);
            hydrateFromSession(session);
        } catch (err) {
            console.warn('[ChatInterface] Failed to open session:', err);
        }
    }, [resolveUserId, hydrateFromSession]);

    const createNewChat = useCallback(async (): Promise<string | undefined> => {
        const userId = resolveUserId();
        try {
            const created = await tradingApi.createChatSession(userId);
            const nextSessionId = created?.session_id;
            if (nextSessionId && isMountedRef.current) {
                setSessionId(nextSessionId);
                setMessages([]);
                messagesRef.current = [];
                setSuggestedPrompts([]);
                await loadSessions();
            }
            return nextSessionId;
        } catch (err) {
            console.warn('[ChatInterface] Failed to create session:', err);
            return undefined;
        }
    }, [resolveUserId, loadSessions]);

    const runNlStrategyBacktest = useCallback(async (preview: NLStrategyPreview, autoTriggered: boolean = false) => {
        setNlStrategyPreview({ ...preview, running: true, error: '' });

        const assistantId = `a-run-${Date.now()}`;
        setMessages(prev => [...prev, {
            id: assistantId,
            role: 'assistant',
            content: '',
            engine: undefined,
            confidence: undefined,
            sources: [],
            tool: 'backtesting',
            toolOutput: undefined,
            thought: undefined,
            timestamp: new Date(),
        }]);

        try {
            const result = await tradingApi.parseAndRunNaturalLanguageStrategy({
                text: preview.rawText,
                symbol: preview.symbol,
                timeframe: preview.timeframe,
                preferLlm: true,
                walkForward: true,
            });

            const backtest: any = result?.backtest || {};
            const metrics: any = backtest?.results || {};
            const totalTrades = Number(metrics?.total_trades || 0);
            const totalReturnPct = Number(metrics?.total_return_pct || 0);
            const sharpe = Number(metrics?.sharpe_ratio || 0);
            const winRate = Number(metrics?.win_rate || 0) * 100;

            const report = [
                autoTriggered ? '### Backtest Auto-Run Completed' : '### Backtest Completed',
                `- Backtest ID: ${backtest?.backtest_id || 'n/a'}`,
                `- Strategy: ${backtest?.strategy_name || 'nl_strategy'}`,
                `- Symbol/TF: ${backtest?.symbol || preview.symbol} / ${backtest?.timeframe || preview.timeframe}`,
                `- Trades: ${totalTrades}`,
                `- Return: ${totalReturnPct.toFixed(2)}%`,
                `- Sharpe: ${sharpe.toFixed(2)}`,
                `- Win Rate: ${winRate.toFixed(1)}%`,
            ].join('\n');

            setMessages(prev => prev.map(m => (
                m.id === assistantId
                    ? {
                        ...m,
                        content: report,
                        engine: 'ollama',
                        timestamp: new Date(),
                    }
                    : m
            )));
            setNlStrategyPreview(null);
        } catch (err: any) {
            const detail = err?.response?.data?.detail;
            const msg = typeof detail === 'string' && detail.trim().length > 0
                ? detail
                : 'Failed to run backtest from NL strategy.';

            setMessages(prev => prev.map(m => (
                m.id === assistantId
                    ? {
                        ...m,
                        content: `Backtest run failed: ${msg}`,
                        timestamp: new Date(),
                    }
                    : m
            )));

            setNlStrategyPreview({ ...preview, running: false, error: msg });
        }
    }, []);

    /* â”€ Handlers â”€ */
    const sendMessage = async (
        text: string,
        options?: { historyOverride?: Array<{ role: string; content: string }>; sessionIdOverride?: string }
    ) => {
        const trimmed = text.trim().slice(0, 1000);
        if (!trimmed || isLoading) return;

        // Check flat 2 PCTT fee (balance gate only — deduction happens after successful response)
        const AI_CHAT_FEE = 2;
        if (pcttBalance < AI_CHAT_FEE) {
            toast.error(`Insufficient balance. You need ${AI_CHAT_FEE} ${TOKEN_SYMBOL} to chat with AI.`);
            setShowBuyModal(true);
            return;
        }

        if (sendAbortRef.current) {
            sendAbortRef.current.abort();
        }
        const controller = new AbortController();
        sendAbortRef.current = controller;
        setSuggestedPrompts([]);

        const userMsg: Message = {
            id: `u-${Date.now()}`,
            role: 'user',
            content: trimmed,
            timestamp: new Date(),
        };

        if (!isMountedRef.current) return;
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setIsLoading(true);

        if (looksLikeNlBacktestPrompt(trimmed)) {
            const assistantId = `a-${Date.now()}`;
            setMessages(prev => [...prev, {
                id: assistantId,
                role: 'assistant',
                content: '',
                engine: undefined,
                confidence: undefined,
                sources: [],
                tool: undefined,
                toolOutput: undefined,
                thought: undefined,
                timestamp: new Date(),
            }]);

            try {
                const { symbol, timeframe } = extractSymbolAndTimeframe(trimmed);
                const parsed = await tradingApi.parseNaturalLanguageStrategy({
                    text: trimmed,
                    symbol,
                    timeframe,
                    preferLlm: true,
                });

                if (!isMountedRef.current) return;

                if (parsed?.status !== 'ok' || !parsed?.strategy) {
                    setMessages(prev => prev.map(m => (
                        m.id === assistantId
                            ? {
                                ...m,
                                content: parsed?.message || 'Unable to parse strategy from your message. Try adding explicit RSI/MACD/EMA rules.',
                                timestamp: new Date(),
                            }
                            : m
                    )));
                    setNlStrategyPreview(null);
                    return;
                }

                setMessages(prev => prev.map(m => (
                    m.id === assistantId
                        ? {
                            ...m,
                            content: formatStrategyPreviewMarkdown(parsed),
                            tool: 'backtesting',
                            engine: parsed?.parser_used === 'llm' ? 'ollama' : 'fallback',
                            timestamp: new Date(),
                        }
                        : m
                )));

                const previewData: NLStrategyPreview = {
                    rawText: trimmed,
                    symbol: parsed?.strategy?.symbol || symbol,
                    timeframe: parsed?.strategy?.timeframe || timeframe,
                    parsed,
                    running: false,
                };

                setNlStrategyPreview(previewData);
                if (nlAutoRunEnabled) {
                    await runNlStrategyBacktest(previewData, true);
                }
            } catch (err) {
                if (!isMountedRef.current) return;
                setMessages(prev => prev.map(m => (
                    m.id === assistantId
                        ? {
                            ...m,
                            content: 'Failed to parse NL strategy. Please try again with clearer indicator rules.',
                            timestamp: new Date(),
                        }
                        : m
                )));
                setNlStrategyPreview(null);
            } finally {
                if (!isMountedRef.current) return;
                setIsLoading(false);
                textareaRef.current?.focus();
            }
            return;
        }

        const assistantId = `a-${Date.now()}`;
        setMessages(prev => [...prev, {
            id: assistantId,
            role: 'assistant',
            content: '',
            engine: undefined,
            confidence: undefined,
            sources: [],
            tool: undefined,
            toolOutput: undefined,
            thought: undefined,
            timestamp: new Date(),
        }]);

        let streamedText = '';
        let streamedSources: string[] = [];
        let streamedTool: string | undefined;
        let streamedToolOutput: any;
        let streamEngine: Message['engine'] = 'ollama';
        let receivedDone = false;
        let seededFromToolResult = false;

        try {
            const userId = resolveUserId();
            const history = options?.historyOverride ?? messagesRef.current.slice(-12).map(m => ({ role: m.role, content: m.content }));
            const targetSessionId = options?.sessionIdOverride ?? sessionId;

            const updateAssistant = (patch: Partial<Message>) => {
                setMessages(prev => prev.map(m => (m.id === assistantId ? { ...m, ...patch } : m)));
            };

            await tradingApi.streamMessage(trimmed, history, userId, targetSessionId, {
                signal: controller.signal,
                onEvent: (event) => {
                    if (!isMountedRef.current || !event || typeof event !== 'object') return;
                    const eventType = String(event.type || '');

                    if (eventType === 'typing') {
                        return;
                    }

                    if (eventType === 'token') {
                        const tokenChunk = String(event.content || '');
                        if (seededFromToolResult && streamedText && tokenChunk === streamedText) {
                            seededFromToolResult = false;
                            return;
                        }
                        seededFromToolResult = false;
                        streamedText += tokenChunk;
                        updateAssistant({
                            content: sanitizeAssistantText(streamedText),
                            engine: streamEngine,
                            sources: streamedSources,
                            tool: streamedTool,
                            toolOutput: streamedToolOutput,
                        });
                        return;
                    }

                    if (eventType === 'tool_result') {
                        streamedTool = event.tool && event.tool !== 'none' ? String(event.tool) : undefined;
                        streamedToolOutput = event.output;
                        if (!streamedText && event.formatted) {
                            streamedText = String(event.formatted);
                            seededFromToolResult = true;
                        }
                        updateAssistant({
                            content: sanitizeAssistantText(streamedText),
                            tool: streamedTool,
                            toolOutput: streamedToolOutput,
                            engine: streamEngine,
                        });
                        return;
                    }

                    if (eventType === 'sources') {
                        streamedSources = Array.isArray(event.sources) ? event.sources : streamedSources;
                        if (streamedSources.includes('fallback_parser')) {
                            streamEngine = 'fallback';
                        }
                        updateAssistant({
                            sources: streamedSources,
                            engine: streamEngine,
                        });
                        return;
                    }

                    if (eventType === 'suggestions') {
                        const nextSuggestions = Array.isArray(event.suggestions)
                            ? event.suggestions
                                .filter((item: unknown): item is string => typeof item === 'string' && item.trim().length > 0)
                                .slice(0, 3)
                                .map((item: string, index: number) => ({
                                    id: `${assistantId}-suggestion-${index}`,
                                    text: item.trim(),
                                }))
                            : [];
                        setSuggestedPrompts(nextSuggestions);
                        return;
                    }

                    if (eventType === 'done') {
                        receivedDone = true;
                        if (event.session_id && !targetSessionId) {
                            setSessionId(String(event.session_id));
                        }
                        const finalText = sanitizeAssistantText(
                            streamedText || String(event.response || 'I received your message but had trouble responding.')
                        );
                        updateAssistant({
                            content: finalText,
                            sources: streamedSources,
                            tool: streamedTool,
                            toolOutput: streamedToolOutput,
                            engine: streamEngine,
                        });
                        return;
                    }

                    if (eventType === 'error') {
                        throw new Error(String(event.message || 'Streaming error'));
                    }
                },
            });

            if (!receivedDone) {
                throw new Error('Stream ended before completion');
            }

            if (!isMountedRef.current) return;
            loadSessions();

            // ── Post-pay: charge 2 PCTT after successful AI response ──
            try {
                const deductResult = await deductCoins(AI_CHAT_FEE, 'ai-chat');
                if (deductResult.success) {
                    setPcttBalance(deductResult.newBalance);
                } else if (deductResult.error?.includes('allowance') || deductResult.error?.includes('Allowance')) {
                    toast.error(`PCTT charge failed: please approve spending allowance and try again.`);
                } else {
                    console.warn('[ChatInterface] PCTT deduction failed:', deductResult.error);
                }
            } catch (chargeErr) {
                console.warn('[ChatInterface] PCTT charge error (non-blocking):', chargeErr);
            }
            refreshPctBalance();
        } catch (err) {
            if ((err as any)?.code === 'ERR_CANCELED') {
                return;
            }
            if (!isMountedRef.current) return;
            console.error('[ChatInterface] sendMessage error:', err);
            const e = err as any;
            let content = 'The backend returned an error while processing your message.';
            const errorMessage = typeof e?.message === 'string' ? e.message.trim() : '';

            const partial = sanitizeAssistantText(streamedText || '');
            if (partial) {
                const interrupted = `${partial}\n\n⚠️ Response interrupted before completion. Please retry.`;
                setMessages(prev => prev.map(m => (
                    m.id === assistantId
                        ? {
                            ...m,
                            content: interrupted,
                            engine: streamEngine,
                            sources: streamedSources,
                            tool: streamedTool,
                            toolOutput: streamedToolOutput,
                            timestamp: new Date(),
                        }
                        : m
                )));
                return;
            }

            if (errorMessage) {
                if (/gemini|quota|billing|rate limit|stream failed|http\s*429/i.test(errorMessage)) {
                    content = errorMessage;
                } else if (/auth validation endpoint unavailable|misconfigured/i.test(errorMessage)) {
                    content = `Backend auth configuration error: ${errorMessage}`;
                } else if (!e?.response && /network|failed to fetch|unable to reach backend|timeout/i.test(errorMessage)) {
                    content = 'Network error: unable to contact backend API.';
                } else if (!e?.response) {
                    content = errorMessage;
                }
            } else if (!e?.response) {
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

            setMessages(prev => prev.map(m => (
                m.id === assistantId
                    ? {
                        ...m,
                        content,
                        engine: undefined,
                        timestamp: new Date(),
                    }
                    : m
            )));
        } finally {
            if (sendAbortRef.current === controller) {
                sendAbortRef.current = null;
            }
            if (!isMountedRef.current) return;
            setIsLoading(false);
            textareaRef.current?.focus();
        }
    };

    sendMessageRef.current = sendMessage;

    const confirmNlStrategyRun = useCallback(async () => {
        if (!nlStrategyPreview || nlStrategyPreview.running) return;
        await runNlStrategyBacktest(nlStrategyPreview, false);
    }, [nlStrategyPreview, runNlStrategyBacktest]);

    const handleNlAutoRunToggle = useCallback(async (enabled: boolean) => {
        setNlAutoRunEnabled(enabled);
        if (enabled && nlStrategyPreview && !nlStrategyPreview.running) {
            await runNlStrategyBacktest(nlStrategyPreview, true);
        }
    }, [nlStrategyPreview, runNlStrategyBacktest]);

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
            const userId = resolveUserId();
            try {
                await tradingApi.updateChatMessage(sessionId, editingMessageId, edited, userId);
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
            const userId = resolveUserId();
            const messageId = chatModal.messageId;
            setChatModal(null);
            try {
                await tradingApi.deleteChatMessage(sessionId, messageId, userId);
                setMessages(prev => prev.filter(m => m.id !== messageId));
                await loadSessions();
            } catch (err) {
                console.warn('[ChatInterface] Failed to delete message:', err);
            }
            return;
        }

        if (chatModal.type === 'delete_chat') {
            if (!sessionId) return;
            const userId = resolveUserId();
            setChatModal(null);
            try {
                await tradingApi.deleteChatSession(sessionId, userId);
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
            const userId = resolveUserId();
            const next = chatModal.value.trim();
            setChatModal(null);
            if (!next) return;
            try {
                await tradingApi.renameChatSession(sessionId, next, userId);
                await loadSessions();
            } catch (err) {
                console.warn('[ChatInterface] Failed to rename chat:', err);
            }
            return;
        }

    };

    const togglePinSession = async (targetSessionId: string, pinned: boolean) => {
        const userId = resolveUserId();
        try {
            await tradingApi.setChatSessionPinned(targetSessionId, pinned, userId);
            await loadSessions();
        } catch (err) {
            console.warn('[ChatInterface] Failed to toggle pin:', err);
        }
    };

    useEffect(() => {
        let cancelled = false;
        const boot = async () => {
            if (pendingPrompt) return;
            const items = await loadSessions();
            if (cancelled || !isMountedRef.current) return;
            if (sessionId) return;
            if (items.length > 0) {
                await openSession(items[0].session_id);
            } else {
                await createNewChat();
            }
        };
        boot();
        return () => {
            cancelled = true;
        };
    }, [loadSessions, openSession, createNewChat, pendingPrompt, sessionId]);

    /* ─ Consume pending prompt from other views (Ask AI button) ─ */
    useEffect(() => {
        if (!pendingPrompt || isLoading) return;
        const promptRequest = pendingPrompt;
        const prompt = promptRequest.prompt;
        setPendingPrompt(null);   // Clear FIRST to prevent double-send

        void (async () => {
            let nextSessionId = promptRequest.mode === 'dedicated' ? undefined : sessionId;
            if (promptRequest.mode !== 'dedicated' && !nextSessionId) {
                const existingSessions = await loadSessions();
                if (existingSessions.length > 0) {
                    nextSessionId = existingSessions[0].session_id;
                    await openSession(nextSessionId);
                } else {
                    nextSessionId = await createNewChat();
                }
            }
            if (promptRequest.mode === 'dedicated') {
                nextSessionId = await createNewChat();
            }
            await sendMessageRef.current(prompt, {
                historyOverride: promptRequest.mode === 'dedicated' ? [] : (nextSessionId ? undefined : []),
                sessionIdOverride: nextSessionId,
            });
        })();
    }, [pendingPrompt, isLoading, setPendingPrompt, createNewChat, loadSessions, openSession, sessionId]);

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
        const diff = safeDate(next.timestamp).getTime() - safeDate(msg.timestamp).getTime();
        return diff > 2 * 60 * 1000; // 2 min gap
    };

    /* â”€â”€â”€ Render â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
    return (
        <div className={`${styles.root} ${compact ? styles.rootCompact : ''}`}>
            <BuyCoinsModal isOpen={showBuyModal} onClose={() => setShowBuyModal(false)} />
            {/* â•â•â•â•â•â•â•â• SIDEBAR â•â•â•â•â•â•â•â• */}
            <div className={styles.sidebar} style={{
                flex: showHistorySidebar ? '0 0 280px' : '0 0 240px',
                transition: 'flex 0.2s ease'
            }}>
                <div className={styles.sidebarHeader}>
                    <span className={styles.sidebarTitle}>
                        <FolderOpen style={{ width: 14, height: 14, color: 'var(--neon-cyan)' }} />
                        {showHistorySidebar ? 'Chat History' : 'Chats'}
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
                    {filteredSessions.length === 0 && !sessionsLoading && (
                        <div className={styles.emptyState} style={{ padding: '24px 12px' }}>
                            {sidebarSearch ? 'No matching chats' : 'No chats yet'}
                        </div>
                    )}
                    {sessionsLoading && filteredSessions.length === 0 && (
                        <div style={{ padding: '12px' }}>
                            {[1, 2, 3].map(i => (
                                <div key={i} className={styles.sessionSkeleton} />
                            ))}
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
                            <h3>AI Trading Chat</h3>
                            <p><span className={styles.onlineDot} /> Ask anything about markets</p>
                        </div>
                    </div>
                    <button
                        onClick={() => setShowHistorySidebar(!showHistorySidebar)}
                        title='Toggle chat history'
                        className={styles.iconBtn}
                        style={{
                            color: showHistorySidebar ? '#93c5fd' : '#6b7280',
                            background: showHistorySidebar ? 'rgba(147, 197, 253, 0.1)' : 'transparent',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            fontSize: '0.75rem',
                            fontWeight: 500,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                        }}
                    >
                        <Clock style={{ width: 14, height: 14 }} />
                        History
                    </button>
                </div>

                {hasRecentFallback && (
                    <div className={styles.fallbackBanner}>
                        <AlertTriangle style={{ width: 14, height: 14 }} />
                        Gemini is unavailable for some messages; deterministic local parser fallback is active.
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
                                    analyze risk, and explore setups, timing, and market structure.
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
                    {messages.map((msg, idx) => {
                        const safeContent = safeString(msg.content);
                        const safeTimestamp = safeDate(msg.timestamp);
                        const isPendingAssistant = msg.role === 'assistant' && !safeContent.trim();
                        const showEngineBadge = msg.engine === 'ollama' || msg.engine === 'fallback';

                        return (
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
                                {msg.role === 'assistant' && !isPendingAssistant && (showEngineBadge || msg.tool || typeof msg.confidence === 'number' || (msg.sources && msg.sources.length > 0)) && (
                                    <div className={styles.badgeRow}>
                                        {showEngineBadge && (
                                            <span className={`${styles.engineBadge} ${msg.engine === 'ollama' ? styles.engineOllama : styles.engineFallback}`}>
                                                {msg.engine === 'ollama' ? 'AI' : 'LOCAL'}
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
                                    {isPendingAssistant ? (
                                        <div className={styles.loadingBubble}>
                                            <span className={styles.loadingText}>Preparing response</span>
                                            <span className={styles.loadingDots} aria-hidden="true">
                                                <span />
                                                <span />
                                                <span />
                                            </span>
                                        </div>
                                    ) : msg.role === 'assistant' ? renderMarkdown(safeContent) : safeContent}
                                </div>

                                {/* Hover actions */}
                                {!isPendingAssistant && (
                                    <div className={styles.messageActions} style={{ justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                                        <button title="Copy" onClick={() => copyMessage(safeContent)} className={styles.actionBtn}>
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
                                )}

                                {/* Timestamp (grouped) */}
                                {!isPendingAssistant && shouldShowTimestamp(msg, idx) && (
                                    <div className={`${styles.timestamp} ${msg.role === 'user' ? styles.timestampRight : styles.timestampLeft}`}>
                                        {safeTimestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                )}
                            </div>

                            {msg.role === 'user' && (
                                <div className={`${styles.avatarSmall} ${styles.avatarUser}`}>
                                    <User style={{ width: 15, height: 15, color: 'var(--text-secondary)' }} />
                                </div>
                            )}
                        </div>
                        );
                    })}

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

                <div className={styles.inputBar}>
                    {nlStrategyPreview && (
                        <div className={styles.nlPreviewCard}>
                            <div className={styles.nlPreviewHeader}>
                                <span className={styles.nlPreviewTitle}>Strategy Preview</span>
                                <div className={styles.nlPreviewHeaderRight}>
                                    <label className={styles.nlAutoRunLabel}>
                                        <input
                                            type="checkbox"
                                            checked={nlAutoRunEnabled}
                                            onChange={(e) => { void handleNlAutoRunToggle(e.target.checked); }}
                                        />
                                        Auto-run direct
                                    </label>
                                    <span className={styles.nlPreviewMeta}>{nlStrategyPreview.symbol} · {nlStrategyPreview.timeframe}</span>
                                </div>
                            </div>
                            <div className={styles.nlPreviewBody}>
                                {Array.isArray(nlStrategyPreview?.parsed?.strategy?.entry_conditions) && nlStrategyPreview.parsed.strategy.entry_conditions.length > 0
                                    ? nlStrategyPreview.parsed.strategy.entry_conditions.slice(0, 6).map((cond: any, idx: number) => (
                                        <div key={`nl-cond-${idx}`} className={styles.nlConditionRow}>
                                            <span className={styles.nlConditionIndex}>{idx + 1}</span>
                                            <span>{String(cond?.indicator || 'indicator')} {String(cond?.operator || 'op')} {cond?.value ?? 'n/a'}</span>
                                        </div>
                                    ))
                                    : <div className={styles.nlConditionRow}>No extracted conditions</div>
                                }
                            </div>
                            <div className={styles.nlAutoRunRow}>
                                <span className={styles.nlAutoRunText}>Auto-run direct</span>
                                <label className={styles.nlAutoRunLabelStrong}>
                                    <input
                                        type="checkbox"
                                        checked={nlAutoRunEnabled}
                                        onChange={(e) => { void handleNlAutoRunToggle(e.target.checked); }}
                                    />
                                    {nlAutoRunEnabled ? 'ON' : 'OFF'}
                                </label>
                            </div>
                            {nlStrategyPreview.error && <div className={styles.nlPreviewError}>{nlStrategyPreview.error}</div>}
                            <div className={styles.nlPreviewActions}>
                                <button
                                    type="button"
                                    className={styles.nlConfirmBtn}
                                    onClick={confirmNlStrategyRun}
                                    disabled={nlStrategyPreview.running}
                                >
                                    <span>{nlStrategyPreview.running ? 'Running...' : 'Confirm Run'}</span>
                                    {!nlStrategyPreview.running && (
                                        <span className={styles.nlConfirmFeePill}>{NL_BACKTEST_FEE} {TOKEN_SYMBOL}</span>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    className={styles.nlCancelBtn}
                                    onClick={() => setNlStrategyPreview(null)}
                                    disabled={nlStrategyPreview.running}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}
                    {suggestedPrompts.length > 0 && !isLoading && (
                        <div className={styles.suggestionTray}>
                            <div className={styles.suggestionLabel}>Continue with</div>
                            <div className={styles.suggestionList}>
                                {suggestedPrompts.map((suggestion) => (
                                    <button
                                        key={suggestion.id}
                                        type="button"
                                        onClick={() => sendMessage(suggestion.text)}
                                        className={styles.suggestionChip}
                                    >
                                        {suggestion.text}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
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
                            maxLength={1000}
                        />
                        <div className={styles.sendBtnWrap}>
                            <span className={styles.sendFeePill}>2 {TOKEN_SYMBOL}</span>
                            <button
                                type="submit"
                                disabled={!input.trim() || isLoading}
                                className={`${styles.sendBtn} ${input.trim() && !isLoading ? styles.sendBtnActive : styles.sendBtnDisabled}`}
                            >
                                <Send style={{ width: 18, height: 18 }} />
                            </button>
                        </div>
                    </form>
                    <div className={styles.inputHints}>
                        <span>Shift+Enter new line Â· Ctrl+K focus Â· Ctrl+N new chat</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-tertiary)' }}>
                                <Coins size={12} /> 2 {TOKEN_SYMBOL} / msg
                            </span>
                            <span className={`${styles.charCount} ${input.length > 900 ? styles.charCountWarn : ''}`}>
                                {input.length > 0 && `${input.length} / 1000`}
                            </span>
                        </div>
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
