'use client';

import { Trash2, HelpCircle, X } from 'lucide-react';
import { useState } from 'react';
import styles from './trading.module.css';
import { BacktestResult } from './BacktestView';

interface BacktestResultsListProps {
    history: BacktestResult[];
    selectedToCompare: string[];
    setSelectedToCompare: (v: string[]) => void;
    setShowCompare: (v: boolean) => void;
    handleClearHistory: () => void;
    handleDelete: (id: string, e: React.MouseEvent) => void;
}

export default function BacktestResultsList({
    history,
    selectedToCompare,
    setSelectedToCompare,
    setShowCompare,
    handleClearHistory,
    handleDelete
}: BacktestResultsListProps) {
    const [showHelp, setShowHelp] = useState(false);

    if (history.length === 0) return null;

    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>History</span>
                <div style={{ display: 'flex', gap: 12 }}>
                    <button
                        onClick={() => setShowHelp(true)}
                        title="Help"
                        style={{
                            background: 'rgba(147, 197, 253, 0.1)',
                            color: '#93c5fd',
                            border: 'none',
                            borderRadius: 6,
                            padding: 6,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <HelpCircle size={14} />
                    </button>
                    {selectedToCompare.length >= 2 && (
                        <button
                            onClick={() => setShowCompare(true)}
                            style={{
                                background: '#3b82f6', color: '#fff',
                                border: 'none', borderRadius: 6, padding: '6px 12px', cursor: 'pointer',
                                display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600
                            }}
                        >
                            Compare ({selectedToCompare.length})
                        </button>
                    )}
                    <button
                        onClick={handleClearHistory}
                        title="Clear All History"
                        style={{
                            background: 'rgba(248, 113, 113, 0.1)', color: '#f87171',
                            border: 'none', borderRadius: 6, padding: 6, cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600
                        }}
                    >
                        <Trash2 size={12} /> Clear All
                    </button>
                </div>
            </div>
            {showHelp && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(0,0,0,0.7)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000,
                    }}
                    onClick={() => setShowHelp(false)}
                >
                    <div
                        style={{
                            background: '#1a1d29',
                            border: '1px solid rgba(255,255,255,0.1)',
                            borderRadius: 12,
                            padding: 24,
                            maxWidth: 480,
                            width: '90%',
                            maxHeight: '80vh',
                            overflowY: 'auto',
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                            <h3 style={{ margin: 0, color: '#f3f4f6', fontSize: '1.1rem' }}>Backtest Guide</h3>
                            <button
                                onClick={() => setShowHelp(false)}
                                style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: '#6b7280',
                                    cursor: 'pointer',
                                    padding: 4,
                                }}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div style={{ marginBottom: 24 }}>
                            <h4 style={{ color: '#93c5fd', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
                                Backtest Modes
                            </h4>
                            <div style={{ marginBottom: 16 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                    <span style={{
                                        padding: '2px 6px',
                                        borderRadius: 999,
                                        fontSize: '0.62rem',
                                        fontWeight: 700,
                                        background: 'rgba(34, 197, 94, 0.15)',
                                        color: '#22c55e',
                                    }}>STRICT ML</span>
                                    <span style={{ fontWeight: 600, color: '#e5e7eb', fontSize: '0.85rem' }}>Strict ML Mode</span>
                                </div>
                                <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: 0 }}>
                                    Uses only machine learning models for predictions. Trades are executed based purely on ML signals without technical indicator fallback. Best for testing model performance in isolation.
                                </p>
                            </div>
                            <div style={{ marginBottom: 16 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                    <span style={{
                                        padding: '2px 6px',
                                        borderRadius: 999,
                                        fontSize: '0.62rem',
                                        fontWeight: 700,
                                        background: 'rgba(251, 191, 36, 0.15)',
                                        color: '#fbbf24',
                                    }}>ASSISTED</span>
                                    <span style={{ fontWeight: 600, color: '#e5e7eb', fontSize: '0.85rem' }}>Assisted Mode</span>
                                </div>
                                <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: 0 }}>
                                    Combines ML predictions with technical indicators (RSI, MACD, Bollinger Bands). When ML is uncertain or unavailable, indicators provide fallback signals. More resilient in varying market conditions.
                                </p>
                            </div>
                        </div>

                        <div style={{ marginBottom: 24 }}>
                            <h4 style={{ color: '#93c5fd', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
                                Badges & Indicators
                            </h4>
                            <div style={{ marginBottom: 16 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                    <span style={{
                                        padding: '2px 6px',
                                        borderRadius: 999,
                                        fontSize: '0.62rem',
                                        fontWeight: 600,
                                        background: 'rgba(251, 146, 60, 0.12)',
                                        color: '#fb923c',
                                    }}>2 fallbacks</span>
                                    <span style={{ fontWeight: 600, color: '#e5e7eb', fontSize: '0.85rem' }}>Fallback Indicator</span>
                                </div>
                                <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: 0 }}>
                                    Shows how many times technical indicators were used as fallback when ML models were unavailable or returned low-confidence predictions. Higher counts mean more reliance on traditional technical analysis.
                                </p>
                            </div>
                        </div>

                        <div style={{ marginBottom: 24 }}>
                            <h4 style={{ color: '#93c5fd', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
                                Performance Metrics
                            </h4>
                            <div style={{ marginBottom: 12 }}>
                                <span style={{ fontWeight: 600, color: '#e5e7eb', fontSize: '0.85rem' }}>Win %</span>
                                <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: '4px 0 0 0' }}>
                                    Percentage of trades that were profitable. Calculated as winning trades divided by total closed trades. A win rate above 50% with positive returns indicates a profitable strategy.
                                </p>
                            </div>
                            <div style={{ marginBottom: 12 }}>
                                <span style={{ fontWeight: 600, color: '#e5e7eb', fontSize: '0.85rem' }}>Return %</span>
                                <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: '4px 0 0 0' }}>
                                    Total percentage return on the initial portfolio value. Positive (green) means profit, negative (red) means loss. Includes all trading fees and slippage costs.
                                </p>
                            </div>
                            <div style={{ marginBottom: 12 }}>
                                <span style={{ fontWeight: 600, color: '#e5e7eb', fontSize: '0.85rem' }}>Trades</span>
                                <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: '4px 0 0 0' }}>
                                    Total number of executed trades during the backtest period. Includes both opening and closing trades. More trades may indicate higher activity but also higher transaction costs.
                                </p>
                            </div>
                        </div>

                        <div>
                            <h4 style={{ color: '#93c5fd', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
                                Comparison Feature
                            </h4>
                            <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: 0 }}>
                                Select up to 3 backtests using the checkboxes to compare their performance side-by-side. Useful for evaluating different strategies or time periods against each other.
                            </p>
                        </div>
                    </div>
                </div>
            )}
            <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                <table className={styles.backtestTable}>
                    <thead>
                        <tr>
                            <th style={{ width: 30 }}></th>
                            <th>Strategy</th>
                            <th>Trades</th>
                            <th>Win %</th>
                            <th>Return</th>
                            <th>Date</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {history.map((bt) => {
                            const id = bt.backtest_id || bt.id || '';
                            return (
                                <tr key={id}>
                                    <td>
                                        <input
                                            type="checkbox"
                                            checked={selectedToCompare.includes(id)}
                                            onChange={(e) => {
                                                if (e.target.checked) {
                                                    if (selectedToCompare.length < 3) setSelectedToCompare([...selectedToCompare, id]);
                                                    else alert('You can only compare up to 3 backtests');
                                                } else {
                                                    setSelectedToCompare(selectedToCompare.filter(x => x !== id));
                                                }
                                            }}
                                            style={{ accentColor: '#00ff87', cursor: 'pointer' }}
                                        />
                                    </td>
                                    <td>{bt.strategy_name || '—'}</td>
                                    <td>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                            <span>{bt.results?.total_trades || 0}</span>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                                {bt.backtest_mode && (
                                                    <span style={{
                                                        padding: '2px 6px',
                                                        borderRadius: 999,
                                                        fontSize: '0.62rem',
                                                        fontWeight: 700,
                                                        background: bt.backtest_mode === 'strict' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(251, 191, 36, 0.15)',
                                                        color: bt.backtest_mode === 'strict' ? '#22c55e' : '#fbbf24',
                                                    }}>
                                                        {bt.backtest_mode === 'strict' ? 'STRICT ML' : 'ASSISTED'}
                                                    </span>
                                                )}
                                                {(bt.fallback_used?.length || 0) > 0 && (
                                                    <span style={{
                                                        padding: '2px 6px',
                                                        borderRadius: 999,
                                                        fontSize: '0.62rem',
                                                        fontWeight: 600,
                                                        background: 'rgba(251, 146, 60, 0.12)',
                                                        color: '#fb923c',
                                                    }}>
                                                        {bt.fallback_used?.length} fallback{bt.fallback_used?.length === 1 ? '' : 's'}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </td>
                                    <td>{((bt.results?.win_rate || 0) * 100).toFixed(1)}%</td>
                                    <td style={{ color: (bt.results?.total_return_pct || 0) > 0 ? '#00ff87' : '#ff006e', fontWeight: 500 }}>
                                        {(bt.results?.total_return_pct || 0) > 0 ? '+' : ''}{(bt.results?.total_return_pct || 0).toFixed(2)}%
                                    </td>
                                    <td style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                                        {bt.created_at ? new Date(bt.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'}
                                    </td>
                                    <td>
                                        <button
                                            onClick={(e) => handleDelete(id, e)}
                                            style={{
                                                background: 'transparent', border: 'none',
                                                color: '#6b7280', cursor: 'pointer', padding: 4, fontSize: '0.75rem'
                                            }}
                                            title="Delete this backtest"
                                            onMouseEnter={(e) => e.currentTarget.style.color = '#f87171'}
                                            onMouseLeave={(e) => e.currentTarget.style.color = '#6b7280'}
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
