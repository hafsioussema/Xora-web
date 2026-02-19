'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Loader2, FlaskConical, Trash2, Info, X } from 'lucide-react';
import { tradingApi } from '@/services/tradingApi';
import styles from './trading.module.css';

interface BacktestResult {
    id?: string;
    backtest_id?: string;
    strategy_name?: string;
    symbol?: string;
    timeframe?: string;
    status?: string;
    results?: {
        total_trades?: number;
        win_rate?: number;
        profit_factor?: number;
        sharpe_ratio?: number;
        total_return_pct?: number;
        max_drawdown_pct?: number;
        expectancy?: number;
        equity_curve?: Array<{ timestamp: string; equity: number }>;
        final_equity?: number;
    };
    created_at?: string;
}

const METRIC_EXPLANATIONS: Record<string, string> = {
    'Total Trades': 'The total number of executed buy and sell orders during the simulation period.',
    'Win Rate': 'The percentage of trades that resulted in a profit. A rate above 50% is generally desired.',
    'Profit Factor': 'The ratio of gross profit to gross loss. Value > 1.0 means the strategy is profitable.',
    'Sharpe Ratio': 'A measure of risk-adjusted return. Higher is better. > 1.0 is considered good.',
    'Total Return': 'The total percentage change in portfolio value from the start to the end of the simulation.',
    'Max Drawdown': 'The largest percentage drop in portfolio value from a peak to a trough. Lower is is safer.',
    'Net Profit': 'Total profit or loss in quote currency (e.g. USDT) based on the initial capital.',
    'Avg Win': 'Average percentage gain on winning trades.',
    'Avg Loss': 'Average percentage loss on losing trades.',
    'Best Trade': 'Largest single-trade gain during the test period.',
    'Worst Trade': 'Largest single-trade loss during the test period.',
    'Expectancy': 'Average profit or loss per trade based on win rate and size.',
    'Max DD Duration': 'Longest drawdown duration measured in number of trades.',
    'Final Equity': 'Portfolio value at the end of the backtest.',
    'Peak Equity': 'Highest portfolio value reached during the backtest.',
};

export interface DeleteConfirmModal {
    isOpen: boolean;
    backtestId: string | null;
}

