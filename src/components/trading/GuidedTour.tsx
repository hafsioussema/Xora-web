'use client';

import React, { useState, useEffect } from 'react';
import { Joyride, STATUS, type EventData, type Step } from 'react-joyride';
import { Lightbulb } from 'lucide-react';
import { useTradingStore } from '@/store/useTradingStore';

interface GuidedTourProps {
    activeTab: string;
    forcePlayTrigger?: number;
}

const TipBox = ({ children }: { children: React.ReactNode }) => (
    <div style={{
        marginTop: 14,
        padding: '12px 14px',
        background: 'linear-gradient(135deg, rgba(0, 240, 255, 0.12), rgba(14, 165, 233, 0.07))',
        borderRadius: '10px',
        border: '1px solid rgba(0, 240, 255, 0.35)',
        fontSize: '0.85rem',
        display: 'flex', gap: 10, alignItems: 'flex-start'
    }}>
        <Lightbulb size={18} style={{ color: '#67e8f9', flexShrink: 0, marginTop: 1 }} />
        <div style={{ color: '#ecfeff', lineHeight: 1.5 }}>
            {children}
        </div>
    </div>
);

const CHAT_STEPS: Step[] = [
    {
        target: '#tour-chat-main',
        title: 'AI Assistant Chat 💬',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    Ask questions about price action, risk, and strategy execution. This chat keeps context so follow-up questions become more useful.
                </p>
                <TipBox>
                    <strong>Beginner Advice:</strong> Ask one clear question at a time, then refine. Example: "Explain current trend" → "What invalidates this trend?"
                </TipBox>
            </div>
        ),
        skipBeacon: true,
        placement: 'top',
    },
    {
        target: '#tour-tab-bar',
        title: 'Switch Workflows 🔀',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    Use tabs to move between analysis, backtesting, sandbox execution, and strategy automation.
                </p>
            </div>
        ),
        placement: 'bottom',
    },
    {
        target: '#tour-replay-button',
        title: 'Replay Anytime ♻️',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    Click Replay Tour to restart guidance for your current tab whenever you need a refresher.
                </p>
            </div>
        ),
        placement: 'left',
    },
    {
        target: '#tour-global-ask',
        title: 'Ask AI Anywhere 💡',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    Click this button from any tab to instantly ask the AI to explain what you're looking at. The AI will know which tab you are on!
                </p>
            </div>
        ),
        placement: 'top',
    },
];

const OVERVIEW_STEPS: Step[] = [
    {
        target: '#tour-overview-chart',
        title: 'Live Price Context 📈',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    The chart gives the market structure for your selected symbol and timeframe.
                </p>
            </div>
        ),
        skipBeacon: true,
        placement: 'bottom',
    },
    {
        target: '#tour-overview-prediction',
        title: 'Model Signal 🤖',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    Read the prediction and confidence together. Confidence is context, not certainty.
                </p>
            </div>
        ),
        placement: 'left',
    },
    {
        target: '#tour-overview-alerts',
        title: 'Risk Alerts 🚨',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    Alerts help prioritize what needs attention first when volatility increases.
                </p>
            </div>
        ),
        placement: 'left',
    },
    {
        target: '#tour-overview-watchlist',
        title: 'Watchlist Focus 🎯',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    Keep a small watchlist of high-quality setups instead of tracking too many assets.
                </p>
            </div>
        ),
        placement: 'right',
    },
];

const BACKTEST_STEPS: Step[] = [
    {
        target: '#tour-backtest-main',
        title: 'Backtest Workspace 🧪',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    Validate a strategy on historical data before using it in Sandbox or live execution.
                </p>
                <TipBox>
                    <strong>Beginner Advice:</strong> Compare multiple runs with different market regimes and avoid trusting one single result.
                </TipBox>
            </div>
        ),
        skipBeacon: true,
        placement: 'top',
    },
    {
        target: '#tour-replay-button',
        title: 'Need a Refresher?',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    Replay the backtest tour at any time from this button.
                </p>
            </div>
        ),
        placement: 'left',
    },
];

