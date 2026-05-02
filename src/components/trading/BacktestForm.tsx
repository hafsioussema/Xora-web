'use client';

import { Play, Loader2, FlaskConical, HelpCircle, RefreshCw, SlidersHorizontal, ChevronDown, ChevronUp } from 'lucide-react';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
import styles from './trading.module.css';

const BACKTEST_FEE_PCT = 4;
const MARKET_REFRESH_FEE_PCT = 1;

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
    feeBps: string;
    setFeeBps: (v: string) => void;
    slippageBps: string;
    setSlippageBps: (v: string) => void;
    intrabarSequence: 'auto' | 'conservative' | 'optimistic';
    setIntrabarSequence: (v: 'auto' | 'conservative' | 'optimistic') => void;
    showAdvanced: boolean;
    setShowAdvanced: (v: boolean) => void;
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
    onShowHelp?: () => void;
}

const SYMBOL_GROUPS = [
    {
        label: '🏆 Top Coins',
        symbols: ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT', 'XRP/USDT', 'ADA/USDT'],
    },
    {
        label: '🔗 DeFi',
        symbols: ['AAVE/USDT', 'UNI/USDT', 'LINK/USDT', 'MKR/USDT', 'CRV/USDT'],
    },
    {
        label: '⚡ Layer 2',
        symbols: ['MATIC/USDT', 'ARB/USDT', 'OP/USDT', 'IMX/USDT'],
    },
    {
        label: '🐕 Meme',
        symbols: ['DOGE/USDT', 'SHIB/USDT', 'PEPE/USDT', 'FLOKI/USDT'],
    },
    {
        label: '🌐 Other',
        symbols: ['HBAR/USDT', 'AVAX/USDT', 'DOT/USDT', 'NEAR/USDT', 'ATOM/USDT', 'FTM/USDT', 'ALGO/USDT'],
    },
];

const Tip = ({ text }: { text: string }) => (
    <span
        title={text}
        style={{
            display: 'inline-flex', alignItems: 'center', cursor: 'help',
            marginLeft: 4, color: '#6b7280', verticalAlign: 'middle',
        }}
    >
        <HelpCircle size={12} />
    </span>
);

