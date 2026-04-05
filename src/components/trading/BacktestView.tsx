'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Loader2, FlaskConical, Trash2, Info, X, ChevronRight, HelpCircle } from 'lucide-react';
import {
    tradingApi,
    type BacktestCostStressResponse,
    type BacktestReliabilityResponse,
    type P0AnalyticsReference,
} from '@/services/tradingApi';
import {
    isP0ApiUiConsistent,
    validateP0ReferencePayload,
} from '@/lib/trading/p0AnalyticsValidation';
import styles from './trading.module.css';
import AskInChatButton from './AskInChatButton';
import BacktestForm from './BacktestForm';
import BacktestMetrics from './BacktestMetrics';
import BacktestResultsList from './BacktestResultsList';
import BacktestTradesList from './BacktestTradesList';
import BacktestChart from './BacktestChart';
import BacktestConfidenceTable from './BacktestConfidenceTable';
import P0KpiEssentials from './P0KpiEssentials';
import AnalyticsPerformanceIntelligence from './AnalyticsPerformanceIntelligence';
import MonteCarloCard from './MonteCarloCard';
import ProfitabilityHeatmap from './ProfitabilityHeatmap';

export interface BacktestResult {
    id?: string;
    backtest_id?: string;
    strategy_name?: string;
    symbol?: string;
    timeframe?: string;
    status?: string;
    backtest_mode?: string;
    fallback_used?: string[];
    signal_source?: string;
    data_points_used?: number;
    predictions_used?: number;
    results?: {
        total_trades?: number;
        win_rate?: number;
        profit_factor?: number;
        sharpe_ratio?: number;
        sortino_ratio?: number;
        annualized_return_pct?: number;
        total_return_pct?: number;
        max_drawdown_pct?: number;
        expectancy?: number;
        final_equity?: number;
        confidence_reliability?: Array<{
            confidence_range: string;
            trades: number;
            win_rate: number;
            avg_pnl_pct: number;
            avg_confidence: number;
            calibration_gap: number;
        }>;
    };
    equity_curve?: Array<{ timestamp: string; equity: number; drawdown_pct?: number }>;
    trades?: Array<{
        entry_time?: string;
        exit_time?: string;
        direction?: 'long' | 'short';
        entry_price?: number;
        exit_price?: number;
        pnl_pct?: number;
        pnl_usd?: number;
        equity_after?: number;
        exit_reason?: string;
        bars_held?: number;
        entry_confidence?: number;
    }>;
    created_at?: string;
}

const METRIC_EXPLANATIONS: Record<string, string> = {
    'Total Trades': 'The total number of executed buy and sell orders during the simulation period.',
    'Win Rate': 'The percentage of trades that resulted in a profit. A rate above 50% is generally desired.',
    'Profit Factor': 'The ratio of gross profit to gross loss. Value > 1.0 means the strategy is profitable.',
    'Sharpe Ratio': 'A measure of risk-adjusted return. Higher is better. > 1.0 is considered good.',
    'Sortino Ratio': 'Risk-adjusted return using downside volatility only (penalizes harmful volatility).',
    'Total Return': 'The total percentage change in portfolio value from the start to the end of the simulation.',
    'Annualized Return': 'Compounded return normalized to 1 year based on the selected timeframe.',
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
    'Confidence Bins': 'Number of AI confidence buckets used to check calibration quality.',
    'Avg Calibration Gap': 'Average difference between predicted confidence and realized win rate. Lower is better.',
};

export interface DeleteConfirmModal {
    isOpen: boolean;
    backtestId: string | null;
}

