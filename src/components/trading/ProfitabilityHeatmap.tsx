'use client';

import { useState, useEffect, useCallback } from 'react';
import { BarChart2, Loader2, RefreshCw, Info } from 'lucide-react';
import { tradingApi, PerformanceHeatmapsResponse, HeatmapBucket } from '../../services/tradingApi';

interface ProfitabilityHeatmapProps {
    symbol?: string;
    timeframe?: string;
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOUR_LABELS = Array.from({ length: 24 }, (_, i) => `${i}h`);

/**
 * Compute a background color based on avg_pnl_pct relative to the min/max of the dataset.
 */
function pnlToColor(pnl: number, min: number, max: number, hasData: boolean): string {
    if (!hasData) return 'rgba(255,255,255,0.02)';
    if (pnl === 0 && min === 0 && max === 0) return 'rgba(255,255,255,0.04)';

    const range = Math.max(Math.abs(min), Math.abs(max), 0.001);
    const norm = Math.max(-1, Math.min(1, pnl / range)); // -1 to +1

    if (norm < 0) {
        const intensity = Math.abs(norm);
        return `rgba(239,68,68,${(0.1 + intensity * 0.6).toFixed(2)})`;
    } else {
        const intensity = norm;
        return `rgba(34,197,94,${(0.1 + intensity * 0.6).toFixed(2)})`;
    }
}

function pnlToTextColor(pnl: number): string {
    if (pnl > 0) return '#34d399';
    if (pnl < 0) return '#f87171';
    return '#9ca3af';
}

interface HeatCell {
    label: string;
    pnl: number;
    count: number;
    hasData: boolean;
}

function buildHeatCells(buckets: HeatmapBucket[], labels: string[]): HeatCell[] {
    const map = new Map<string | number, HeatmapBucket>(buckets.map(b => [b.key, b]));
    return labels.map((label, i) => {
        const row = map.get(i) ?? map.get(String(i)) ?? null;
        return {
            label,
            pnl: row?.avg_pnl_pct ?? 0,
            count: row?.count ?? 0,
            hasData: (row?.count ?? 0) > 0,
        };
    });
}

function HeatRow({ cells, title, min, max, noun }: { cells: HeatCell[]; title: string; min: number; max: number; noun: string }) {
    const [tooltip, setTooltip] = useState<{ idx: number; x: number; y: number } | null>(null);

    return (
        <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: '0.75rem', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10, fontWeight: 700 }}>
                {title}
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', position: 'relative' }}>
                {cells.map((cell, i) => (
                    <div
                        key={i}
                        onMouseEnter={e => setTooltip({ idx: i, x: e.clientX, y: e.clientY })}
                        onMouseLeave={() => setTooltip(null)}
                        style={{
                            flex: '1 1 0',
                            minWidth: 32,
                            height: 54,
                            borderRadius: 8,
                            background: pnlToColor(cell.pnl, min, max, cell.hasData),
                            border: '1px solid rgba(255,255,255,0.06)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: cell.hasData ? 'pointer' : 'default',
                            transition: 'all 0.15s ease-out',
                            transform: tooltip?.idx === i ? 'scale(1.1)' : 'scale(1)',
                            zIndex: tooltip?.idx === i ? 10 : 1,
                            boxShadow: tooltip?.idx === i ? '0 4px 12px rgba(0,0,0,0.5)' : 'none',
                        }}
                    >
                        <span style={{ fontSize: '0.65rem', color: '#d1d5db', lineHeight: 1 }}>{cell.label}</span>
                        {cell.hasData ? (
                            <span style={{ fontSize: '0.7rem', fontWeight: 700, color: pnlToTextColor(cell.pnl), lineHeight: 1, marginTop: 4 }}>
                                {cell.pnl > 0 ? '+' : ''}{cell.pnl.toFixed(1)}%
                            </span>
                        ) : (
                            <span style={{ fontSize: '0.7rem', color: '#4b5563', lineHeight: 1, marginTop: 4 }}>·</span>
                        )}
                    </div>
                ))}

