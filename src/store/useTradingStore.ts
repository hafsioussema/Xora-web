import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Tab = 'chat' | 'overview' | 'decision' | 'backtest' | 'sandbox' | 'strategies';
export type PendingPromptMode = 'continue' | 'dedicated';

export interface PendingPromptRequest {
    prompt: string;
    mode: PendingPromptMode;
}

interface TradingState {
    symbol: string;
    timeframe: string;
    activeTab: Tab;
    pendingPrompt: PendingPromptRequest | null;
    setSymbol: (symbol: string) => void;
    setTimeframe: (timeframe: string) => void;
    setActiveTab: (tab: Tab) => void;
    setPendingPrompt: (prompt: PendingPromptRequest | null) => void;
}

export const useTradingStore = create<TradingState>()(
    persist(
        (set) => ({
            symbol: 'HBAR/USDT',
            timeframe: '1h',
            activeTab: 'overview',
            pendingPrompt: null,
            setSymbol: (symbol) => set({ symbol }),
            setTimeframe: (timeframe) => set({ timeframe }),
            setActiveTab: (activeTab) => set({ activeTab }),
            setPendingPrompt: (pendingPrompt) => set({ pendingPrompt }),
        }),
        {
            name: 'trading-store',
            partialize: (state) => ({
                symbol: state.symbol,
                timeframe: state.timeframe,
                activeTab: state.activeTab,
            }),
        }
    )
);
