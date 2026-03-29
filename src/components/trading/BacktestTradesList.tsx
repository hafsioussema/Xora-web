'use client';

import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import styles from './trading.module.css';

interface Trade {
    entry_time?: string;
    exit_time?: string;
    direction?: 'long' | 'short';
    entry_price?: number;
    exit_price?: number;
    pnl_pct?: number;
    pnl_usd?: number;
    entry_confidence?: number;
    equity_after?: number;
    exit_reason?: string;
    bars_held?: number;
}

interface BacktestTradesListProps {
    trades?: Trade[];
}

export default function BacktestTradesList({ trades }: BacktestTradesListProps) {
    const [showTrades, setShowTrades] = useState(false);

    if (!trades || trades.length === 0) return null;

    return (
        <div style={{ marginTop: 24 }}>
            <div
                style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    cursor: 'pointer', background: 'rgba(255,255,255,0.02)', padding: '12px 16px', borderRadius: 8,
                    border: '1px solid rgba(255,255,255,0.05)', userSelect: 'none'
                }}
                onClick={() => setShowTrades(!showTrades)}
            >
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#e5e7eb', display: 'flex', alignItems: 'center', gap: 8 }}>
                    Detailed Trades List <span style={{ opacity: 0.5, fontSize: '0.75rem', fontWeight: 400 }}>({trades.length} trades)</span>
                </div>
                <div style={{ transform: showTrades ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s', display: 'flex' }}>
                    <ChevronRight size={16} color="#9ca3af" />
                </div>
            </div>

            {showTrades && (
                <div style={{ border: '1px solid rgba(255,255,255,0.05)', borderRadius: 8, marginTop: 8, overflow: 'hidden' }}>
                    <div style={{ maxHeight: 400, overflowY: 'auto' }}>
                        <table className={styles.backtestTable}>
                            <thead style={{ position: 'sticky', top: 0, background: '#111827', zIndex: 1 }}>
                                <tr>
                                    <th>Entry Date</th>
                                    <th>Exit Date</th>
                                    <th>Direction</th>
                                    <th style={{ textAlign: 'right' }}>Entry Price</th>
                                    <th style={{ textAlign: 'right' }}>Exit Price</th>
                                    <th style={{ textAlign: 'right' }}>P&L (%)</th>
                                    <th style={{ textAlign: 'right' }}>P&L ($)</th>
                                    <th style={{ textAlign: 'right' }}>Conf.</th>
                                </tr>
                            </thead>
                            <tbody>
                                {trades.map((trade, idx) => (
                                    <tr key={idx}>
                                        <td style={{ fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                                            {trade.entry_time ? new Date(trade.entry_time).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}
                                        </td>
                                        <td style={{ fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                                            {trade.exit_time ? new Date(trade.exit_time).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}
                                        </td>
                                        <td>
                                            <span style={{
                                                fontSize: '0.7rem', padding: '2px 6px', borderRadius: 4, textTransform: 'uppercase', fontWeight: 600,
                                                background: trade.direction === 'long' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                                                color: trade.direction === 'long' ? 'var(--semantic-success)' : 'var(--semantic-error)'
                                            }}>
                                                {trade.direction}
                                            </span>
                                        </td>
                                        <td style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: '0.8rem' }}>${trade.entry_price?.toFixed(4)}</td>
                                        <td style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: '0.8rem' }}>${trade.exit_price?.toFixed(4)}</td>
                                        <td style={{
                                            textAlign: 'right', fontFamily: 'monospace', fontSize: '0.8rem', fontWeight: 600,
                                            color: (trade.pnl_pct || 0) > 0 ? 'var(--semantic-success)' : 'var(--semantic-error)'
                                        }}>
                                            {((trade.pnl_pct || 0) > 0 ? '+' : '') + (trade.pnl_pct || 0).toFixed(2)}%
                                        </td>
                                        <td style={{
                                            textAlign: 'right', fontFamily: 'monospace', fontSize: '0.8rem', fontWeight: 600,
                                            color: (trade.pnl_usd ?? 0) > 0 ? 'var(--semantic-success)' : (trade.pnl_usd ?? 0) < 0 ? 'var(--semantic-error)' : '#9ca3af'
                                        }}>
                                            {trade.pnl_usd != null ? `${trade.pnl_usd >= 0 ? '+' : ''}$${Math.abs(trade.pnl_usd).toFixed(2)}` : '—'}
                                        </td>
                                        <td style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: '0.75rem', color: '#9ca3af' }}>
                                            {trade.entry_confidence != null ? `${(trade.entry_confidence * 100).toFixed(0)}%` : '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