export default function BacktestView() {
    const [symbol, setSymbol] = useState('HBAR/USDT');
    const [timeframe, setTimeframe] = useState('1h');
    const [initialCapital, setInitialCapital] = useState('10000');
    const [coinAmount, setCoinAmount] = useState<string>('');
    const [walkForward, setWalkForward] = useState(true);
    const [running, setRunning] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [result, setResult] = useState<BacktestResult | null>(null);
    const [history, setHistory] = useState<BacktestResult[]>([]);
    const [error, setError] = useState('');
    const [activeTooltip, setActiveTooltip] = useState<{ label: string; x: number; y: number } | null>(null);
    const [deleteModal, setDeleteModal] = useState<DeleteConfirmModal>({ isOpen: false, backtestId: null });

    const loadHistory = async () => {
        try {
            const list = await tradingApi.getBacktestResults(20);
            // Filter by current timeframe
            const filtered = Array.isArray(list) 
                ? list.filter(bt => bt.timeframe === timeframe)
                : [];
            setHistory(filtered);
        } catch (err) {
            console.error('Failed to load history:', err);
            setHistory([]);
        }
    };

    useEffect(() => {
        loadHistory();
        // Clear result if timeframe doesn't match
        if (result && result.timeframe !== timeframe) {
            setResult(null);
        }
    }, [timeframe]);

    const runBacktest = async () => {
        setRunning(true);
        setError('');
        try {
            const res = await tradingApi.runBacktest({
                strategy_name: 'ml_prediction',
                symbol,
                timeframe,
                walk_forward: walkForward,
                parameters: {
                    initial_capital: Number(initialCapital) || 10000,
                },
            });
            setResult(res);
            await loadHistory();
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Backtest failed');
        } finally {
            setRunning(false);
        }
    };

    const handleDelete = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setDeleteModal({ isOpen: true, backtestId: id });
    };

    const confirmDelete = async () => {
        const id = deleteModal.backtestId;
        if (!id || id === 'all') return;
        setDeleteModal({ isOpen: false, backtestId: null });
        try {
            console.log('Deleting backtest:', id);
            await tradingApi.deleteBacktest(id);
            console.log('Delete successful');
            // Remove from history - check both backtest_id and id fields
            setHistory(prev => prev.filter(h => {
                const hId = h.backtest_id || h.id;
                return hId !== id;
            }));
            // Clear result if it's the one we just deleted
            if (result && (result.backtest_id || result.id) === id) {
                setResult(null);
            }
            // Reload history to ensure fresh data
            await loadHistory();
        } catch (err: any) {
            console.error('Delete failed:', err);
            const errorMsg = err?.response?.data?.detail || err?.response?.statusText || err.message || 'Unknown error';
            const statusCode = err?.response?.status || 'Unknown';
            alert(`Failed to delete backtest.\n\nStatus: ${statusCode}\nError: ${errorMsg}\n\nCheck browser console (F12) for details.`);
        }
    };

    const refreshMarketData = async () => {
        setRefreshing(true);
        setError('');
        try {
            console.log('Refreshing market data for', symbol, timeframe);
            const result = await tradingApi.refreshMarketData(symbol, timeframe);
            console.log('Refresh result:', result);
            // Show success message briefly
            setError('✅ Data refreshed! Ready to run backtest.');
            setTimeout(() => setError(''), 3000);
        } catch (err: any) {
            const errMsg = err?.response?.data?.detail || err.message || String(err);
            console.error('Refresh failed:', errMsg);
            // Show helpful error message
            if (err?.response?.status === 404) {
                setError('⚠️ Data refresh endpoint not found. Make sure backend is running.');
            } else if (err?.code === 'ECONNREFUSED' || errMsg.includes('Connection')) {
                setError('❌ Cannot connect to backend at :8001. Start the Python server first.');
            } else if (errMsg.includes('Binance')) {
                setError('⚠️ Binance API error - check credentials in .env file');
            } else {
                setError(`⚠️ Refresh error: ${errMsg}`);
            }
        } finally {
            setRefreshing(false);
        }
    };

    const handleClearHistory = async () => {
        setDeleteModal({ isOpen: true, backtestId: 'all' });
    };

    const confirmDeleteAll = async () => {
        setDeleteModal({ isOpen: false, backtestId: null });
        try {
            console.log('Clearing all backtest history...');
            await tradingApi.deleteBacktestHistory();
            console.log('Clear all successful');
            setHistory([]);
            setResult(null);
            await loadHistory();
        } catch (err: unknown) {
            console.error('Clear all failed:', err);
            alert(`Failed to clear history: ${err instanceof Error ? err.message : 'Unknown error'}`);
        }
    };

    const r = result?.results;
    const initialCapitalNum = Number(initialCapital) || 10000;
    
    // P&L calculation: Show result based on initial capital and strategy return
    let pnlDisplay = '';
    if (r && r.total_return_pct !== undefined) {
        // Return percentage from backtest
        const returnPct = r.total_return_pct || 0;
        const finalValue = initialCapitalNum * (1 + returnPct / 100);
        const pnlUSDT = finalValue - initialCapitalNum;
        pnlDisplay = `With ${initialCapital} USDT initial capital: ${pnlUSDT > 0 ? '+' : ''}${pnlUSDT.toFixed(2)} USDT P&L (${returnPct.toFixed(2)}% return)`;
    }

    const metrics = r ? [
        { label: 'Total Trades', value: String(r.total_trades || 0), positive: true },
        { label: 'Win Rate', value: `${((r.win_rate || 0) * 100).toFixed(1)}%`, positive: (r.win_rate || 0) > 0.5 },
        { label: 'Profit Factor', value: (r.profit_factor || 0).toFixed(2), positive: (r.profit_factor || 0) > 1 },
        { label: 'Sharpe Ratio', value: (r.sharpe_ratio || 0).toFixed(2), positive: (r.sharpe_ratio || 0) > 0 },
        { label: 'Total Return', value: `${(r.total_return_pct || 0).toFixed(2)}%`, positive: (r.total_return_pct || 0) > 0 },
        { label: 'Max Drawdown', value: `${(r.max_drawdown_pct || 0).toFixed(2)}%`, positive: false },
        {
            label: 'Net Profit',
            value: `${((r.final_equity || 0) - (Number(initialCapital) || 10000)).toFixed(2)}`,
            positive: ((r.final_equity || 0) - (Number(initialCapital) || 10000)) > 0
        },
    ] : [];

    const advancedMetrics = r ? [
        { label: 'Avg Win', value: `${((r as any).avg_win_pct || 0).toFixed(2)}%`, positive: ((r as any).avg_win_pct || 0) > 0 },
        { label: 'Avg Loss', value: `${((r as any).avg_loss_pct || 0).toFixed(2)}%`, positive: false },
        { label: 'Best Trade', value: `${((r as any).best_trade_pct || 0).toFixed(2)}%`, positive: ((r as any).best_trade_pct || 0) > 0 },
        { label: 'Worst Trade', value: `${((r as any).worst_trade_pct || 0).toFixed(2)}%`, positive: false },
        { label: 'Expectancy', value: `${(r.expectancy || 0).toFixed(2)}%`, positive: (r.expectancy || 0) > 0 },
        { label: 'Max DD Duration', value: String((r as any).max_drawdown_duration_bars || 0), positive: false },
        { label: 'Final Equity', value: `${(r.final_equity || 0).toFixed(2)}`, positive: (r.final_equity || 0) >= initialCapitalNum },
        { label: 'Peak Equity', value: `${((r as any).peak_equity || 0).toFixed(2)}`, positive: true },
    ] : [];

    return (
        <div className={styles.backtestGrid}>
            {/* Left: Form */}
            <div className={styles.card}>
                <div className={styles.cardHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
                        <FlaskConical size={18} style={{ color: '#3b82f6' }} />
                        <div>
                            <div className={styles.cardTitle}>Backtest Strategy</div>
                            <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginTop: 2 }}>
                                {symbol} • {timeframe.toUpperCase()}
                            </div>
                        </div>
                    </div>
                </div>

                <div className={styles.backtestForm}>
                    {/* Top row: Symbol & Timeframe compact */}
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                        <div className={styles.formGroup}>
                            <label className={styles.formLabel}>Trading Pair</label>
                            <input
                                className={styles.formInput}
                                value={symbol}
                                onChange={(e) => setSymbol(e.target.value)}
                                placeholder="HBAR/USDT"
                            />
                        </div>

                        <div className={styles.formGroup}>
                            <label className={styles.formLabel}>Timeframe</label>
                            <select
                                className={styles.formInput}
                                value={timeframe}
                                onChange={(e) => setTimeframe(e.target.value)}
                            >
                                {['5m', '15m', '1h', '4h', '1d'].map((t) => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Capital & Options row */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div className={styles.formGroup}>
                            <label className={styles.formLabel}>Capital (USDT)</label>
                            <input
                                type="number"
                                className={styles.formInput}
                                value={initialCapital}
                                onChange={(e) => setInitialCapital(e.target.value)}
                                placeholder="10000"
                            />
                        </div>

                        <div className={styles.formGroup}>
                            <label className={styles.formLabel}>Coin Amount (Optional)</label>
                            <input
                                type="number"
                                className={styles.formInput}
                                value={coinAmount}
                                onChange={(e) => setCoinAmount(e.target.value)}
                                placeholder="e.g., 10"
                                step="0.00000001"
                            />
                        </div>
                    </div>

                    {/* Validation checkbox */}
                    <label className={styles.formCheckbox}>
                        <input
                            type="checkbox"
                            checked={walkForward}
                            onChange={(e) => setWalkForward(e.target.checked)}
                        />
                        <span>Walk-forward validation</span>
                    </label>

                    {/* Action buttons row */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <button
                            className={styles.runBtn}
                            onClick={refreshMarketData}
                            disabled={refreshing || running}
                            style={{
                                background: refreshing ? 'rgba(100, 116, 139, 0.5)' : 'rgba(100, 116, 139, 0.2)',
                                fontSize: '0.85rem',
                                padding: '8px 12px'
                            }}
                            title="Fetch latest market data"
                        >
                            {refreshing ? <Loader2 size={14} className="spinning" /> : <Play size={14} />}
                            {refreshing ? 'Updating…' : 'Update Data'}
                        </button>

                        <button
                            className={styles.runBtn}
                            onClick={runBacktest}
                            disabled={running || refreshing}
                            style={{
                                fontSize: '0.85rem',
                                padding: '8px 12px'
                            }}
                        >
                            {running ? <Loader2 size={14} className="spinning" /> : <Play size={14} />}
                            {running ? 'Running…' : 'Run Backtest'}
                        </button>
                    </div>

                    {/* P&L Result Display */}
                    {pnlDisplay && (
                        <div style={{ 
                            fontSize: '0.8rem', 
                            color: r && (r.total_return_pct || 0) > 0 ? '#00ff87' : '#ff6b6b', 
                            marginTop: 8, 
                            padding: 10, 
                            background: r && (r.total_return_pct || 0) > 0 ? 'rgba(0, 255, 135, 0.08)' : 'rgba(255, 107, 107, 0.08)', 
                            borderRadius: 6,
                            lineHeight: 1.4,
                            borderLeft: `3px solid ${r && (r.total_return_pct || 0) > 0 ? '#22c55e' : '#ef4444'}`
                        }}>
                            <strong>📊 Outcome:</strong> {pnlDisplay}
                            <div style={{ fontSize: '0.7rem', opacity: 0.7, marginTop: 6 }}>
                                💡 Based on {initialCapital} USDT • {(Number(result?.results?.total_return_pct || 0)).toFixed(2)}% return
                            </div>
                        </div>
                    )}

                    {error && (
                        <p style={{ color: '#ff006e', fontSize: '0.8rem', marginTop: 8, padding: 8, background: 'rgba(255, 107, 107, 0.08)', borderRadius: 4 }}>
                            ⚠️ {error}
                        </p>
                    )}
                </div>
            </div>

            {/* Right: Results */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {result?.created_at && (
                    <motion.div
                        className={styles.card}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        style={{ padding: 12 }}
                    >
                        <div style={{ fontSize: '0.75rem', color: '#9ca3af', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span>📅 {new Date(result.created_at).toLocaleDateString()} at {new Date(result.created_at).toLocaleTimeString()}</span>
                            <span style={{ opacity: 0.6 }}>#{result.backtest_id?.substring(0, 8)}</span>
                        </div>
                    </motion.div>
                )}

                {!r && (
                    <div className={styles.card}>
                        <div className={styles.cardHeader}>
                            <span className={styles.cardTitle}>Results</span>
                        </div>
                        <div style={{ padding: 20, textAlign: 'center', color: '#9ca3af' }}>
                            <p style={{ fontSize: '0.9rem', marginBottom: 10 }}>
                                📊 No backtest results yet for <strong>{timeframe}</strong> timeframe
                            </p>
                            <p style={{ fontSize: '0.8rem', opacity: 0.7 }}>
                                Run a backtest above to see results and P&L calculations
                            </p>
                        </div>
                    </div>
                )}
                {r && (
                    <motion.div
                        className={styles.card}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4 }}
                    >
                        <div className={styles.cardHeader}>
                            <span className={styles.cardTitle}>Results</span>
                        </div>
                        <div className={styles.metricsGrid}>
                            {metrics.map((m) => (
                                <div
                                    key={m.label}
                                    className={styles.metricCard}
                                    style={{ position: 'relative', cursor: 'help' }}
                                    onMouseEnter={(e) => {
                                        const rect = e.currentTarget.getBoundingClientRect();
                                        setActiveTooltip({ label: m.label, x: rect.left + rect.width / 2, y: rect.top });
                                    }}
                                    onMouseLeave={() => setActiveTooltip(null)}
                                >
                                    <span className={`${styles.metricValue} ${m.positive ? styles.metricPositive : styles.metricNegative}`}>
                                        {m.value}
                                    </span>
                                    <span className={styles.metricLabel} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                        {m.label}
                                        <Info size={10} style={{ opacity: 0.5 }} />
                                    </span>
                                </div>
                            ))}
                        </div>

                        {advancedMetrics.length > 0 && (
                            <div style={{ marginTop: 12 }}>
                                <div style={{
                                    fontSize: '0.75rem',
                                    color: '#9ca3af',
                                    marginBottom: 8,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.08em',
                                    fontWeight: 700,
                                }}>
                                    Advanced Metrics
                                </div>
                                <div className={styles.metricsGrid}>
                                    {advancedMetrics.map((m) => (
                                        <div
                                            key={m.label}
                                            className={styles.metricCard}
                                            style={{ position: 'relative', cursor: 'help' }}
                                            onMouseEnter={(e) => {
                                                const rect = e.currentTarget.getBoundingClientRect();
                                                setActiveTooltip({ label: m.label, x: rect.left + rect.width / 2, y: rect.top });
                                            }}
                                            onMouseLeave={() => setActiveTooltip(null)}
                                        >
                                            <span className={`${styles.metricValue} ${m.positive ? styles.metricPositive : styles.metricNegative}`}>
                                                {m.value}
                                            </span>
                                            <span className={styles.metricLabel} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                                {m.label}
                                                <Info size={10} style={{ opacity: 0.5 }} />
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {Array.isArray((r as any)?.validation_warnings) && (r as any).validation_warnings.length > 0 && (
                            <div style={{
                                marginTop: 12,
                                padding: '10px 12px',
                                borderRadius: 8,
                                background: 'rgba(245, 158, 11, 0.08)',
                                border: '1px solid rgba(245, 158, 11, 0.2)',
                                fontSize: '0.75rem',
                                color: '#fbbf24',
                                lineHeight: 1.6,
                            }}>
                                <strong>⚠️ Validation Warnings</strong>
                                <div style={{ marginTop: 6 }}>
                                    {(r as any).validation_warnings.map((w: string, i: number) => (
                                        <div key={i}>• {w}</div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <AnimatePresence>
                            {activeTooltip && (
                                <motion.div
                                    initial={{ opacity: 0, y: 5 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0 }}
                                    style={{
                                        position: 'fixed',
                                        top: activeTooltip.y - 10,
                                        left: activeTooltip.x,
                                        transform: 'translate(-50%, -100%)',
                                        marginBottom: 8, padding: '8px 12px',
                                        background: '#1f2937', border: '1px solid rgba(255,255,255,0.1)',
                                        borderRadius: 8, fontSize: 11, color: '#e5e7eb',
                                        width: 200, textAlign: 'center', zIndex: 9999,
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                                        pointerEvents: 'none',
                                    }}
                                >
                                    {METRIC_EXPLANATIONS[activeTooltip.label]}
                                    <div style={{
                                        position: 'absolute', top: '100%', left: '50%', marginLeft: -5,
                                        borderWidth: 5, borderStyle: 'solid',
                                        borderColor: '#1f2937 transparent transparent transparent'
                                    }} />
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </motion.div>
                )}

                {/* History Table */}
                {history.length > 0 && (
                    <div className={styles.card}>
                        <div className={styles.cardHeader}>
                            <span className={styles.cardTitle}>History</span>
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
                        <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                            <table className={styles.backtestTable}>
                                <thead>
                                    <tr>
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
                                                <td>{bt.strategy_name || '—'}</td>
                                                <td>{bt.results?.total_trades || 0}</td>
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
                )}
            </div>

            {/* Delete Confirmation Modal */}
            <AnimatePresence>
                {deleteModal.isOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            background: 'rgba(0, 0, 0, 0.5)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 10000
                        }}
                        onClick={() => setDeleteModal({ isOpen: false, backtestId: null })}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className={styles.modal}
                            onClick={(e) => e.stopPropagation()}
                            style={{
                                background: '#1f2937',
                                border: '1px solid rgba(255, 255, 255, 0.1)',
                                borderRadius: 12,
                                padding: 24,
                                maxWidth: 400,
                                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)'
                            }}
                        >
                            <h3 style={{ color: '#fff', marginBottom: 12, fontSize: 16, fontWeight: 600 }}>
                                {deleteModal.backtestId === 'all' ? 'Clear All History?' : 'Delete Backtest?'}
                            </h3>
                            <p style={{ color: '#9ca3af', marginBottom: 24, fontSize: 14 }}>
                                {deleteModal.backtestId === 'all'
                                    ? 'This will permanently delete all backtest results. This action cannot be undone.'
                                    : 'This will permanently delete this backtest result. This action cannot be undone.'}
                            </p>
                            <div style={{ display: 'flex', gap: 12 }}>
                                <button
                                    onClick={() => setDeleteModal({ isOpen: false, backtestId: null })}
                                    style={{
                                        flex: 1,
                                        padding: '10px 16px',
                                        background: 'rgba(107, 114, 128, 0.2)',
                                        color: '#e5e7eb',
                                        border: '1px solid rgba(107, 114, 128, 0.3)',
                                        borderRadius: 6,
                                        cursor: 'pointer',
                                        fontSize: 13,
                                        fontWeight: 500,
                                        transition: 'all 0.2s'
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.background = 'rgba(107, 114, 128, 0.3)';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.background = 'rgba(107, 114, 128, 0.2)';
                                    }}
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => {
                                        if (deleteModal.backtestId === 'all') {
                                            confirmDeleteAll();
                                        } else {
                                            confirmDelete();
                                        }
                                    }}
                                    style={{
                                        flex: 1,
                                        padding: '10px 16px',
                                        background: 'rgba(248, 113, 113, 0.2)',
                                        color: '#fca5a5',
                                        border: '1px solid rgba(248, 113, 113, 0.3)',
                                        borderRadius: 6,
                                        cursor: 'pointer',
                                        fontSize: 13,
                                        fontWeight: 500,
                                        transition: 'all 0.2s'
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.background = 'rgba(248, 113, 113, 0.3)';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.background = 'rgba(248, 113, 113, 0.2)';
                                    }}
                                >
                                    Delete
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
