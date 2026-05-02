'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, RefreshCw, Activity } from 'lucide-react';
import { resolveTradingApiBase } from '@/services/tradingApi';
import { TradingLogger } from '@/lib/tradingLogger';

type JsonObject = Record<string, any>;

function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    localStorage.getItem('access_token') ||
    sessionStorage.getItem('access_token') ||
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')
  );
}

async function apiGet(path: string): Promise<JsonObject> {
  const token = getAccessToken();
  if (!token) {
    throw new Error('Authentication required');
  }
  const base = resolveTradingApiBase().replace(/\/+$/, '');
  const res = await fetch(`${base}${path}`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-correlation-id': TradingLogger.getCorrelationId(),
      'Authorization': `Bearer ${token}`,
      'x-auth-token': token,
    },
  });
  if (!res.ok) {
    throw new Error(`${path} failed (${res.status})`);
  }
  return res.json();
}

async function apiPost(path: string): Promise<JsonObject> {
  const token = getAccessToken();
  if (!token) {
    throw new Error('Authentication required');
  }
  const base = resolveTradingApiBase().replace(/\/+$/, '');
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-correlation-id': TradingLogger.getCorrelationId(),
      'Authorization': `Bearer ${token}`,
      'x-auth-token': token,
    },
  });
  if (!res.ok) {
    throw new Error(`${path} failed (${res.status})`);
  }
  return res.json();
}

