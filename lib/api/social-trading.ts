// Social Trading API client
import { useAuthStore } from '@/context/auth';

const API_BASE = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://127.0.0.1:8001/api/v1';

/** Read the authenticated user's ID from the Zustand auth store. */
function getUserId(): string | undefined {
  try {
    return useAuthStore.getState().user?.id;
  } catch {
    return undefined;
  }
}

async function fetchAPI(path: string, options?: RequestInit) {
  const token = typeof window !== 'undefined'
    ? (sessionStorage.getItem('access_token') || localStorage.getItem('access_token') || localStorage.getItem('token'))
    : null;
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Request failed: ${res.status}`);
  }
  return res.json();
}

// ── Leaderboard & Feed ──────────────────────────────────────
export async function getLeaderboard(sortBy = 'sharpe', limit = 20) {
  return fetchAPI(`/social/leaderboard?sort_by=${sortBy}&limit=${limit}`);
}

export async function getSignalFeed(limit = 30) {
  return fetchAPI(`/social/signals/feed?limit=${limit}`);
}

// ── Trader Profile ──────────────────────────────────────────
export async function getTraderProfile(userId: string) {
  return fetchAPI(`/social/traders/${userId}`);
}

export async function updateTraderProfile(data: {
  display_name: string;
  bio: string;
  is_public: boolean;
}) {
  return fetchAPI('/social/profile', { method: 'PUT', body: JSON.stringify(data) });
}

// ── Follow ──────────────────────────────────────────────────
export async function followTrader(traderId: string) {
  return fetchAPI(`/social/follow/${traderId}`, {
    method: 'POST',
    body: JSON.stringify({ user_id: getUserId() }),
  });
}

export async function unfollowTrader(traderId: string) {
  return fetchAPI(`/social/follow/${traderId}`, {
    method: 'DELETE',
    body: JSON.stringify({ user_id: getUserId() }),
  });
}

export async function updateCopySettings(
  traderId: string,
  copyEnabled: boolean,
  settings: { max_trade_size: number; min_ai_score: number; symbols_filter: string[] }
) {
  return fetchAPI(`/social/follow/${traderId}/copy`, {
    method: 'PUT',
    body: JSON.stringify({ user_id: getUserId(), copy_enabled: copyEnabled, copy_settings: settings }),
  });
}

export async function getFollowing() {
  return fetchAPI('/social/following');
}

export async function getFollowers() {
  return fetchAPI('/social/followers');
}

// ── Signals ─────────────────────────────────────────────────
export async function publishSignal(data: {
  symbol: string;
  timeframe: string;
  direction: 'long' | 'short';
  entry_price: number;
  stop_loss: number;
  take_profit: number;
  reasoning: string;
}) {
  return fetchAPI('/social/signals', {
    method: 'POST',
    body: JSON.stringify({ ...data, user_id: getUserId() }),
  });
}

export async function closeSignal(signalId: string, exitPrice: number) {
  return fetchAPI(`/social/signals/${signalId}/close`, {
    method: 'PUT',
    body: JSON.stringify({ exit_price: exitPrice, user_id: getUserId() }),
  });
}

export async function getMySignals(status?: string) {
  return fetchAPI(`/social/signals${status ? `?status=${status}` : ''}`);
}

// ── History & Rewards ───────────────────────────────────────
export async function getCopyHistory() {
  return fetchAPI('/social/copy-history');
}

export async function getRewards() {
  return fetchAPI('/social/rewards');
}
