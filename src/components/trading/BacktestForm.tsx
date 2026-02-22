'use client';

import { Play, Loader2, FlaskConical } from 'lucide-react';
import styles from './trading.module.css';

interface BacktestFormProps {
    symbol: string;
    setSymbol: (v: string) => void;
    timeframe: string;
    setTimeframe: (v: string) => void;
    strategy: string;
    setStrategy: (v: string) => void;
    initialCapital: string;
    setInitialCapital: (v: string) => void;
    stopLoss: string;
    setStopLoss: (v: string) => void;
    takeProfit: string;
    setTakeProfit: (v: string) => void;
    walkForward: boolean;
    setWalkForward: (v: boolean) => void;
    running: boolean;
    refreshing: boolean;
    onRunBacktest: () => void;
    onRefreshMarketData: () => void;
    pnlDisplay: string;
    error: string;
    totalReturnPct?: number;
    initialCapitalNum: number;
}

export default function BacktestForm({
    symbol, setSymbol,
    timeframe, setTimeframe,
    strategy, setStrategy,
    initialCapital, setInitialCapital,
    stopLoss, setStopLoss,
    takeProfit, setTakeProfit,
    walkForward, setWalkForward,
    running, refreshing,
    onRunBacktest, onRefreshMarketData,
    pnlDisplay, error,
    totalReturnPct = 0, initialCapitalNum
}: BacktestFormProps) {
    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
                    <FlaskConical size={18} style={{ color: '#3b82f6' }} />
                    <div>
                        <div className={styles.cardTitle}>Backtest Strategy</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--semantic-neutral)', marginTop: 2 }}>
                            {symbol} • {timeframe.toUpperCase()}
                        </div>
                    </div>
                </div>
            </div>

            <div className={styles.backtestForm}>
                {/* Top row: Strategy */}
                <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Strategy</label>
                    <select
                        className={styles.formInput}
                        value={strategy}
                        onChange={(e) => setStrategy(e.target.value)}
                    >
                        <option value="ml_prediction">Machine Learning (Random Forest)</option>
                        <option value="indicators_backtest">Technical Indicators Ensemble</option>
                    </select>
                </div>

                {/* Second row: Symbol & Timeframe compact */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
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

                {/* Capital & Parameters row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)', gap: 12 }}>
                    <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Capital</label>
                        <input
                            type="number"
                            className={styles.formInput}
                            value={initialCapital}
                            onChange={(e) => setInitialCapital(e.target.value)}
                            placeholder="10000"
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.formLabel}>SL (%)</label>
                        <input
                            type="number"
                            className={styles.formInput}
                            value={stopLoss}
                            onChange={(e) => setStopLoss(e.target.value)}
                            placeholder="2.0"
                            step="0.1"
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.formLabel}>TP (%)</label>
                        <input
                            type="number"
                            className={styles.formInput}
                            value={takeProfit}
                            onChange={(e) => setTakeProfit(e.target.value)}
                            placeholder="5.0"
                            step="0.1"
                        />
                    </div>
                </div>

                {/* Validation checkbox */}
                <div style={{ display: 'flex', alignItems: 'center', marginTop: -4 }}>
                    <label className={styles.formCheckbox}>
                        <input
                            type="checkbox"
                            checked={walkForward}
                            onChange={(e) => setWalkForward(e.target.checked)}
                        />
                        <span>Walk-forward validation</span>
                    </label>
                </div>

                {/* Action buttons row */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <button
                        className={styles.runBtn}
                        onClick={onRefreshMarketData}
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
                        onClick={onRunBacktest}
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
                        color: totalReturnPct > 0 ? 'var(--semantic-success)' : 'var(--semantic-error)',
                        marginTop: 8,
                        padding: 10,
                        background: totalReturnPct > 0 ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                        borderRadius: 6,
                        lineHeight: 1.4,
                        borderLeft: `3px solid ${totalReturnPct > 0 ? 'var(--semantic-success)' : 'var(--semantic-error)'}`
                    }}>
                        <strong>📊 Outcome:</strong> {pnlDisplay}
                        <div style={{ fontSize: '0.7rem', opacity: 0.7, marginTop: 6 }}>
                            💡 Based on {initialCapital} USDT • {totalReturnPct.toFixed(2)}% return
                        </div>
                    </div>
                )}

                {error && (
                    <p style={{
                        color: 'var(--semantic-error)',
                        fontSize: '0.8rem',
                        marginTop: 8,
                        padding: 8,
                        background: 'rgba(239, 68, 68, 0.08)',
                        borderRadius: 4
                    }}>
                        ⚠️ {error}
                    </p>
                )}
            </div>
        </div>
    );
}
