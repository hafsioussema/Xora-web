'use client';

import { useState, useEffect, useCallback } from 'react';
import { Wallet, TrendingUp, TrendingDown, RefreshCw, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { tradingApi } from '@/services/tradingApi';
import styles from './trading.module.css';

interface PortfolioPosition {
    symbol: string;
    quantity: number;
    avg_entry_price: number;
    current_price: number;
    unrealized_pnl: number;
    unrealized_pnl_pct: number;
}

interface PortfolioData {
    balance: number;
    total_value: number;
    initial_balance: number;
    total_pnl: number;
    total_pnl_pct: number;
    positions: PortfolioPosition[];
    total_trades: number;
    winning_trades: number;
}

interface PortfolioDashboardProps {
    symbol: string;
}

export default function PortfolioDashboard({ symbol }: PortfolioDashboardProps) {
    const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
    const [loading, setLoading] = useState(true);
    const [resetting, setResetting] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

    const fetchPortfolio = useCallback(async () => {
        setLoading(true);
        try {
            const data = await tradingApi.getSandboxPortfolio();
            setPortfolio(data);
            setLastUpdated(new Date());
        } catch {
            setPortfolio(null);
        } finally {
            setLoading(false);
        }
    }, []);

    const handleReset = async () => {
        if (!confirm('Reset sandbox portfolio to initial balance?')) return;
        setResetting(true);
        try {
            await tradingApi.resetSandbox();
            await fetchPortfolio();
        } catch {
            // ignore
        } finally {
            setResetting(false);
        }
    };

    useEffect(() => {
        fetchPortfolio();
        const interval = setInterval(fetchPortfolio, 60000);
        return () => clearInterval(interval);
    }, [fetchPortfolio]);

    const isPositive = (portfolio?.total_pnl ?? 0) >= 0;
    const winRate = portfolio && portfolio.total_trades > 0
        ? ((portfolio.winning_trades / portfolio.total_trades) * 100).toFixed(1)
        : '—';

    const formatCurrency = (val: number) =>
        (val ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    return (
        <div className={styles.corrCard}>
            <div className={styles.corrHeader} onClick={() => setIsExpanded(v => !v)}>
                <div className={styles.corrHeaderLeft}>
                    <Wallet size={14} className={styles.corrIcon} />
                    <span className={styles.corrTitle}>Sandbox Portfolio</span>
                    {portfolio && !loading && (
                        <span
                            style={{
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                color: isPositive ? '#00ff87' : '#ff006e',
                                fontFamily: 'JetBrains Mono, monospace',
                            }}
                        >
                            {isPositive ? '+' : ''}${formatCurrency(portfolio.total_pnl)}
                            {' '}
                            ({isPositive ? '+' : ''}{portfolio.total_pnl_pct?.toFixed(2)}%)
                        </span>
                    )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                        onClick={(e) => { e.stopPropagation(); fetchPortfolio(); }}
                        className={styles.watchlistRefreshBtn}
                        title="Refresh portfolio"
                    >
                        <RefreshCw size={12} />
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); handleReset(); }}
                        className={styles.watchlistRefreshBtn}
                        title="Reset portfolio"
                        disabled={resetting}
                    >
                        <RotateCcw size={12} />
                    </button>
                    <span className={styles.corrChevron}>{isExpanded ? '▲' : '▼'}</span>
                </div>
            </div>

            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        style={{ overflow: 'hidden' }}
                    >
                        {loading ? (
                            <div style={{ padding: '20px 16px', textAlign: 'center', color: '#9ca3af', fontSize: '0.85rem' }}>
                                Loading portfolio...
                            </div>
                        ) : !portfolio ? (
                            <div style={{ padding: '20px 16px', textAlign: 'center', color: '#9ca3af', fontSize: '0.85rem' }}>
                                Portfolio not available. Start the sandbox to track P&L.
                            </div>
                        ) : (
                            <>
                                {/* Summary stats */}
                                <div className={styles.statsRow} style={{ margin: '0 16px', paddingTop: 16 }}>
                                    <div className={styles.statItem}>
                                        <span className={styles.statLabel}>Balance</span>
                                        <span className={styles.statValue}>${formatCurrency(portfolio.balance)}</span>
                                    </div>
                                    <div className={styles.statItem}>
                                        <span className={styles.statLabel}>Total Value</span>
                                        <span className={styles.statValue}>${formatCurrency(portfolio.total_value)}</span>
                                    </div>
                                    <div className={styles.statItem}>
                                        <span className={styles.statLabel}>Win Rate</span>
                                        <span className={styles.statValue}>{winRate}{winRate !== '—' ? '%' : ''}</span>
                                    </div>
                                    <div className={styles.statItem}>
                                        <span className={styles.statLabel}>Trades</span>
                                        <span className={styles.statValue}>{portfolio.total_trades}</span>
                                    </div>
                                </div>

                                {/* Positions */}
                                {portfolio.positions?.length > 0 && (
                                    <div className={styles.corrGrid} style={{ marginTop: 12 }}>
                                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.07em', paddingBottom: 4, borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                            Open Positions
                                        </div>
                                        {portfolio.positions.map((pos) => (
                                            <div key={pos.symbol} className={styles.corrItem}>
                                                <div className={styles.corrItemHeader}>
                                                    <span className={styles.corrSymbol}>{pos.symbol}</span>
                                                    <span
                                                        className={styles.corrValue}
                                                        style={{ color: pos.unrealized_pnl >= 0 ? '#00ff87' : '#ff006e', display: 'flex', alignItems: 'center', gap: 4 }}
                                                    >
                                                        {pos.unrealized_pnl >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                                                        {pos.unrealized_pnl >= 0 ? '+' : ''}${formatCurrency(pos.unrealized_pnl)}
                                                        {' '}({pos.unrealized_pnl_pct >= 0 ? '+' : ''}{pos.unrealized_pnl_pct?.toFixed(2)}%)
                                                    </span>
                                                </div>
                                                <div style={{ fontSize: '0.72rem', color: '#6b7280' }}>
                                                    {pos.quantity} @ ${formatCurrency(pos.avg_entry_price)} avg
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                        <div className={styles.corrFooter}>
                            {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Loading...'}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
