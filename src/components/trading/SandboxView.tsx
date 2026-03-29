'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Wallet, TrendingUp, RefreshCw, Loader2,
    ArrowUpCircle, ArrowDownCircle, RotateCcw, DollarSign,
    HelpCircle, Activity, Zap
} from 'lucide-react';
import { tradingApi, type SandboxOrder } from '@/services/tradingApi';
import styles from './trading.module.css';
import AskInChatButton from './AskInChatButton';

interface Position {
    amount: number;
    avg_price: number;
    current_price?: number;
    current_value?: number;
    pnl?: number;
    pnl_pct?: number;
}

interface Portfolio {
    usdt_balance: number;
    positions_value: number;
    total_value: number;
    positions: Record<string, Position>;
    trades: Array<{
        symbol: string;
        action: string;
        amount: number;
        price: number;
        timestamp: string;
    }>;
}

type OrderSideFilter = 'all' | 'buy' | 'sell';
type OrderStatusFilter = 'all' | 'pending' | 'partial' | 'filled' | 'rejected';
type OrderSortBy = 'created_at' | 'updated_at' | 'price' | 'amount' | 'filled_amount';
type OrderSortDir = 'asc' | 'desc';

export interface SandboxPendingOrder {
    symbol: string;
    side: 'buy' | 'sell';
    quantity?: number;
    reason?: string;
    strategyId?: string;
    signalId?: string;
}