const SANDBOX_STEPS: Step[] = [
    {
        target: '#tour-sandbox-account',
        title: 'Welcome to the Sandbox! 🎮',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>Here you can practice trading with <strong>$10,000 of virtual money</strong>. It is completely risk-free.</p>
                <TipBox>
                    <strong>Beginner Advice:</strong> Treat this like a safe training ground. Buy a few tokens to learn how to open and close positions before you ever risk real capital.
                </TipBox>
            </div>
        ),
        skipBeacon: true,
        placement: 'bottom',
    },
    {
        target: '#tour-sandbox-holdings',
        title: 'Your Portfolio 💼',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>Any cryptocurrency you purchase will appear right here alongside its current value and profit/loss.</p>
                <TipBox>
                    <strong>Beginner Advice:</strong> Don't put all your fake money into just one coin! Try "diversifying" by buying 3 or 4 different assets to see how their prices move differently.
                </TipBox>
            </div>
        ),
        placement: 'bottom',
    },
    {
        target: '#tour-sandbox-order',
        title: 'Placing a Trade 📈',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>Use this form to specify how much you want to buy or sell. You can type an exact dollar amount or use the quick percentage buttons (e.g., 25%).</p>
                <TipBox>
                    <strong>Beginner Advice:</strong> A common strategy is to start small. Try buying just $100 of Bitcoin to get comfortable with the interface!
                </TipBox>
            </div>
        ),
        placement: 'left',
    },
    {
        target: '#tour-sandbox-history',
        title: 'Trade History 📜',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>Your past trades are recorded here so you can analyze your performance over time.</p>
                <TipBox>
                    <strong>Beginner Advice:</strong> Reviewing past trades helps you learn from your mistakes and figure out which strategies are working best for you.
                </TipBox>
            </div>
        ),
        placement: 'top',
    }
];

const STRAT_STEPS: Step[] = [
    {
        target: '#tour-strategy-templates',
        title: 'Automated Strategies 🤖',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>Strategies allow the AI to monitor the market for you. Start by browsing our predefined templates created by experts.</p>
                <TipBox>
                    <strong>Beginner Advice:</strong> We recommend starting with the "Simple Moving Average (SMA)" template. It is the most beginner-friendly way to understand how trend-following works.
                </TipBox>
            </div>
        ),
        skipBeacon: true,
        placement: 'bottom',
    },
    {
        target: '#tour-strategy-list',
        title: 'My Strategies 📋',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>Strategies you deploy or create will appear here. You can toggle them ON or OFF securely.</p>
                <TipBox>
                    <strong>Beginner Advice:</strong> Leave a strategy active in the Sandbox for a few days to see how it performs before ever trusting it with real funds.
                </TipBox>
            </div>
        ),
        placement: 'right',
    },
    {
        target: '#tour-strategy-custom',
        title: 'Build Your Own 🛠️',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>Feeling adventurous? You can build a completely custom strategy by setting your own entry and exit rules.</p>
                <TipBox>
                    <strong>Beginner Advice:</strong> You do not need to know how to code! Just tell the AI what you want (e.g., "Buy when Bitcoin drops 5% in an hour") and it will build the rules for you.
                </TipBox>
            </div>
        ),
        placement: 'bottom',
    },
    {
        target: '#tour-strategy-detail',
        title: 'Strategy Evaluator 📊',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>Select any strategy to view its details. From here, click "Evaluate" to manually scan the current market, or "Test in Sandbox" to run a simulation.</p>
                <TipBox>
                    <strong>Beginner Advice:</strong> The Evaluator uses the AI to analyze the strategy's rules against current live data. It's a great way to "double-check" a strategy before enabling it!
                </TipBox>
            </div>
        ),
        placement: 'left',
    }
];