export default function BacktestView() {
    const [symbol, setSymbol] = useState('HBAR/USDT');
    const [timeframe, setTimeframe] = useState('1h');
    const [strategy, setStrategy] = useState('ml_prediction');
    const [initialCapital, setInitialCapital] = useState('10000');
    const [stopLoss, setStopLoss] = useState('2.0');
    const [takeProfit, setTakeProfit] = useState('5.0');
    const [feeBps, setFeeBps] = useState('10');
    const [slippageBps, setSlippageBps] = useState('0');
    const [intrabarSequence, setIntrabarSequence] = useState<'auto' | 'conservative' | 'optimistic'>('auto');
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [coinAmount, setCoinAmount] = useState<string>('');
    const [walkForward, setWalkForward] = useState(true);
    const [running, setRunning] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [result, setResult] = useState<BacktestResult | null>(null);
    const [history, setHistory] = useState<BacktestResult[]>([]);
    const [p0Reference, setP0Reference] = useState<P0AnalyticsReference | null>(null);
    const [p0ApiUiConsistent, setP0ApiUiConsistent] = useState<boolean | null>(null);
    const [error, setError] = useState('');
    const [activeTooltip, setActiveTooltip] = useState<{ label: string; x: number; y: number } | null>(null);
    const [deleteModal, setDeleteModal] = useState<DeleteConfirmModal>({ isOpen: false, backtestId: null });
    const [showTrades, setShowTrades] = useState(false);
    const [showNetMetrics, setShowNetMetrics] = useState(true);
    const [reliabilityData, setReliabilityData] = useState<BacktestReliabilityResponse | null>(null);
    const [costStressData, setCostStressData] = useState<BacktestCostStressResponse | null>(null);
    const [showHelp, setShowHelp] = useState(false);
    const [activeResultTab, setActiveResultTab] = useState<'overview' | 'detailed' | 'trades' | 'analysis'>('overview');

    // Progress feedback: elapsed timer + phase label
    const [elapsedSec, setElapsedSec] = useState(0);
    const [runPhase, setRunPhase] = useState<'idle' | 'backtest' | 'reliability' | 'done'>('idle');
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        if (running) {
            setElapsedSec(0);
            timerRef.current = setInterval(() => setElapsedSec(s => s + 1), 1000);
        } else {
            if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
            setRunPhase('idle');
        }
        return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }, [running]);

    // Comparison state
    const [selectedToCompare, setSelectedToCompare] = useState<string[]>([]);
    const [showCompare, setShowCompare] = useState(false);

    const loadHistory = async () => {
        try {
            const list = await tradingApi.getBacktestResults(20);
            // Filter by current timeframe
            const filtered = Array.isArray(list)
                ? list.filter(bt => bt.timeframe === timeframe)
                : [];
            const sorted = [...filtered].sort((a, b) => {
                const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
                const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
                return bTime - aTime;
            });

            setHistory(sorted);
            setResult(prev => {
                if (prev && prev.timeframe === timeframe) return prev;
                return sorted[0] || null;
            });
        } catch (err) {
            console.error('Failed to load history:', err);
            setHistory([]);
            setResult(null);
        }
    };

    useEffect(() => {
        loadHistory();
    }, [timeframe]);

    useEffect(() => {
        const loadP0Reference = async () => {
            try {
                const payload = await tradingApi.getBacktestP0ReferenceAnalytics();
                if (!validateP0ReferencePayload(payload)) {
                    setP0ApiUiConsistent(false);
                    return;
                }
                setP0Reference(payload);
                setP0ApiUiConsistent(isP0ApiUiConsistent(payload));
            } catch (err) {
                console.error('Failed to load P0 reference analytics:', err);
                setP0ApiUiConsistent(false);
            }
        };

        loadP0Reference();
    }, []);

    const runBacktest = async () => {
        setRunning(true);
        setError('');
        setRunPhase('backtest');
        try {
            const numericInitialCapital = Number(initialCapital) || 10000;
            const numericStopLoss = parseFloat(stopLoss) || 2.0;
            const numericTakeProfit = parseFloat(takeProfit) || 5.0;
            const numericFeeBps = parseFloat(feeBps) || 10.0;
            const numericSlippageBps = parseFloat(slippageBps) || 0.0;

            const res = await tradingApi.runBacktest({
                strategy_name: strategy,
                symbol,
                timeframe,
                walk_forward: walkForward,
                parameters: {
                    initial_capital: numericInitialCapital,
                    stop_loss_pct: numericStopLoss,
                    take_profit_pct: numericTakeProfit,
                    fee_bps: numericFeeBps,
                    slippage_bps: numericSlippageBps,
                    intrabar_sequence: intrabarSequence,
                },
            });
            // Check for 0-result backtest
            if (res && res.results?.total_trades === 0) {
                setError(
                    '📭 The backtest completed but found 0 trades. This can happen when:\n' +
                    '• The market data is too short — click "Update Data" first to fetch more candles\n' +
                    '• The AI signals were too weak to trigger entries — try lowering Stop Loss to 3% or raising Take Profit to 8%\n' +
                    '• Try a different timeframe (e.g., 4h or 1d) or a more volatile coin like SOL or DOGE'
                );
            }
            setResult(res);

            setRunPhase('reliability');
            try {
                const [reliability, costStress] = await Promise.all([
                    tradingApi.getBacktestReliability({
                        strategy_name: strategy,
                        symbol,
                        timeframe,
                        walk_forward: walkForward,
                        parameters: {
                            initial_capital: numericInitialCapital,
                            stop_loss_pct: numericStopLoss,
                            take_profit_pct: numericTakeProfit,
                            fee_bps: numericFeeBps,
                            slippage_bps: numericSlippageBps,
                            intrabar_sequence: intrabarSequence,
                        },
                    }),
                    tradingApi.runBacktestCostStress({
                        strategy_name: strategy,
                        symbol,
                        timeframe,
                        walk_forward: walkForward,
                        parameters: {
                            initial_capital: numericInitialCapital,
                            stop_loss_pct: numericStopLoss,
                            take_profit_pct: numericTakeProfit,
                            fee_bps: numericFeeBps,
                            slippage_bps: numericSlippageBps,
                            intrabar_sequence: intrabarSequence,
                        },
                    }),
                ]);
                setReliabilityData(reliability || null);
                setCostStressData(costStress || null);
            } catch (extraErr) {
                console.warn('Backtest reliability/cost data not available yet:', extraErr);
                setReliabilityData(null);
                setCostStressData(null);
            }

            await loadHistory();
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Backtest failed';
            if (msg.includes('timeout') || msg.includes('ECONNABORTED')) {
                setError('⏱ The backtest is taking too long. The server may be fetching market data from Binance for the first time — please try again in 30 seconds.');
            } else if (msg.includes('503') || msg.includes('MongoDB')) {
                setError('🔌 Database connection issue. Make sure MongoDB is running and the API server is connected.');
            } else {
                setError(`❌ ${msg}`);
            }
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
            await tradingApi.deleteBacktest(id);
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
            const result = await tradingApi.refreshMarketData(symbol, timeframe);
            // Show success message briefly
            setError('✅ Data refreshed! Ready to run backtest.');
            setTimeout(() => setError(''), 3000);
        } catch (err: any) {
            const errMsg = err?.response?.data?.detail || err.message || String(err);
            console.error('Refresh failed:', errMsg);
            // Show helpful error message
            if (err?.response?.status === 404) {
                setError('⚠️ Data refresh endpoint not found. Make sure backend is running.');
            } else if (err?.code === 'ECONNABORTED' || String(errMsg).toLowerCase().includes('timeout')) {
                setError('⏱ Market data refresh timed out. The API is still reachable but Binance/network is slow. Try again once, or reduce load by selecting a higher timeframe (e.g., 4h/1d).');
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
            await tradingApi.deleteBacktestHistory();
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
    const netRun = (costStressData?.runs || []).find((run) => Number(run.fee_multiplier) === 1);
    const grossReturnEstimate = r && netRun?.metrics?.total_return_pct != null
        ? Number(r.total_return_pct || 0) + Math.abs(Number(netRun.metrics.total_return_pct || 0) - Number(r.total_return_pct || 0))
        : Number(r?.total_return_pct || 0);
    const effectiveReturnPct = showNetMetrics ? Number(r?.total_return_pct || 0) : grossReturnEstimate;

    if (r && r.total_return_pct !== undefined) {
        const returnPct = effectiveReturnPct;
        const finalValue = initialCapitalNum * (1 + returnPct / 100);
        const pnlUSDT = finalValue - initialCapitalNum;
        pnlDisplay = `With ${initialCapital} USDT initial capital: ${pnlUSDT > 0 ? '+' : ''}${pnlUSDT.toFixed(2)} USDT P&L (${returnPct.toFixed(2)}% return)`;
    }

    const metrics = r ? [
        { label: 'Total Trades', value: String(r.total_trades || 0), positive: true },
        { label: 'Win Rate', value: `${((r.win_rate || 0) * 100).toFixed(1)}%`, positive: (r.win_rate || 0) > 0.5 },
        { label: 'Profit Factor', value: (r.profit_factor || 0).toFixed(2), positive: (r.profit_factor || 0) > 1 },
        { label: 'Sharpe Ratio', value: (r.sharpe_ratio || 0).toFixed(2), positive: (r.sharpe_ratio || 0) > 0 },
        { label: 'Sortino Ratio', value: `${((r as any).sortino_ratio || 0).toFixed(2)}`, positive: ((r as any).sortino_ratio || 0) > 0 },
        { label: 'Total Return', value: `${effectiveReturnPct.toFixed(2)}%`, positive: effectiveReturnPct > 0 },
        { label: 'Annualized Return', value: `${((r as any).annualized_return_pct || 0).toFixed(2)}%`, positive: ((r as any).annualized_return_pct || 0) > 0 },
        { label: 'Max Drawdown', value: `${(r.max_drawdown_pct || 0).toFixed(2)}%`, positive: false },
        {
            label: 'Net Profit',
            value: `${(initialCapitalNum * (1 + effectiveReturnPct / 100) - initialCapitalNum).toFixed(2)}`,
            positive: (initialCapitalNum * (1 + effectiveReturnPct / 100) - initialCapitalNum) > 0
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

    const effectiveWinRate = r?.win_rate ?? p0Reference?.kpis.win_rate ?? 0;
    const effectiveMaxDrawdownPct = r?.max_drawdown_pct ?? p0Reference?.kpis.max_drawdown_pct ?? 0;
    const effectiveExpectancy = r?.expectancy ?? p0Reference?.kpis.expectancy ?? 0;
    const effectiveProfitFactor = r?.profit_factor ?? p0Reference?.kpis.profit_factor ?? 0;
    const kpiSourceLabel = r ? 'Live backtest result' : 'Fixed P0 reference dataset';

    const displayEquityCurve =
        (result?.equity_curve && result.equity_curve.length > 0)
            ? result.equity_curve
            : (p0Reference?.equity_curve || []);

    return (
        <>
            <div className={styles.backtestGrid}>
                {/* Left: Form */}
                <BacktestForm
                    symbol={symbol}
                    setSymbol={setSymbol}
                    timeframe={timeframe}
                    setTimeframe={setTimeframe}
                    strategy={strategy}
                    setStrategy={setStrategy}
                    initialCapital={initialCapital}
                    setInitialCapital={setInitialCapital}
                    stopLoss={stopLoss}
                    setStopLoss={setStopLoss}
                    takeProfit={takeProfit}
                    setTakeProfit={setTakeProfit}
                    feeBps={feeBps}
                    setFeeBps={setFeeBps}
                    slippageBps={slippageBps}
                    setSlippageBps={setSlippageBps}
                    intrabarSequence={intrabarSequence}
                    setIntrabarSequence={setIntrabarSequence}
                    showAdvanced={showAdvanced}
                    setShowAdvanced={setShowAdvanced}
                    walkForward={walkForward}
                    setWalkForward={setWalkForward}
                    running={running}
                    refreshing={refreshing}
                    onRunBacktest={runBacktest}
                    onRefreshMarketData={refreshMarketData}
                    pnlDisplay={pnlDisplay}
                    error={error}
                    totalReturnPct={r?.total_return_pct}
                    initialCapitalNum={initialCapitalNum}
                />

                {/* Right: Results */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    {/* Ask AI about this backtest (placed above results section) */}
                    {r && !running && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '2px 0 8px' }}>
                            <AskInChatButton
                                label="Explain results"
                                prompt={`Explain this ${strategy} backtest on ${symbol} (${timeframe}): ${((r.win_rate || 0) * 100).toFixed(1)}% win rate, ${(r.total_return_pct || 0).toFixed(2)}% return, ${r.total_trades || 0} trades, profit factor ${(r.profit_factor || 0).toFixed(2)}, max drawdown ${(r.max_drawdown_pct || 0).toFixed(2)}%. Is this a good result?`}
                            />
                            <AskInChatButton
                                label="Win rate good?"
                                prompt={`My backtest shows ${((r.win_rate || 0) * 100).toFixed(1)}% win rate across ${r.total_trades || 0} trades on ${symbol} — is that good or bad?`}
                            />
                            <AskInChatButton
                                label="Improve strategy"
                                prompt={`How can I improve this ${strategy} strategy on ${symbol}? Current results: ${(r.total_return_pct || 0).toFixed(2)}% return, ${((r.win_rate || 0) * 100).toFixed(1)}% win rate, ${(r.max_drawdown_pct || 0).toFixed(2)}% max drawdown, profit factor ${(r.profit_factor || 0).toFixed(2)}.`}
                            />
                        </div>
                    )}

                    {!r && !running && (
                        <div style={{ display: 'flex', gap: 8, padding: '2px 0 8px' }}>
                            <AskInChatButton
                                label="What is backtesting?"
                                prompt={`Educational question (not a buy/sell signal): Explain backtesting in trading in beginner-friendly language and how it works step-by-step. Then tailor it to running a ${strategy} strategy on ${symbol} (${timeframe}) with: (1) required data, (2) entry/exit logic test flow, (3) key metrics to evaluate (win rate, profit factor, max drawdown, Sharpe), (4) common pitfalls like overfitting and look-ahead bias, and (5) a practical checklist before going live.`}
                            />
                        </div>
                    )}

                    {result?.created_at && (
                        <motion.div
                            className={styles.card}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            style={{ padding: 12 }}
                        >
                            <div style={{ fontSize: '0.75rem', color: '#9ca3af', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                <span>📅 {new Date(result.created_at).toLocaleDateString()} at {new Date(result.created_at).toLocaleTimeString()}</span>
                                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                    {/* Backtest Mode Badge */}
                                    {result.backtest_mode && (
                                        <span style={{
                                            padding: '2px 8px',
                                            borderRadius: 12,
                                            fontSize: '0.65rem',
                                            fontWeight: 600,
                                            letterSpacing: '0.04em',
                                            background: result.backtest_mode === 'strict'
                                                ? 'rgba(34, 197, 94, 0.15)'
                                                : 'rgba(251, 191, 36, 0.15)',
                                            color: result.backtest_mode === 'strict' ? '#22c55e' : '#fbbf24',
                                            border: `1px solid ${result.backtest_mode === 'strict' ? 'rgba(34, 197, 94, 0.3)' : 'rgba(251, 191, 36, 0.3)'}`,
                                        }}>
                                            {(result as any).backtest_mode === 'strict' ? '🔒 STRICT' : '🤖 ASSISTED'}
                                        </span>
                                    )}
                                    {/* Fallback indicator */}
                                    {result.fallback_used && result.fallback_used.length > 0 && (
                                        <span style={{
                                            padding: '2px 8px',
                                            borderRadius: 12,
                                            fontSize: '0.65rem',
                                            fontWeight: 500,
                                            background: 'rgba(251, 146, 60, 0.12)',
                                            color: '#fb923c',
                                            border: '1px solid rgba(251, 146, 60, 0.25)',
                                        }}
                                            title={`Fallbacks used: ${result.fallback_used.join(', ')}`}
                                        >
                                            ⚠ {(result as any).fallback_used.length} fallback{(result as any).fallback_used.length > 1 ? 's' : ''}
                                        </span>
                                    )}
                                    <span style={{ opacity: 0.6 }}>#{result.backtest_id?.substring(0, 8)}</span>
                                </div>
                            </div>

                            {result.fallback_used && result.fallback_used.length > 0 && (
                                <div style={{ marginTop: 6, fontSize: '0.76rem', color: '#fbbf24' }}>
                                    Fallback path: {result.fallback_used.join(' -> ')}
                                </div>
                            )}
                        </motion.div>
                    )}

                    {!r && !running && (
                        <div className={styles.card}>
                            <div className={styles.cardHeader}>
                                <span className={styles.cardTitle}>Results</span>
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

                    {running && (
                        <motion.div
                            className={styles.card}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                        >
                            <div className={styles.cardHeader}>
                                <span className={styles.cardTitle}>
                                    {runPhase === 'reliability' ? 'Fetching reliability data…' : 'Running Simulation…'}
                                </span>
                                <span style={{ fontSize: '0.8rem', color: '#93c5fd', fontFamily: 'monospace' }}>
                                    ⏱ {elapsedSec}s elapsed
                                </span>
                            </div>

                            <div className={styles.metricsGrid}>
                                {[...Array(8)].map((_, i) => (
                                    <div key={i} className={styles.metricCard} style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '16px 12px' }}>
                                        <motion.div
                                            animate={{ opacity: [0.3, 0.7, 0.3] }}
                                            transition={{ repeat: Infinity, duration: 1.5, delay: i * 0.1 }}
                                            style={{ height: 20, width: '60%', background: 'rgba(255,255,255,0.1)', borderRadius: 4 }}
                                        />
                                        <motion.div
                                            animate={{ opacity: [0.3, 0.7, 0.3] }}
                                            transition={{ repeat: Infinity, duration: 1.5, delay: i * 0.1 }}
                                            style={{ height: 12, width: '40%', background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}
                                        />
                                    </div>
                                ))}
                            </div>
                        </motion.div>
                    )}


                    {r && !running && (
                        <BacktestMetrics
                            metrics={metrics.slice(0, 6)}
                            advancedMetrics={[]}
                            validationWarnings={(r as any)?.validation_warnings}
                            confidenceReliability={(r as any)?.confidence_reliability || []}
                            activeTooltip={activeTooltip}
                            setActiveTooltip={setActiveTooltip}
                            METRIC_EXPLANATIONS={METRIC_EXPLANATIONS}
                        />
                    )}

                    {r && !running && (
                        <div>
                            {/* Tab Navigation */}
                            <div style={{
                                display: 'flex',
                                gap: 8,
                                borderBottom: '1px solid rgba(255,255,255,0.08)',
                                paddingBottom: 12,
                                marginBottom: 16,
                                overflow: 'auto'
                            }}>
                                {[
                                    { key: 'overview', label: 'Overview' },
                                    { key: 'detailed', label: 'Metrics' },
                                    { key: 'trades', label: 'Trades' },
                                    { key: 'analysis', label: 'Analysis' }
                                ].map((tab) => (
                                    <button
                                        key={tab.key}
                                        onClick={() => setActiveResultTab(tab.key as any)}
                                        style={{
                                            padding: '6px 14px',
                                            fontSize: '0.82rem',
                                            fontWeight: activeResultTab === tab.key ? 600 : 500,
                                            color: activeResultTab === tab.key ? '#93c5fd' : '#9ca3af',
                                            border: 'none',
                                            background: activeResultTab === tab.key ? 'rgba(147, 197, 253, 0.08)' : 'transparent',
                                            borderRadius: '4px',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s ease',
                                            borderBottom: activeResultTab === tab.key ? '2px solid #93c5fd' : '2px solid transparent'
                                        }}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Tab Content */}
                            {activeResultTab === 'overview' && (
                                <div style={{ display: 'grid', gap: 16 }}>
                                    <BacktestChart data={displayEquityCurve} trades={result?.trades || []} />
                                    <P0KpiEssentials
                                        winRate={effectiveWinRate}
                                        maxDrawdownPct={effectiveMaxDrawdownPct}
                                        expectancy={effectiveExpectancy}
                                        profitFactor={effectiveProfitFactor}
                                        sourceLabel={kpiSourceLabel}
                                    />
                                </div>
                            )}

                            {activeResultTab === 'detailed' && (
                                <BacktestMetrics
                                    metrics={metrics}
                                    advancedMetrics={advancedMetrics}
                                    validationWarnings={(r as any)?.validation_warnings}
                                    confidenceReliability={(r as any)?.confidence_reliability || []}
                                    activeTooltip={activeTooltip}
                                    setActiveTooltip={setActiveTooltip}
                                    METRIC_EXPLANATIONS={METRIC_EXPLANATIONS}
                                />
                            )}

                            {activeResultTab === 'trades' && result?.trades && result.trades.length > 0 && (
                                <BacktestTradesList trades={result.trades as any} />
                            )}

                            {activeResultTab === 'analysis' && (
                                <div style={{ display: 'grid', gap: 16 }}>
                                    <AnalyticsPerformanceIntelligence symbol={symbol} timeframe={timeframe} />
                                    <ProfitabilityHeatmap symbol={symbol} timeframe={timeframe} />
                                </div>
                            )}
                        </div>
                    )}

                </div>

                <BacktestResultsList
                    history={history}
                    selectedToCompare={selectedToCompare}
                    setSelectedToCompare={setSelectedToCompare}
                    setShowCompare={setShowCompare}
                    handleClearHistory={handleClearHistory}
                    handleDelete={handleDelete as any}
                />
            </div>

            {/* Help Modal */}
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
                                What is Backtesting?
                            </h4>
                            <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: 0 }}>
                                Backtesting simulates trading a strategy on historical data to see how it would have performed. 
                                It helps validate your strategy before risking real money. Results include win rate, return, 
                                drawdowns, and other key metrics.
                            </p>
                        </div>

                        <div style={{ marginBottom: 24 }}>
                            <h4 style={{ color: '#93c5fd', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
                                Key Metrics Explained
                            </h4>
                            <div style={{ marginBottom: 12 }}>
                                <span style={{ fontWeight: 600, color: '#e5e7eb', fontSize: '0.85rem' }}>Win Rate</span>
                                <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: '4px 0 0 0' }}>
                                    Percentage of trades that were profitable. Above 50% with positive returns is generally good.
                                </p>
                            </div>
                            <div style={{ marginBottom: 12 }}>
                                <span style={{ fontWeight: 600, color: '#e5e7eb', fontSize: '0.85rem' }}>Profit Factor</span>
                                <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: '4px 0 0 0' }}>
                                    Ratio of gross profit to gross loss. Values above 1.0 mean the strategy is profitable.
                                </p>
                            </div>
                            <div style={{ marginBottom: 12 }}>
                                <span style={{ fontWeight: 600, color: '#e5e7eb', fontSize: '0.85rem' }}>Max Drawdown</span>
                                <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: '4px 0 0 0' }}>
                                    Largest percentage drop from peak to trough. Lower is better - indicates risk level.
                                </p>
                            </div>
                            <div style={{ marginBottom: 12 }}>
                                <span style={{ fontWeight: 600, color: '#e5e7eb', fontSize: '0.85rem' }}>Sharpe Ratio</span>
                                <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: '4px 0 0 0' }}>
                                    Risk-adjusted return measure. Above 1.0 is good, above 2.0 is excellent.
                                </p>
                            </div>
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
                                    Uses only machine learning models for predictions. Trades are executed based purely on ML signals without technical indicator fallback.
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
                                    Combines ML with technical indicators (RSI, MACD, Bollinger) as fallback when ML is uncertain.
                                </p>
                            </div>
                        </div>

                        <div>
                            <h4 style={{ color: '#93c5fd', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
                                Common Pitfalls
                            </h4>
                            <p style={{ color: '#9ca3af', fontSize: '0.8rem', lineHeight: 1.5, margin: 0 }}>
                                • <strong>Overfitting:</strong> Strategy works perfectly on past data but fails in live trading<br />
                                • <strong>Look-ahead bias:</strong> Using future information not available at decision time<br />
                                • <strong>Survivorship bias:</strong> Only testing on assets that survived (ignoring delisted ones)<br />
                                • <strong>Transaction costs:</strong> Not accounting for fees and slippage properly
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* Comparison Modal */}
            <AnimatePresence>
                {showCompare && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        style={{
                            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                            background: 'rgba(0, 0, 0, 0.7)', backdropFilter: 'blur(4px)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000
                        }}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0, y: 20 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.95, opacity: 0, y: 20 }}
                            style={{
                                background: '#1f2937', padding: 24, borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)',
                                width: '90%', maxWidth: 900, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                                <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#fff' }}>Compare Strategies</h3>
                                <button onClick={() => setShowCompare(false)} style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer' }}>
                                    <X size={20} />
                                </button>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${selectedToCompare.length}, minmax(0, 1fr))`, gap: 16 }}>
                                {selectedToCompare.map(id => {
                                    const bt = history.find(h => (h.backtest_id || h.id) === id);
                                    if (!bt) return null;
                                    const winRate = (bt.results?.win_rate || 0) * 100;
                                    const ret = bt.results?.total_return_pct || 0;
                                    return (
                                        <div key={id} style={{ background: 'rgba(0,0,0,0.2)', padding: 16, borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
                                            <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginBottom: 4 }}>
                                                {bt.created_at ? new Date(bt.created_at).toLocaleString() : '—'}
                                            </div>
                                            <div style={{ fontWeight: 600, fontSize: '1.1rem', marginBottom: 16, color: '#e5e7eb' }}>
                                                {bt.strategy_name}
                                                <div style={{ fontSize: '0.8rem', fontWeight: 400, color: '#9ca3af', marginTop: 4 }}>
                                                    {bt.timeframe} • {bt.results?.total_trades} trades
                                                </div>
                                            </div>

                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: -8, marginBottom: 16 }}>
                                                {bt.backtest_mode && (
                                                    <span style={{
                                                        padding: '2px 8px',
                                                        borderRadius: 999,
                                                        fontSize: '0.65rem',
                                                        fontWeight: 700,
                                                        background: bt.backtest_mode === 'strict' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(251, 191, 36, 0.15)',
                                                        color: bt.backtest_mode === 'strict' ? '#22c55e' : '#fbbf24',
                                                    }}>
                                                        {bt.backtest_mode === 'strict' ? 'STRICT ML' : 'ASSISTED'}
                                                    </span>
                                                )}
                                                {(bt.fallback_used?.length || 0) > 0 && (
                                                    <span style={{
                                                        padding: '2px 8px',
                                                        borderRadius: 999,
                                                        fontSize: '0.65rem',
                                                        fontWeight: 600,
                                                        background: 'rgba(251, 146, 60, 0.12)',
                                                        color: '#fb923c',
                                                    }}>
                                                        {bt.fallback_used?.length} fallback{bt.fallback_used?.length === 1 ? '' : 's'}
                                                    </span>
                                                )}
                                                {bt.signal_source && (
                                                    <span style={{
                                                        padding: '2px 8px',
                                                        borderRadius: 999,
                                                        fontSize: '0.65rem',
                                                        fontWeight: 600,
                                                        background: 'rgba(59, 130, 246, 0.12)',
                                                        color: '#93c5fd',
                                                    }}>
                                                        {bt.signal_source}
                                                    </span>
                                                )}
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                                <div>
                                                    <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginBottom: 2 }}>Win Rate</div>
                                                    <div style={{ fontSize: '1.1rem', fontWeight: 600, color: winRate >= 50 ? '#00ff87' : '#ff6b6b' }}>
                                                        {winRate.toFixed(1)}%
                                                    </div>
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginBottom: 2 }}>Total Return</div>
                                                    <div style={{ fontSize: '1.1rem', fontWeight: 600, color: ret > 0 ? '#00ff87' : '#ff6b6b' }}>
                                                        {ret > 0 ? '+' : ''}{ret.toFixed(2)}%
                                                    </div>
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginBottom: 2 }}>Profit Factor</div>
                                                    <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#e5e7eb' }}>
                                                        {bt.results?.profit_factor?.toFixed(2) || '0.00'}
                                                    </div>
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginBottom: 2 }}>Sharpe Ratio</div>
                                                    <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#e5e7eb' }}>
                                                        {bt.results?.sharpe_ratio?.toFixed(2) || '0.00'}
                                                    </div>
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginBottom: 2 }}>Max Drawdown</div>
                                                    <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#ff6b6b' }}>
                                                        {bt.results?.max_drawdown_pct?.toFixed(2) || '0.00'}%
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Delete Confirmation Modal */}
            <AnimatePresence>
                {deleteModal.isOpen && (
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
                                {deleteModal.backtestId === 'all' ? 'Clear All History?' : 'Delete Backtest?'}
                            </div>
                            <div className={styles.modalDesc}>
                                {deleteModal.backtestId === 'all'
                                    ? 'This will permanently delete all backtest results. This action cannot be undone.'
                                    : 'This will permanently delete this backtest result. This action cannot be undone.'}
                            </div>
                            <div className={styles.modalFooter}>
                                <button
                                    onClick={() => setDeleteModal({ isOpen: false, backtestId: null })}
                                    className={styles.modalBtnCancel}
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => {
                                        const action = deleteModal.backtestId === 'all' ? confirmDeleteAll : confirmDelete;
                                        setDeleteModal({ isOpen: false, backtestId: null });
                                        action();
                                    }}
                                    className={styles.modalBtnDanger}
                                >
                                    Delete
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
