'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Zap, Plus, Play, Pause, Trash2, Copy, Loader2, RefreshCw,
    ChevronDown, ChevronRight, Check, X, AlertTriangle, Target,
    BookOpen, HelpCircle, Wallet, Star, ArrowRight
} from 'lucide-react';
import { tradingApi } from '@/services/tradingApi';
import styles from './trading.module.css';
import AskInChatButton from './AskInChatButton';
import type { SandboxPendingOrder } from './SandboxView';

// ── Types ───────────────────────────────────────────────────
interface Strategy {
    strategy_id: string;
    name: string;
    symbol: string;
    timeframe?: string;
    description: string;
    status: 'draft' | 'active' | 'paused' | 'disabled';
    entry_rules: Record<string, unknown>;
    exit_rules: Record<string, unknown>;
    position_sizing: Record<string, unknown>;
    max_trades_per_day: number;
    stats: {
        total_signals: number;
        confirmed_signals: number;
        skipped_signals: number;
        win_count: number;
        loss_count: number;
        total_pnl: number;
        closed_trades?: number;
    };
    created_at: string;
    updated_at: string;
}

interface Signal {
    signal_id: string;
    strategy_id: string;
    symbol: string;
    direction: 'long' | 'short';
    entry_price: number;
    stop_loss: number;
    take_profit: number;
    confidence: number;
    triggered_at: string;
    status: 'pending' | 'confirmed' | 'skipped' | 'expired';
    reasons: string[];
    suggested_qty: number;
}

// ── Predefined Strategy Templates ───────────────────────────
interface StrategyTemplate {
    id: string;
    name: string;
    emoji: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    description: string;
    whyItWorks: string;
    entry_rules: Record<string, unknown>;
    exit_rules: Record<string, unknown>;
    position_sizing: Record<string, unknown>;
}

const PREDEFINED_STRATEGIES: StrategyTemplate[] = [
    {
        id: 'rsi_oversold',
        name: 'RSI Oversold Bounce',
        emoji: '📉',
        difficulty: 'Beginner',
        description: 'Buy when the market is oversold (RSI below 30) — prices often bounce back up.',
        whyItWorks: 'RSI below 30 means sellers are exhausted. Historically, prices tend to rebound.',
        entry_rules: { rsi_oversold: 30 },
        exit_rules: { take_profit_pct: 5, stop_loss_pct: 2 },
        position_sizing: { method: 'percent', risk_percent: 2 },
    },
    {
        id: 'rsi_overbought',
        name: 'RSI Overbought Short',
        emoji: '📈',
        difficulty: 'Intermediate',
        description: 'Sell when the market is overbought (RSI above 70) — prices often pull back.',
        whyItWorks: 'RSI above 70 means buyers are exhausted. A pullback is likely.',
        entry_rules: { rsi_overbought: 70 },
        exit_rules: { take_profit_pct: 4, stop_loss_pct: 2 },
        position_sizing: { method: 'percent', risk_percent: 2 },
    },
    {
        id: 'macd_bullish',
        name: 'MACD Bullish Crossover',
        emoji: '🔀',
        difficulty: 'Beginner',
        description: 'Buy when MACD turns positive — a classic momentum signal.',
        whyItWorks: 'MACD histogram turning positive shows upward momentum is building.',
        entry_rules: { macd_positive: true },
        exit_rules: { take_profit_pct: 4, stop_loss_pct: 3 },
        position_sizing: { method: 'percent', risk_percent: 2 },
    },
    {
        id: 'macd_bearish',
        name: 'MACD Bearish Crossover',
        emoji: '🔻',
        difficulty: 'Intermediate',
        description: 'Sell when MACD turns negative — signals downward momentum.',
        whyItWorks: 'MACD histogram turning negative shows sellers are gaining control.',
        entry_rules: { macd_negative: true },
        exit_rules: { take_profit_pct: 4, stop_loss_pct: 3 },
        position_sizing: { method: 'percent', risk_percent: 2 },
    },
    {
        id: 'conservative_dca',
        name: 'Conservative DCA',
        emoji: '🎯',
        difficulty: 'Beginner',
        description: 'Low-risk buying strategy with wide profit target. Great for beginners.',
        whyItWorks: 'Small positions with generous targets reduce risk while capturing big moves.',
        entry_rules: { rsi_oversold: 35, macd_positive: true },
        exit_rules: { take_profit_pct: 8, stop_loss_pct: 1.5 },
        position_sizing: { method: 'percent', risk_percent: 1 },
    },
    {
        id: 'momentum_aggressive',
        name: 'Aggressive Momentum',
        emoji: '⚡',
        difficulty: 'Advanced',
        description: 'High-reward strategy combining MACD momentum with volume spikes.',
        whyItWorks: 'Strong momentum + high volume = high probability directional moves.',
        entry_rules: { macd_positive: true, volume_spike: 1.5 },
        exit_rules: { take_profit_pct: 6, stop_loss_pct: 2.5 },
        position_sizing: { method: 'percent', risk_percent: 5 },
    },
];

