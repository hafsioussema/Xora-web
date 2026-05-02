'use client';
import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import * as api from '@/lib/api/social-trading';
import { ProfileEditor } from './ProfileEditor';
import tradingStyles from '../trading/trading.module.css';

// ── Types ────────────────────────────────────────────────────
interface TraderProfile {
  user_id: string; display_name: string; bio: string; is_public: boolean;
  stats: { win_rate: number; total_pnl: number; sharpe_ratio: number; avg_ai_score: number; total_signals: number };
  follower_count: number; total_rewards_earned: number;
}
interface Signal {
  signal_id: string; trader_id: string; symbol: string; direction: 'long' | 'short';
  entry_price: number; stop_loss: number; take_profit: number; reasoning: string;
  ai_score: number; ai_verdict: 'confirmed' | 'caution' | 'rejected'; ai_analysis: string;
  status: 'open' | 'closed'; pnl: number; published_at: string;
}

// ── Helpers ──────────────────────────────────────────────────
const verdictBadge = (v: string) => {
  if (v === 'confirmed') return { label: '✅ AI-Verified', color: '#00ff87' };
  if (v === 'caution') return { label: '⚠️ AI-Caution', color: '#ff9500' };
  return { label: '❌ Rejected', color: '#ff006e' };
};
const dirColor = (d: string) => d === 'long' ? '#00ff87' : '#ff006e';
const pnlColor = (n: number) => n >= 0 ? '#00ff87' : '#ff006e';
const fmt = (n: number, dec = 2) => n?.toFixed(dec) ?? '—';

// ── Card ─────────────────────────────────────────────────────
function Card({ children, style = {}, className = '' }: { children: React.ReactNode; style?: React.CSSProperties; className?: string }) {
  return (
    <div className={`${tradingStyles.card} ${className}`} style={{ padding: '20px 24px', ...style }}>
      {children}
    </div>
  );
}

// ── Stat Pill ────────────────────────────────────────────────
function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 18, fontWeight: 700, color: color || '#00f0ff' }}>{value}</div>
      <div style={{ fontSize: 11, color: 'rgba(240,240,240,0.45)', marginTop: 2, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
    </div>
  );
}