// ── Tooltip component ───────────────────────────────────────
function Tooltip({ text }: { text: string }) {
    const [show, setShow] = useState(false);
    return (
        <span
            style={{ position: 'relative', display: 'inline-flex', cursor: 'help' }}
            onMouseEnter={() => setShow(true)}
            onMouseLeave={() => setShow(false)}
        >
            <HelpCircle size={12} style={{ color: '#6b7280', marginLeft: 4 }} />
            <AnimatePresence>
                {show && (
                    <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        style={{
                            position: 'absolute', bottom: '100%', right: 0,
                            background: '#1f2937', color: '#e5e7eb', fontSize: '0.7rem', padding: '6px 10px',
                            borderRadius: 6, border: '1px solid rgba(255,255,255,0.1)',
                            whiteSpace: 'normal', maxWidth: 200, width: 'max-content',
                            zIndex: 100, marginBottom: 4,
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

export default function SandboxView({
    currentSymbol = 'HBAR/USDT',
    currentPrice,
    pendingOrder,
    onClearPendingOrder,
}: {
    currentSymbol?: string;
    currentPrice?: number;
    pendingOrder?: SandboxPendingOrder | null;
    onClearPendingOrder?: () => void;
}) {
    const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
    const [loading, setLoading] = useState(true);
    const [orderSide, setOrderSide] = useState<'buy' | 'sell'>('buy');
    const [orderQty, setOrderQty] = useState('1000');
    const [executing, setExecuting] = useState(false);
    const [message, setMessage] = useState('');
    const [resetting, setResetting] = useState(false);
    const [orders, setOrders] = useState<SandboxOrder[]>([]);
    const [ordersLoading, setOrdersLoading] = useState(false);
    const [liveRefresh, setLiveRefresh] = useState(true);

    const [feeBps, setFeeBps] = useState(10);
    const [slippageBps, setSlippageBps] = useState(5);
    const [spreadBps, setSpreadBps] = useState(2);
    const [latencyMs, setLatencyMs] = useState(0);
    const [allowPartial, setAllowPartial] = useState(true);
    const [partialFillRatio, setPartialFillRatio] = useState(0.6);

    const [orderSideFilter, setOrderSideFilter] = useState<OrderSideFilter>('all');
    const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatusFilter>('all');
    const [orderSortBy, setOrderSortBy] = useState<OrderSortBy>('created_at');
    const [orderSortDir, setOrderSortDir] = useState<OrderSortDir>('desc');

    const loadPortfolio = useCallback(async () => {
        try {
            setLoading(true);
            const data = await tradingApi.getSandboxAccount();
            setPortfolio(data);
        } catch (err) {
            console.error('Failed to load portfolio:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadPortfolio();
    }, [loadPortfolio]);

    const loadOrders = useCallback(async () => {
        try {
            setOrdersLoading(true);
            const data = await tradingApi.getSandboxOrders({
                limit: 100,
                symbol: currentSymbol,
                side: orderSideFilter === 'all' ? undefined : orderSideFilter,
                status: orderStatusFilter === 'all' ? undefined : orderStatusFilter,
                sortBy: orderSortBy,
                sortDir: orderSortDir,
            });
            setOrders(Array.isArray(data?.items) ? data.items : []);
        } catch (err) {
            console.error('Failed to load sandbox orders:', err);
        } finally {
            setOrdersLoading(false);
        }
    }, [currentSymbol, orderSideFilter, orderStatusFilter, orderSortBy, orderSortDir]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

    // Auto-refresh portfolio and blotter every 5s
    useEffect(() => {
        if (!liveRefresh) return;
        const interval = setInterval(() => {
            loadPortfolio();
            loadOrders();
        }, 5000);
        return () => clearInterval(interval);
    }, [loadPortfolio, loadOrders, liveRefresh]);

    // Handle pending order from strategy
    useEffect(() => {
        if (pendingOrder) {
            setOrderSide(pendingOrder.side);
            if (pendingOrder.quantity) {
                setOrderQty(String(pendingOrder.quantity));
            }
            setMessage(`🎯 Strategy signal: ${pendingOrder.reason || `${pendingOrder.side.toUpperCase()} ${pendingOrder.symbol}`}`);
        }
    }, [pendingOrder]);

    const placeOrder = async () => {
        setExecuting(true);
        setMessage('');
        try {
            const result = await tradingApi.placeSandboxOrder({
                symbol: currentSymbol,
                side: orderSide,
                quantity: Number(orderQty),
                currentPrice: currentPrice,
                strategyId: activeStrategySource?.strategyId,
                signalId: activeStrategySource?.signalId,
                timeframe: '1h',
                feeBps,
                slippageBps,
                spreadBps,
                simulateLatencyMs: latencyMs,
                allowPartial,
                partialFillRatio,
            });
            const statusSuffix = result.order_status === 'partial' ? ' (PARTIAL)' : '';
            setMessage(`✅ ${orderSide.toUpperCase()} ${result.filled_amount ?? orderQty} ${currentSymbol.split('/')[0]} @ $${result.price?.toFixed(6) || '—'}${statusSuffix}`);
            await loadPortfolio();
            await loadOrders();
            if (onClearPendingOrder) onClearPendingOrder();
        } catch (err: unknown) {
            const detail =
                (typeof err === 'object' && err !== null && 'response' in err
                    ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
                    : undefined) ||
                (err instanceof Error ? err.message : 'Order failed');
            setMessage(`❌ ${detail}`);
        } finally {
            setExecuting(false);
        }
    };

    const resetAccount = async () => {
        setResetting(true);
        try {
            await tradingApi.resetSandboxAccount();
            setMessage('🔄 Account reset to $10,000');
            await loadPortfolio();
            await loadOrders();
        } catch {
            setMessage('❌ Reset failed');
        } finally {
            setResetting(false);
        }
    };

    // Calculate quantity from % of available balance
    const setQtyFromPercent = (pct: number) => {
        if (!portfolio || !currentPrice || currentPrice <= 0) return;
        const available = orderSide === 'buy' ? portfolio.usdt_balance : 0;
        if (orderSide === 'buy') {
            const usdtAmount = available * (pct / 100);
            const coins = Math.floor(usdtAmount / currentPrice);
            setOrderQty(String(coins));
        } else {
            // For sell, use % of held position
            const baseCurrency = currentSymbol.split('/')[0];
            const pos = portfolio.positions[baseCurrency];
            if (pos) {
                const amount = Math.floor(pos.amount * (pct / 100));
                setOrderQty(String(amount));
            }
        }
    };

    // Dynamically calculate real-time portfolio value
    const getRealTimePortfolio = () => {
        if (!portfolio) return null;

        let dynamicPositionsValue = 0;
        const dynamicPositions = { ...portfolio.positions };

        for (const [sym, pos] of Object.entries(dynamicPositions)) {
            const livePrice = (sym === currentSymbol && currentPrice) ? currentPrice : pos.current_price;

            if (livePrice && pos.avg_price) {
                const liveValue = pos.amount * livePrice;
                const livePnl = liveValue - (pos.amount * pos.avg_price);
                const livePnlPct = (livePnl / (pos.amount * pos.avg_price)) * 100;

                dynamicPositions[sym] = {
                    ...pos,
                    current_price: livePrice,
                    current_value: liveValue,
                    pnl: livePnl,
                    pnl_pct: livePnlPct
                };
                dynamicPositionsValue += liveValue;
            } else {
                dynamicPositionsValue += (pos.current_value || 0);
            }
        }

        const dynamicTotalValue = portfolio.usdt_balance + dynamicPositionsValue;

        return {
            ...portfolio,
            positions: dynamicPositions,
            positions_value: dynamicPositionsValue,
            total_value: dynamicTotalValue
        };
    };

    const livePortfolio = getRealTimePortfolio();
    const pnl = livePortfolio ? livePortfolio.total_value - 10000 : 0;
    const pnlPct = livePortfolio ? ((livePortfolio.total_value - 10000) / 10000) * 100 : 0;

    // Estimated cost/revenue for current order
    const estimatedCost = currentPrice ? Number(orderQty) * currentPrice : 0;
    const activeStrategySource = pendingOrder
        && pendingOrder.symbol === currentSymbol
        && pendingOrder.side === orderSide
        ? pendingOrder
        : null;

    return (
        <div className={styles.backtestGrid} style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
            {/* Account Overview */}
            <div id="tour-sandbox-account" className={styles.card}>
                <div className={styles.cardHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Wallet size={18} style={{ color: '#3b82f6' }} />
                        <div>
                            <div className={styles.cardTitle}>
                                Sandbox Account
                                <Tooltip text="Practice trading with $10k virtual money — zero risk!" />
                            </div>
                            <div style={{ fontSize: '0.7rem', color: '#9ca3af', marginTop: 2 }}>
                                Paper trading • Fake $10k
                            </div>
                        </div>
                    </div>
                    <button
                        onClick={resetAccount}
                        disabled={resetting}
                        style={{
                            background: 'rgba(239, 68, 68, 0.15)',
                            color: '#f87171',
                            border: '1px solid rgba(239, 68, 68, 0.2)',
                            borderRadius: 6,
                            padding: '4px 10px',
                            fontSize: '0.7rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                        }}
                    >
                        {resetting ? <Loader2 size={12} className="spinning" /> : <RotateCcw size={12} />}
                        Reset
                    </button>
                </div>

                {loading ? (
                    <div style={{ padding: 40, textAlign: 'center', color: '#9ca3af' }}>
                        <Loader2 size={20} className="spinning" style={{ margin: '0 auto 8px' }} />
                        Loading portfolio...
                    </div>
                ) : portfolio ? (
                    <div style={{ padding: '12px 16px' }}>
                        {/* Live Price Ticker */}
                        {currentPrice && (
                            <div style={{
                                display: 'flex', alignItems: 'center', gap: 8,
                                padding: '8px 12px', marginBottom: 12,
                                background: 'rgba(139, 92, 246, 0.08)',
                                borderRadius: 8,
                                border: '1px solid rgba(139, 92, 246, 0.15)',
                            }}>
                                <Activity size={14} style={{ color: '#a78bfa' }} />
                                <span style={{ fontSize: '0.7rem', color: '#9ca3af' }}>Live Price</span>
                                <motion.span
                                    key={currentPrice}
                                    initial={{ scale: 1.1, color: '#a78bfa' }}
                                    animate={{ scale: 1, color: '#e5e7eb' }}
                                    style={{ fontSize: '0.95rem', fontWeight: 700, marginLeft: 'auto' }}
                                >
                                    ${currentPrice.toFixed(6)}
                                </motion.span>
                                <span style={{ fontSize: '0.6rem', color: '#a78bfa' }}>
                                    {currentSymbol}
                                </span>
                            </div>
                        )}

                        {/* Balance cards */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
                            <div style={{
                                background: 'rgba(59, 130, 246, 0.08)',
                                borderRadius: 8,
                                padding: '12px 14px',
                                border: '1px solid rgba(59, 130, 246, 0.15)',
                            }}>
                                <div style={{ fontSize: '0.65rem', color: '#93c5fd', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    Cash Available
                                    <Tooltip text="Your available USDT to buy crypto" />
                                </div>
                                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#e5e7eb' }}>
                                    ${livePortfolio?.usdt_balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                            </div>
                            <div style={{
                                background: pnl >= 0 ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                                borderRadius: 8,
                                padding: '12px 14px',
                                border: `1px solid ${pnl >= 0 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)'}`,
                            }}>
                                <div style={{ fontSize: '0.65rem', color: '#9ca3af', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    Portfolio Value
                                    <Tooltip text="Total value = Cash + Crypto holdings" />
                                </div>
                                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: pnl >= 0 ? '#00ff87' : '#ff6b6b' }}>
                                    ${livePortfolio?.total_value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                                <div style={{ fontSize: '0.7rem', color: pnl >= 0 ? '#00ff87' : '#ff6b6b', marginTop: 2 }}>
                                    {pnl >= 0 ? '+' : ''}{pnl.toFixed(2)} ({pnlPct.toFixed(2)}%)
                                </div>
                            </div>
                        </div>

                        {/* Positions */}
                        <div id="tour-sandbox-holdings" style={{ fontSize: '0.7rem', color: '#9ca3af', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
                            Your Holdings
                            <Tooltip text="Crypto you currently own in your sandbox portfolio" />
                        </div>
                        {Object.keys(livePortfolio?.positions || {}).length === 0 ? (
                            <div style={{ color: '#6b7280', fontSize: '0.8rem', padding: '12px 0', textAlign: 'center' }}>
                                No holdings yet — place a BUY order to start!
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {Object.entries(livePortfolio!.positions).map(([sym, pos]) => (
                                    <div key={sym} style={{
                                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                        padding: '8px 10px', background: 'rgba(255,255,255,0.03)', borderRadius: 6,
                                        border: '1px solid rgba(255,255,255,0.05)',
                                    }}>
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#e5e7eb' }}>{sym}</div>
                                            <div style={{ fontSize: '0.7rem', color: '#9ca3af' }}>
                                                {pos.amount.toLocaleString('en-US')} coins @ ${pos.avg_price?.toFixed(6) || '—'}
                                            </div>
                                        </div>
                                        <div style={{ textAlign: 'right' }}>
                                            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#e5e7eb' }}>
                                                ${pos.current_value?.toFixed(2) || '—'}
                                            </div>
                                            {pos.pnl !== undefined && (
                                                <div style={{ fontSize: '0.7rem', color: pos.pnl >= 0 ? '#00ff87' : '#ff6b6b' }}>
                                                    {pos.pnl >= 0 ? '📈 +' : '📉 '}{pos.pnl.toFixed(2)} ({pos.pnl_pct?.toFixed(2)}%)
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                        {/* Ask AI about sandbox */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                            <AskInChatButton
                                label="Ask AI about sandbox account"
                                prompt={`Review my sandbox account: total value is $${livePortfolio?.total_value.toFixed(2) || '10000'} (${pnl >= 0 ? '+' : ''}${pnl.toFixed(2)} USDT, ${pnlPct.toFixed(2)}% PnL), cash balance is $${livePortfolio?.usdt_balance.toFixed(2) || '0'}, and I have ${Object.keys(livePortfolio?.positions || {}).length} open positions on ${currentSymbol}. Give me one clear next step for risk control and one for execution quality.`}
                            />
                        </div>
                    </div>
                ) : null}
            </div>

            {/* Order Form */}
            <div id="tour-sandbox-order" className={styles.card}>
                <div className={styles.cardHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <DollarSign size={18} style={{ color: '#f59e0b' }} />
                        <div className={styles.cardTitle}>
                            Place Order
                            <Tooltip text="Buy = purchase crypto, Sell = convert crypto back to USDT" />
                        </div>
                    </div>
                    {pendingOrder && (
                        <div style={{
                            display: 'flex', alignItems: 'center', gap: 4,
                            padding: '2px 8px', borderRadius: 4,
                            background: 'rgba(139, 92, 246, 0.15)',
                            border: '1px solid rgba(139, 92, 246, 0.3)',
                        }}>
                            <Zap size={10} style={{ color: '#a78bfa' }} />
                            <span style={{ fontSize: '0.6rem', color: '#a78bfa', fontWeight: 600 }}>FROM STRATEGY</span>
                        </div>
                    )}
                </div>

                <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {/* Buy / Sell toggle */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <button
                            onClick={() => setOrderSide('buy')}
                            style={{
                                padding: '10px 0',
                                borderRadius: 8,
                                cursor: 'pointer',
                                fontWeight: 700,
                                fontSize: '0.9rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 6,
                                background: orderSide === 'buy' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255,255,255,0.05)',
                                color: orderSide === 'buy' ? '#00ff87' : '#9ca3af',
                                border: orderSide === 'buy' ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(255,255,255,0.1)',
                            }}
                        >
                            <ArrowUpCircle size={16} /> BUY
                        </button>
                        <button
                            onClick={() => setOrderSide('sell')}
                            style={{
                                padding: '10px 0',
                                borderRadius: 8,
                                cursor: 'pointer',
                                fontWeight: 700,
                                fontSize: '0.9rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 6,
                                background: orderSide === 'sell' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255,255,255,0.05)',
                                color: orderSide === 'sell' ? '#ff6b6b' : '#9ca3af',
                                border: orderSide === 'sell' ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid rgba(255,255,255,0.1)',
                            }}
                        >
                            <ArrowDownCircle size={16} /> SELL
                        </button>
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.formLabel}>
                            Symbol
                            <Tooltip text="The crypto pair you are trading" />
                        </label>
                        <input className={styles.formInput} value={currentSymbol} disabled />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.formLabel}>
                            Quantity (coins)
                            <Tooltip text={orderSide === 'buy'
                                ? 'How many coins to buy — use the % buttons to auto-calculate'
                                : 'How many coins to sell from your holdings'
                            } />
                        </label>
                        <input
                            type="number"
                            className={styles.formInput}
                            value={orderQty}
                            onChange={(e) => setOrderQty(e.target.value)}
                            placeholder="1000"
                        />
                    </div>

                    {/* USDT cost/revenue estimate */}
                    {estimatedCost > 0 && (
                        <div style={{
                            fontSize: '0.75rem',
                            color: orderSide === 'buy' ? '#fbbf24' : '#6ee7b7',
                            padding: '6px 10px',
                            background: orderSide === 'buy' ? 'rgba(245, 158, 11, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                            borderRadius: 6,
                            border: `1px solid ${orderSide === 'buy' ? 'rgba(245,158,11,0.15)' : 'rgba(16,185,129,0.15)'}`,
                            textAlign: 'center',
                        }}>
                            {orderSide === 'buy' ? '💰 Cost' : '💵 Revenue'}: ≈ ${estimatedCost.toFixed(2)} USDT
                        </div>
                    )}

                    <div style={{
                        border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: 8,
                        padding: '10px 12px',
                        display: 'grid',
                        gap: 8,
                    }}>
                        <div style={{ fontSize: '0.68rem', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            Execution Simulation
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                            <label style={{ fontSize: '0.72rem', color: '#cbd5e1' }}>
                                Fee (bps)
                                <input
                                    type="number"
                                    className={styles.formInput}
                                    value={feeBps}
                                    min={0}
                                    onChange={(e) => setFeeBps(Number(e.target.value) || 0)}
                                />
                            </label>
                            <label style={{ fontSize: '0.72rem', color: '#cbd5e1' }}>
                                Slippage (bps)
                                <input
                                    type="number"
                                    className={styles.formInput}
                                    value={slippageBps}
                                    min={0}
                                    onChange={(e) => setSlippageBps(Number(e.target.value) || 0)}
                                />
                            </label>
                            <label style={{ fontSize: '0.72rem', color: '#cbd5e1' }}>
                                Spread (bps)
                                <input
                                    type="number"
                                    className={styles.formInput}
                                    value={spreadBps}
                                    min={0}
                                    onChange={(e) => setSpreadBps(Number(e.target.value) || 0)}
                                />
                            </label>
                            <label style={{ fontSize: '0.72rem', color: '#cbd5e1' }}>
                                Latency (ms)
                                <input
                                    type="number"
                                    className={styles.formInput}
                                    value={latencyMs}
                                    min={0}
                                    max={30000}
                                    onChange={(e) => setLatencyMs(Number(e.target.value) || 0)}
                                />
                            </label>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <label style={{ fontSize: '0.72rem', color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: 6 }}>
                                <input
                                    type="checkbox"
                                    checked={allowPartial}
                                    onChange={(e) => setAllowPartial(e.target.checked)}
                                />
                                Allow partial fills
                            </label>
                            <label style={{ fontSize: '0.72rem', color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: 6 }}>
                                Partial ratio
                                <input
                                    type="number"
                                    className={styles.formInput}
                                    value={partialFillRatio}
                                    min={0.05}
                                    max={1}
                                    step={0.05}
                                    disabled={!allowPartial}
                                    onChange={(e) => setPartialFillRatio(Number(e.target.value) || 0.6)}
                                    style={{ width: 80 }}
                                />
                            </label>
                        </div>
                    </div>

                    {/* % of balance buttons */}
                    <div>
                        <div style={{ fontSize: '0.65rem', color: '#9ca3af', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            {orderSide === 'buy' ? '% of Cash' : '% of Holdings'}
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                            {[10, 25, 50, 75, 100].map(pct => (
                                <button
                                    key={pct}
                                    onClick={() => setQtyFromPercent(pct)}
                                    style={{
                                        flex: 1,
                                        padding: '6px 0',
                                        borderRadius: 6,
                                        background: 'rgba(59, 130, 246, 0.1)',
                                        color: '#93c5fd',
                                        border: '1px solid rgba(59, 130, 246, 0.2)',
                                        cursor: 'pointer',
                                        fontSize: '0.7rem',
                                        fontWeight: 700,
                                    }}
                                >
                                    {pct}%
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Quick qty buttons */}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {['500', '1000', '5000', '10000', '50000'].map(q => (
                            <button
                                key={q}
                                onClick={() => setOrderQty(q)}
                                style={{
                                    padding: '4px 10px',
                                    borderRadius: 6,
                                    background: orderQty === q ? 'rgba(59, 130, 246, 0.2)' : 'rgba(255,255,255,0.05)',
                                    color: orderQty === q ? '#93c5fd' : '#9ca3af',
                                    border: orderQty === q ? '1px solid rgba(59, 130, 246, 0.3)' : '1px solid rgba(255,255,255,0.08)',
                                    cursor: 'pointer',
                                    fontSize: '0.7rem',
                                    fontWeight: 600,
                                }}
                            >
                                {Number(q).toLocaleString('en-US')}
                            </button>
                        ))}
                    </div>

                    <button
                        className={styles.runBtn}
                        onClick={placeOrder}
                        disabled={executing || !orderQty}
                        style={{
                            background: orderSide === 'buy'
                                ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.3), rgba(16, 185, 129, 0.1))'
                                : 'linear-gradient(135deg, rgba(239, 68, 68, 0.3), rgba(239, 68, 68, 0.1))',
                            border: `1px solid ${orderSide === 'buy' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`,
                            fontSize: '0.9rem',
                            fontWeight: 700,
                        }}
                    >
                        {executing ? <Loader2 size={14} className="spinning" /> : orderSide === 'buy' ? <ArrowUpCircle size={14} /> : <ArrowDownCircle size={14} />}
                        {executing ? 'Executing...' : `${orderSide.toUpperCase()} ${currentSymbol.split('/')[0]}`}
                    </button>

                    <AnimatePresence>
                        {message && (
                            <motion.div
                                initial={{ opacity: 0, y: -6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                style={{
                                    fontSize: '0.8rem',
                                    padding: '8px 12px',
                                    borderRadius: 6,
                                    background: message.startsWith('✅') ? 'rgba(16, 185, 129, 0.1)'
                                        : message.startsWith('🎯') ? 'rgba(139, 92, 246, 0.1)'
                                            : 'rgba(239, 68, 68, 0.1)',
                                    color: message.startsWith('✅') ? '#00ff87'
                                        : message.startsWith('🎯') ? '#a78bfa'
                                            : message.startsWith('🔄') ? '#93c5fd'
                                                : '#ff6b6b',
                                    border: `1px solid ${message.startsWith('✅') ? 'rgba(16,185,129,0.2)'
                                        : message.startsWith('🎯') ? 'rgba(139,92,246,0.2)'
                                            : 'rgba(239,68,68,0.2)'
                                        }`,
                                }}
                            >
                                {message}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Trade History */}
            <div id="tour-sandbox-history" className={styles.card}>
                <div className={styles.cardHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <TrendingUp size={18} style={{ color: '#8b5cf6' }} />
                        <div className={styles.cardTitle}>
                            Order Blotter
                            <Tooltip text="Live order stream with filters, sorting and execution details" />
                        </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <label style={{ fontSize: '0.68rem', color: '#9ca3af', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <input
                                type="checkbox"
                                checked={liveRefresh}
                                onChange={(e) => setLiveRefresh(e.target.checked)}
                            />
                            Live 5s
                        </label>
                        <button
                            onClick={async () => {
                                await loadOrders();
                                await loadPortfolio();
                            }}
                            style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#9ca3af',
                                cursor: 'pointer',
                                padding: 4,
                            }}
                        >
                            <RefreshCw size={14} />
                        </button>
                    </div>
                </div>

                <div style={{ padding: '8px 10px 0', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 8 }}>
                    <select className={styles.formInput} value={orderSideFilter} onChange={(e) => setOrderSideFilter(e.target.value as OrderSideFilter)}>
                        <option value="all">All Sides</option>
                        <option value="buy">Buy</option>
                        <option value="sell">Sell</option>
                    </select>
                    <select className={styles.formInput} value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value as OrderStatusFilter)}>
                        <option value="all">All Status</option>
                        <option value="pending">Pending</option>
                        <option value="partial">Partial</option>
                        <option value="filled">Filled</option>
                        <option value="rejected">Rejected</option>
                    </select>
                    <select className={styles.formInput} value={orderSortBy} onChange={(e) => setOrderSortBy(e.target.value as OrderSortBy)}>
                        <option value="created_at">Sort: Created</option>
                        <option value="updated_at">Sort: Updated</option>
                        <option value="price">Sort: Price</option>
                        <option value="amount">Sort: Amount</option>
                        <option value="filled_amount">Sort: Filled Qty</option>
                    </select>
                    <select className={styles.formInput} value={orderSortDir} onChange={(e) => setOrderSortDir(e.target.value as OrderSortDir)}>
                        <option value="desc">Newest first</option>
                        <option value="asc">Oldest first</option>
                    </select>
                </div>

                <div style={{ padding: '6px 0', maxHeight: 400, overflowY: 'auto' }}>
                    {ordersLoading ? (
                        <div style={{ padding: 24, textAlign: 'center', color: '#9ca3af', fontSize: '0.8rem' }}>
                            <Loader2 size={16} className="spinning" style={{ marginBottom: 8 }} />
                            Loading blotter...
                        </div>
                    ) : !orders.length ? (
                        <div style={{ padding: 24, textAlign: 'center', color: '#6b7280', fontSize: '0.8rem' }}>
                            <div style={{ marginBottom: 8, fontSize: '1.5rem' }}>📭</div>
                            No orders match the current filters.
                            <div style={{ fontSize: '0.7rem', marginTop: 8, color: '#4b5563' }}>
                                Tip: Clear filters or place a new order
                            </div>
                        </div>
                    ) : (
                        orders.map((order) => (
                            <div
                                key={order.order_id}
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: '8px 16px',
                                    borderBottom: '1px solid rgba(255,255,255,0.04)',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    {order.side === 'buy' ? (
                                        <ArrowUpCircle size={14} style={{ color: '#00ff87' }} />
                                    ) : (
                                        <ArrowDownCircle size={14} style={{ color: '#ff6b6b' }} />
                                    )}
                                    <div>
                                        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#e5e7eb' }}>
                                            {order.side.toUpperCase()} {Number(order.filled_amount ?? 0).toLocaleString('en-US')} / {Number(order.requested_amount ?? 0).toLocaleString('en-US')} {order.symbol?.split('/')[0]}
                                        </div>
                                        <div style={{ fontSize: '0.65rem', color: '#9ca3af' }}>
                                            @{` `}${(order.price ?? order.execution?.fill_price ?? 0).toFixed(6)} • {(order.created_at || order.updated_at) ? new Date(order.created_at || order.updated_at || '').toLocaleTimeString() : ''} • fee {(order.execution?.fee_paid ?? 0).toFixed(4)}
                                        </div>
                                    </div>
                                </div>
                                <div style={{
                                    fontSize: '0.8rem',
                                    fontWeight: 600,
                                    color:
                                        order.status === 'rejected' ? '#f97316'
                                            : order.status === 'partial' ? '#fbbf24'
                                                : order.side === 'buy' ? '#00ff87' : '#ff6b6b',
                                }}>
                                    {order.status.toUpperCase()}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div >
    );
}
