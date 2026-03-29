'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Loader2, PlayCircle, Info } from 'lucide-react';
import { tradingApi, MonteCarloResponse } from '../../services/tradingApi';

interface MonteCarloCardProps {
    backtestId?: string;
    initialCapital?: number;
}

const BAND_CONFIGS = [
    { key: 'p5',  label: '5th %ile',  color: 'rgba(239,68,68,0.15)',   stroke: 'rgba(239,68,68,0.6)',   dash: '4 2' },
    { key: 'p25', label: '25th %ile', color: 'rgba(251,146,60,0.1)',   stroke: 'rgba(251,146,60,0.5)',  dash: '2 2' },
    { key: 'p50', label: 'Median',    color: 'rgba(34,197,94,0.18)',   stroke: 'rgba(34,197,94,0.9)',   dash: ''    },
    { key: 'p75', label: '75th %ile', color: 'rgba(251,146,60,0.1)',   stroke: 'rgba(251,146,60,0.5)',  dash: '2 2' },
    { key: 'p95', label: '95th %ile', color: 'rgba(239,68,68,0.08)',   stroke: 'rgba(239,68,68,0.4)',   dash: '4 2' },
] as const;

function FanChart({ data, initialCapital }: { data: MonteCarloResponse; initialCapital: number }) {
    const svgRef = useRef<SVGSVGElement>(null);
    const [dims, setDims] = useState({ width: 600, height: 220 });

    useEffect(() => {
        const el = svgRef.current?.parentElement;
        if (!el) return;
        const ro = new ResizeObserver(e => {
            const w = e[0].contentRect.width;
            if (w > 50) setDims({ width: w, height: 220 });
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const curves = data.percentile_curves;
    const p50 = curves['p50'] || [];
    const nSteps = p50.length;
    if (nSteps < 2) return null;

    const allValues = Object.values(curves).flat();
    const minV = Math.min(...allValues, initialCapital * 0.5);
    const maxV = Math.max(...allValues, initialCapital * 1.1);

    const PAD = { t: 16, r: 16, b: 32, l: 56 };
    const W = dims.width - PAD.l - PAD.r;
    const H = dims.height - PAD.t - PAD.b;

    const xScale = (i: number) => (i / (nSteps - 1)) * W;
    const yScale = (v: number) => H - ((v - minV) / (maxV - minV)) * H;

    const toPath = (pts: number[]) =>
        pts.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i).toFixed(1)} ${yScale(v).toFixed(1)}`).join(' ');

    // Build filled band between p5 and p95
    const p5 = curves['p5'] || [];
    const p95 = curves['p95'] || [];
    const bandPath = [
        ...p5.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i).toFixed(1)} ${yScale(v).toFixed(1)}`),
        ...[...p95].reverse().map((v, i) => `L ${xScale(p95.length - 1 - i).toFixed(1)} ${yScale(v).toFixed(1)}`),
        'Z',
    ].join(' ');

    // Y-axis ticks
    const yTicks = 4;
    const yTickValues = Array.from({ length: yTicks + 1 }, (_, i) => minV + (maxV - minV) * i / yTicks);

    // X-axis ticks (trade steps)
    const xTickCount = Math.min(5, nSteps - 1);
    const xTicks = Array.from({ length: xTickCount + 1 }, (_, i) => Math.round(i * (nSteps - 1) / xTickCount));

    return (
        <div style={{ width: '100%', overflow: 'hidden' }}>
            <svg ref={svgRef} width={dims.width} height={dims.height} style={{ display: 'block', overflow: 'visible' }}>
                <g transform={`translate(${PAD.l}, ${PAD.t})`}>
                    {/* Grid lines */}
                    {yTickValues.map((v, i) => (
                        <g key={i}>
                            <line x1={0} x2={W} y1={yScale(v)} y2={yScale(v)} stroke="rgba(255,255,255,0.05)" strokeWidth={1} />
                            <text x={-6} y={yScale(v)} textAnchor="end" dominantBaseline="middle" fill="#6b7280" fontSize={10}>
                                ${(v / 1000).toFixed(1)}k
                            </text>
                        </g>
                    ))}

                    {/* X ticks */}
                    {xTicks.map((idx, i) => (
                        <text key={i} x={xScale(idx)} y={H + 18} textAnchor="middle" fill="#6b7280" fontSize={10}>
                            T{idx}
                        </text>
                    ))}

                    {/* Initial capital line */}
                    <line
                        x1={0} x2={W}
                        y1={yScale(initialCapital)} y2={yScale(initialCapital)}
                        stroke="rgba(255,255,255,0.15)" strokeWidth={1} strokeDasharray="6 3"
                    />

                    {/* p5-p95 filled band */}
                    <path d={bandPath} fill="rgba(34,197,94,0.05)" stroke="none" />

                    {/* Percentile lines (back to front) */}
                    {([...BAND_CONFIGS]).reverse().map(({ key, stroke, dash }) => {
                        const pts = curves[key];
                        if (!pts || pts.length < 2) return null;
                        return (
                            <path
                                key={key}
                                d={toPath(pts)}
                                stroke={stroke}
                                strokeWidth={key === 'p50' ? 2.5 : 1.5}
                                fill="none"
                                strokeDasharray={dash || undefined}
                            />
                        );
                    })}

                    {/* Axes */}
                    <line x1={0} x2={W} y1={H} y2={H} stroke="rgba(255,255,255,0.1)" />
                    <line x1={0} x2={0} y1={0} y2={H} stroke="rgba(255,255,255,0.1)" />
                </g>
            </svg>

            {/* Legend */}
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 8, paddingLeft: 56 }}>
                {BAND_CONFIGS.map(({ key, label, stroke, dash }) => (
                    <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <svg width={24} height={10}>
                            <line
                                x1={0} y1={5} x2={24} y2={5}
                                stroke={stroke}
                                strokeWidth={key === 'p50' ? 2.5 : 1.5}
                                strokeDasharray={dash || undefined}
                            />
                        </svg>
                        <span style={{ fontSize: '0.7rem', color: '#9ca3af' }}>{label}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function StatCell({ label, value, color }: { label: string; value: string; color?: string }) {
    return (
        <div style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.06)',
            borderRadius: 8, padding: '10px 14px',
        }}>
            <div style={{ fontSize: '0.7rem', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>
                {label}
            </div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, fontFamily: 'monospace', color: color || '#e5e7eb' }}>
                {value}
            </div>
        </div>
    );
}

