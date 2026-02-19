'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Send, Bot, User, Terminal, RefreshCw, Sparkles,
    Wallet, TrendingUp, TrendingDown, Clock, ShieldAlert,
    Zap, MessageCircle, BarChart3, DollarSign, ArrowUpRight
} from 'lucide-react';
import { tradingApi } from '@/services/tradingApi';

/* ─── Types ──────────────────────────────────────────── */

interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    tool?: string;
    toolOutput?: any;
    thought?: string;
    timestamp: Date;
}

interface PortfolioState {
    usdt_balance: number;
    total_value: number;
    positions_value?: number;
    positions: Record<string, any>;
    trades: any[];
}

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
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [portfolio, setPortfolio] = useState<PortfolioState | null>(null);
    const [showSandbox, setShowSandbox] = useState(true);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    /* ─ Data Fetching ─ */
    const refreshPortfolio = useCallback(async () => {
        try {
            const data = await tradingApi.getSandboxPortfolio();
            setPortfolio(data);
        } catch {
            // Silently fail — sidebar will show placeholder
        }
    }, []);

    useEffect(() => { refreshPortfolio(); }, [refreshPortfolio]);
    useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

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
            const history = messages.map(m => ({ role: m.role, content: m.content }));
            const res = await tradingApi.sendMessage(trimmed, history);

            setMessages(prev => [...prev, {
                id: `a-${Date.now()}`,
                role: 'assistant',
                content: res.response || 'I received your message but had trouble responding.',
                tool: res.tool !== 'none' ? res.tool : undefined,
                toolOutput: res.tool_output,
                thought: res.thought,
                timestamp: new Date(),
            }]);

            if (['buy', 'sell', 'portfolio', 'reset'].includes(res.tool)) {
                refreshPortfolio();
            }
        } catch (err) {
            console.error('[ChatInterface] sendMessage error:', err);
            setMessages(prev => [...prev, {
                id: `e-${Date.now()}`,
                role: 'assistant',
                content: "Hmm, I can't reach the backend right now. Make sure the API server is running on port 8001. ⚠️",
                timestamp: new Date(),
            }]);
        } finally {
            setIsLoading(false);
            inputRef.current?.focus();
        }
    };

    const handleReset = async () => {
        if (!confirm('Reset your sandbox portfolio back to $10,000?')) return;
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
        }
    };

    const pnl = portfolio ? portfolio.total_value - 10000 : 0;
    const pnlPct = portfolio ? ((portfolio.total_value / 10000 - 1) * 100) : 0;
    const positionCount = portfolio ? Object.keys(portfolio.positions).filter(k => portfolio.positions[k]?.amount > 0).length : 0;

    /* ─── Render ─────────────────────────────────────────── */
    return (
        <div style={{
            display: 'flex',
            height: '82vh',
            width: '100%',
            background: '#0a0b0e',
            borderRadius: 16,
            overflow: 'hidden',
            border: '1px solid rgba(255,255,255,0.06)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
        }}>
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
                            <div style={{ color: '#6b7280', fontSize: 11 }}>Powered by Gemini</div>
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
                    <form
                        onSubmit={e => { e.preventDefault(); sendMessage(input); }}
                        style={{ display: 'flex', gap: 10, maxWidth: 800, margin: '0 auto' }}
                    >
                        <input
                            ref={inputRef}
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            placeholder="Ask about prices, predictions, or trade in sandbox..."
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
        </div>
    );
}