const DECISION_STEPS: Step[] = [
    {
        target: '#tour-decision-signal',
        title: 'Decision Signal 🚦',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    The core engine synthesizes multiple models to provide a final Buy, Sell, or Hold recommendation.
                </p>
                <TipBox>
                    <strong>Beginner Advice:</strong> Don't just follow the signal blindly. Review the confidence and risk before executing.
                </TipBox>
            </div>
        ),
        skipBeacon: true,
        placement: 'bottom',
    },
    {
        target: '#tour-decision-explain',
        title: 'Engine Explainability 🧠',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    Understand exactly why the engine made its decision, broken down by technical, on-chain, and sentiment factors.
                </p>
            </div>
        ),
        placement: 'bottom',
    },
    {
        target: '#tour-decision-alerts',
        title: 'Confidence Alerts 🔔',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    Get notified when the engine's confidence is unusually high or low to catch significant opportunities or risks.
                </p>
            </div>
        ),
        placement: 'top',
    },
    {
        target: '#tour-decision-calibration',
        title: 'Model Calibration ⚖️',
        content: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p style={{ margin: 0, lineHeight: 1.5, color: '#d1d5db' }}>
                    Check if the AI is overconfident or underconfident right now, and see how much the market has drifted.
                </p>
            </div>
        ),
        placement: 'top',
    }
];

const TOUR_STEPS_BY_TAB: Record<string, Step[]> = {
    chat: CHAT_STEPS,
    overview: OVERVIEW_STEPS,
    decision: DECISION_STEPS,
    backtest: BACKTEST_STEPS,
    sandbox: SANDBOX_STEPS,
    strategies: STRAT_STEPS,
};

const TOUR_SEEN_KEY_BY_TAB: Record<string, string> = {
    chat: 'tour_seen_chat',
    overview: 'tour_seen_overview',
    decision: 'tour_seen_decision',
    backtest: 'tour_seen_backtest',
    sandbox: 'tour_seen_sandbox',
    strategies: 'tour_seen_strategies',
};

const TOUR_DISMISSED_KEY = 'tour_seen_dismissed';

