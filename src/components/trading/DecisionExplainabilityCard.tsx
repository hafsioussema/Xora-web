'use client';

import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { Info, Target, Settings, ShieldAlert, GitBranch } from 'lucide-react';
import type { DecisionExplainabilityStandard } from '@/services/tradingApi';
import styles from './trading.module.css';

interface DecisionExplainabilityCardProps {
    data: DecisionExplainabilityStandard | null;
    loading: boolean;
    error?: string;
}

const GLOSSARY: Record<string, string> = {
    drawdown: 'Drawdown: baisse du portefeuille depuis son plus haut historique, en pourcentage.',
    'risk score': 'Risk Score: score synthétique du risque global de la position (volatilité, exposition, dérive).',
    volatility: 'Volatility: amplitude des variations de prix. Plus elle est élevée, plus le risque est élevé.',
    confidence: 'Confidence: niveau de certitude estimé du modèle pour ce signal.',
    'position size': 'Position Size: part du capital allouée à la position.',
    slippage: 'Slippage: écart entre le prix attendu et le prix réellement exécuté.',
};

function explainLineParts(line: string): Array<{ text: string; term?: string }> {
    const entries = Object.keys(GLOSSARY);
    const lowered = line.toLowerCase();
    let firstIndex = Number.MAX_SAFE_INTEGER;
    let matchedTerm = '';

    for (const term of entries) {
        const idx = lowered.indexOf(term);
        if (idx >= 0 && idx < firstIndex) {
            firstIndex = idx;
            matchedTerm = term;
        }
    }

    if (!matchedTerm || firstIndex === Number.MAX_SAFE_INTEGER) {
        return [{ text: line }];
    }

    const before = line.slice(0, firstIndex);
    const match = line.slice(firstIndex, firstIndex + matchedTerm.length);
    const after = line.slice(firstIndex + matchedTerm.length);
    return [
        ...(before ? [{ text: before }] : []),
        { text: match, term: matchedTerm },
        ...(after ? explainLineParts(after) : []),
    ];
}

