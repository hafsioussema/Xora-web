'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, TrendingUp, BarChart3, FlaskConical, Bot, Wallet, Zap, HelpCircle } from 'lucide-react';
import { useTradingData } from '@/hooks/trading/useTradingData';
import { useCCXTData } from '@/hooks/trading/useCCXTData';
import TradingHeader from './TradingHeader';
import PriceChartImproved from './PriceChartImproved';
import PredictionCard from './PredictionCard';
import RiskPanel from './RiskPanel';
import FeatureImportance from './FeatureImportance';
import AlertsPanel from './AlertsPanel';
import BacktestView from './BacktestView';
import ChatInterface from '../chat/ChatInterface';
import WatchlistSidebar from './WatchlistSidebar';
import MultiTimeframeHeatmap from './MultiTimeframeHeatmap';
import CorrelationPanel from './CorrelationPanel';
import SandboxView from './SandboxView';
import type { SandboxPendingOrder } from './SandboxView';
import StrategyView from './StrategyView';
import GuidedTour from './GuidedTour';
import { useTradingStore, type Tab } from '@/store/useTradingStore';
import styles from './trading.module.css';

export default function TradingAssistantPage() {
    const { symbol, timeframe, activeTab, setSymbol, setTimeframe, setActiveTab } = useTradingStore();
    const [pendingOrder, setPendingOrder] = useState<SandboxPendingOrder | null>(null);
    const [forcePlayTrigger, setForcePlayTrigger] = useState(0);

    const handleTestInSandbox = useCallback((order: SandboxPendingOrder) => {
        setPendingOrder(order);
        setActiveTab('sandbox');
    }, []);

    // Real-time market data from Binance via CCXT
    const { candles, currentPrice, loading: chartLoading, wsConnected } = useCCXTData({
        symbol,
        timeframe,
        limit: 100,
        exchange: 'binance',
    });

    // Traditional API data (predictions, risk, etc)
    const tradingData = useTradingData(symbol, timeframe);

    // Keyboard shortcuts: Ctrl+1 = Chat, Ctrl+2 = Overview, Ctrl+3 = Backtest, Ctrl+4 = Sandbox, Ctrl+5 = Strategies
    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if (!e.ctrlKey && !e.metaKey) return;
            switch (e.key) {
                case '1': e.preventDefault(); setActiveTab('chat'); break;
                case '2': e.preventDefault(); setActiveTab('overview'); break;
                case '3': e.preventDefault(); setActiveTab('backtest'); break;
                case '4': e.preventDefault(); setActiveTab('sandbox'); break;
                case '5': e.preventDefault(); setActiveTab('strategies'); break;
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, []);

    const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
        { id: 'chat', label: 'AI Assistant', icon: <Bot size={14} /> },
        { id: 'overview', label: 'Market Overview', icon: <BarChart3 size={14} /> },
        { id: 'backtest', label: 'Backtest', icon: <FlaskConical size={14} /> },
        { id: 'sandbox', label: 'Sandbox', icon: <Wallet size={14} /> },
        { id: 'strategies', label: 'Strategies', icon: <Zap size={14} /> },
    ];

    return (
        <div className={styles.tradingPage}>
            {/* Top Bar */}
            <header className={styles.topBar}>
                <div className={styles.topBarInner}>
                    <a href="/dashboard" className={styles.backLink}>
                        <ArrowLeft size={16} />
                        Dashboard
                    </a>
                    <div className={styles.pageTitle}>
                        <TrendingUp size={18} className={styles.pageTitleIcon} />
                        AI Trading Assistant
                    </div>
                </div>

            </header>

            <main className={styles.main}>
                <GuidedTour activeTab={activeTab} forcePlayTrigger={forcePlayTrigger} />
                {/* Header: Symbol selector + status */}
                <TradingHeader
                    symbol={symbol}
                    timeframe={timeframe}
                    currentPrice={currentPrice}
                    change24h={candles.length > 0 ? ((currentPrice - candles[0].open) / candles[0].open) * 100 : 0}
                    volume24h={candles.reduce((acc, c) => acc + (c.volume || 0), 0)}
                    onSymbolChange={setSymbol}
                    onTimeframeChange={setTimeframe}
                    onRefresh={tradingData.refresh}
                    backendOnline={tradingData.backendOnline}
                    lastUpdated={tradingData.lastUpdated}
                    loading={tradingData.loading}
                />


                {/* Tab Bar Container */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 30 }}>
                    {/* Tab Bar */}
                    <div className={styles.tabBar} style={{ marginBottom: 0 }}>
                        {tabs.map(tab => (
                            <button
                                key={tab.id}
                                className={`${styles.tabBtn} ${activeTab === tab.id ? styles.tabBtnActive : ''}`}
                                onClick={() => setActiveTab(tab.id)}
                            >
                                <span style={{ marginRight: 6, verticalAlign: 'middle', display: 'inline-flex' }}>
                                    {tab.icon}
                                </span>
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Replay Tour Button (only visible on Sandbox/Strategies) */}
                    {(activeTab === 'sandbox' || activeTab === 'strategies') && (
                        <button
                            onClick={() => setForcePlayTrigger(Date.now())}
                            style={{
                                display: 'flex', alignItems: 'center', gap: 6,
                                padding: '8px 16px', borderRadius: 8,
                                background: 'linear-gradient(135deg, rgba(0, 240, 255, 0.05), rgba(139, 92, 246, 0.05))',
                                color: '#00f0ff', border: '1px solid rgba(0, 240, 255, 0.2)',
                                fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer',
                                transition: 'all 0.2s',
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.background = 'linear-gradient(135deg, rgba(0, 240, 255, 0.15), rgba(139, 92, 246, 0.15))';
                                e.currentTarget.style.borderColor = 'rgba(0, 240, 255, 0.4)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.background = 'linear-gradient(135deg, rgba(0, 240, 255, 0.05), rgba(139, 92, 246, 0.05))';
                                e.currentTarget.style.borderColor = 'rgba(0, 240, 255, 0.2)';
                            }}
                        >
                            <HelpCircle size={14} />
                            Replay Tour
                        </button>
                    )}
                </div>

                <div
                    className={styles.layoutMain}
                    style={activeTab !== 'overview' ? { gridTemplateColumns: '1fr' } : undefined}
                >
                    {/* Left Sidebar: Watchlist */}
                    {activeTab === 'overview' && (
                        <WatchlistSidebar currentSymbol={symbol} onSelectSymbol={setSymbol} />
                    )}

                    <div className={styles.layoutContent}>
                        {/* Chat Tab */}
                        {activeTab === 'chat' && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.3 }}
                                className="h-full"
                            >
                                <ChatInterface />
                            </motion.div>
                        )}

                        {/* Overview Tab */}
                        {activeTab === 'overview' && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.3 }}
                            >
                                <div className={styles.gridMain}>
                                    {/* Left column: Chart + Feature Importance */}
                                    <div className={styles.gridLeft}>
                                        <PriceChartImproved
                                            candles={candles as any}
                                            loading={chartLoading}
                                            symbol={symbol}
                                            showVolume={true}
                                            showMA={true}
                                            showRSI={true}
                                        />
                                        <FeatureImportance
                                            features={tradingData.featureImportances}
                                            narrative={tradingData.narrative}
                                            loading={tradingData.loading}
                                        />
                                    </div>

                                    {/* Right column: Prediction + Risk + Alerts */}
                                    <div className={styles.gridRight}>
                                        <PredictionCard
                                            prediction={tradingData.prediction}
                                            confidence={tradingData.confidence}
                                            modelType={tradingData.modelType}
                                            loading={tradingData.loading}
                                            indicators={tradingData.indicators}
                                            reasons={tradingData.reasons}
                                            narrative={tradingData.narrative}
                                        />
                                        <RiskPanel
                                            riskScore={tradingData.riskScore}
                                            riskLevel={tradingData.riskLevel}
                                            positionSizing={tradingData.positionSizing}
                                            stopLoss={tradingData.stopLoss}
                                            drawdown={tradingData.drawdown}
                                            loading={tradingData.loading}
                                        />
                                        <MultiTimeframeHeatmap symbol={symbol} />
                                        <CorrelationPanel symbol={symbol} />
                                        <AlertsPanel
                                            alerts={tradingData.alerts}
                                            onAcknowledge={tradingData.acknowledgeAlert}
                                            loading={tradingData.loading}
                                        />
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Backtest Tab */}
                        {activeTab === 'backtest' && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.3 }}
                            >
                                <BacktestView />
                            </motion.div>
                        )}

                        {/* Sandbox Tab */}
                        {activeTab === 'sandbox' && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.3 }}
                            >
                                <SandboxView
                                    currentSymbol={symbol}
                                    currentPrice={currentPrice}
                                    pendingOrder={pendingOrder}
                                    onClearPendingOrder={() => setPendingOrder(null)}
                                />
                            </motion.div>
                        )}

                        {/* Strategies Tab */}
                        {activeTab === 'strategies' && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.3 }}
                            >
                                <StrategyView
                                    currentSymbol={symbol}
                                    currentPrice={currentPrice}
                                    onTestInSandbox={handleTestInSandbox}
                                />
                            </motion.div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}
