'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HelpCircle } from 'lucide-react';

export function Tooltip({ text }: { text: string }) {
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

export function StatusBadge({ status }: { status: string }) {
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

export function DifficultyBadge({ level }: { level: string }) {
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

export function explainRules(rules: Record<string, unknown>): string {
    const parts: string[] = [];
    if (rules.rsi_oversold) parts.push(`RSI drops below ${rules.rsi_oversold} (oversold)`);
    if (rules.rsi_overbought) parts.push(`RSI rises above ${rules.rsi_overbought} (overbought)`);
    if (rules.macd_positive) parts.push('MACD momentum turns positive');
    if (rules.macd_negative) parts.push('MACD momentum turns negative');
    if (rules.volume_spike) parts.push(`Trading volume spikes ${rules.volume_spike}x above average`);
    return parts.length ? 'Buy/sell when: ' + parts.join(' AND ') : 'No conditions set';
}

export interface StrategyTemplate {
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

export const PREDEFINED_STRATEGIES: StrategyTemplate[] = [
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
