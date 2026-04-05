'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, CalendarClock, Grid3X3, RefreshCw } from 'lucide-react';
import {
    tradingApi,
    type RegimeComparisonItem,
    type PerformanceHeatmapsResponse,
    type WeeklyAnalyticsReport,
} from '@/services/tradingApi';
import styles from './trading.module.css';

interface AnalyticsPerformanceIntelligenceProps {
    symbol: string;
    timeframe: string;
}

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function bucketColor(avgPnl: number): string {
    if (avgPnl > 0.75) return 'rgba(34, 197, 94, 0.45)';
    if (avgPnl > 0.15) return 'rgba(34, 197, 94, 0.25)';
    if (avgPnl < -0.75) return 'rgba(239, 68, 68, 0.45)';
    if (avgPnl < -0.15) return 'rgba(239, 68, 68, 0.25)';
    return 'rgba(156, 163, 175, 0.2)';
}

export default function AnalyticsPerformanceIntelligence({ symbol, timeframe }: AnalyticsPerformanceIntelligenceProps) {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [regimes, setRegimes] = useState<RegimeComparisonItem[]>([]);
    const [heatmaps, setHeatmaps] = useState<PerformanceHeatmapsResponse | null>(null);
    const [weeklyReports, setWeeklyReports] = useState<WeeklyAnalyticsReport[]>([]);
    const [generating, setGenerating] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const results = await Promise.allSettled([
                tradingApi.getBacktestRegimeComparison({ symbol, timeframe, limit: 400 }),
                tradingApi.getBacktestPerformanceHeatmaps({ limit: 600 }),
                tradingApi.getBacktestWeeklyReports(8),
            ]);
            if (results[0].status === 'fulfilled') setRegimes(Array.isArray(results[0].value?.items) ? results[0].value.items : []);
            if (results[1].status === 'fulfilled') setHeatmaps(results[1].value || null);
            if (results[2].status === 'fulfilled') setWeeklyReports(Array.isArray(results[2].value?.items) ? results[2].value.items : []);
            const failed = results.filter(r => r.status === 'rejected');
            if (failed.length === results.length) setError('Unable to load performance intelligence data.');
        } catch (e) {
            console.error('Failed to load performance intelligence:', e);
            setError('Unable to load performance intelligence data.');
        } finally {
            setLoading(false);
        }
    }, [symbol, timeframe]);

    useEffect(() => {
        load();
    }, [load]);

    const latestReport = weeklyReports[0] || null;

    const hourCells = useMemo(() => {
        const rows = heatmaps?.hour_of_day || [];
        const byKey = new Map(rows.map((item) => [Number(item.key), item]));
        return Array.from({ length: 24 }, (_, h) => {
            const bucket = byKey.get(h);
            return {
                label: String(h).padStart(2, '0'),
                count: bucket?.count || 0,
                avg: bucket?.avg_pnl_pct || 0,
            };
        });
    }, [heatmaps]);

    const dayCells = useMemo(() => {
        const rows = heatmaps?.day_of_week || [];
        const byKey = new Map(rows.map((item) => [Number(item.key), item]));
        return Array.from({ length: 7 }, (_, d) => {
            const bucket = byKey.get(d);
            return {
                label: WEEK_DAYS[d],
                count: bucket?.count || 0,
                avg: bucket?.avg_pnl_pct || 0,
            };
        });
    }, [heatmaps]);

    const generateWeekly = async () => {
        setGenerating(true);
        setError('');
        try {
            const report = await tradingApi.generateBacktestWeeklyReport(7);
            if (report?.trigger === 'fallback') {
                setError('Backend weekly-report generation is unavailable right now; showing the latest available or local fallback report.');
            }
            await load();
        } catch (e) {
            console.error('Failed to generate weekly report:', e);
            setError('Weekly report generation failed.');
        } finally {
            setGenerating(false);
        }
    };

    return (
        <motion.div className={styles.card} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Analytics & Performance Intelligence</span>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button className={styles.refreshBtn} onClick={load} disabled={loading}>
                        <RefreshCw size={12} /> Refresh
                    </button>
                    <button className={styles.refreshBtn} onClick={generateWeekly} disabled={generating}>
                        <CalendarClock size={12} /> {generating ? 'Generating...' : 'Generate Weekly'}
                    </button>
                </div>
            </div>

            {error && <div style={{ color: '#f59e0b', fontSize: '0.8rem', marginBottom: 10 }}>{error}</div>}

            <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: 14 }}>
                <div style={{ border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: '#cbd5e1', fontSize: '0.82rem', fontWeight: 700 }}>
                        <Activity size={14} /> Regime Comparison
                    </div>
                    {loading ? (
                        <div style={{ color: '#9ca3af', fontSize: '0.8rem' }}>Loading regimes...</div>
                    ) : regimes.length === 0 ? (
                        <div style={{ color: '#9ca3af', fontSize: '0.8rem' }}>No regime analytics yet.</div>
                    ) : (
                        <div style={{ display: 'grid', gap: 8 }}>
                            {regimes.map((item) => (
                                <div key={item.regime} style={{
                                    display: 'grid',
                                    gridTemplateColumns: '1fr auto auto auto',
                                    gap: 8,
                                    alignItems: 'center',
                                    fontSize: '0.75rem',
                                    padding: '7px 8px',
                                    border: '1px solid rgba(255,255,255,0.06)',
                                    borderRadius: 8,
                                }}>
                                    <span style={{ color: '#e5e7eb', fontWeight: 700, textTransform: 'capitalize' }}>
                                        {item.regime.replace('_', ' ')}
                                    </span>
                                    <span style={{ color: '#9ca3af' }}>n={item.count}</span>
                                    <span style={{ color: item.avg_total_return_pct >= 0 ? '#22c55e' : '#ef4444' }}>
                                        Ret {item.avg_total_return_pct.toFixed(2)}%
                                    </span>
                                    <span style={{ color: '#93c5fd' }}>Sharpe {item.avg_sharpe_ratio.toFixed(2)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div style={{ border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: '#cbd5e1', fontSize: '0.82rem', fontWeight: 700 }}>
                        <CalendarClock size={14} /> Weekly Report
                    </div>
                    {!latestReport ? (
                        <div style={{ color: '#9ca3af', fontSize: '0.8rem' }}>No weekly report yet. Generate one now.</div>
                    ) : (
                        <div style={{ display: 'grid', gap: 6, fontSize: '0.76rem' }}>
                            <div style={{ color: '#9ca3af' }}>
                                Period: {new Date(latestReport.period.start).toLocaleDateString()} - {new Date(latestReport.period.end).toLocaleDateString()}
                            </div>
                            <div style={{ color: '#e5e7eb' }}>Backtests: {latestReport.summary.total_backtests}</div>
                            <div style={{ color: '#e5e7eb' }}>Trades: {latestReport.summary.total_trades}</div>
                            <div style={{ color: latestReport.summary.avg_total_return_pct >= 0 ? '#22c55e' : '#ef4444' }}>
                                Avg Return: {latestReport.summary.avg_total_return_pct.toFixed(2)}%
                            </div>
                            <div style={{ color: '#93c5fd' }}>Avg Sharpe: {latestReport.summary.avg_sharpe_ratio.toFixed(2)}</div>
                            <div style={{ color: '#fbbf24' }}>
                                Best: {latestReport.best_backtest?.symbol || '-'} {latestReport.best_backtest?.total_return_pct?.toFixed(2) || '0.00'}%
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div style={{ marginTop: 14, border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: '#cbd5e1', fontSize: '0.82rem', fontWeight: 700 }}>
                    <Grid3X3 size={14} /> Performance Heatmaps
                </div>

                <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginBottom: 8 }}>
                    Coverage: hour of day, day of week, timeframe, asset | Trades analyzed: {heatmaps?.total_trades ?? 0}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                        <div style={{ fontSize: '0.72rem', color: '#9ca3af', marginBottom: 6 }}>Hour of Day</div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 4 }}>
                            {hourCells.map((cell) => (
                                <div key={cell.label} title={`${cell.label}:00 | avg ${cell.avg.toFixed(2)}% | n=${cell.count}`} style={{
                                    background: bucketColor(cell.avg),
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    borderRadius: 5,
                                    textAlign: 'center',
                                    padding: '4px 2px',
                                    fontSize: '0.64rem',
                                    color: '#e5e7eb',
                                }}>
                                    {cell.label}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div>
                        <div style={{ fontSize: '0.72rem', color: '#9ca3af', marginBottom: 6 }}>Day of Week</div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
                            {dayCells.map((cell) => (
                                <div key={cell.label} title={`${cell.label} | avg ${cell.avg.toFixed(2)}% | n=${cell.count}`} style={{
                                    background: bucketColor(cell.avg),
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    borderRadius: 5,
                                    textAlign: 'center',
                                    padding: '7px 2px',
                                    fontSize: '0.64rem',
                                    color: '#e5e7eb',
                                }}>
                                    {cell.label}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
                    <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>
                        <div style={{ marginBottom: 4 }}>By Timeframe</div>
                        {(heatmaps?.timeframe || []).slice(0, 8).map((row) => (
                            <div key={String(row.key)} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                                <span style={{ color: '#e5e7eb' }}>{row.key}</span>
                                <span style={{ color: row.avg_pnl_pct >= 0 ? '#22c55e' : '#ef4444' }}>{row.avg_pnl_pct.toFixed(2)}%</span>
                            </div>
                        ))}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>
                        <div style={{ marginBottom: 4 }}>By Asset</div>
                        {(heatmaps?.asset || []).slice(0, 8).map((row) => (
                            <div key={String(row.key)} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                                <span style={{ color: '#e5e7eb' }}>{row.key}</span>
                                <span style={{ color: row.avg_pnl_pct >= 0 ? '#22c55e' : '#ef4444' }}>{row.avg_pnl_pct.toFixed(2)}%</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </motion.div>
    );
}
