'use client';

import { Trash2 } from 'lucide-react';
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
    if (history.length === 0) return null;

    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>History</span>
                <div style={{ display: 'flex', gap: 12 }}>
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
