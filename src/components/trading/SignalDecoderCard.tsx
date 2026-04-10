'use client';

import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, AlertTriangle, Radar } from 'lucide-react';
import styles from './trading.module.css';

type SignalDirection = 'bullish' | 'bearish' | 'neutral';
type SignalStatus = 'confirmed' | 'missing' | 'warning';

interface DecoderItem {
    title: string;
    detail: string;
    status: SignalStatus;
}

interface SignalDecoderCardProps {
    prediction: SignalDirection;
    timeframe: string;
    indicators?: Record<string, unknown> | null;
    reasons?: string[] | null;
}

function toNumber(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
}

function pickNumber(indicators: Record<string, unknown> | null | undefined, keys: string[]): number | null {
    if (!indicators) return null;
    for (const key of keys) {
        const parsed = toNumber(indicators[key]);
        if (parsed !== null) return parsed;
    }
    return null;
}

function reasonIncludesAny(reasons: string[], tokens: string[]): boolean {
    const haystack = reasons.join(' ').toLowerCase();
    return tokens.some((token) => haystack.includes(token));
}

function fmtPercent(value: number): string {
    return `${value.toFixed(1)}%`;
}

function evaluateVolume(indicators: Record<string, unknown> | null, reasons: string[]): DecoderItem {
    const ratio = pickNumber(indicators, ['volume_ratio', 'volumeRatio']);
    const zscore = pickNumber(indicators, ['volume_zscore', 'volumeZScore']);
    const hasSurgeReason = reasonIncludesAny(reasons, ['volume surge', 'volume confirms', 'high volume']);

    if (ratio !== null) {
        const surgePct = Math.max(0, (ratio - 1) * 100);
        if (ratio >= 1.3) {
            return {
                title: 'Volume confirmation',
                detail: `Volume surge +${fmtPercent(surgePct)} vs baseline.`,
                status: 'confirmed',
            };
        }
        if (ratio >= 1.05) {
            return {
                title: 'Volume confirmation',
                detail: `Volume is only mildly elevated (+${fmtPercent(surgePct)}).`,
                status: 'warning',
            };
        }
        return {
            title: 'Volume confirmation',
            detail: `Volume is below confirmation threshold (${fmtPercent(Math.max(0, ratio * 100))} of baseline).`,
            status: 'missing',
        };
    }

    if (zscore !== null) {
        if (zscore >= 1.2) {
            return {
                title: 'Volume confirmation',
                detail: `Volume spike score ${zscore.toFixed(2)} confirms participation.`,
                status: 'confirmed',
            };
        }
        if (zscore >= 0.4) {
            return {
                title: 'Volume confirmation',
                detail: `Volume spike score ${zscore.toFixed(2)} is borderline.`,
                status: 'warning',
            };
        }
    }

    if (hasSurgeReason) {
        return {
            title: 'Volume confirmation',
            detail: 'Model reasons indicate volume supports this setup.',
            status: 'confirmed',
        };
    }

    return {
        title: 'Volume confirmation',
        detail: 'No strong volume confirmation found in current snapshot.',
        status: 'warning',
    };
}

