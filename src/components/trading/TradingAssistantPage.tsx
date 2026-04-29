'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, TrendingUp, MessageCircle, RefreshCw, Wrench, LifeBuoy } from 'lucide-react';
import { useTradingData } from '@/hooks/trading/useTradingData';
import { useBackendStreamData } from '@/hooks/trading/useBackendStreamData';
import PriceChartImproved from './PriceChartImproved';
import PredictionCard from './PredictionCard';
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
import SocialTradingPage from '../social/SocialTradingPage';
import DecisionHistoryLog from './DecisionHistoryLog';
import LivePerformanceDashboard from './LivePerformanceDashboard';
import DashboardHub from './DashboardHub';
import TraderProfileBanner from './TraderProfileBanner';
import OrderBookWidget from './OrderBookWidget';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { useTradingStore, type Tab } from '@/store/useTradingStore';
import AskInChatButton from './AskInChatButton';
import { TradingLogger } from '@/lib/tradingLogger';
import styles from './trading.module.css';

export default function TradingAssistantPage() {
    const { symbol, timeframe, activeTab, learningMode, setSymbol, setTimeframe, setActiveTab, setLearningMode, setPendingPrompt } = useTradingStore();
    const [pendingOrder, setPendingOrder] = useState<SandboxPendingOrder | null>(null);

    // Track which heavy tabs have been visited so we mount them once then keep alive
    const [visitedTabs, setVisitedTabs] = useState<Set<Tab>>(new Set(['hub']));

    useEffect(() => {
        setVisitedTabs(prev => {
            if (prev.has(activeTab)) return prev;
            const next = new Set(prev);
            next.add(activeTab);
            return next;
        });
    }, [activeTab]);

    useEffect(() => {
        TradingLogger.logEvent('tab_view', {
            tab: activeTab,
            symbol,
            timeframe,
            learningMode,
            visitedCount: visitedTabs.size,
        });
    }, [activeTab, symbol, timeframe, learningMode, visitedTabs.size]);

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

    // Keyboard shortcuts: Ctrl+0 = Hub, Ctrl+1 = Chat, Ctrl+2 = Overview, Ctrl+3 = Decision, Ctrl+4 = History, Ctrl+5 = Backtest, Ctrl+6 = Sandbox, Ctrl+7 = Strategies
    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if (!e.ctrlKey && !e.metaKey) return;
            switch (e.key) {
                case '0': e.preventDefault(); setActiveTab('hub'); break;
                case '1': e.preventDefault(); setActiveTab('chat'); break;
                case '2': e.preventDefault(); setActiveTab('overview'); break;
                case '3': e.preventDefault(); setActiveTab('decision'); break;
                case '4': e.preventDefault(); setActiveTab('history'); break;
                case '5': e.preventDefault(); setActiveTab('backtest'); break;
                case '6': e.preventDefault(); setActiveTab('sandbox'); break;
                case '7': e.preventDefault(); setActiveTab('strategies'); break;
                case '8': e.preventDefault(); setActiveTab('social'); break;
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [setActiveTab]);

    const globalPromptByTab: Record<Tab, string> = {
        hub: `Summarize trading hub for ${symbol} on ${timeframe}. Give me a quick prioritized checklist of what to check first based on current signals.`,
        chat: `Summarize the most important trading insights from this chat session for ${symbol} on ${timeframe}.`,
        overview: `Educational question (not a buy/sell signal): Provide a clear market overview for ${symbol} on ${timeframe} using price (${currentPrice.toFixed(6)}), prediction (${tradingData.prediction || 'unknown'}), confidence (${(tradingData.confidence * 100).toFixed(1)}%), and risk (${tradingData.riskLevel}, score ${tradingData.riskScore.toFixed(1)}). Structure your answer with sections: 1) Market context, 2) Prediction interpretation, 3) Risk interpretation, 4) Combined scenario (bull/base/bear), 5) What to watch next, 6) Practical checklist before any live trade.`,
        decision: `Explain the current trade decision setup for ${symbol} on ${timeframe}: action, confidence, why now, why size, why risk, and what would invalidate this setup.`,
        history: `Review my decision history for ${symbol} on ${timeframe}. Summarize signal quality, what I executed vs skipped, and where AI was right or wrong.`,
        backtest: `Help me interpret backtest results for ${symbol} on ${timeframe}: what to trust, what to improve, and what to validate before going live.`,
        sandbox: `Review my sandbox trading setup for ${symbol} on ${timeframe} at current price ${currentPrice.toFixed(6)} and suggest safer execution checks before placing orders.`,
        strategies: `Compare strategy options for ${symbol} on ${timeframe} and suggest when each strategy should be used or avoided.`,
        social: `Summarize the top social trading signals for ${symbol} and tell me what the best traders are doing right now.`,
    };

    const handleGlobalAskAI = () => {
        TradingLogger.logEvent('global_ask_ai_clicked', { tab: activeTab, symbol, timeframe });
        const prompt = globalPromptByTab[activeTab] || globalPromptByTab.overview;
        setPendingPrompt({
            prompt,
            mode: activeTab === 'chat' ? 'continue' : 'dedicated',
        });
        setActiveTab('chat');
    };

    const alertCount = Array.isArray(tradingData.alerts) ? tradingData.alerts.length : 0;
    const priceChange24h = candles.length > 0 ? ((currentPrice - candles[0].open) / candles[0].open) * 100 : 0;
    const overviewUpdatedLabel = (() => {
        if (!tradingData.lastUpdated) return 'just now';
        const dt = typeof tradingData.lastUpdated === 'string' ? new Date(tradingData.lastUpdated) : tradingData.lastUpdated;
        if (Number.isNaN(dt.getTime())) return 'just now';
        const diffSec = Math.floor((Date.now() - dt.getTime()) / 1000);
        if (diffSec < 60) return 'just now';
        if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
        return `${Math.floor(diffSec / 3600)}h ago`;
    })();
    const marketTimestamp = (() => {
        const latest = candles[candles.length - 1];
        const raw = latest?.timestamp;
        if (!raw) return null;
        const parsed = new Date(raw);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    })();
    const analyticsTimestamp = tradingData.lastUpdated && !Number.isNaN(tradingData.lastUpdated.getTime())
        ? tradingData.lastUpdated
        : null;
    const marketAgeSec = marketTimestamp ? Math.floor((Date.now() - marketTimestamp.getTime()) / 1000) : null;
    const analyticsAgeSec = analyticsTimestamp ? Math.floor((Date.now() - analyticsTimestamp.getTime()) / 1000) : null;
    const marketStale = marketAgeSec === null ? true : marketAgeSec > 180;
    const analyticsStale = analyticsAgeSec === null ? true : analyticsAgeSec > 300;
    const degradation = tradingData.degradation;
    const timeoutLike = Boolean(
        wsError ||
        (degradation?.code && String(degradation.code).toLowerCase().includes('timeout')) ||
        (degradation?.message && String(degradation.message).toLowerCase().includes('timeout'))
    );
    const partialResults = Boolean(degradation || wsError);
    const trustSeverity: 'ok' | 'warning' | 'error' = (() => {
        // HIDE FOR NOW per user request
        // if (degradation?.severity === 'fatal') return 'error';
        // if (wsError || marketStale || analyticsStale || partialResults) return 'warning';
        return 'ok';
    })();
    const trustTitle = (() => {
        if (trustSeverity === 'ok') return 'All systems nominal';
        if (degradation?.severity === 'fatal') return 'Operational issue detected';
        return 'Degraded / partial operating mode';
    })();
    const trustMessage = (() => {
        if (degradation?.message) return degradation.message;
        if (wsError) return `Live stream issue: ${wsError}`;
        if (marketStale || analyticsStale) return 'Some data panels may be stale.';
        return 'Temporary backend fallback in effect.';
    })();
    const freshnessLabel = (ageSec: number | null) => {
        if (ageSec === null) return 'unknown';
        if (ageSec < 60) return `${ageSec}s ago`;
        if (ageSec < 3600) return `${Math.floor(ageSec / 60)}m ago`;
        return `${Math.floor(ageSec / 3600)}h ago`;
    };

    const modeActionLabel = learningMode === 'beginner'
        ? 'Switch to Pro Mode'
        : 'Switch to Beginner Mode';
    const modeAction = () => setLearningMode(learningMode === 'beginner' ? 'pro' : 'beginner');

    return (
        <div className={styles.tradingPage}>
            {/* Top Bar */}
            <header className={styles.topBar}>
                <div className={styles.topBarInner}>
                    <div className={styles.topBarLeft}>
                        {activeTab === 'hub' ? (
                            <Link href="/dashboard" className={styles.backLink}>
                                <ArrowLeft size={16} />
                                Main Dashboard
                            </Link>
                        ) : (
                            <button 
                                type="button"
                                className={styles.backLink}
                                onClick={() => setActiveTab('hub')}
                                style={{ background: 'inherit', border: 'inherit', cursor: 'pointer', padding: 'inherit', fontFamily: 'inherit' }}
                            >
                                <ArrowLeft size={16} />
                                Trading Hub
                            </button>
                        )}
                    </div>
                    <div className={styles.titleBlock}>
                        <div className={styles.pageTitle}>
                            <TrendingUp size={18} className={styles.pageTitleIcon} />
                            AI Trading Assistant
                        </div>
                    </div>
                    <div className={styles.learningModeSwitch} role="group" aria-label="Learning mode">
                        <button
                            type="button"
                            className={`${styles.learningModeBtn} ${learningMode === 'beginner' ? styles.learningModeBtnActive : ''}`}
                            onClick={() => setLearningMode('beginner')}
                        >
                            Beginner
                        </button>
                        <button
                            type="button"
                            className={`${styles.learningModeBtn} ${learningMode === 'pro' ? styles.learningModeBtnActive : ''}`}
                            onClick={() => setLearningMode('pro')}
                        >
                            Pro
                        </button>
                    </div>
                </div>

            </header>

            <main className={styles.main}>
                <TraderProfileBanner />
                <div
                    className={styles.layoutMain}
                    style={{ gridTemplateColumns: '1fr' }}
                >
                    {/* Left Sidebar: Watchlist and Order Book (only for overview) */}
                    {activeTab === 'overview' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: '300px' }}>
                            <div className={`${styles.widgetWithAsk} ${styles.widgetWithAskSidebar}`} style={{ flex: 'none', height: 'auto', minHeight: '400px' }}>
                                <div className={styles.widgetAskCorner}>
                                    <AskInChatButton
                                        label="Ask AI about watchlist"
                                        prompt={`Help me prioritize my watchlist for ${symbol}. Explain how to choose candidates by trend, volatility, and risk for timeframe ${timeframe}.`}
                                    />
                                </div>
                                <ErrorBoundary fallback={<div>Failed to load Watchlist.</div>}>
                                    <WatchlistSidebar currentSymbol={symbol} onSelectSymbol={setSymbol} />
                                </ErrorBoundary>
                            </div>
                            
                            <div style={{ flex: 1, minHeight: '400px' }}>
                                <ErrorBoundary fallback={<div>Failed to load Order Book.</div>}>
                                    <OrderBookWidget symbol={symbol} currentPrice={currentPrice} />
                                </ErrorBoundary>
                            </div>
                        </div>
                    )}

                    <div className={styles.layoutContent}>
                        {/* Hub Tab – Dashboard Overview */}
                        {visitedTabs.has('hub') && (
                            <div style={{ display: activeTab === 'hub' ? 'block' : 'none' }}>
                                <ErrorBoundary fallback={<div>Failed to load Dashboard Hub.</div>}>
                                    <DashboardHub
                                        symbol={symbol}
                                        timeframe={timeframe}
                                        currentPrice={currentPrice}
                                        prediction={tradingData.prediction}
                                        confidence={tradingData.confidence}
                                        riskLevel={tradingData.riskLevel}
                                        riskScore={tradingData.riskScore}
                                        change24h={candles.length > 0 ? ((currentPrice - candles[0].open) / candles[0].open) * 100 : 0}
                                        volume24h={quoteVolume24h}
                                        lastUpdated={tradingData.lastUpdated as any}
                                        alerts={tradingData.alerts || []}
                                        decisionHistory={[]}
                                        backtestStats={{
                                            winRate: tradingData.historicalWinRate || 0,
                                            totalTrades: 0,
                                            profitFactor: 0,
                                        }}
                                    />
                                </ErrorBoundary>
                            </div>
                        )}

                        {/* Chat Tab – always mounted, toggle visibility to avoid full remount on tab switch */}
                        <div style={{ display: activeTab === 'chat' ? 'block' : 'none' }} className="h-full">
                            <ErrorBoundary fallback={<div>Chat Interface Error.</div>}>
                                <ChatInterface />
                            </ErrorBoundary>
                        </div>

                        {/* Overview Tab */}
                        {activeTab === 'overview' && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.3 }}
                            >
                                <div className={styles.overviewCommandBar}>
                                    <div className={styles.overviewPulseGrid}>
                                        <div className={styles.overviewPulseItem}>
                                            <span className={styles.overviewPulseLabel}>Price</span>
                                            <span className={styles.overviewPulseValue}>${currentPrice.toFixed(6)}</span>
                                        </div>
                                        <div className={styles.overviewPulseItem}>
                                            <span className={styles.overviewPulseLabel}>24h Move</span>
                                            <span className={`${styles.overviewPulseValue} ${priceChange24h >= 0 ? styles.overviewPulseUp : styles.overviewPulseDown}`}>
                                                {priceChange24h >= 0 ? '+' : ''}{priceChange24h.toFixed(2)}%
                                            </span>
                                        </div>
                                        <div className={styles.overviewPulseItem}>
                                            <span className={styles.overviewPulseLabel}>AI Bias</span>
                                            <span className={styles.overviewPulseValue}>{tradingData.prediction}</span>
                                        </div>
                                        <div className={styles.overviewPulseItem}>
                                            <span className={styles.overviewPulseLabel}>Confidence</span>
                                            <span className={styles.overviewPulseValue}>{(tradingData.confidence * 100).toFixed(1)}%</span>
                                        </div>
                                        <div className={styles.overviewPulseItem}>
                                            <span className={styles.overviewPulseLabel}>Risk</span>
                                            <span className={styles.overviewPulseValue}>{tradingData.riskLevel}</span>
                                        </div>
                                        <div className={styles.overviewPulseItem}>
                                            <span className={styles.overviewPulseLabel}>Updated</span>
                                            <span className={styles.overviewPulseValue}>{overviewUpdatedLabel}</span>
                                        </div>
                                    </div>

                                    <div className={styles.overviewActionRail}>
                                        <button type="button" className={styles.overviewActionBtnPrimary} onClick={() => setActiveTab('decision')}>
                                            Open Trade Decision
                                        </button>
                                        <button type="button" className={styles.overviewActionBtn} onClick={() => setActiveTab('history')}>
                                            Review History
                                        </button>
                                        <button type="button" className={styles.overviewActionBtn} onClick={() => setActiveTab('backtest')}>
                                            Run Backtest View
                                        </button>
                                    </div>
                                </div>

                                <div className={styles.overviewTopGrid}>
                                    <div className={styles.overviewChartCol}>
                                        <div className={`${styles.widgetWithAsk} ${styles.widgetWithAskChart}`}>
                                            <div className={styles.widgetAskCorner}>
                                                <AskInChatButton
                                                    label="Ask AI about chart"
                                                    prompt={`Explain the chart context for ${symbol} on ${timeframe}. Current price is ${currentPrice.toFixed(6)} and 24h change is ${priceChange24h.toFixed(2)}%. What should a beginner notice first?`}
                                                />
                                            </div>
                                            <ErrorBoundary fallback={<div>Failed to load Price Chart.</div>}>
                                                <PriceChartImproved
                                                    candles={candles}
                                                    loading={chartLoading}
                                                    symbol={symbol}
                                                    timeframe={timeframe}
                                                    showVolume={true}
                                                    showMA={true}
                                                    showRSI={true}
                                                />
                                            </ErrorBoundary>
                                        </div>
                                    </div>

                                    <div className={styles.overviewIntelCol}>
                                        <div className={`${styles.widgetWithAsk} ${styles.widgetWithAskCard}`}>
                                            <div className={styles.widgetAskCorner}>
                                                <AskInChatButton
                                                    label="Ask AI about prediction"
                                                    prompt={`Explain this prediction for ${symbol} on ${timeframe}: prediction=${tradingData.prediction || 'unknown'}, confidence=${(tradingData.confidence * 100).toFixed(1)}%. What could invalidate it?`}
                                                />
                                            </div>
                                            <ErrorBoundary fallback={<div>Failed to load Prediction Card.</div>}>
                                                <PredictionCard
                                                    prediction={tradingData.prediction}
                                                    confidence={tradingData.confidence}
                                                    historicalWinRate={tradingData.historicalWinRate}
                                                    indicators={tradingData.indicators}
                                                    timeframe={timeframe}
                                                    modelType={tradingData.modelType}
                                                    loading={tradingData.loading}
                                                    reasons={tradingData.reasons}
                                                    narrative={tradingData.narrative}
                                                    computedAt={tradingData.predictionGeneratedAt}
                                                />
                                            </ErrorBoundary>
                                        </div>
                                    </div>
                                </div>

                                <div className={styles.overviewBottomGrid}>
                                    <div className={`${styles.overviewBottomCard} ${styles.widgetWithAsk} ${styles.widgetWithAskCard}`}>
                                        <div className={styles.widgetAskCorner}>
                                            <AskInChatButton
                                                label="Ask AI about feature importance"
                                                prompt={`Explain feature importance for ${symbol} on ${timeframe} in beginner-friendly terms. Which factors matter most right now and why?`}
                                            />
                                        </div>
                                        <ErrorBoundary fallback={<div>Failed to load Feature Importance.</div>}>
                                            <FeatureImportance
                                                features={tradingData.featureImportances as any}
                                                narrative={tradingData.narrative}
                                                computedAt={tradingData.explanationGeneratedAt}
                                                loading={tradingData.loading}
                                            />
                                        </ErrorBoundary>
                                    </div>

                                    <div className={`${styles.overviewBottomCard} ${styles.widgetWithAsk} ${styles.widgetWithAskCompact}`}>
                                        <div className={styles.widgetAskCorner}>
                                            <AskInChatButton
                                                label="Ask AI about heatmap"
                                                prompt={`Interpret the multi-timeframe heatmap for ${symbol}. What does alignment or conflict across timeframes imply for a ${timeframe} trader?`}
                                            />
                                        </div>
                                        <MultiTimeframeHeatmap symbol={symbol} />
                                    </div>

                                    <div className={`${styles.overviewBottomCard} ${styles.widgetWithAsk} ${styles.widgetWithAskCompact}`}>
                                        <div className={styles.widgetAskCorner}>
                                            <AskInChatButton
                                                label="Ask AI about correlation"
                                                prompt={`Explain correlation context for ${symbol}. How should I use correlation signals to avoid overexposure and improve diversification?`}
                                            />
                                        </div>
                                        <CorrelationPanel symbol={symbol} />
                                    </div>

                                    <div className={`${styles.overviewBottomCard} ${styles.widgetWithAsk} ${styles.widgetWithAskCompact} ${styles.widgetWithAskAlerts}`}>
                                        <div className={styles.widgetAskCorner}>
                                            <AskInChatButton
                                                label="Ask AI about alerts"
                                                prompt={`Review my ${alertCount} active alerts for ${symbol} and suggest a simple action priority plan for timeframe ${timeframe}.`}
                                            />
                                        </div>
                                        <ErrorBoundary fallback={<div>Failed to load Alerts Panel.</div>}>
                                            <AlertsPanel
                                                alerts={tradingData.alerts as any}
                                                onAcknowledge={tradingData.acknowledgeAlert}
                                                loading={tradingData.loading}
                                            />
                                        </ErrorBoundary>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Trade Decision Tab — keep alive after first visit */}
                        {visitedTabs.has('decision') && (
                            <div style={{ display: activeTab === 'decision' ? 'block' : 'none' }}>
                                <ErrorBoundary fallback={<div>Failed to load Decision Engine.</div>}>
                                    <DecisionEngineView
                                        symbol={symbol}
                                        timeframe={timeframe}
                                        currentPrice={currentPrice}
                                        learningMode={learningMode}
                                    />
                                </ErrorBoundary>
                            </div>
                        )}

                        {/* History Tab — keep alive after first visit */}
                        {visitedTabs.has('history') && (
                            <div style={{ display: activeTab === 'history' ? 'block' : 'none' }}>
                                <ErrorBoundary fallback={<div>Failed to load Performance History.</div>}>
                                    <div style={{ display: 'grid', gap: 16 }}>
                                        <LivePerformanceDashboard symbol={symbol} timeframe={timeframe} />
                                        <DecisionHistoryLog symbol={symbol} timeframe={timeframe} />
                                    </div>
                                </ErrorBoundary>
                            </div>
                        )}

                        {/* Backtest Tab — keep alive after first visit */}
                        {visitedTabs.has('backtest') && (
                            <div style={{ display: activeTab === 'backtest' ? 'block' : 'none' }}>
                                <ErrorBoundary fallback={<div>Failed to load Backtest View.</div>}>
                                    <BacktestView />
                                </ErrorBoundary>
                            </div>
                        )}

                        {/* Sandbox Tab — keep alive after first visit */}
                        {visitedTabs.has('sandbox') && (
                            <div style={{ display: activeTab === 'sandbox' ? 'block' : 'none' }}>
                                <ErrorBoundary fallback={<div>Failed to load Sandbox View.</div>}>
                                    <SandboxView
                                        currentSymbol={symbol}
                                        currentPrice={currentPrice}
                                        pendingOrder={pendingOrder}
                                        onClearPendingOrder={() => setPendingOrder(null)}
                                    />
                                </ErrorBoundary>
                            </div>
                        )}

                        {/* Strategies Tab — keep alive after first visit */}
                        {visitedTabs.has('strategies') && (
                            <div style={{ display: activeTab === 'strategies' ? 'block' : 'none' }}>
                                <ErrorBoundary fallback={<div>Failed to load Strategy View.</div>}>
                                    <StrategyView
                                        currentSymbol={symbol}
                                        currentTimeframe={timeframe}
                                        currentPrice={currentPrice}
                                        onTestInSandbox={handleTestInSandbox}
                                    />
                                </ErrorBoundary>
                            </div>
                        )}

                        {/* Social Trading Tab — keep alive after first visit */}
                        {visitedTabs.has('social') && (
                            <div style={{ display: activeTab === 'social' ? 'block' : 'none' }}>
                                <ErrorBoundary fallback={<div>Failed to load Social Trading View.</div>}>
                                    <SocialTradingPage />
                                </ErrorBoundary>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            <button
                type="button"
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