// ── Helper Components ───────────────────────────────────────

function Tooltip({ text }: { text: string }) {
    const [show, setShow] = useState(false);
    return (
        <span
            style={{ position: 'relative', display: 'inline-flex', cursor: 'help' }}
            onMouseEnter={() => setShow(true)}
            onMouseLeave={() => setShow(false)}
        >
            <HelpCircle size={11} style={{ color: '#6b7280', marginLeft: 3 }} />
            <AnimatePresence>
                {show && (
                    <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        style={{
                            position: 'absolute', bottom: '100%', left: '50%', transform: 'translateX(-50%)',
                            background: '#1f2937', color: '#e5e7eb', fontSize: '0.7rem', padding: '6px 10px',
                            borderRadius: 6, border: '1px solid rgba(255,255,255,0.1)',
                            whiteSpace: 'nowrap', zIndex: 100, marginBottom: 4, maxWidth: 260,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                        }}
                    >
                        {text}
                    </motion.div>
                )}
            </AnimatePresence>
        </span>
    );
}

function StatusBadge({ status }: { status: string }) {
    const colors: Record<string, { bg: string; text: string; border: string }> = {
        draft: { bg: 'rgba(107, 114, 128, 0.15)', text: '#9ca3af', border: 'rgba(107,114,128,0.3)' },
        active: { bg: 'rgba(16, 185, 129, 0.15)', text: '#00ff87', border: 'rgba(16,185,129,0.3)' },
        paused: { bg: 'rgba(245, 158, 11, 0.15)', text: '#f59e0b', border: 'rgba(245,158,11,0.3)' },
        disabled: { bg: 'rgba(239, 68, 68, 0.15)', text: '#f87171', border: 'rgba(239,68,68,0.3)' },
    };
    const c = colors[status] || colors.draft;
    return (
        <span style={{
            padding: '2px 8px', borderRadius: 4, fontSize: '0.65rem', fontWeight: 700,
            background: c.bg, color: c.text, border: `1px solid ${c.border}`,
            textTransform: 'uppercase', letterSpacing: '0.05em',
        }}>
            {status}
        </span>
    );
}

function DifficultyBadge({ level }: { level: string }) {
    const colors: Record<string, { bg: string; text: string }> = {
        Beginner: { bg: 'rgba(16, 185, 129, 0.15)', text: '#6ee7b7' },
        Intermediate: { bg: 'rgba(245, 158, 11, 0.15)', text: '#fbbf24' },
        Advanced: { bg: 'rgba(239, 68, 68, 0.15)', text: '#f87171' },
    };
    const c = colors[level] || colors.Beginner;
    return (
        <span style={{
            padding: '1px 6px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 600,
            background: c.bg, color: c.text,
        }}>
            {level}
        </span>
    );
}

// Explain entry rules in plain English
function explainRules(rules: Record<string, unknown>): string {
    const parts: string[] = [];
    if (rules.rsi_oversold) parts.push(`RSI drops below ${rules.rsi_oversold} (oversold)`);
    if (rules.rsi_overbought) parts.push(`RSI rises above ${rules.rsi_overbought} (overbought)`);
    if (rules.macd_positive) parts.push('MACD momentum turns positive');
    if (rules.macd_negative) parts.push('MACD momentum turns negative');
    if (rules.volume_spike) parts.push(`Trading volume spikes ${rules.volume_spike}x above average`);
    return parts.length ? 'Buy/sell when: ' + parts.join(' AND ') : 'No conditions set';
}

// ── Main Component ──────────────────────────────────────────