                {/* Beginner friendly conversational tooltip */}
                {tooltip !== null && cells[tooltip.idx] && (
                    <div style={{
                        position: 'fixed', top: tooltip.y - 70, left: tooltip.x - 100,
                        background: '#1f2937', border: '1px solid rgba(255,255,255,0.15)',
                        borderRadius: 8, padding: '10px 14px', zIndex: 9999,
                        fontSize: '0.8rem', color: '#e5e7eb', pointerEvents: 'none',
                        boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
                        width: 220,
                        lineHeight: 1.4,
                    }}>
                        {!cells[tooltip.idx].hasData ? (
                            <span>No trades have been completed during <strong>{cells[tooltip.idx].label}</strong> timeframe yet.</span>
                        ) : (
                            <span>
                                At <strong>{cells[tooltip.idx].label}</strong>, you made an average {cells[tooltip.idx].pnl >= 0 ? 'profit' : 'loss'} of <strong style={{ color: pnlToTextColor(cells[tooltip.idx].pnl) }}>{cells[tooltip.idx].pnl > 0 ? '+' : ''}{cells[tooltip.idx].pnl.toFixed(2)}%</strong> across {cells[tooltip.idx].count} trades.
                            </span>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

function BeginnerLegend() {
    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 20, padding: '12px', background: 'rgba(255,255,255,0.02)', borderRadius: 8, border: '1px dashed rgba(255,255,255,0.1)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 14, height: 14, borderRadius: 4, background: 'rgba(239,68,68,0.6)' }} />
                <span style={{ fontSize: '0.75rem', color: '#e5e7eb' }}>Consistent Losses</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 14, height: 14, borderRadius: 4, background: 'rgba(255,255,255,0.08)' }} />
                <span style={{ fontSize: '0.75rem', color: '#e5e7eb' }}>Neutral / No Data</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 14, height: 14, borderRadius: 4, background: 'rgba(34,197,94,0.6)' }} />
                <span style={{ fontSize: '0.75rem', color: '#e5e7eb' }}>Strong Profits</span>
            </div>
        </div>
    );
}

export default function ProfitabilityHeatmap({ symbol, timeframe }: ProfitabilityHeatmapProps) {
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<PerformanceHeatmapsResponse | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true); setError(null);
        try {
            const res = await tradingApi.getPerformanceHeatmaps(symbol, timeframe, 300);
            setData(res);
        } catch {
            setError('Could not load heatmap data');
        } finally {
            setLoading(false);
        }
    }, [symbol, timeframe]);

    useEffect(() => { load(); }, [load]);

    // Compute global min/max for color scale relative weighting
    const allPnls = data
        ? [...data.hour_of_day, ...data.day_of_week].filter(b => b.count > 0).map(b => b.avg_pnl_pct)
        : [];
    const globalMin = allPnls.length ? Math.min(...allPnls) : -1;
    const globalMax = allPnls.length ? Math.max(...allPnls) : 1;

    const hourCells = data ? buildHeatCells(data.hour_of_day, HOUR_LABELS) : [];
    const dayCells  = data ? buildHeatCells(data.day_of_week,  DAY_LABELS)  : [];

    return (
        <div style={{
            marginTop: 24,
            background: 'rgba(255,255,255,0.02)',
            border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: 12, padding: 20,
        }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <BarChart2 size={16} color="#818cf8" />
                    <span style={{ fontSize: '0.85rem', color: '#e5e7eb', fontWeight: 600 }}>
                        Best Execution Windows
                    </span>
                    {data && (
                        <span style={{ fontSize: '0.7rem', background: 'rgba(99,102,241,0.12)', color: '#a5b4fc', padding: '2px 8px', borderRadius: 12 }}>
                            {data.total_trades} trades analyzed
                        </span>
                    )}
                </div>
                <button
                    onClick={load}
                    disabled={loading}
                    style={{
                        background: 'none', border: 'none', cursor: loading ? 'wait' : 'pointer',
                        color: '#6b7280', padding: 4, display: 'flex', alignItems: 'center',
                    }}
                    title="Refresh heatmap"
                >
                    <RefreshCw size={14} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
                </button>
            </div>

            {/* Beginner Educational Tip */}
            <div style={{ display: 'flex', gap: 10, background: 'rgba(59, 130, 246, 0.08)', padding: '12px 14px', borderRadius: 8, marginBottom: 20, borderTop: '2px solid rgba(59, 130, 246, 0.4)' }}>
                <Info size={18} color="#60a5fa" style={{ flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: '0.8rem', color: '#d1d5db', lineHeight: 1.5 }}>
                    <strong style={{ color: '#93c5fd' }}>How to use this:</strong> Determine the exact days and hours where your trading strategy generates the most profits. Hover over any block to see your detailed average return. Try to concentrate your trades on green windows!
                </div>
            </div>

            {loading && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '32px 0', color: '#9ca3af', fontSize: '0.85rem' }}>
                    <Loader2 size={18} style={{ animation: 'spin 1s linear infinite', color: '#818cf8' }} />
                    Analyzing your trade history...
                </div>
            )}

            {error && !loading && (
                <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, padding: '10px 14px', color: '#f87171', fontSize: '0.8rem' }}>
                    {error}
                </div>
            )}

            {data && !loading && (
                <>
                    {data.total_trades === 0 ? (
                        <div style={{ textAlign: 'center', color: '#4b5563', fontSize: '0.85rem', padding: '30px 0' }}>
                            No completed backtest trades found. Run a backtest below to populate data!
                        </div>
                    ) : (
                        <>
                            <BeginnerLegend />
                            <HeatRow cells={dayCells} noun="Days" title="Which Days are most profitable?" min={globalMin} max={globalMax} />
                            <HeatRow cells={hourCells} noun="Hours" title="Which Hours of the day are most profitable?" min={globalMin} max={globalMax} />
                        </>
                    )}
                </>
            )}
        </div>
    );
}
