'use client';

import { motion } from 'framer-motion';
import type { DecisionExplainabilityStandard } from '@/services/tradingApi';
import styles from './trading.module.css';

interface DecisionExplainabilityCardProps {
    data: DecisionExplainabilityStandard | null;
    loading: boolean;
    error?: string;
}

export default function DecisionExplainabilityCard({ data, loading, error }: DecisionExplainabilityCardProps) {
    return (
        <motion.div
            className={styles.card}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
        >
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Explainability Standard</span>
                <span className={styles.p0KpiSource}>why now / why size / why risk / why not alternative</span>
            </div>

            {loading && <div style={{ color: '#9ca3af', fontSize: '0.82rem' }}>Loading explainability...</div>}
            {!loading && error && <div style={{ color: '#f59e0b', fontSize: '0.8rem' }}>{error}</div>}

            {!loading && !error && !data && (
                <div style={{ color: '#9ca3af', fontSize: '0.8rem' }}>No decision explainability available yet.</div>
            )}

            {!loading && data && (
                <div style={{ display: 'grid', gap: 10 }}>
                    <div>
                        <div style={{ color: '#9ca3af', fontSize: '0.72rem', marginBottom: 4 }}>WHY NOW</div>
                        <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.82rem', color: '#e5e7eb' }}>
                            {data.why_now.map((line, idx) => (
                                <li key={`wn-${idx}`}>{line}</li>
                            ))}
                        </ul>
                    </div>
                    <div>
                        <div style={{ color: '#9ca3af', fontSize: '0.72rem', marginBottom: 4 }}>WHY SIZE</div>
                        <div style={{ fontSize: '0.82rem', color: '#e5e7eb' }}>
                            Action: {String(data.why_size?.action || 'wait').toUpperCase()} | Size: {Number(data.why_size?.position_size_pct || 0).toFixed(2)}%
                        </div>
                    </div>
                    <div>
                        <div style={{ color: '#9ca3af', fontSize: '0.72rem', marginBottom: 4 }}>WHY RISK</div>
                        <div style={{ fontSize: '0.82rem', color: '#e5e7eb' }}>
                            Risk Gate: {String(data.why_risk?.risk_gate_status || 'pass').toUpperCase()}
                        </div>
                    </div>
                    <div>
                        <div style={{ color: '#9ca3af', fontSize: '0.72rem', marginBottom: 4 }}>WHY NOT ALTERNATIVE</div>
                        {Array.isArray(data.why_not_alternative) && data.why_not_alternative.length > 0 ? (
                            <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.82rem', color: '#e5e7eb' }}>
                                {data.why_not_alternative.map((line, idx) => (
                                    <li key={`wna-${idx}`}>{line}</li>
                                ))}
                            </ul>
                        ) : (
                            <div style={{ fontSize: '0.82rem', color: '#9ca3af' }}>No alternative rationale available yet.</div>
                        )}
                    </div>
                </div>
            )}
        </motion.div>
    );
}
