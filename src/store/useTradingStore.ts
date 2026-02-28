import { create } from 'zustand';

export type Tab = 'chat' | 'overview' | 'backtest' | 'sandbox' | 'strategies';

interface TradingState {
    symbol: string;
    timeframe: string;
    activeTab: Tab;
    setSymbol: (symbol: string) => void;
    setTimeframe: (timeframe: string) => void;
    setActiveTab: (tab: Tab) => void;
}

export const useTradingStore = create<TradingState>((set) => ({
    symbol: 'HBAR/USDT',
    timeframe: '1h',
    activeTab: 'overview',
    setSymbol: (symbol) => set({ symbol }),
    setTimeframe: (timeframe) => set({ timeframe }),
    setActiveTab: (activeTab) => set({ activeTab }),
}));