export default function MonteCarloCard({ backtestId, initialCapital = 10000 }: MonteCarloCardProps) {
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<MonteCarloResponse | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [nSims, setNSims] = useState(1000);
    const [elapsedSec, setElapsedSec] = useState(0);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        if (loading) {
            setElapsedSec(0);
            timerRef.current = setInterval(() => setElapsedSec(s => s + 1), 1000);
        } else {
            if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
        }
        return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }, [loading]);

    const run = useCallback(async () => {
        if (!backtestId) return;
        setLoading(true); setError(null);
        try {
            const res = await tradingApi.runMonteCarlo(backtestId, nSims, initialCapital);
            setResult(res);
        } catch (e: any) {
            setError(e?.response?.data?.detail || 'Monte Carlo simulation failed');
        } finally {
            setLoading(false);
        }
    }, [backtestId, nSims, initialCapital]);

    const s = result?.summary;

    return (
        <div style={{
            marginTop: 24,
            background: 'rgba(255,255,255,0.02)',
            border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: 12, padding: 20,
        }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: '0.75rem', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>
                        Monte Carlo Simulation
                    </span>
                    <span title="Randomly shuffles the trade sequence 1000× to estimate outcome distribution" style={{ cursor: 'help', color: '#4b5563' }}>
                        <Info size={13} />
                    </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <select
                        value={nSims}
                        onChange={e => setNSims(Number(e.target.value))}
                        disabled={loading || !backtestId}
                        style={{
                            background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                            borderRadius: 6, color: '#e5e7eb', fontSize: '0.8rem', padding: '4px 8px', cursor: 'pointer',
                        }}
                    >
                        <option value={100}>100 sims</option>
                        <option value={500}>500 sims</option>
                        <option value={1000}>1 000 sims</option>
                        <option value={2000}>2 000 sims</option>
                        <option value={5000}>5 000 sims</option>
                    </select>

                    <button
                        onClick={run}
                        disabled={loading || !backtestId}
                        style={{
                            display: 'flex', alignItems: 'center', gap: 6,
                            background: backtestId ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.03)',
                            border: '1px solid rgba(99,102,241,0.3)',
                            borderRadius: 6, padding: '5px 12px', cursor: backtestId && !loading ? 'pointer' : 'not-allowed',
                            color: backtestId ? '#a5b4fc' : '#4b5563', fontSize: '0.8rem', fontWeight: 600, transition: 'all 0.15s',
                        }}
                    >
                        {loading ? <Loader2 size={13} className="animate-spin" /> : <PlayCircle size={13} />}
                        {loading ? 'Running...' : 'Run Monte Carlo'}
                    </button>
                </div>
            </div>

            {!backtestId && (
                <div style={{ textAlign: 'center', color: '#4b5563', fontSize: '0.85rem', padding: '24px 0' }}>
                    Run a backtest first to enable Monte Carlo simulation
                </div>
            )}

            {error && (
                <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, padding: '10px 14px', color: '#f87171', fontSize: '0.8rem', marginBottom: 12 }}>
                    {error}
                </div>
            )}

            {loading && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '32px 0', color: '#9ca3af', fontSize: '0.85rem' }}>
                    <Loader2 size={18} className="animate-spin" style={{ color: '#818cf8' }} />
                    Running {nSims.toLocaleString()} permutations… <span style={{ fontFamily: 'monospace', color: '#93c5fd' }}>⏱ {elapsedSec}s</span>
                </div>
            )}

            {result && s && !loading && (
                <>
                    {/* Fan chart */}
                    <FanChart data={result} initialCapital={result.initial_capital} />

                    {/* Summary stats grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10, marginTop: 16 }}>
                        <StatCell label="Median Return" value={`${s.median_return_pct >= 0 ? '+' : ''}${s.median_return_pct.toFixed(2)}%`} color={s.median_return_pct >= 0 ? '#34d399' : '#f87171'} />
                        <StatCell label="Median Max DD" value={`${s.median_max_drawdown_pct.toFixed(2)}%`} color="#f97316" />
                        <StatCell label="Best case (P95)" value={`+${s.best_case_return_pct.toFixed(2)}%`} color="#34d399" />
                        <StatCell label="Worst case (P5)" value={`${s.worst_case_return_pct.toFixed(2)}%`} color="#f87171" />
                        <StatCell label="Worst DD (P95)" value={`${s.worst_case_max_drawdown_pct.toFixed(2)}%`} color="#f97316" />
                        <StatCell label="Prob. Profitable" value={`${(s.prob_profit * 100).toFixed(1)}%`} color={s.prob_profit >= 0.5 ? '#34d399' : '#f87171'} />
                        <StatCell label="Prob. Ruin (>50%DD)" value={`${(s.prob_ruin * 100).toFixed(1)}%`} color={s.prob_ruin > 0.1 ? '#ef4444' : '#9ca3af'} />
                        <StatCell label="Simulations" value={result.n_simulations.toLocaleString()} />
                    </div>
                </>
            )}
        </div>
    );
}