// ── Trader Card ───────────────────────────────────────────────
function TraderCard({ trader, isFollowing, onToggleFollow, onOpenSettings }: { trader: TraderProfile; isFollowing: boolean; onToggleFollow: (id: string, isFollowing: boolean) => void; onOpenSettings?: (id: string) => void }) {
  return (
    <Card style={{ cursor: 'pointer', transition: 'border-color 0.3s', borderColor: 'rgba(37,209,244,0.1)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
        <div style={{
          width: 46, height: 46, borderRadius: '50%', background: 'linear-gradient(135deg,#00f0ff,#8b5cf6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 18,
        }}>
          {trader.display_name?.[0]?.toUpperCase() || '?'}
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{trader.display_name}</div>
          <div style={{ fontSize: 12, color: 'rgba(240,240,240,0.45)' }}>👥 {trader.follower_count} followers</div>
        </div>
        <button onClick={() => onToggleFollow(trader.user_id, isFollowing)} style={{
          marginLeft: 'auto', padding: '6px 16px', borderRadius: 20,
          background: isFollowing ? 'rgba(255,255,255,0.05)' : 'linear-gradient(135deg,#00f0ff,#8b5cf6)',
          border: isFollowing ? '1px solid rgba(255,255,255,0.1)' : 'none',
          color: isFollowing ? 'rgba(240,240,240,0.8)' : '#000',
          fontWeight: 700, fontSize: 13, cursor: 'pointer', transition: 'all 0.2s',
        }}>{isFollowing ? 'Unfollow' : 'Follow'}</button>
        {isFollowing && onOpenSettings && (
          <button onClick={() => onOpenSettings(trader.user_id)} style={{
            marginLeft: 8, padding: '5px 8px', borderRadius: 20,
            background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
            color: 'rgba(240,240,240,0.8)', cursor: 'pointer', transition: 'all 0.2s', fontSize: 13,
          }}>⚙️ Settings</button>
        )}
      </div>
      <div style={{ display: 'flex', gap: 20, justifyContent: 'space-around', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 14 }}>
        <Stat label="Win Rate" value={`${fmt(trader.stats.win_rate * 100, 1)}%`} color="#00ff87" />
        <Stat label="Total PnL" value={`$${fmt(trader.stats.total_pnl)}`} color={pnlColor(trader.stats.total_pnl)} />
        <Stat label="Sharpe" value={fmt(trader.stats.sharpe_ratio, 3)} />
        <Stat label="AI Score" value={fmt(trader.stats.avg_ai_score, 2)} color="#8b5cf6" />
      </div>
    </Card>
  );
}

// ── Copy Settings Modal ───────────────────────────────────────
const POPULAR_SYMBOLS = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'XRP/USDT', 'DOGE/USDT', 'HBAR/USDT'];

function CopySettingsModal({ traderId, onClose }: { traderId: string; onClose: () => void }) {
  const [form, setForm] = useState<{ max_trade_size: string; min_ai_score: string; symbols_filter: string[] }>({ 
    max_trade_size: '1000', min_ai_score: '0.7', symbols_filter: [] 
  });
  const [loading, setLoading] = useState(false);
  const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 14px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(37,209,244,0.15)', borderRadius: 10, color: '#f0f0f0', fontSize: 14, outline: 'none', marginBottom: 12 };

  const toggleSymbol = (sym: string) => {
    setForm(f => ({
      ...f,
      symbols_filter: f.symbols_filter.includes(sym) 
        ? f.symbols_filter.filter(s => s !== sym) 
        : [...f.symbols_filter, sym]
    }));
  };

  const save = async () => {
    setLoading(true);
    try {
      await api.updateCopySettings(traderId, true, {
        max_trade_size: parseFloat(form.max_trade_size),
        min_ai_score: parseFloat(form.min_ai_score),
        symbols_filter: form.symbols_filter
      });
      toast.success('Copy settings saved!');
      onClose();
    } catch (e: any) { toast.error(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <Card style={{ width: '100%', maxWidth: 400 }}>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 16, color: '#00f0ff' }}>⚙️ Copy Trading Settings</div>
        
        <label style={{ fontSize: 13, color: 'rgba(240,240,240,0.6)', display: 'block', marginBottom: 4 }}>Max Trade Size (USD)</label>
        <input value={form.max_trade_size} onChange={e => setForm(f => ({ ...f, max_trade_size: e.target.value }))} type="number" style={inputStyle} />
        
        <label style={{ fontSize: 13, color: 'rgba(240,240,240,0.6)', display: 'block', marginBottom: 4 }}>Minimum AI Score (0.0 to 1.0)</label>
        <input value={form.min_ai_score} onChange={e => setForm(f => ({ ...f, min_ai_score: e.target.value }))} type="number" step="0.1" max="1" min="0" style={inputStyle} />
        
        <label style={{ fontSize: 13, color: 'rgba(240,240,240,0.6)', display: 'block', marginBottom: 8 }}>Filter by Asset (Leave empty to copy all)</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {POPULAR_SYMBOLS.map(sym => {
            const active = form.symbols_filter.includes(sym);
            return (
              <button 
                key={sym} 
                onClick={() => toggleSymbol(sym)}
                style={{
                  padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                  background: active ? 'linear-gradient(135deg,#00f0ff,#8b5cf6)' : 'rgba(255,255,255,0.05)',
                  border: active ? 'none' : '1px solid rgba(255,255,255,0.1)',
                  color: active ? '#000' : 'rgba(240,240,240,0.6)'
                }}
              >
                {sym}
              </button>
            )
          })}
        </div>
        
        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          <button onClick={onClose} style={{ flex: 1, padding: '10px', borderRadius: 10, background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', cursor: 'pointer' }}>Cancel</button>
          <button onClick={save} disabled={loading} style={{ flex: 1, padding: '10px', borderRadius: 10, background: 'linear-gradient(135deg,#00f0ff,#8b5cf6)', border: 'none', color: '#000', fontWeight: 700, cursor: 'pointer', opacity: loading ? 0.6 : 1 }}>
            {loading ? 'Saving...' : 'Save'}
          </button>
        </div>
      </Card>
    </div>
  );
}

// ── Signal Card ───────────────────────────────────────────────
function SignalCard({ signal, showClose, onClose }: { signal: Signal; showClose?: boolean; onClose?: (id: string, price: number) => void }) {
  const badge = verdictBadge(signal.ai_verdict);
  const [exit, setExit] = useState('');
  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div>
          <span style={{ fontWeight: 700, fontSize: 15, color: '#00f0ff' }}>{signal.symbol}</span>
          <span style={{ marginLeft: 10, padding: '2px 10px', borderRadius: 12, fontSize: 12, fontWeight: 700, background: dirColor(signal.direction) + '22', color: dirColor(signal.direction) }}>
            {signal.direction.toUpperCase()}
          </span>
        </div>
        <span style={{ fontSize: 12, padding: '3px 10px', borderRadius: 20, background: badge.color + '22', color: badge.color, fontWeight: 600 }}>
          {badge.label}
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 12 }}>
        <div><div style={{ fontSize: 11, color: 'rgba(240,240,240,0.4)' }}>ENTRY</div><div style={{ fontWeight: 600 }}>${fmt(signal.entry_price, 4)}</div></div>
        <div><div style={{ fontSize: 11, color: 'rgba(240,240,240,0.4)' }}>SL</div><div style={{ fontWeight: 600, color: '#ff006e' }}>${fmt(signal.stop_loss, 4)}</div></div>
        <div><div style={{ fontSize: 11, color: 'rgba(240,240,240,0.4)' }}>TP</div><div style={{ fontWeight: 600, color: '#00ff87' }}>${fmt(signal.take_profit, 4)}</div></div>
      </div>
      <div style={{ fontSize: 12, color: 'rgba(240,240,240,0.55)', marginBottom: 10, padding: '8px 12px', background: 'rgba(139,92,246,0.08)', borderRadius: 8, borderLeft: '3px solid #8b5cf6' }}>
        🤖 {signal.ai_analysis}
      </div>
      {signal.reasoning && (
        <div style={{ fontSize: 12, color: 'rgba(240,240,240,0.5)', fontStyle: 'italic', marginBottom: 10 }}>"{signal.reasoning}"</div>
      )}
      {signal.status === 'closed' && (
        <div style={{ fontSize: 13, fontWeight: 700, color: pnlColor(signal.pnl), marginTop: 6 }}>
          PnL: {signal.pnl >= 0 ? '+' : ''}{fmt(signal.pnl)}
        </div>
      )}
      {showClose && signal.status === 'open' && (
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <input value={exit} onChange={e => setExit(e.target.value)} placeholder="Exit price" type="number"
            style={{ flex: 1, padding: '8px 12px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(37,209,244,0.2)', borderRadius: 8, color: '#f0f0f0', fontSize: 13 }} />
          <button onClick={() => onClose?.(signal.signal_id, parseFloat(exit))} style={{
            padding: '8px 16px', background: 'linear-gradient(135deg,#ff9500,#ff006e)', border: 'none',
            borderRadius: 8, color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13,
          }}>Close</button>
        </div>
      )}
    </Card>
  );
}