export default function GuidedTour({ activeTab, forcePlayTrigger = 0 }: GuidedTourProps) {
    const [run, setRun] = useState(false);
    const [steps, setSteps] = useState<Step[]>([]);
    const [isHydrated, setIsHydrated] = useState(false);
    const { tourDismissed, setTourDismissed } = useTradingStore();
    const activeSteps = TOUR_STEPS_BY_TAB[activeTab] ?? [];
    const seenKey = TOUR_SEEN_KEY_BY_TAB[activeTab];

    // Initialize from localStorage on mount
    useEffect(() => {
        const wasDismissedLS = localStorage.getItem(TOUR_DISMISSED_KEY) === 'true';
        if (wasDismissedLS && !tourDismissed) {
            setTourDismissed(true);
        }
        setIsHydrated(true);
    }, [tourDismissed, setTourDismissed]);

    // Check store and tab to decide if we should auto-start
    useEffect(() => {
        if (!isHydrated || !activeSteps.length || !seenKey) {
            setRun(false);
            return;
        }

        setSteps(activeSteps);

        // If user dismissed the tour globally (check both store and localStorage), don't auto-start anywhere
        const wasDismissed = tourDismissed || localStorage.getItem(TOUR_DISMISSED_KEY) === 'true';
        if (wasDismissed) {
            setRun(false);
            return;
        }

        const hasSeen = localStorage.getItem(seenKey);
        if (!hasSeen) {
            localStorage.setItem(seenKey, 'true');
            setTimeout(() => setRun(true), 500);
            return;
        }

        setRun(false);
    }, [activeTab, activeSteps, seenKey, tourDismissed, isHydrated]);

    // Force play from external trigger
    useEffect(() => {
        if (forcePlayTrigger <= 0) return;
        if (!activeSteps.length) return;

        setSteps(activeSteps);

        setRun(false);
        setTimeout(() => setRun(true), 100);
    }, [forcePlayTrigger, activeSteps]);

    const handleJoyrideEvent = (data: EventData) => {
        const { status } = data;
        const finishedStatuses: string[] = [STATUS.FINISHED, STATUS.SKIPPED];

        if (finishedStatuses.includes(status)) {
            setRun(false);
            if (status === STATUS.SKIPPED) {
                // Dismiss tour globally so it doesn't appear on other tabs
                setTourDismissed(true);
                localStorage.setItem(TOUR_DISMISSED_KEY, 'true');
                Object.values(TOUR_SEEN_KEY_BY_TAB).forEach(key => {
                    localStorage.setItem(key, 'true');
                });
            } else if (seenKey) {
                // If they organically finish just this tour, mark just this one
                localStorage.setItem(seenKey, 'true');
            }
        }
    };

    if (!activeSteps.length) {
        return null;
    }

    return (
        <Joyride
            onEvent={handleJoyrideEvent}
            continuous
            run={run}
            scrollToFirstStep
            steps={steps}
            options={{
                showProgress: true,
                buttons: ['back', 'skip', 'primary'],
                zIndex: 10000,
                primaryColor: '#00f0ff',
                backgroundColor: 'rgba(10, 11, 20, 0.95)',
                textColor: '#ffffff',
                arrowColor: 'rgba(10, 11, 20, 0.95)',
                overlayColor: 'rgba(0, 0, 0, 0.75)',
            }}
            styles={{
                options: {
                    zIndex: 10000,
                    primaryColor: '#00f0ff',
                    backgroundColor: 'rgba(5, 8, 18, 0.96)',
                    textColor: '#e5e7eb',
                    arrowColor: 'rgba(5, 8, 18, 0.96)',
                    overlayColor: 'rgba(1, 4, 12, 0.82)',
                },
                tooltip: {
                    backgroundColor: 'rgba(5, 8, 18, 0.96)',
                    border: '1px solid rgba(0, 240, 255, 0.36)',
                    borderRadius: '16px',
                    boxShadow: '0 18px 40px rgba(2, 8, 23, 0.42), 0 0 0 1px rgba(0, 240, 255, 0.08)',
                    padding: '24px',
                    backdropFilter: 'blur(20px)',
                    fontFamily: '"Space Grotesk", sans-serif',
                },
                spotlight: {
                    borderRadius: '12px',
                    boxShadow: '0 0 0 2px rgba(0, 240, 255, 0.35), 0 0 24px rgba(0, 240, 255, 0.25)',
                } as any,
                buttonNext: {
                    background: 'linear-gradient(135deg, rgba(0, 240, 255, 0.24), rgba(14, 165, 233, 0.2))',
                    border: '1px solid rgba(0, 240, 255, 0.5)',
                    color: '#a5f3fc',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    letterSpacing: '0.03em',
                    textTransform: 'uppercase',
                    padding: '9px 14px',
                    borderRadius: '10px',
                    outline: 'none',
                    boxShadow: '0 0 12px rgba(0, 240, 255, 0.14)',
                },
                buttonBack: {
                    color: '#9ca3af',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                    marginRight: '12px',
                },
                buttonSkip: {
                    color: '#6b7280',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                },
                tooltipContainer: {
                    textAlign: 'left' as const,
                },
                tooltipTitle: {
                    fontFamily: '"Space Grotesk", sans-serif',
                    fontSize: '1.12rem',
                    fontWeight: 800,
                    color: '#ecfeff',
                    marginBottom: '14px',
                    letterSpacing: '-0.01em',
                },
                tooltipContent: {
                    padding: '0',
                    textAlign: 'left',
                },
                tooltipFooter: {
                    marginTop: '16px',
                    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                    paddingTop: '12px',
                },
            } as any}
        />
    );
}