function evaluateMacd(indicators: Record<string, unknown> | null, reasons: string[], prediction: SignalDirection): DecoderItem {
    const hist = pickNumber(indicators, ['macd_histogram', 'macdHistogram']);
    const hasMacdConflict = reasonIncludesAny(reasons, ['macd not', 'macd divergence', 'macd weak']);

    if (hist !== null) {
        const epsilon = 0.000001;
        if (prediction === 'bullish') {
            if (hist > epsilon) return { title: 'MACD confirmation', detail: `MACD histogram is positive (${hist.toFixed(6)}).`, status: 'confirmed' };
            if (Math.abs(hist) <= epsilon) return { title: 'MACD confirmation', detail: 'MACD is flat and not confirmed yet.', status: 'warning' };
            return { title: 'MACD confirmation', detail: `MACD histogram is negative (${hist.toFixed(6)}).`, status: 'missing' };
        }
        if (prediction === 'bearish') {
            if (hist < -epsilon) return { title: 'MACD confirmation', detail: `MACD histogram is negative (${hist.toFixed(6)}).`, status: 'confirmed' };
            if (Math.abs(hist) <= epsilon) return { title: 'MACD confirmation', detail: 'MACD is flat and not confirmed yet.', status: 'warning' };
            return { title: 'MACD confirmation', detail: `MACD histogram is positive (${hist.toFixed(6)}).`, status: 'missing' };
        }
        if (Math.abs(hist) <= epsilon) {
            return { title: 'MACD confirmation', detail: 'MACD is neutral for a wait setup.', status: 'confirmed' };
        }
        return { title: 'MACD confirmation', detail: `MACD bias (${hist.toFixed(6)}) suggests directional pressure.`, status: 'warning' };
    }

    if (hasMacdConflict) {
        return {
            title: 'MACD confirmation',
            detail: 'Model reasons flag MACD as not fully confirmed.',
            status: 'missing',
        };
    }

    return {
        title: 'MACD confirmation',
        detail: 'MACD data unavailable in this snapshot.',
        status: 'warning',
    };
}

function evaluateRsi(indicators: Record<string, unknown> | null, prediction: SignalDirection): DecoderItem {
    const rsi = pickNumber(indicators, ['rsi', 'rsi_14', 'rsi14']);
    if (rsi === null) {
        return {
            title: 'RSI regime',
            detail: 'RSI signal unavailable.',
            status: 'warning',
        };
    }

    if (prediction === 'bullish') {
        if (rsi >= 50 && rsi <= 70) return { title: 'RSI regime', detail: `RSI ${rsi.toFixed(1)} supports bullish continuation.`, status: 'confirmed' };
        if (rsi > 70) return { title: 'RSI regime', detail: `RSI ${rsi.toFixed(1)} is overbought, momentum risk is higher.`, status: 'warning' };
        return { title: 'RSI regime', detail: `RSI ${rsi.toFixed(1)} is below bullish regime.`, status: 'missing' };
    }

    if (prediction === 'bearish') {
        if (rsi <= 50 && rsi >= 30) return { title: 'RSI regime', detail: `RSI ${rsi.toFixed(1)} supports downside pressure.`, status: 'confirmed' };
        if (rsi < 30) return { title: 'RSI regime', detail: `RSI ${rsi.toFixed(1)} is oversold and rebound risk exists.`, status: 'warning' };
        return { title: 'RSI regime', detail: `RSI ${rsi.toFixed(1)} is too high for bearish confirmation.`, status: 'missing' };
    }

    if (rsi >= 40 && rsi <= 60) {
        return { title: 'RSI regime', detail: `RSI ${rsi.toFixed(1)} is neutral and supports wait stance.`, status: 'confirmed' };
    }
    return { title: 'RSI regime', detail: `RSI ${rsi.toFixed(1)} indicates directional pressure despite wait setup.`, status: 'warning' };
}

function evaluateTrend(indicators: Record<string, unknown> | null, reasons: string[], prediction: SignalDirection): DecoderItem {
    const hasMaCross = reasonIncludesAny(reasons, ['golden cross', 'death cross', 'ma crossover', 'moving average']);
    const return1 = pickNumber(indicators, ['return_1', 'return1']);
    const return3 = pickNumber(indicators, ['return_3', 'return3']);

    if (hasMaCross) {
        return {
            title: 'Moving-average trend alignment',
            detail: 'Crossover language detected in model rationale.',
            status: 'confirmed',
        };
    }

    if (return1 !== null && return3 !== null) {
        const sameDirection = (return1 >= 0 && return3 >= 0) || (return1 <= 0 && return3 <= 0);
        if (prediction === 'bullish' && sameDirection && return1 > 0) {
            return { title: 'Trend alignment', detail: `Short-term returns are aligned upward (${return1.toFixed(3)}, ${return3.toFixed(3)}).`, status: 'confirmed' };
        }
        if (prediction === 'bearish' && sameDirection && return1 < 0) {
            return { title: 'Trend alignment', detail: `Short-term returns are aligned downward (${return1.toFixed(3)}, ${return3.toFixed(3)}).`, status: 'confirmed' };
        }
        if (!sameDirection) {
            return { title: 'Trend alignment', detail: 'Short-term trend is mixed across windows.', status: 'warning' };
        }
        return { title: 'Trend alignment', detail: 'Trend does not fully match directional call.', status: 'missing' };
    }

    return {
        title: 'Trend alignment',
        detail: 'Trend crossover evidence is limited in this snapshot.',
        status: 'warning',
    };
}

