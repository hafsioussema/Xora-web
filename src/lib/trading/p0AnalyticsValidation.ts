import type { P0AnalyticsReference } from '@/services/tradingApi';

export function buildP0ValidationSignature(payload: P0AnalyticsReference): string {
    const curve = Array.isArray(payload.equity_curve) ? payload.equity_curve : [];
    const lastEquity = curve.length > 0 ? Number(curve[curve.length - 1]?.equity || 0) : 0;
    const minDrawdown = curve.reduce((acc, point) => {
        const value = Number(point?.drawdown_pct || 0);
        return Math.min(acc, value);
    }, 0);

    return [
        `wr=${Number(payload.kpis.win_rate || 0).toFixed(4)}`,
        `mdd=${Number(payload.kpis.max_drawdown_pct || 0).toFixed(4)}`,
        `exp=${Number(payload.kpis.expectancy || 0).toFixed(4)}`,
        `pf=${Number(payload.kpis.profit_factor || 0).toFixed(4)}`,
        `points=${curve.length}`,
        `last=${lastEquity.toFixed(2)}`,
        `min_dd=${minDrawdown.toFixed(4)}`,
    ].join('|');
}

export function validateP0ReferencePayload(payload: unknown): payload is P0AnalyticsReference {
    if (!payload || typeof payload !== 'object') return false;

    const maybe = payload as Partial<P0AnalyticsReference>;
    if (maybe.dataset_id !== 'analytics_p0_reference_v1') return false;
    if (maybe.schema_version !== '1.0') return false;
    if (maybe.fixed_dataset !== true) return false;

    const kpis = maybe.kpis;
    if (!kpis || typeof kpis !== 'object') return false;

    const requiredNumbers = [
        Number((kpis as any).win_rate),
        Number((kpis as any).max_drawdown_pct),
        Number((kpis as any).expectancy),
        Number((kpis as any).profit_factor),
    ];
    if (requiredNumbers.some((v) => Number.isNaN(v))) return false;

    if (!Array.isArray(maybe.equity_curve) || maybe.equity_curve.length === 0) return false;

    return typeof maybe.validation_signature === 'string' && maybe.validation_signature.length > 0;
}

export function isP0ApiUiConsistent(payload: P0AnalyticsReference): boolean {
    return buildP0ValidationSignature(payload) === payload.validation_signature;
}
