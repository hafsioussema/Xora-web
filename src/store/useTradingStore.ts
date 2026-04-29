import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Tab = 'hub' | 'chat' | 'overview' | 'decision' | 'history' | 'backtest' | 'sandbox' | 'strategies' | 'social';
export type PendingPromptMode = 'continue' | 'dedicated';
export type LearningMode = 'beginner' | 'pro';

export interface PendingPromptRequest {
    prompt: string;
    mode: PendingPromptMode;
}

interface TradingState {
    symbol: string;
    timeframe: string;
    activeTab: Tab;
    learningMode: LearningMode;
    pendingPrompt: PendingPromptRequest | null;
    tourDismissed: boolean;
    setSymbol: (symbol: string) => void;
    setTimeframe: (timeframe: string) => void;
    setActiveTab: (tab: Tab) => void;
    setLearningMode: (mode: LearningMode) => void;
    setPendingPrompt: (prompt: PendingPromptRequest | null) => void;
    setTourDismissed: (dismissed: boolean) => void;
}

export const useTradingStore = create<TradingState>()(
    persist(
        (set) => ({
            symbol: 'HBAR/USDT',
            timeframe: '1h',
            activeTab: 'hub',
            learningMode: 'beginner',
            pendingPrompt: null,
            tourDismissed: false,
            setSymbol: (symbol) => set({ symbol }),
            setTimeframe: (timeframe) => set({ timeframe }),
            setActiveTab: (activeTab) => set({ activeTab }),
            setLearningMode: (learningMode) => set({ learningMode }),
            setPendingPrompt: (pendingPrompt) => set({ pendingPrompt }),
            setTourDismissed: (tourDismissed) => set({ tourDismissed }),
        }),
        {
            name: 'trading-store',
            partialize: (state) => ({
                symbol: state.symbol,
                timeframe: state.timeframe,
                activeTab: state.activeTab,
                learningMode: state.learningMode,
                tourDismissed: state.tourDismissed,
            }),
        }
    )
);