function evaluateHigherTimeframeConflict(reasons: string[], timeframe: string): DecoderItem | null {
    const hasConflict = reasonIncludesAny(reasons, ['conflict', 'higher timeframe', '4h', 'divergence']);
    if (!hasConflict) return null;

    return {
        title: 'Higher timeframe context',
        detail: `Potential conflict with higher timeframe context while operating on ${timeframe}.`,
        status: 'warning',
    };
}

function statusIcon(status: SignalStatus) {
    if (status === 'confirmed') return <CheckCircle2 size={14} />;
    if (status === 'missing') return <XCircle size={14} />;
    return <AlertTriangle size={14} />;
}

function statusClass(status: SignalStatus): string {
    if (status === 'confirmed') return styles.decoderItemConfirmed;
    if (status === 'missing') return styles.decoderItemMissing;
    return styles.decoderItemWarning;
}

function strengthLabel(confirmed: number, total: number): 'weak' | 'moderate' | 'strong' {
    if (total <= 0) return 'weak';
    const ratio = confirmed / total;
    if (ratio >= 0.75) return 'strong';
    if (ratio >= 0.5) return 'moderate';
    return 'weak';
}

function mapStrengthCopy(strength: 'weak' | 'moderate' | 'strong'): string {
    if (strength === 'strong') return 'STRONG (high-conviction setup)';
    if (strength === 'moderate') return 'MODERATE (not high-conviction)';
    return 'WEAK (insufficient confirmation)';
}

export default function SignalDecoderCard({
    prediction,
    timeframe,
    indicators,
    reasons,
}: SignalDecoderCardProps) {
    const normalizedReasons = Array.isArray(reasons)
        ? reasons.filter((reason): reason is string => typeof reason === 'string' && reason.trim().length > 0)
        : [];

    const coreItems: DecoderItem[] = [
        evaluateTrend(indicators || null, normalizedReasons, prediction),
        evaluateVolume(indicators || null, normalizedReasons),
        evaluateMacd(indicators || null, normalizedReasons, prediction),
        evaluateRsi(indicators || null, prediction),
    ];

    const optionalConflict = evaluateHigherTimeframeConflict(normalizedReasons, timeframe);
    const allItems = optionalConflict ? [...coreItems, optionalConflict] : coreItems;

    const confirmed = coreItems.filter((item) => item.status === 'confirmed').length;
    const total = coreItems.length;
    const strength = strengthLabel(confirmed, total);

    return (
        <motion.div
            className={styles.decoderCard}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
        >
            <div className={styles.decoderHeader}>
                <div className={styles.decoderIconWrap}>
                    <Radar size={14} />
                </div>
                <div>
                    <div className={styles.decoderTitle}>Signal Decoder</div>
                    <div className={styles.decoderSubtitle}>Which indicators align and which do not</div>
                </div>
            </div>

            <div className={styles.decoderList}>
                {allItems.map((item) => (
                    <div key={item.title} className={`${styles.decoderItem} ${statusClass(item.status)}`}>
                        <span className={styles.decoderStatusIcon}>{statusIcon(item.status)}</span>
                        <div>
                            <div className={styles.decoderItemTitle}>{item.title}</div>
                            <div className={styles.decoderItemDetail}>{item.detail}</div>
                        </div>
                    </div>
                ))}
            </div>

            <div className={styles.decoderSummary}>
                <div className={styles.decoderSummaryLine}>Alignment: <strong>{confirmed}/{total}</strong> indicators confirmed</div>
                <div className={styles.decoderSummaryLine}>Strength: <strong>{mapStrengthCopy(strength)}</strong></div>
            </div>
        </motion.div>
    );
}