// ── Publish Signal Form ───────────────────────────────────────
function PublishForm({ onPublished }: { onPublished: () => void }) {
  const [form, setForm] = useState({ symbol: 'HBAR/USDT', timeframe: '1h', direction: 'long', entry_price: '', stop_loss: '', take_profit: '', reasoning: '' });
  const [loading, setLoading] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 14px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(37,209,244,0.15)', borderRadius: 10, color: '#f0f0f0', fontSize: 14, outline: 'none' };

  const submit = async () => {
    setLoading(true);
    try {
      const res = await api.publishSignal({ ...form, entry_price: parseFloat(form.entry_price), stop_loss: parseFloat(form.stop_loss), take_profit: parseFloat(form.take_profit), direction: form.direction as 'long' | 'short' });
      if (res.status === 'rejected') { toast.error(`Signal rejected: ${res.ai_analysis}`); }
      else { toast.success(`✅ Signal published! AI Score: ${res.ai_score}`); onPublished(); }
    } catch (e: any) { toast.error(e.message); }
    finally { setLoading(false); }
  };

  return (
    <Card>
      <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 16, color: '#00f0ff' }}>📡 Publish AI-Verified Signal</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <select value={form.symbol} onChange={set('symbol')} style={inputStyle}>
          {['HBAR/USDT', 'BTC/USDT', 'ETH/USDT', 'SOL/USDT'].map(s => <option key={s} style={{ background: '#0f172a', color: '#f0f0f0' }}>{s}</option>)}
        </select>
        <select value={form.timeframe} onChange={set('timeframe')} style={inputStyle}>
          {['1h', '4h', '1d'].map(t => <option key={t} style={{ background: '#0f172a', color: '#f0f0f0' }}>{t}</option>)}
        </select>
        <select value={form.direction} onChange={set('direction')} style={inputStyle}>
          <option value="long" style={{ background: '#0f172a', color: '#f0f0f0' }}>🟢 Long</option>
          <option value="short" style={{ background: '#0f172a', color: '#f0f0f0' }}>🔴 Short</option>
        </select>
        <input value={form.entry_price} onChange={set('entry_price')} placeholder="Entry price" type="number" style={inputStyle} />
        <input value={form.stop_loss} onChange={set('stop_loss')} placeholder="Stop loss" type="number" style={inputStyle} />
        <input value={form.take_profit} onChange={set('take_profit')} placeholder="Take profit" type="number" style={inputStyle} />
      </div>
      <textarea value={form.reasoning} onChange={set('reasoning')} placeholder="Your reasoning (optional)..." rows={3}
        style={{ ...inputStyle, resize: 'vertical', marginBottom: 12, fontFamily: 'inherit' }} />
      <button onClick={submit} disabled={loading} style={{
        width: '100%', padding: '12px', borderRadius: 12, border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 15,
        background: 'linear-gradient(135deg,#00f0ff,#8b5cf6)', color: '#000', opacity: loading ? 0.6 : 1,
      }}>
        {loading ? '🤖 AI Verifying...' : '🚀 Publish Signal'}
      </button>
      <div style={{ fontSize: 12, color: 'rgba(240,240,240,0.4)', marginTop: 8, textAlign: 'center' }}>
        Signal requires AI score ≥ 0.5 to be published
      </div>
    </Card>
  );
}