export default function DecisionExplainabilityCard({ data, loading, error }: DecisionExplainabilityCardProps) {
    const [activeTerm, setActiveTerm] = useState<string>('');

    const tooltipText = useMemo(() => {
        if (!activeTerm) return '';
        return GLOSSARY[activeTerm] || '';
    }, [activeTerm]);

    const renderInteractiveLine = (line: string, key: string) => {
        const parts = explainLineParts(line);
        return (
            <div key={key} style={{ marginBottom: 6, lineHeight: 1.5 }}>
                <span style={{ color: '#6366f1', marginRight: 8, opacity: 0.7 }}>•</span>
                {parts.map((part, idx) => {
                    if (!part.term) return <span key={`${key}-${idx}`}>{part.text}</span>;
                    return (
                        <span
                            key={`${key}-${idx}`}
                            title={GLOSSARY[part.term]}
                            onMouseEnter={() => setActiveTerm(part.term || '')}
                            onMouseLeave={() => setActiveTerm('')}
                            style={{
                                color: '#93c5fd',
                                cursor: 'help',
                                borderBottom: '1px dashed rgba(147, 197, 253, 0.5)',
                                paddingBottom: 1,
                            }}
                        >
                            {part.text}
                        </span>
                    );
                })}
            </div>
        );
    };

    const SectionCard = ({ title, icon, children }: { title: string, icon: React.ReactNode, children: React.ReactNode }) => (
        <div style={{
            background: 'rgba(255,255,255,0.02)',
            border: '1px solid rgba(255,255,255,0.05)',
            borderRadius: 8,
            padding: 12
        }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#9ca3af', fontSize: '0.72rem', letterSpacing: '0.05em', marginBottom: 12 }}>
                {icon}
                {title.toUpperCase()}
            </div>
            {children}
        </div>
    );

    return (
        <motion.div
            className={styles.card}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
        >
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Explainability Standard</span>
                <span className={styles.p0KpiSource}>Full rationale breakdown</span>
            </div>

            {loading && <div style={{ color: '#9ca3af', fontSize: '0.82rem' }}>Loading explainability...</div>}
            {!loading && error && <div style={{ color: '#f59e0b', fontSize: '0.8rem', padding: '12px', background: 'rgba(245, 158, 11, 0.1)', borderRadius: 8 }}>{error}</div>}

            {!loading && !error && !data && (
                <div style={{ color: '#9ca3af', fontSize: '0.8rem', textAlign: 'center', padding: '16px 0' }}>
                    <Info size={24} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
                    No decision explainability available yet.
                </div>
            )}

            {!loading && data && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {tooltipText && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            style={{ fontSize: '0.78rem', color: '#93c5fd', background: 'rgba(147,197,253,0.1)', border: '1px solid rgba(147,197,253,0.2)', borderRadius: 6, padding: '8px 12px', display: 'flex', gap: 8, alignItems: 'flex-start' }}
                        >
                            <Info size={14} style={{ marginTop: 2, flexShrink: 0 }} />
                            {tooltipText}
                        </motion.div>
                    )}

                    <SectionCard title="Why Now" icon={<Target size={14} />}>
                        <div style={{ fontSize: '0.82rem', color: '#e5e7eb' }}>
                            {data.why_now.map((line, idx) => renderInteractiveLine(line, `wn-${idx}`))}
                        </div>
                    </SectionCard>

                    <SectionCard title="Why Size" icon={<Settings size={14} />}>
                        <div style={{ fontSize: '0.82rem', color: '#e5e7eb', marginBottom: 8, background: 'rgba(0,0,0,0.2)', padding: '6px 10px', borderRadius: 4, display: 'inline-flex', gap: 12 }}>
                            <span><strong>Action:</strong> <span style={{ color: '#cbd5e1' }}>{String(data.why_size?.action || 'wait').toUpperCase()}</span></span>
                            <span><strong>Size:</strong> <span style={{ color: '#cbd5e1' }}>{Number(data.why_size?.position_size_pct || 0).toFixed(2)}%</span></span>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: '#e5e7eb' }}>
                            {(data.why_size?.rationale || []).map((line, idx) => renderInteractiveLine(line, `ws-${idx}`))}
                        </div>
                    </SectionCard>

                    <SectionCard title="Why Risk" icon={<ShieldAlert size={14} />}>
                        <div style={{ fontSize: '0.82rem', color: '#e5e7eb', marginBottom: 8, background: 'rgba(0,0,0,0.2)', padding: '6px 10px', borderRadius: 4, display: 'inline-flex', gap: 12 }}>
                            <span><strong>Risk Gate:</strong> <span style={{ color: data.why_risk?.risk_gate_status === 'blocked' ? '#ef4444' : data.why_risk?.risk_gate_status === 'adjusted' ? '#f59e0b' : '#22c55e' }}>{String(data.why_risk?.risk_gate_status || 'pass').toUpperCase()}</span></span>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: '#e5e7eb' }}>
                            {(data.why_risk?.blocked_reasons || []).map((line, idx) => renderInteractiveLine(line, `wr-${idx}`))}
                        </div>
                    </SectionCard>

                    <SectionCard title="Why Not Alternative" icon={<GitBranch size={14} />}>
                        {Array.isArray(data.why_not_alternative) && data.why_not_alternative.length > 0 ? (
                            <div style={{ fontSize: '0.82rem', color: '#e5e7eb' }}>
                                {data.why_not_alternative.map((line, idx) => (
                                    renderInteractiveLine(line, `wna-${idx}`)
                                ))}
                            </div>
                        ) : (
                            <div style={{ fontSize: '0.82rem', color: '#9ca3af', fontStyle: 'italic' }}>No alternative rationale available.</div>
                        )}
                    </SectionCard>
                </div>
            )}
        </motion.div>
    );
}