export default function StrategyView({
    currentSymbol = 'HBAR/USDT',
    currentTimeframe = '1h',
    currentPrice,
    onTestInSandbox,
}: {
    currentSymbol?: string;
    currentTimeframe?: string;
    currentPrice?: number;
    onTestInSandbox?: (order: SandboxPendingOrder) => void;
}) {
    const [strategies, setStrategies] = useState<Strategy[]>([]);
    const [signals, setSignals] = useState<Signal[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [showCreate, setShowCreate] = useState(false);
    const [showTemplates, setShowTemplates] = useState(true);
    const [actionLoading, setActionLoading] = useState<string | null>(null);
    const [message, setMessage] = useState('');

    // Create form state
    const [formName, setFormName] = useState('');
    const [formDesc, setFormDesc] = useState('');
    const [formRsiOversold, setFormRsiOversold] = useState('30');
    const [formMacdPositive, setFormMacdPositive] = useState(true);
    const [formTakeProfit, setFormTakeProfit] = useState('5');
    const [formStopLoss, setFormStopLoss] = useState('2');
    const [formRiskPct, setFormRiskPct] = useState('2');
    const [formCreating, setFormCreating] = useState(false);

    const loadStrategies = useCallback(async () => {
        try {
            setLoading(true);
            const data = await tradingApi.listStrategies();
            setStrategies(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error('Failed to load strategies:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    const loadSignals = useCallback(async (strategyId: string) => {
        try {
            const data = await tradingApi.getStrategySignals(strategyId);
            setSignals(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error('Failed to load signals:', err);
            setSignals([]);
        }
    }, []);

    useEffect(() => {
        loadStrategies();
    }, [loadStrategies]);

    useEffect(() => {
        if (selectedId) loadSignals(selectedId);
    }, [selectedId, loadSignals]);

    const handleCreate = async () => {
        if (!formName.trim()) return;
        setFormCreating(true);
        try {
            await tradingApi.createStrategy({
                name: formName,
                symbol: currentSymbol,
                timeframe: currentTimeframe,
                description: formDesc,
                entry_rules: {
                    rsi_oversold: formRsiOversold ? Number(formRsiOversold) : undefined,
                    macd_positive: formMacdPositive || undefined,
                },
                exit_rules: {
                    take_profit_pct: Number(formTakeProfit) || 5,
                    stop_loss_pct: Number(formStopLoss) || 2,
                },
                position_sizing: {
                    method: 'percent',
                    risk_percent: Number(formRiskPct) || 2,
                },
            });
            setShowCreate(false);
            setFormName('');
            setFormDesc('');
            setMessage(`✅ Strategy created for ${currentSymbol} on ${currentTimeframe}`);
            await loadStrategies();
        } catch (err: any) {
            setMessage('❌ ' + (err?.response?.data?.detail || err.message));
        } finally {
            setFormCreating(false);
        }
    };

    const handleCreateFromTemplate = async (template: StrategyTemplate) => {
        setActionLoading(template.id);
        try {
            await tradingApi.createStrategy({
                name: template.name,
                symbol: currentSymbol,
                timeframe: currentTimeframe,
                description: template.description,
                entry_rules: template.entry_rules,
                exit_rules: template.exit_rules,
                position_sizing: template.position_sizing,
            });
            setMessage(`✅ "${template.name}" created for ${currentSymbol} on ${currentTimeframe}. Enable it and click Evaluate to generate signals.`);
            await loadStrategies();
        } catch (err: any) {
            setMessage('❌ ' + (err?.response?.data?.detail || err.message));
        } finally {
            setActionLoading(null);
        }
    };

    const handleToggle = async (s: Strategy) => {
        setActionLoading(s.strategy_id);
        try {
            if (s.status === 'active') {
                await tradingApi.disableStrategy(s.strategy_id);
                setMessage(`⏸ ${s.name} disabled`);
            } else {
                await tradingApi.enableStrategy(s.strategy_id);
                setMessage(`▶ ${s.name} activated`);
            }
            await loadStrategies();
        } catch (err: any) {
            setMessage('❌ ' + (err?.response?.data?.detail || err.message));
        } finally {
            setActionLoading(null);
        }
    };

    const handleDelete = async (id: string) => {
        setActionLoading(id);
        try {
            await tradingApi.deleteStrategy(id);
            if (selectedId === id) setSelectedId(null);
            await loadStrategies();
            setMessage('🗑 Strategy deleted');
        } catch (err) {
            setMessage('❌ Delete failed');
        } finally {
            setActionLoading(null);
        }
    };

    const handleClone = async (id: string) => {
        setActionLoading(id);
        try {
            await tradingApi.cloneStrategy(id);
            await loadStrategies();
            setMessage('📋 Strategy cloned');
        } catch (err) {
            setMessage('❌ Clone failed');
        } finally {
            setActionLoading(null);
        }
    };

    const handleEvaluate = async (id: string) => {
        setActionLoading(id);
        try {
            const result = await tradingApi.evaluateStrategy(id);
            if (result.status === 'no_signal') {
                setMessage('ℹ️ No signal right now — market conditions don\'t match your rules');
            } else {
                setMessage(`🎯 Signal: ${result.direction?.toUpperCase()} @ $${result.entry_price?.toFixed(6)}`);
                if (selectedId === id) loadSignals(id);
            }
        } catch (err) {
            setMessage('❌ Evaluation failed');
        } finally {
            setActionLoading(null);
        }
    };

    const handleConfirmSignal = async (signalId: string, confirm: boolean) => {
        try {
            await tradingApi.confirmSignal(signalId, confirm);
            if (selectedId) loadSignals(selectedId);
            setMessage(confirm ? '✅ Signal confirmed' : '⏩ Signal skipped');
        } catch (err) {
            setMessage('❌ Failed');
        }
    };

    const handleTestInSandbox = (sig: Signal) => {
        if (onTestInSandbox) {
            onTestInSandbox({
                symbol: sig.symbol,
                side: sig.direction === 'long' ? 'buy' : 'sell',
                quantity: Math.max(Number(sig.suggested_qty || 0), 0),
                reason: `${sig.direction.toUpperCase()} from strategy signal @ $${sig.entry_price?.toFixed(6)}`,
                strategyId: sig.strategy_id,
                signalId: sig.signal_id,
            });
        }
    };

    const selected = strategies.find(s => s.strategy_id === selectedId);
    const selectedPendingSignals = signals.filter(sig => sig.status === 'pending').length;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* ── Predefined Strategy Templates ─────────────────── */}
            <div id="tour-strategy-templates" className={styles.card}>
                <div
                    className={styles.cardHeader}
                    onClick={() => setShowTemplates(!showTemplates)}
                    style={{ cursor: 'pointer' }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Star size={18} style={{ color: '#f59e0b' }} />
                        <div>
                            <div className={styles.cardTitle}>
                                Famous Strategies
                                <Tooltip text="Pre-built strategies used by real traders. Click 'Use This' to try one!" />
                            </div>
                            <div style={{ fontSize: '0.65rem', color: '#9ca3af', marginTop: 1 }}>
                                One-click templates to start trading immediately
                            </div>
                        </div>
                    </div>
                    <motion.div animate={{ rotate: showTemplates ? 180 : 0 }}>
                        <ChevronDown size={16} style={{ color: '#9ca3af' }} />
                    </motion.div>
                </div>

                <AnimatePresence>
                    {showTemplates && (
                        <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            style={{ overflow: 'hidden' }}
                        >
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(3, 1fr)',
                                gap: 10,
                                padding: '12px 16px',
                            }}>
                                {PREDEFINED_STRATEGIES.map(tpl => (
                                    <motion.div
                                        key={tpl.id}
                                        whileHover={{ scale: 1.02 }}
                                        style={{
                                            background: 'rgba(255,255,255,0.03)',
                                            borderRadius: 10,
                                            padding: '14px 16px',
                                            border: '1px solid rgba(255,255,255,0.06)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: 8,
                                            cursor: 'default',
                                        }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                <span style={{ fontSize: '1.2rem' }}>{tpl.emoji}</span>
                                                <div>
                                                    <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#e5e7eb' }}>
                                                        {tpl.name}
                                                    </div>
                                                    <DifficultyBadge level={tpl.difficulty} />
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{ fontSize: '0.72rem', color: '#9ca3af', lineHeight: 1.4 }}>
                                            {tpl.description}
                                        </div>

                                        <div style={{
                                            fontSize: '0.65rem', color: '#6b7280', fontStyle: 'italic',
                                            padding: '4px 8px', background: 'rgba(255,255,255,0.02)', borderRadius: 4,
                                        }}>
                                            💡 {tpl.whyItWorks}
                                        </div>

                                        <div style={{ display: 'flex', gap: 8, fontSize: '0.6rem', color: '#9ca3af' }}>
                                            <span>TP: {tpl.exit_rules.take_profit_pct as number}%</span>
                                            <span>SL: {tpl.exit_rules.stop_loss_pct as number}%</span>
                                            <span>Risk: {tpl.position_sizing.risk_percent as number}%</span>
                                        </div>

                                        <button
                                            onClick={() => handleCreateFromTemplate(tpl)}
                                            disabled={actionLoading === tpl.id}
                                            style={{
                                                marginTop: 'auto',
                                                padding: '6px 12px',
                                                borderRadius: 6,
                                                cursor: 'pointer',
                                                fontWeight: 700,
                                                fontSize: '0.75rem',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: 4,
                                                background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.2), rgba(139, 92, 246, 0.2))',
                                                color: '#93c5fd',
                                                border: '1px solid rgba(59, 130, 246, 0.3)',
                                            }}
                                        >
                                            {actionLoading === tpl.id ? (
                                                <Loader2 size={12} className="spinning" />
                                            ) : (
                                                <Plus size={12} />
                                            )}
                                            Use This Strategy
                                        </button>
                                    </motion.div>
                                ))}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* ── My Strategies + Detail ──────────────────────── */}
            <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: 16, minHeight: 400 }}>
                {/* Left: Strategy List */}
                <div id="tour-strategy-list" className={styles.card} style={{ display: 'flex', flexDirection: 'column' }}>
                    <div className={styles.cardHeader}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <Zap size={18} style={{ color: '#f59e0b' }} />
                            <div className={styles.cardTitle}>
                                My Strategies
                                <Tooltip text="Your custom strategies. Enable one, then click Evaluate to check signals." />
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                            <button
                                onClick={loadStrategies}
                                style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: 4 }}
                            >
                                <RefreshCw size={14} />
                            </button>
                            <button
                                id="tour-strategy-custom"
                                onClick={() => setShowCreate(!showCreate)}
                                style={{
                                    background: 'rgba(59, 130, 246, 0.15)',
                                    color: '#93c5fd',
                                    border: '1px solid rgba(59,130,246,0.3)',
                                    borderRadius: 6,
                                    padding: '4px 10px',
                                    fontSize: '0.7rem',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 4,
                                }}
                            >
                                <Plus size={12} /> Custom
                            </button>
                        </div>
                    </div>

                    {/* Create form */}
                    <AnimatePresence>
                        {showCreate && (
                            <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                style={{ overflow: 'hidden', borderBottom: '1px solid rgba(255,255,255,0.06)' }}
                            >
                                <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                                    <input
                                        className={styles.formInput}
                                        placeholder="Strategy name"
                                        value={formName}
                                        onChange={e => setFormName(e.target.value)}
                                    />
                                    <input
                                        className={styles.formInput}
                                        placeholder="Description (optional)"
                                        value={formDesc}
                                        onChange={e => setFormDesc(e.target.value)}
                                    />
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                                        <div>
                                            <label className={styles.formLabel} style={{ fontSize: '0.6rem' }}>
                                                RSI Oversold
                                                <Tooltip text="Buy when RSI drops below this value (lower = more oversold)" />
                                            </label>
                                            <input type="number" className={styles.formInput} value={formRsiOversold} onChange={e => setFormRsiOversold(e.target.value)} />
                                        </div>
                                        <div>
                                            <label className={styles.formLabel} style={{ fontSize: '0.6rem' }}>
                                                Risk %
                                                <Tooltip text="How much of your balance to risk per trade" />
                                            </label>
                                            <input type="number" className={styles.formInput} value={formRiskPct} onChange={e => setFormRiskPct(e.target.value)} />
                                        </div>
                                        <div>
                                            <label className={styles.formLabel} style={{ fontSize: '0.6rem' }}>
                                                Take Profit %
                                                <Tooltip text="Auto-sell when profit reaches this %" />
                                            </label>
                                            <input type="number" className={styles.formInput} value={formTakeProfit} onChange={e => setFormTakeProfit(e.target.value)} />
                                        </div>
                                        <div>
                                            <label className={styles.formLabel} style={{ fontSize: '0.6rem' }}>
                                                Stop Loss %
                                                <Tooltip text="Auto-sell to cut losses at this %" />
                                            </label>
                                            <input type="number" className={styles.formInput} value={formStopLoss} onChange={e => setFormStopLoss(e.target.value)} />
                                        </div>
                                    </div>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', color: '#d1d5db' }}>
                                        <input type="checkbox" checked={formMacdPositive} onChange={e => setFormMacdPositive(e.target.checked)} />
                                        Require MACD positive momentum
                                        <Tooltip text="MACD is a trend indicator — positive means upward momentum" />
                                    </label>
                                    <button
                                        className={styles.runBtn}
                                        onClick={handleCreate}
                                        disabled={formCreating || !formName.trim()}
                                        style={{ fontSize: '0.8rem' }}
                                    >
                                        {formCreating ? <Loader2 size={14} className="spinning" /> : <Plus size={14} />}
                                        {formCreating ? 'Creating...' : 'Create Strategy'}
                                    </button>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Strategy list */}
                    <div style={{ flex: 1, overflowY: 'auto' }}>
                        {loading ? (
                            <div style={{ padding: 40, textAlign: 'center', color: '#9ca3af' }}>
                                <Loader2 size={20} className="spinning" style={{ margin: '0 auto 8px' }} />
                                Loading...
                            </div>
                        ) : strategies.length === 0 ? (
                            <div style={{ padding: 40, textAlign: 'center', color: '#6b7280', fontSize: '0.8rem' }}>
                                <div style={{ marginBottom: 8, fontSize: '1.5rem' }}>🚀</div>
                                No strategies yet!<br />
                                <span style={{ fontSize: '0.7rem' }}>Use a template above or click Custom to create one</span>
                            </div>
                        ) : (
                            strategies.map(s => (
                                <div
                                    key={s.strategy_id}
                                    onClick={() => setSelectedId(s.strategy_id === selectedId ? null : s.strategy_id)}
                                    style={{
                                        padding: '10px 16px',
                                        cursor: 'pointer',
                                        borderBottom: '1px solid rgba(255,255,255,0.04)',
                                        background: selectedId === s.strategy_id ? 'rgba(59, 130, 246, 0.08)' : 'transparent',
                                        transition: 'background 0.15s',
                                    }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                            {selectedId === s.strategy_id ? <ChevronDown size={12} style={{ color: '#9ca3af' }} /> : <ChevronRight size={12} style={{ color: '#9ca3af' }} />}
                                            <div>
                                                <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#e5e7eb' }}>{s.name}</div>
                                                <div style={{ fontSize: '0.65rem', color: '#9ca3af' }}>
                                                    {s.symbol} • {s.timeframe || '1h'}
                                                </div>
                                            </div>
                                        </div>
                                        <StatusBadge status={s.status} />
                                    </div>
                                    {s.description && (
                                        <div style={{ fontSize: '0.7rem', color: '#6b7280', marginTop: 4, marginLeft: 18 }}>
                                            {s.description}
                                        </div>
                                    )}
                                    <div style={{ display: 'flex', gap: 12, marginTop: 6, marginLeft: 18, fontSize: '0.65rem', color: '#9ca3af' }}>
                                        <span>{s.stats?.total_signals || 0} signals</span>
                                        <span>{s.stats?.confirmed_signals || 0} confirmed</span>
                                        {(s.stats?.closed_trades || 0) > 0 ? (
                                            <span style={{ color: (s.stats?.total_pnl || 0) >= 0 ? '#00ff87' : '#ff6b6b' }}>
                                                {(s.stats?.total_pnl || 0) >= 0 ? '+' : ''}{(s.stats?.total_pnl || 0).toFixed(2)} P&L
                                            </span>
                                        ) : (
                                            <span>{s.stats?.skipped_signals || 0} skipped</span>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Message bar */}
                    <AnimatePresence>
                        {message && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                style={{
                                    padding: '6px 16px',
                                    fontSize: '0.75rem',
                                    color: message.startsWith('❌') ? '#ff6b6b' : '#00ff87',
                                    background: message.startsWith('❌') ? 'rgba(239,68,68,0.05)' : 'rgba(16,185,129,0.05)',
                                    borderTop: '1px solid rgba(255,255,255,0.06)',
                                }}
                            >
                                {message}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Right: Strategy Detail */}
                <div id="tour-strategy-detail" className={styles.card}>
                    {!selected ? (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#6b7280', fontSize: '0.9rem' }}>
                            <div style={{ textAlign: 'center' }}>
                                <Target size={32} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
                                <div>Select a strategy to view details</div>
                                <div style={{ fontSize: '0.7rem', marginTop: 6, color: '#4b5563' }}>
                                    💡 Tip: Enable a strategy first, then click Evaluate to check for trade signals
                                </div>
                                <div style={{ marginTop: 12, display: 'flex', justifyContent: 'center' }}>
                                    <AskInChatButton
                                        label="Ask AI to choose a strategy"
                                        prompt={`Help me choose a trading strategy for ${currentSymbol}. Compare beginner-friendly options, explain risk level, and suggest which one to start with in sandbox first.`}
                                    />
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div>
                            {/* Header */}
                            <div className={styles.cardHeader}>
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <div className={styles.cardTitle}>{selected.name}</div>
                                        <StatusBadge status={selected.status} />
                                    </div>
                                    <div style={{ fontSize: '0.7rem', color: '#9ca3af', marginTop: 2 }}>
                                        {selected.symbol} • {selected.timeframe || '1h'} • v{(selected as any).version || 1}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: 6 }}>
                                    <button
                                        onClick={() => handleToggle(selected)}
                                        disabled={actionLoading === selected.strategy_id}
                                        title={selected.status === 'active' ? 'Disable' : 'Enable'}
                                        style={{
                                            padding: '4px 10px', borderRadius: 6, fontSize: '0.7rem', cursor: 'pointer',
                                            display: 'flex', alignItems: 'center', gap: 4,
                                            background: selected.status === 'active' ? 'rgba(239,68,68,0.15)' : 'rgba(16,185,129,0.15)',
                                            color: selected.status === 'active' ? '#f87171' : '#00ff87',
                                            border: `1px solid ${selected.status === 'active' ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'}`,
                                        }}
                                    >
                                        {actionLoading === selected.strategy_id ? <Loader2 size={12} className="spinning" /> : selected.status === 'active' ? <Pause size={12} /> : <Play size={12} />}
                                        {selected.status === 'active' ? 'Disable' : 'Enable'}
                                    </button>
                                    <button
                                        onClick={() => handleEvaluate(selected.strategy_id)}
                                        disabled={!!actionLoading}
                                        style={{
                                            padding: '4px 10px', borderRadius: 6, fontSize: '0.7rem', cursor: 'pointer',
                                            display: 'flex', alignItems: 'center', gap: 4,
                                            background: 'rgba(59,130,246,0.15)',
                                            color: '#93c5fd',
                                            border: '1px solid rgba(59,130,246,0.3)',
                                        }}
                                    >
                                        <Zap size={12} /> Evaluate
                                    </button>
                                    <button onClick={() => handleClone(selected.strategy_id)} disabled={!!actionLoading}
                                        style={{ padding: '4px 8px', borderRadius: 6, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#9ca3af', cursor: 'pointer' }}
                                    >
                                        <Copy size={12} />
                                    </button>
                                    <button onClick={() => handleDelete(selected.strategy_id)} disabled={!!actionLoading}
                                        style={{ padding: '4px 8px', borderRadius: 6, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', cursor: 'pointer' }}
                                    >
                                        <Trash2 size={12} />
                                    </button>
                                </div>
                            </div>

                            {/* Rules summary — plain English */}
                            <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                                {/* Plain English explanation */}
                                <div style={{
                                    padding: '8px 12px', marginBottom: 12,
                                    background: 'rgba(139, 92, 246, 0.08)', borderRadius: 8,
                                    border: '1px solid rgba(139, 92, 246, 0.15)',
                                    fontSize: '0.75rem', color: '#c4b5fd',
                                }}>
                                    <BookOpen size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                                    {explainRules(selected.entry_rules || {})}
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                                    <div style={{ background: 'rgba(59,130,246,0.08)', borderRadius: 8, padding: '10px 12px', border: '1px solid rgba(59,130,246,0.15)' }}>
                                        <div style={{ fontSize: '0.6rem', color: '#93c5fd', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4, fontWeight: 600 }}>
                                            Entry Rules
                                            <Tooltip text="Conditions that must be met to open a position" />
                                        </div>
                                        {Object.entries(selected.entry_rules || {}).filter(([, v]) => v != null).map(([k, v]) => (
                                            <div key={k} style={{ fontSize: '0.7rem', color: '#d1d5db' }}>
                                                {k.replace(/_/g, ' ')}: <span style={{ color: '#93c5fd', fontWeight: 600 }}>{String(v)}</span>
                                            </div>
                                        ))}
                                        {Object.entries(selected.entry_rules || {}).filter(([, v]) => v != null).length === 0 && (
                                            <div style={{ fontSize: '0.7rem', color: '#6b7280' }}>None set</div>
                                        )}
                                    </div>
                                    <div style={{ background: 'rgba(16,185,129,0.08)', borderRadius: 8, padding: '10px 12px', border: '1px solid rgba(16,185,129,0.15)' }}>
                                        <div style={{ fontSize: '0.6rem', color: '#6ee7b7', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4, fontWeight: 600 }}>
                                            Exit Rules
                                            <Tooltip text="When to automatically close the position" />
                                        </div>
                                        {Object.entries(selected.exit_rules || {}).filter(([, v]) => v != null).map(([k, v]) => (
                                            <div key={k} style={{ fontSize: '0.7rem', color: '#d1d5db' }}>
                                                {k.replace(/_/g, ' ')}: <span style={{ color: '#6ee7b7', fontWeight: 600 }}>{String(v)}</span>
                                            </div>
                                        ))}
                                    </div>
                                    <div style={{ background: 'rgba(245,158,11,0.08)', borderRadius: 8, padding: '10px 12px', border: '1px solid rgba(245,158,11,0.15)' }}>
                                        <div style={{ fontSize: '0.6rem', color: '#fbbf24', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4, fontWeight: 600 }}>
                                            Position Size
                                            <Tooltip text="How much of your portfolio to use per trade" />
                                        </div>
                                        {Object.entries(selected.position_sizing || {}).filter(([, v]) => v != null).map(([k, v]) => (
                                            <div key={k} style={{ fontSize: '0.7rem', color: '#d1d5db' }}>
                                                {k.replace(/_/g, ' ')}: <span style={{ color: '#fbbf24', fontWeight: 600 }}>{String(v)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Signals */}
                            <div style={{ padding: '12px 16px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                                    <div style={{ fontSize: '0.7rem', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
                                        Signals ({signals.length})
                                        <Tooltip text="Trade signals generated when market conditions match your rules" />
                                    </div>
                                    <button onClick={() => loadSignals(selected.strategy_id)}
                                        style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: 4 }}
                                    >
                                        <RefreshCw size={12} />
                                    </button>
                                </div>
                                <div style={{
                                    marginBottom: 10,
                                    padding: '8px 10px',
                                    borderRadius: 8,
                                    background: 'rgba(59, 130, 246, 0.06)',
                                    border: '1px solid rgba(59, 130, 246, 0.12)',
                                    fontSize: '0.7rem',
                                    color: '#93c5fd',
                                    lineHeight: 1.45,
                                }}>
                                    Signal flow: {selected.stats?.total_signals || 0} generated, {selected.stats?.confirmed_signals || 0} confirmed, {selected.stats?.skipped_signals || 0} skipped, {selectedPendingSignals} pending. Realized performance from sandbox exits: {selected.stats?.closed_trades || 0} closed trade{(selected.stats?.closed_trades || 0) === 1 ? '' : 's'}, {selected.stats?.win_count || 0} win{(selected.stats?.win_count || 0) === 1 ? '' : 's'}, {selected.stats?.loss_count || 0} loss{(selected.stats?.loss_count || 0) === 1 ? '' : 'es'}, {(selected.stats?.total_pnl || 0) >= 0 ? '+' : ''}{(selected.stats?.total_pnl || 0).toFixed(2)} USDT.
                                </div>

                                {signals.length === 0 ? (
                                    <div style={{ padding: 20, textAlign: 'center', color: '#6b7280', fontSize: '0.8rem' }}>
                                        <div style={{ marginBottom: 6 }}>No signals yet.</div>
                                        <div style={{ fontSize: '0.7rem', color: '#4b5563' }}>
                                            {selected.status !== 'active'
                                                ? '👆 Enable this strategy first, then click "Evaluate"'
                                                : '👆 Click "Evaluate" to check current market conditions'}
                                        </div>
                                    </div>
                                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 300, overflowY: 'auto' }}>
                                        {signals.map(sig => (
                                            <div key={sig.signal_id} style={{
                                                padding: '8px 12px', borderRadius: 8,
                                                background: sig.status === 'pending' ? 'rgba(245,158,11,0.06)' : 'rgba(255,255,255,0.03)',
                                                border: `1px solid ${sig.status === 'pending' ? 'rgba(245,158,11,0.15)' : 'rgba(255,255,255,0.06)'}`,
                                            }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                        <span style={{
                                                            padding: '1px 6px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 700,
                                                            background: sig.direction === 'long' ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)',
                                                            color: sig.direction === 'long' ? '#00ff87' : '#ff6b6b',
                                                            textTransform: 'uppercase',
                                                        }}>
                                                            {sig.direction}
                                                        </span>
                                                        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#e5e7eb' }}>
                                                            @ ${sig.entry_price?.toFixed(6)}
                                                        </span>
                                                        <StatusBadge status={sig.status} />
                                                    </div>
                                                    <div style={{ display: 'flex', gap: 4 }}>
                                                        {sig.status === 'pending' && (
                                                            <>
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); handleConfirmSignal(sig.signal_id, true); }}
                                                                    style={{
                                                                        padding: '2px 8px', borderRadius: 4, fontSize: '0.65rem', cursor: 'pointer',
                                                                        background: 'rgba(16,185,129,0.15)', color: '#00ff87',
                                                                        border: '1px solid rgba(16,185,129,0.3)',
                                                                        display: 'flex', alignItems: 'center', gap: 3,
                                                                    }}
                                                                >
                                                                    <Check size={10} /> Confirm
                                                                </button>
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); handleConfirmSignal(sig.signal_id, false); }}
                                                                    style={{
                                                                        padding: '2px 8px', borderRadius: 4, fontSize: '0.65rem', cursor: 'pointer',
                                                                        background: 'rgba(107,114,128,0.15)', color: '#9ca3af',
                                                                        border: '1px solid rgba(107,114,128,0.3)',
                                                                        display: 'flex', alignItems: 'center', gap: 3,
                                                                    }}
                                                                >
                                                                    <X size={10} /> Skip
                                                                </button>
                                                            </>
                                                        )}
                                                        {/* Test in Sandbox button */}
                                                        {onTestInSandbox && (
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); handleTestInSandbox(sig); }}
                                                                style={{
                                                                    padding: '2px 8px', borderRadius: 4, fontSize: '0.65rem', cursor: 'pointer',
                                                                    background: 'linear-gradient(135deg, rgba(139,92,246,0.15), rgba(59,130,246,0.15))',
                                                                    color: '#a78bfa',
                                                                    border: '1px solid rgba(139,92,246,0.3)',
                                                                    display: 'flex', alignItems: 'center', gap: 3,
                                                                }}
                                                                title="Test this signal in the Sandbox"
                                                            >
                                                                <Wallet size={10} /> Test in Sandbox
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                                <div style={{ display: 'flex', gap: 12, marginTop: 4, fontSize: '0.65rem', color: '#9ca3af' }}>
                                                    <span>SL: ${sig.stop_loss?.toFixed(6)}</span>
                                                    <span>TP: ${sig.take_profit?.toFixed(6)}</span>
                                                    <span>Conf: {((sig.confidence || 0) * 100).toFixed(0)}%</span>
                                                </div>
                                                {sig.reasons?.length > 0 && (
                                                    <div style={{ marginTop: 4, fontSize: '0.65rem', color: '#6b7280' }}>
                                                        {sig.reasons.join(' • ')}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Ask AI about this strategy */}
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '8px 16px 12px' }}>
                                <AskInChatButton
                                    label="Explain strategy"
                                    prompt={`Explain the "${selected.name}" trading strategy: entry rules are ${JSON.stringify(selected.entry_rules || {})}, exit rules are ${JSON.stringify(selected.exit_rules || {})}. Is this a good strategy for ${currentSymbol}?`}
                                />
                                {(selected.stats?.total_signals || 0) > 0 && (
                                    <AskInChatButton
                                        label="Analyze signals"
                                        prompt={`Analyze my strategy "${selected.name}" using both signal flow and realized sandbox performance. It has ${selected.stats.total_signals} generated signals, ${selected.stats.confirmed_signals} confirmed, ${selected.stats.skipped_signals} skipped, ${selectedPendingSignals} pending, ${selected.stats.closed_trades || 0} closed sandbox trades, ${selected.stats.win_count || 0} wins, ${selected.stats.loss_count || 0} losses, and ${(selected.stats.total_pnl || 0).toFixed(2)} USDT realized PnL. Explain what is improving, what is weak, and whether this strategy deserves more testing.`}
                                    />
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