// ── Main Page ─────────────────────────────────────────────────
const TABS = ['🏆 Leaderboard', '📡 Signal Feed', '📊 My Signals', '💰 Rewards', '👤 My Profile'];

export default function SocialTradingPage() {
  const [tab, setTab] = useState(0);
  const [leaderboard, setLeaderboard] = useState<TraderProfile[]>([]);
  const [feed, setFeed] = useState<Signal[]>([]);
  const [mySignals, setMySignals] = useState<Signal[]>([]);
  const [rewards, setRewards] = useState<any[]>([]);
  const [copyHistory, setCopyHistory] = useState<any[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [followingList, setFollowingList] = useState<any[]>([]);
  const [followersList, setFollowersList] = useState<any[]>([]);
  const [settingsTraderId, setSettingsTraderId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState('sharpe');
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => { /* keep reference for onSaved/handleClose to re-trigger current tab */
    // We'll dispatch a fake state update to sortBy to force the effect to re-run
    setSortBy(s => s + ' '); 
    setTimeout(() => setSortBy(s => s.trim()), 0);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const doLoad = async () => {
      try {
        // Load follow state in background for all tabs
        api.getFollowing().then(res => {
          if (!active) return;
          if (res?.following) {
            setFollowingIds(new Set(res.following.map((f: any) => f.trader_id)));
            setFollowingList(res.following.filter((f: any) => f.trader));
          }
        }).catch(console.error);

        if (tab === 4) {
          api.getFollowers().then(res => {
            if (!active) return;
            if (res?.followers) setFollowersList(res.followers.filter((f: any) => f.follower));
          }).catch(console.error);
        }

        if (tab === 0) { const r = await api.getLeaderboard(sortBy.trim()); if (active) setLeaderboard(r.traders || []); }
        if (tab === 1) { const r = await api.getSignalFeed(); if (active) setFeed(r.signals || []); }
        if (tab === 2) { const r = await api.getMySignals(); if (active) setMySignals(r.signals || []); }
        if (tab === 3) { 
          const [r, h] = await Promise.all([api.getRewards(), api.getCopyHistory()]);
          if (active) {
            setRewards(r.rewards || []);
            setCopyHistory(h.history || []);
          }
        }
      } catch (e: any) { 
        if (active) toast.error(e.message); 
      } finally { 
        if (active) setLoading(false); 
      }
    };

    doLoad();
    return () => { active = false; };
  }, [tab, sortBy]);

  const handleToggleFollow = async (id: string, isFollowing: boolean) => {
    // 1. Optimistic UI update for instant feedback
    setFollowingIds(prev => {
      const next = new Set(prev);
      if (isFollowing) next.delete(id);
      else next.add(id);
      return next;
    });

    try {
      if (isFollowing) {
        await api.unfollowTrader(id);
        toast.success('Unfollowed');
      } else {
        await api.followTrader(id);
        toast.success('Following!');
      }
      // If we are on the Profile tab, we might want to refresh the full list
      if (tab === 4) load();
    } catch (e: any) {
      toast.error(e.message);
      // Revert optimistic update on failure
      setFollowingIds(prev => {
        const next = new Set(prev);
        if (isFollowing) next.add(id);
        else next.delete(id);
        return next;
      });
    }
  };

  const handleClose = async (id: string, price: number) => {
    if (!price || price <= 0) return toast.error('Invalid exit price');
    try { const r = await api.closeSignal(id, price); toast.success(`Signal closed. PnL: ${r.pnl >= 0 ? '+' : ''}${r.pnl?.toFixed(4)}`); load(); }
    catch (e: any) { toast.error(e.message); }
  };

  return (
    <div style={{ fontFamily: 'Inter, sans-serif' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 16px' }}>
        {/* Tabs */}
        <div className={tradingStyles.tabBarShell} style={{ marginBottom: 28, flexWrap: 'wrap', width: 'fit-content' }}>
          {TABS.map((t, i) => (
            <button 
              key={i} 
              onClick={() => setTab(i)} 
              className={`${tradingStyles.tabBtn} ${tab === i ? tradingStyles.tabBtnActive : ''}`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Content */}
        {loading && <div style={{ textAlign: 'center', color: 'rgba(240,240,240,0.4)', padding: 48, fontSize: 15 }}>Loading...</div>}

        {/* Tab 0 — Leaderboard */}
        {!loading && tab === 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 24, alignItems: 'start' }}>
            <div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
                {[['sharpe', 'Sharpe'], ['win_rate', 'Win Rate'], ['pnl', 'PnL'], ['ai_score', 'AI Score'], ['followers', 'Followers']].map(([k, l]) => (
                  <button key={k} onClick={() => setSortBy(k)} style={{
                    padding: '6px 14px', borderRadius: 20, border: '1px solid', cursor: 'pointer', fontSize: 13, fontWeight: 600, transition: 'all 0.2s',
                    borderColor: sortBy === k ? '#00f0ff' : 'rgba(255,255,255,0.1)',
                    background: sortBy === k ? 'rgba(0,240,255,0.1)' : 'transparent',
                    color: sortBy === k ? '#00f0ff' : 'rgba(240,240,240,0.5)',
                  }}>{l}</button>
                ))}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {leaderboard.map((t, i) => (
                  <div key={t.user_id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ fontSize: 18, fontWeight: 800, color: i === 0 ? '#FFD700' : i === 1 ? '#C0C0C0' : i === 2 ? '#CD7F32' : 'rgba(240,240,240,0.3)', width: 28, textAlign: 'center' }}>
                      {i + 1}
                    </div>
                    <div style={{ flex: 1 }}>
                      <TraderCard 
                        trader={t} 
                        isFollowing={followingIds.has(t.user_id)} 
                        onToggleFollow={handleToggleFollow} 
                        onOpenSettings={setSettingsTraderId}
                      />
                    </div>
                  </div>
                ))}
                {leaderboard.length === 0 && <Card><div style={{ textAlign: 'center', color: 'rgba(240,240,240,0.3)', padding: 24 }}>No public traders yet. Be the first!</div></Card>}
              </div>
            </div>
          </div>
        )}

        {/* Tab 1 — Signal Feed */}
        {!loading && tab === 1 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr minmax(0,360px)', gap: 24, alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {feed.map(s => <SignalCard key={s.signal_id} signal={s} />)}
              {feed.length === 0 && <Card><div style={{ textAlign: 'center', color: 'rgba(240,240,240,0.3)', padding: 32 }}>No signals yet. Be the first to publish!</div></Card>}
            </div>
            <PublishForm onPublished={load} />
          </div>
        )}

        {/* Tab 2 — My Signals */}
        {!loading && tab === 2 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr minmax(0,360px)', gap: 24, alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {mySignals.map(s => <SignalCard key={s.signal_id} signal={s} showClose onClose={handleClose} />)}
              {mySignals.length === 0 && <Card><div style={{ textAlign: 'center', color: 'rgba(240,240,240,0.3)', padding: 32 }}>You have not published any signals yet.</div></Card>}
            </div>
            <PublishForm onPublished={load} />
          </div>
        )}

        {/* Tab 3 — Rewards */}
        {!loading && tab === 3 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,320px)', gap: 24 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Card>
                <div style={{ fontWeight: 700, fontSize: 16, color: '#00f0ff', marginBottom: 16 }}>💰 Publisher Rewards — PCTT Earned</div>
                {rewards.length === 0
                  ? <div style={{ textAlign: 'center', color: 'rgba(240,240,240,0.3)', padding: 24 }}>No rewards yet. Publish signals and earn 3% of copied profits!</div>
                  : rewards.map((r, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{r.symbol} {r.direction?.toUpperCase()}</div>
                        <div style={{ fontSize: 11, color: 'rgba(240,240,240,0.4)' }}>{r.closed_at ? new Date(r.closed_at).toLocaleDateString() : '—'}</div>
                      </div>
                      <div style={{ fontWeight: 700, color: '#00ff87', fontSize: 15 }}>+{r.pctt_fee_publisher?.toFixed(4)} PCTT</div>
                    </div>
                  ))
                }
              </Card>

              <Card>
                <div style={{ fontWeight: 700, fontSize: 16, color: '#00f0ff', marginBottom: 16 }}>📋 My Copy Trades</div>
                {copyHistory.length === 0
                  ? <div style={{ textAlign: 'center', color: 'rgba(240,240,240,0.3)', padding: 24 }}>No copy trades yet. Follow a trader and enable copy trading!</div>
                  : copyHistory.map((h, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700 }}>{h.symbol} <span style={{ color: dirColor(h.direction) }}>{h.direction?.toUpperCase()}</span></div>
                        <div style={{ fontSize: 12, color: 'rgba(240,240,240,0.5)', marginTop: 2 }}>Amount: ${h.amount}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: pnlColor(h.pnl) }}>
                          {h.status === 'open' ? 'OPEN' : `${h.pnl >= 0 ? '+' : ''}$${h.pnl?.toFixed(2)}`}
                        </div>
                        {h.status === 'closed' && h.pctt_fee_total > 0 && (
                          <div style={{ fontSize: 11, color: '#8b5cf6', marginTop: 2 }}>Fee: -{h.pctt_fee_total?.toFixed(2)} PCTT</div>
                        )}
                      </div>
                    </div>
                  ))
                }
              </Card>
            </div>
            <Card>
              <div style={{ fontWeight: 700, color: '#8b5cf6', marginBottom: 14, fontSize: 15 }}>📊 Revenue Model</div>
              {[['10%', 'Fee on copied profits', 'rgba(240,240,240,0.5)'], ['7%', '→ Platform', '#00f0ff'], ['3%', '→ You (publisher) 🎁', '#00ff87']].map(([pct, label, color]) => (
                <div key={pct} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  <span style={{ color: 'rgba(240,240,240,0.6)', fontSize: 14 }}>{label}</span>
                  <span style={{ fontWeight: 800, fontSize: 15, color: color as string }}>{pct}</span>
                </div>
              ))}
              <div style={{ marginTop: 14, fontSize: 12, color: 'rgba(240,240,240,0.35)', lineHeight: 1.6 }}>
                Rewards accumulate every time a follower closes a profitable copy trade from your signal.
              </div>
            </Card>
          </div>
        )}

        {/* Tab 4 — My Profile */}
        {!loading && tab === 4 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,320px)', gap: 24 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <ProfileEditor onSaved={load} />
              
              <Card>
                <div style={{ fontWeight: 700, fontSize: 16, color: '#00f0ff', marginBottom: 16 }}>👥 Following ({followingList.length})</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {followingList.map((f, i) => (
                    <TraderCard key={i} trader={f.trader} isFollowing={true} onToggleFollow={handleToggleFollow} onOpenSettings={setSettingsTraderId} />
                  ))}
                  {followingList.length === 0 && <div style={{ fontSize: 13, color: 'rgba(240,240,240,0.5)', textAlign: 'center', padding: 20 }}>You are not following anyone yet.</div>}
                </div>
              </Card>

              <Card>
                <div style={{ fontWeight: 700, fontSize: 16, color: '#8b5cf6', marginBottom: 16 }}>👑 My Followers ({followersList.length})</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {followersList.map((f, i) => (
                    <TraderCard key={i} trader={f.follower} isFollowing={followingIds.has(f.follower.user_id)} onToggleFollow={handleToggleFollow} />
                  ))}
                  {followersList.length === 0 && <div style={{ fontSize: 13, color: 'rgba(240,240,240,0.5)', textAlign: 'center', padding: 20 }}>You have no followers yet. Share some winning signals!</div>}
                </div>
              </Card>
            </div>
            <Card>
              <div style={{ fontWeight: 700, color: '#8b5cf6', marginBottom: 14, fontSize: 15 }}>🌟 Why become public?</div>
              <ul style={{ paddingLeft: 18, color: 'rgba(240,240,240,0.6)', fontSize: 14, margin: 0, lineHeight: 1.6 }}>
                <li style={{ marginBottom: 8 }}>Appear on the public Leaderboard.</li>
                <li style={{ marginBottom: 8 }}>Let others follow your trades.</li>
                <li>Earn a 3% PCTT reward fee on every profitable copy trade made by your followers.</li>
              </ul>
            </Card>
          </div>
        )}
      </div>
      {settingsTraderId && (
        <CopySettingsModal traderId={settingsTraderId} onClose={() => setSettingsTraderId(null)} />
      )}
    </div>
  );
}