export default function TelemetryDashboardPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [funnel, setFunnel] = useState<JsonObject | null>(null);
  const [adoption, setAdoption] = useState<JsonObject | null>(null);
  const [cohorts, setCohorts] = useState<JsonObject | null>(null);
  const [slo, setSlo] = useState<JsonObject | null>(null);
  const [drift, setDrift] = useState<JsonObject | null>(null);
  const [mlRuns, setMlRuns] = useState<JsonObject | null>(null);
  const [mlAlerts, setMlAlerts] = useState<JsonObject | null>(null);
  const [mlCompleteness, setMlCompleteness] = useState<JsonObject | null>(null);

  const [driftUserId, setDriftUserId] = useState('default');
  const [driftSymbol, setDriftSymbol] = useState('HBAR/USDT');
  const [driftTimeframe, setDriftTimeframe] = useState('1h');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [f, a, c, s, runs, alerts, completeness] = await Promise.all([
        apiGet('/api/v1/monitoring/product/funnel?days=30'),
        apiGet('/api/v1/monitoring/product/feature-adoption?days=30'),
        apiGet('/api/v1/monitoring/product/retention-cohorts?days=30'),
        apiGet('/api/v1/monitoring/slo/snapshot?hours=24'),
        apiGet('/api/v1/monitoring/ml/training-runs?limit=5'),
        apiGet('/api/v1/monitoring/ml/quality-alerts?limit=8'),
        apiGet('/api/v1/monitoring/ml/explainability-completeness?days=30'),
      ]);
      setFunnel(f);
      setAdoption(a);
      setCohorts(c);
      setSlo(s);
      setMlRuns(runs);
      setMlAlerts(alerts);
      setMlCompleteness(completeness);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed loading telemetry');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    TradingLogger.logEvent('telemetry_dashboard_opened');
    void loadAll();
  }, [loadAll]);

  const runDrift = useCallback(async () => {
    setError(null);
    try {
      const q = new URLSearchParams({
        user_id: driftUserId,
        symbol: driftSymbol,
        timeframe: driftTimeframe,
      });
      const response = await apiPost(`/api/v1/monitoring/drift/alerts/run?${q.toString()}`);
      setDrift(response);
      TradingLogger.logEvent('telemetry_drift_alert_run', { driftUserId, driftSymbol, driftTimeframe });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed running drift alert');
    }
  }, [driftSymbol, driftTimeframe, driftUserId]);

  const funnelItems = useMemo(() => Object.entries((funnel?.funnel || {}) as Record<string, number>), [funnel]);
  const adoptionItems = useMemo(() => (adoption?.items || []) as Array<{ tab: string; active_users: number }>, [adoption]);
  const cohortItems = useMemo(() => Object.entries((cohorts?.cohorts || {}) as Record<string, any>), [cohorts]);
  const mlRunItems = useMemo(() => (mlRuns?.items || []) as Array<Record<string, any>>, [mlRuns]);
  const mlAlertItems = useMemo(() => (mlAlerts?.items || []) as Array<Record<string, any>>, [mlAlerts]);

  return (
    <div style={{ padding: 24, color: '#e5e7eb' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Link href="/dashboard" style={{ display: 'inline-flex', gap: 8, alignItems: 'center', color: '#cbd5e1' }}>
          <ArrowLeft size={16} /> Back to dashboard
        </Link>
        <button
          onClick={() => void loadAll()}
          disabled={loading}
          style={{ display: 'inline-flex', gap: 8, alignItems: 'center', padding: '8px 12px', borderRadius: 8, border: '1px solid #334155', background: '#0f172a' }}
        >
          <RefreshCw size={14} /> {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <Activity size={20} /> Trading Telemetry Dashboard
      </h1>
      {error && <div style={{ marginBottom: 16, color: '#fecaca', background: '#450a0a', padding: 10, borderRadius: 8 }}>{error}</div>}

      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        <section style={{ padding: 14, background: '#111827', borderRadius: 10, border: '1px solid #1f2937' }}>
          <h2 style={{ marginBottom: 8 }}>Workflow Funnel (30d)</h2>
          {funnelItems.map(([step, count]) => (
            <div key={step} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
              <span>{step}</span><strong>{String(count)}</strong>
            </div>
          ))}
        </section>

        <section style={{ padding: 14, background: '#111827', borderRadius: 10, border: '1px solid #1f2937' }}>
          <h2 style={{ marginBottom: 8 }}>Feature Adoption by Tab</h2>
          {adoptionItems.map((row) => (
            <div key={row.tab} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
              <span>{row.tab}</span><strong>{row.active_users}</strong>
            </div>
          ))}
        </section>

        <section style={{ padding: 14, background: '#111827', borderRadius: 10, border: '1px solid #1f2937' }}>
          <h2 style={{ marginBottom: 8 }}>Retention Cohorts (d1/d7/d30)</h2>
          {cohortItems.slice(0, 8).map(([cohort, row]) => (
            <div key={cohort} style={{ padding: '6px 0', borderBottom: '1px solid #1f2937' }}>
              <div style={{ fontWeight: 600 }}>{cohort}</div>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>
                size {row.size} | d1 {row.d1} | d7 {row.d7} | d30 {row.d30}
              </div>
            </div>
          ))}
        </section>

        <section style={{ padding: 14, background: '#111827', borderRadius: 10, border: '1px solid #1f2937' }}>
          <h2 style={{ marginBottom: 8 }}>SLO Snapshot (24h)</h2>
          <div style={{ fontSize: 14, lineHeight: 1.7 }}>
            <div>Decision latency p95: <strong>{slo?.metrics?.decision_latency_p95_ms ?? 0} ms</strong></div>
            <div>Chat failure rate: <strong>{slo?.metrics?.chat_failure_rate ?? 0}</strong></div>
            <div>Timeout rate: <strong>{slo?.metrics?.timeout_rate ?? 0}</strong></div>
            <div>Fallback frequency: <strong>{slo?.metrics?.fallback_frequency ?? 0}</strong></div>
          </div>
          {Array.isArray(slo?.alerts) && slo.alerts.length > 0 && (
            <ul style={{ marginTop: 10, color: '#fca5a5' }}>
              {slo.alerts.map((a: string) => <li key={a}>{a}</li>)}
            </ul>
          )}
        </section>

        <section style={{ padding: 14, background: '#111827', borderRadius: 10, border: '1px solid #1f2937' }}>
          <h2 style={{ marginBottom: 8 }}>Run Drift Alert Check</h2>
          <div style={{ display: 'grid', gap: 8 }}>
            <input value={driftUserId} onChange={(e) => setDriftUserId(e.target.value)} placeholder="user_id" style={{ padding: 8, borderRadius: 8, background: '#0b1220', border: '1px solid #334155', color: '#e5e7eb' }} />
            <input value={driftSymbol} onChange={(e) => setDriftSymbol(e.target.value)} placeholder="symbol" style={{ padding: 8, borderRadius: 8, background: '#0b1220', border: '1px solid #334155', color: '#e5e7eb' }} />
            <input value={driftTimeframe} onChange={(e) => setDriftTimeframe(e.target.value)} placeholder="timeframe" style={{ padding: 8, borderRadius: 8, background: '#0b1220', border: '1px solid #334155', color: '#e5e7eb' }} />
            <button onClick={() => void runDrift()} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #1d4ed8', background: '#1e3a8a', color: '#dbeafe' }}>
              Run drift alert
            </button>
          </div>
          {drift && (
            <div style={{ marginTop: 10, fontSize: 13, color: '#cbd5e1' }}>
              drift_detected: <strong>{String(drift.drift_detected)}</strong><br />
              runbook: <a href={drift.runbook_url} target="_blank" rel="noreferrer" style={{ color: '#93c5fd' }}>{drift.runbook_url}</a>
            </div>
          )}
        </section>

        <section style={{ padding: 14, background: '#111827', borderRadius: 10, border: '1px solid #1f2937' }}>
          <h2 style={{ marginBottom: 8 }}>ML Governance: Training Runs</h2>
          {mlRunItems.length === 0 && <div style={{ color: '#94a3b8' }}>No recent runs</div>}
          {mlRunItems.map((run) => (
            <div key={String(run.run_id)} style={{ padding: '6px 0', borderBottom: '1px solid #1f2937' }}>
              <div style={{ fontWeight: 600 }}>{String(run.symbol)} {String(run.timeframe)} <span style={{ color: '#94a3b8' }}>({String(run.run_id)})</span></div>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>
                rows {Number(run.rows_total || 0)} (snap {Number(run.rows_snapshotted || 0)}) | models {(run.model_types || []).join(', ')}
              </div>
            </div>
          ))}
        </section>

        <section style={{ padding: 14, background: '#111827', borderRadius: 10, border: '1px solid #1f2937' }}>
          <h2 style={{ marginBottom: 8 }}>ML Governance: Quality Alerts</h2>
          {mlAlertItems.length === 0 && <div style={{ color: '#94a3b8' }}>No recent quality alerts</div>}
          {mlAlertItems.map((row, idx) => (
            <div key={`${String(row.alert_type)}-${idx}`} style={{ padding: '6px 0', borderBottom: '1px solid #1f2937' }}>
              <div style={{ fontWeight: 600 }}>{String(row.alert_type || 'unknown')}</div>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>{String(row.symbol || '-')} {String(row.timeframe || '-')}</div>
            </div>
          ))}
        </section>

        <section style={{ padding: 14, background: '#111827', borderRadius: 10, border: '1px solid #1f2937' }}>
          <h2 style={{ marginBottom: 8 }}>ML Governance: Explainability Completeness (30d)</h2>
          <div style={{ fontSize: 14, lineHeight: 1.7 }}>
            <div>Completeness rate: <strong>{Number(mlCompleteness?.completeness_rate || 0).toFixed(4)}</strong></div>
            <div>Total decisions: <strong>{mlCompleteness?.total_decisions ?? 0}</strong></div>
            <div>Incomplete: <strong>{mlCompleteness?.incomplete ?? 0}</strong></div>
          </div>
        </section>
      </div>
    </div>
  );
}

