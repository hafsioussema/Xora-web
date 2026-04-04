'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, TrendingUp, BarChart3, FlaskConical, Bot, Wallet, Zap, MessageCircle, RotateCcw, Brain } from 'lucide-react';
import { useTradingData } from '@/hooks/trading/useTradingData';
import { useBackendStreamData } from '@/hooks/trading/useBackendStreamData';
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
import DecisionEngineView from './DecisionEngineView';
import GuidedTour from './GuidedTour';
import { useTradingStore, type Tab } from '@/store/useTradingStore';
import AskInChatButton from './AskInChatButton';
import styles from './trading.module.css';

export default function TradingAssistantPage() {
    const { symbol, timeframe, activeTab, setSymbol, setTimeframe, setActiveTab, setPendingPrompt } = useTradingStore();
    const [pendingOrder, setPendingOrder] = useState<SandboxPendingOrder | null>(null);
    const [forcePlayTrigger, setForcePlayTrigger] = useState(0);

    // Track which heavy tabs have been visited so we mount them once then keep alive
    const [visitedTabs, setVisitedTabs] = useState<Set<Tab>>(new Set());

    useEffect(() => {
        setVisitedTabs(prev => {
            if (prev.has(activeTab)) return prev;
            const next = new Set(prev);
            next.add(activeTab);
            return next;
        });
    }, [activeTab]);

    const handleTestInSandbox = useCallback((order: SandboxPendingOrder) => {
        setPendingOrder(order);
        setActiveTab('sandbox');
    }, [setActiveTab]);

    // Real-time market data from backend WebSocket stream
    const { candles, currentPrice, quoteVolume24h, loading: chartLoading, wsConnected, reconnectAttempts, error: wsError } = useBackendStreamData({
        symbol,
        timeframe,
        limit: 100,
    });

    // Traditional API data (predictions, risk, etc)
    const tradingData = useTradingData(symbol, timeframe);

    // Keyboard shortcuts: Ctrl+1 = Chat, Ctrl+2 = Overview, Ctrl+3 = Decision, Ctrl+4 = Backtest, Ctrl+5 = Sandbox, Ctrl+6 = Strategies
    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if (!e.ctrlKey && !e.metaKey) return;
            switch (e.key) {
                case '1': e.preventDefault(); setActiveTab('chat'); break;
                case '2': e.preventDefault(); setActiveTab('overview'); break;
                case '3': e.preventDefault(); setActiveTab('decision'); break;
                case '4': e.preventDefault(); setActiveTab('backtest'); break;
                case '5': e.preventDefault(); setActiveTab('sandbox'); break;
                case '6': e.preventDefault(); setActiveTab('strategies'); break;
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [setActiveTab]);

    const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
        { id: 'chat', label: 'AI Assistant', icon: <Bot size={14} /> },
        { id: 'overview', label: 'Market Overview', icon: <BarChart3 size={14} /> },
        { id: 'decision', label: 'Decision Engine', icon: <Brain size={14} /> },
        { id: 'backtest', label: 'Backtest', icon: <FlaskConical size={14} /> },
        { id: 'sandbox', label: 'Sandbox', icon: <Wallet size={14} /> },
        { id: 'strategies', label: 'Strategies', icon: <Zap size={14} /> },
    ];

    const globalPromptByTab: Record<Tab, string> = {
        chat: `Summarize the most important trading insights from this chat session for ${symbol} on ${timeframe}.`,
        overview: `Educational question (not a buy/sell signal): Provide a clear market overview for ${symbol} on ${timeframe} using price (${currentPrice.toFixed(6)}), prediction (${tradingData.prediction || 'unknown'}), confidence (${(tradingData.confidence * 100).toFixed(1)}%), and risk (${tradingData.riskLevel}, score ${tradingData.riskScore.toFixed(1)}). Structure your answer with sections: 1) Market context, 2) Prediction interpretation, 3) Risk interpretation, 4) Combined scenario (bull/base/bear), 5) What to watch next, 6) Practical checklist before any live trade.`,
        decision: `Explain the current decision setup for ${symbol} on ${timeframe}: action, confidence, why now, why size, why risk, and what would invalidate this setup.`,
        backtest: `Help me interpret backtest results for ${symbol} on ${timeframe}: what to trust, what to improve, and what to validate before going live.`,
        sandbox: `Review my sandbox trading setup for ${symbol} on ${timeframe} at current price ${currentPrice.toFixed(6)} and suggest safer execution checks before placing orders.`,
        strategies: `Compare strategy options for ${symbol} on ${timeframe} and suggest when each strategy should be used or avoided.`,
    };

    const handleGlobalAskAI = () => {
        const prompt = globalPromptByTab[activeTab] || globalPromptByTab.overview;
        setPendingPrompt({
            prompt,
            mode: activeTab === 'chat' ? 'continue' : 'dedicated',
        });
        setActiveTab('chat');
    };

    const alertCount = Array.isArray(tradingData.alerts) ? tradingData.alerts.length : 0;

    return (
        <div className={styles.tradingPage}>
            {/* Top Bar */}
            <header className={styles.topBar}>
                <div className={styles.topBarInner}>
                    <div className={styles.topBarLeft}>
                        <Link href="/dashboard" className={styles.backLink}>
                            <ArrowLeft size={16} />
                            Dashboard
                        </Link>
                        <div className={styles.titleBlock}>
                            <div className={styles.pageTitle}>
                                <TrendingUp size={18} className={styles.pageTitleIcon} />
                                AI Trading Assistant
                            </div>
                            <p className={styles.pageSubtitle}>Market intelligence and execution workspace</p>
                        </div>
                    </div>
                    <button id="tour-global-ask" type="button" className={styles.topBarAction} onClick={handleGlobalAskAI}>
                        <MessageCircle size={14} />
                        <span>Ask AI</span>
                    </button>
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
                    volume24h={quoteVolume24h}
                    onSymbolChange={setSymbol}
                    onTimeframeChange={setTimeframe}
                    onRefresh={tradingData.refresh}
                    backendOnline={tradingData.backendOnline}
                    lastUpdated={tradingData.lastUpdated}
                    loading={tradingData.loading}
                />


                {/* Tab Bar Container */}
                <div id="tour-tab-bar" className={styles.tabBarHeader}>
                    {/* Tab Bar */}
                    <div className={styles.tabBarShell}>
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
                    </div>

                    <button
                        id="tour-replay-button"
                        type="button"
                        className={styles.replayTourBtn}
                        onClick={() => setForcePlayTrigger(Date.now())}
                        aria-label={`Replay ${activeTab} tour`}
                        title={`Replay ${activeTab} tour`}
                    >
                        <span className={styles.replayTourBtnIcon}><RotateCcw size={12} /></span>
                        <span className={styles.replayTourBtnLabel}>Replay Tour</span>
                    </button>
                </div>

                <div
                    className={styles.layoutMain}
                    style={activeTab !== 'overview' ? { gridTemplateColumns: '1fr' } : undefined}
                >
                    {/* Left Sidebar: Watchlist */}
                    {activeTab === 'overview' && (
                        <div id="tour-overview-watchlist" className={`${styles.widgetWithAsk} ${styles.widgetWithAskSidebar}`}>
                            <div className={styles.widgetAskCorner}>
                                <AskInChatButton
                                    label="Ask AI about watchlist"
                                    prompt={`Help me prioritize my watchlist for ${symbol}. Explain how to choose candidates by trend, volatility, and risk for timeframe ${timeframe}.`}
                                />
                            </div>
                            <WatchlistSidebar currentSymbol={symbol} onSelectSymbol={setSymbol} />
                        </div>
                    )}

                    <div className={styles.layoutContent}>
                        {/* Chat Tab – always mounted, toggle visibility to
                            avoid full remount + boot cycle on every tab switch */}
                        <div id="tour-chat-main" style={{ display: activeTab === 'chat' ? 'block' : 'none' }} className="h-full">
                            <ChatInterface />
                        </div>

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
                                        <div id="tour-overview-chart" className={`${styles.widgetWithAsk} ${styles.widgetWithAskChart}`}>
                                            <div className={styles.widgetAskCorner}>
                                                <AskInChatButton
                                                    label="Ask AI about chart"
                                                    prompt={`Explain the chart context for ${symbol} on ${timeframe}. Current price is ${currentPrice.toFixed(6)} and 24h change is ${(candles.length > 0 ? ((currentPrice - candles[0].open) / candles[0].open) * 100 : 0).toFixed(2)}%. What should a beginner notice first?`}
                                                />
                                            </div>
                                            <PriceChartImproved
                                                candles={candles}
                                                loading={chartLoading}
                                                symbol={symbol}
                                                showVolume={true}
                                                showMA={true}
                                                showRSI={true}
                                            />
                                        </div>
                                        <div className={`${styles.widgetWithAsk} ${styles.widgetWithAskCard}`}>
                                            <div className={styles.widgetAskCorner}>
                                                <AskInChatButton
                                                    label="Ask AI about feature importance"
                                                    prompt={`Explain feature importance for ${symbol} on ${timeframe} in beginner-friendly terms. Which factors matter most right now and why?`}
                                                />
                                            </div>
                                            <FeatureImportance
                                                features={tradingData.featureImportances}
                                                narrative={tradingData.narrative}
                                                computedAt={tradingData.explanationGeneratedAt}
                                                loading={tradingData.loading}
                                            />
                                        </div>
                                    </div>

                                    {/* Right column: Prediction + Risk + Alerts */}
                                    <div className={styles.gridRight}>
                                        <div id="tour-overview-prediction" className={`${styles.widgetWithAsk} ${styles.widgetWithAskCard}`}>
                                            <div className={styles.widgetAskCorner}>
                                                <AskInChatButton
                                                    label="Ask AI about prediction"
                                                    prompt={`Explain this prediction for ${symbol} on ${timeframe}: prediction=${tradingData.prediction || 'unknown'}, confidence=${(tradingData.confidence * 100).toFixed(1)}%. What could invalidate it?`}
                                                />
                                            </div>
                                            <PredictionCard
                                                prediction={tradingData.prediction}
                                                confidence={tradingData.confidence}
                                                modelType={tradingData.modelType}
                                                loading={tradingData.loading}
                                                reasons={tradingData.reasons}
                                                narrative={tradingData.narrative}
                                                computedAt={tradingData.predictionGeneratedAt}
                                            />
                                        </div>
                                        <div className={`${styles.widgetWithAsk} ${styles.widgetWithAskCard}`}>
                                            <div className={styles.widgetAskCorner}>
                                                <AskInChatButton
                                                    label="Ask AI about risk"
                                                    prompt={`Explain risk for ${symbol} on ${timeframe}. Current risk level is ${tradingData.riskLevel} with score ${tradingData.riskScore.toFixed(1)}. Give practical ways to reduce risk.`}
                                                />
                                            </div>
                                            <RiskPanel
                                                riskScore={tradingData.riskScore}
                                                riskLevel={tradingData.riskLevel}
                                                positionSizing={tradingData.positionSizing}
                                                stopLoss={tradingData.stopLoss}
                                                drawdown={tradingData.drawdown}
                                                computedAt={tradingData.riskGeneratedAt}
                                                loading={tradingData.loading}
                                            />
                                        </div>
                                        <div className={`${styles.widgetWithAsk} ${styles.widgetWithAskCompact}`}>
                                            <div className={styles.widgetAskCorner}>
                                                <AskInChatButton
                                                    label="Ask AI about heatmap"
                                                    prompt={`Interpret the multi-timeframe heatmap for ${symbol}. What does alignment or conflict across timeframes imply for a ${timeframe} trader?`}
                                                />
                                            </div>
                                            <MultiTimeframeHeatmap symbol={symbol} />
                                        </div>
                                        <div className={`${styles.widgetWithAsk} ${styles.widgetWithAskCompact}`}>
                                            <div className={styles.widgetAskCorner}>
                                                <AskInChatButton
                                                    label="Ask AI about correlation"
                                                    prompt={`Explain correlation context for ${symbol}. How should I use correlation signals to avoid overexposure and improve diversification?`}
                                                />
                                            </div>
                                            <CorrelationPanel symbol={symbol} />
                                        </div>
                                        <div id="tour-overview-alerts" className={`${styles.widgetWithAsk} ${styles.widgetWithAskCompact} ${styles.widgetWithAskAlerts}`}>
                                            <div className={styles.widgetAskCorner}>
                                                <AskInChatButton
                                                    label="Ask AI about alerts"
                                                    prompt={`Review my ${alertCount} active alerts for ${symbol} and suggest a simple action priority plan for timeframe ${timeframe}.`}
                                                />
                                            </div>
                                            <AlertsPanel
                                                alerts={tradingData.alerts}
                                                onAcknowledge={tradingData.acknowledgeAlert}
                                                loading={tradingData.loading}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Decision Engine Tab — keep alive after first visit */}
                        {visitedTabs.has('decision') && (
                            <div style={{ display: activeTab === 'decision' ? 'block' : 'none' }}>
                                <DecisionEngineView
                                    symbol={symbol}
                                    timeframe={timeframe}
                                    currentPrice={currentPrice}
                                />
                            </div>
                        )}

                        {/* Backtest Tab — keep alive after first visit */}
                        {visitedTabs.has('backtest') && (
                            <div id="tour-backtest-main" style={{ display: activeTab === 'backtest' ? 'block' : 'none' }}>
                                <BacktestView />
                            </div>
                        )}

                        {/* Sandbox Tab — keep alive after first visit */}
                        {visitedTabs.has('sandbox') && (
                            <div style={{ display: activeTab === 'sandbox' ? 'block' : 'none' }}>
                                <SandboxView
                                    currentSymbol={symbol}
                                    currentPrice={currentPrice}
                                    pendingOrder={pendingOrder}
                                    onClearPendingOrder={() => setPendingOrder(null)}
                                />
                            </div>
                        )}

                        {/* Strategies Tab — keep alive after first visit */}
                        {visitedTabs.has('strategies') && (
                            <div style={{ display: activeTab === 'strategies' ? 'block' : 'none' }}>
                                <StrategyView
                                    currentSymbol={symbol}
                                    currentTimeframe={timeframe}
                                    currentPrice={currentPrice}
                                    onTestInSandbox={handleTestInSandbox}
                                />
                            </div>
                        )}
                    </div>
                </div>
            </main>

            <button
                type="button"
                id="tour-global-ask"
                className={styles.globalAskFab}
                onClick={handleGlobalAskAI}
                title="Ask AI"
                aria-label="Ask AI"
            >
                <MessageCircle size={16} />
                Ask AI
            </button>
        </div>
    );
}
