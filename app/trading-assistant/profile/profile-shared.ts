import { NotificationSettings } from '@/types/auth';

export type TraderLevel = 'beginner' | 'intermediate' | 'expert';
export type RiskTolerance = 'conservative' | 'medium' | 'aggressive';
export type UserCurrency = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD' | 'CHF';
export type NotificationChannel = 'in_app' | 'email' | 'sms' | 'push' | 'telegram' | 'webhook';

export const LEVEL_OPTIONS: TraderLevel[] = ['beginner', 'intermediate', 'expert'];
export const RISK_OPTIONS: RiskTolerance[] = ['conservative', 'medium', 'aggressive'];
export const MARKET_OPTIONS = ['crypto', 'defi', 'nft', 'stablecoins', 'l2'];
export const CURRENCY_OPTIONS: UserCurrency[] = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'CHF'];
export const NOTIFICATION_CHANNELS: NotificationChannel[] = ['in_app', 'email', 'sms', 'push', 'telegram', 'webhook'];

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  in_app: { enabled: true, granularity: 'important' },
  email: { enabled: false, digestFrequency: 'daily' },
  sms: { enabled: false },
  push: { enabled: false, granularity: 'important' },
  telegram: { enabled: false, handle: '' },
  webhook: { enabled: false, url: '', secret: '' },
};

export function normalizeMarkets(markets?: string[] | null): string[] {
  if (!markets || markets.length === 0) return ['crypto'];
  return Array.from(new Set(markets.map((market) => String(market).trim().toLowerCase()).filter(Boolean)));
}