export default function BacktestForm({
    symbol, setSymbol,
    timeframe, setTimeframe,
    strategy, setStrategy,
    initialCapital, setInitialCapital,
    stopLoss, setStopLoss,
    takeProfit, setTakeProfit,
    feeBps, setFeeBps,
    slippageBps, setSlippageBps,
    intrabarSequence, setIntrabarSequence,
    showAdvanced, setShowAdvanced,
    walkForward, setWalkForward,
    running, refreshing,
    onRunBacktest, onRefreshMarketData,
    pnlDisplay, error,
    totalReturnPct = 0, initialCapitalNum,
    onShowHelp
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
                {onShowHelp && (
                    <button
                        onClick={onShowHelp}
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
                )}
            </div>

            {/* Beginner Explainer */}
            <div style={{
                fontSize: '0.76rem', color: '#9ca3af', lineHeight: 1.45,
                padding: '8px 10px', marginBottom: 10,
                background: 'rgba(59, 130, 246, 0.06)', borderRadius: 8,
                borderLeft: '3px solid rgba(59, 130, 246, 0.4)',
            }}>
                <strong style={{ color: '#93c5fd' }}>💡 What is Backtesting?</strong>
                {' '}Simulates your strategy on historical data without real money.
            </div>

            <div className={styles.backtestForm}>
                <div className={styles.formGroup}>
                    <label className={styles.formLabel}>
                        Strategy
                        <Tip text="The algorithm used to decide when to buy and sell. ML uses machine learning, Indicators uses RSI, MACD, etc." />
                    </label>
                    <select
                        className={styles.formInput}
                        value={strategy}
                        onChange={(e) => setStrategy(e.target.value)}
                    >
                        <option value="ml_prediction">Machine Learning (Random Forest)</option>
                        <option value="indicators_backtest">Technical Indicators Ensemble</option>
                    </select>
                </div>

                <div className={styles.marketGrid}>
                    <div className={styles.formGroup}>
                        <label className={styles.formLabel}>
                            Pair
                            <Tip text="The cryptocurrency pair to test. Pick any coin from the dropdown — data will be automatically fetched from Binance." />
                        </label>
                        <select
                            className={styles.formInput}
                            value={symbol}
                            onChange={(e) => setSymbol(e.target.value)}
                        >
                            {SYMBOL_GROUPS.map((group) => (
                                <optgroup key={group.label} label={group.label}>
                                    {group.symbols.map((s) => (
                                        <option key={s} value={s}>{s.replace('/USDT', '')} / USDT</option>
                                    ))}
                                </optgroup>
                            ))}
                        </select>
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.formLabel}>
                            Timeframe
                            <Tip text="How long each candle represents. 1h = 1 hour per bar. Shorter = more trades but more noise." />
                        </label>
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

                <div className={styles.paramGrid}>
                    <div className={styles.formGroup}>
                        <label className={styles.formLabel}>
                            Capital
                            <Tip text="The virtual starting amount of money for the simulation. Default is $10,000." />
                        </label>
                        <input
                            type="number"
                            className={styles.formInput}
                            value={initialCapital}
                            onChange={(e) => setInitialCapital(e.target.value)}
                            placeholder="10000"
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.formLabel}>
                            Stop Loss
                            <Tip text="If a trade loses this % of value, it auto-closes to limit damage. E.g., 2% means you never lose more than 2% per trade." />
                        </label>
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
                        <label className={styles.formLabel}>
                            Take Profit
                            <Tip text="If a trade gains this % of value, it auto-closes to lock in profit. E.g., 5% means you take profit at +5%." />
                        </label>
                        <input
                            type="number"
                            className={styles.formInput}
                            value={takeProfit}
                            onChange={(e) => setTakeProfit(e.target.value)}
                            placeholder="5.0"
                            step="0.1"
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Execution Settings</label>
                        <button
                            type="button"
                            className={styles.refreshBtn}
                            onClick={() => setShowAdvanced(!showAdvanced)}
                            style={{ width: '100%', justifyContent: 'space-between' }}
                        >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                <SlidersHorizontal size={13} /> Advanced Settings
                            </span>
                            {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                    </div>
                </div>

                {showAdvanced && (
                    <div style={{
                        marginTop: 4,
                        border: '1px solid rgba(148, 163, 184, 0.25)',
                        borderRadius: 10,
                        padding: 12,
                        background: 'rgba(15, 23, 42, 0.35)',
                        display: 'grid',
                        gap: 10,
                    }}>
                        <div style={{ fontSize: '0.72rem', color: '#93c5fd', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                            Advanced Options
                        </div>
                        <div className={styles.paramGrid}>
                            <div className={styles.formGroup}>
                                <label className={styles.formLabel}>
                                    Fee (bps)
                                    <Tip text="Mandatory execution cost applied per side. 10 bps = 0.10% at entry and 0.10% at exit." />
                                </label>
                                <input
                                    type="number"
                                    className={styles.formInput}
                                    value={feeBps}
                                    onChange={(e) => setFeeBps(e.target.value)}
                                    placeholder="10"
                                    min="0"
                                    step="1"
                                />
                            </div>

                            <div className={styles.formGroup}>
                                <label className={styles.formLabel}>
                                    Slippage (bps)
                                    <Tip text="Estimated execution slip due to orderbook impact. 5 bps means 0.05% adverse fill." />
                                </label>
                                <input
                                    type="number"
                                    className={styles.formInput}
                                    value={slippageBps}
                                    onChange={(e) => setSlippageBps(e.target.value)}
                                    placeholder="5"
                                    min="0"
                                    step="0.5"
                                />
                            </div>

                            <div className={styles.formGroup}>
                                <label className={styles.formLabel}>
                                    Intrabar Sequence
                                    <Tip text="Order in which OHLC ticks are evaluated inside a candle: optimistic, conservative, or auto." />
                                </label>
                                <select
                                    className={styles.formInput}
                                    value={intrabarSequence}
                                    onChange={(e) => setIntrabarSequence(e.target.value as 'auto' | 'conservative' | 'optimistic')}
                                >
                                    <option value="auto">Auto</option>
                                    <option value="conservative">Conservative</option>
                                    <option value="optimistic">Optimistic</option>
                                </select>
                            </div>
                        </div>
                    </div>
                )}

                {/* Validation checkbox */}
                <div style={{ display: 'flex', alignItems: 'center', marginTop: -4 }}>
                    <label className={styles.formCheckbox}>
                        <input
                            type="checkbox"
                            checked={walkForward}
                            onChange={(e) => setWalkForward(e.target.checked)}
                        />
                        <span>Walk-forward</span>
                    </label>
                    <Tip text="Walk-forward splits data into training and testing windows to avoid overfitting. Recommended ON for realistic results." />
                </div>

                <div className={styles.actionGrid}>
                    <button
                        className={styles.runBtn}
                        onClick={onRefreshMarketData}
                        disabled={refreshing || running}
                        style={{
                            background: refreshing ? 'rgba(100, 116, 139, 0.5)' : 'rgba(100, 116, 139, 0.2)',
                            fontSize: '0.85rem',
                            padding: '8px 12px'
                        }}
                        title="Fetch latest market data from Binance"
                    >
                        {refreshing ? <Loader2 size={14} className="spinning" /> : <RefreshCw size={14} />}
                        <span className={styles.runBtnMainLabel}>{refreshing ? 'Updating…' : 'Update Data'}</span>
                        {!refreshing && <span className={styles.feeChip}>{MARKET_REFRESH_FEE_PCT} {TOKEN_SYMBOL}</span>}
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
                        <span className={styles.runBtnMainLabel}>{running ? 'Running…' : 'Run Backtest'}</span>
                        {!running && <span className={styles.feeChip}>{BACKTEST_FEE_PCT} {TOKEN_SYMBOL}</span>}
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
                        color: error.startsWith('✅') ? 'var(--semantic-success)' : 'var(--semantic-error)',
                        fontSize: '0.8rem',
                        marginTop: 8,
                        padding: 8,
                        background: error.startsWith('✅') ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                        borderRadius: 4
                    }}>
                        {error.startsWith('✅') ? '' : '⚠️ '}{error}
                    </p>
                )}
            </div>
        </div>
    );
}
