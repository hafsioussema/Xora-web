'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { ConfidenceAlertItem, ConfidenceAlertPreferences } from '@/services/tradingApi';
import styles from './trading.module.css';

interface ConfidenceAlertsCardProps {
    preferences: ConfidenceAlertPreferences | null;
    alerts: ConfidenceAlertItem[];
    deliveryLogs?: Array<{
        alert_id: string;
        decision_id: string;
        channel: string;
        status: string;
        reason: string;
        created_at: string;
    }>;
    loading: boolean;
    error?: string;
    onSavePreferences: (next: ConfidenceAlertPreferences) => Promise<void>;
}

export default function ConfidenceAlertsCard({
    preferences,
    alerts,
    deliveryLogs = [],
    loading,
    error,
    onSavePreferences,
}: ConfidenceAlertsCardProps) {
    const [saving, setSaving] = useState(false);

    const current = useMemo<ConfidenceAlertPreferences>(() => {
        return preferences || {
            enabled: true,
            threshold: 0.7,
            comparator: 'gte',
            include_wait: false,
            symbol: null,
            timeframe: null,
        };
    }, [preferences]);

    const [threshold, setThreshold] = useState<number>(current.threshold);
    const [comparator, setComparator] = useState<'gte' | 'lte'>(current.comparator);
    const [email, setEmail] = useState<string>(current.email || '');
    const [webhookUrl, setWebhookUrl] = useState<string>(current.webhook_url || '');
    const [channels, setChannels] = useState<Array<'in_app' | 'email' | 'webhook'>>(
        (current.delivery_channels && current.delivery_channels.length > 0)
            ? current.delivery_channels
            : ['in_app']
    );

    const toggleChannel = (channel: 'in_app' | 'email' | 'webhook') => {
        setChannels((prev) => {
            if (prev.includes(channel)) {
                const next = prev.filter((c) => c !== channel);
                return next.length > 0 ? next : ['in_app'];
            }
            return [...prev, channel];
        });
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await onSavePreferences({
                ...current,
                threshold,
                comparator,
                delivery_channels: channels,
                email: email || null,
                webhook_url: webhookUrl || null,
            });
        } finally {
            setSaving(false);
        }
    };

    return (
        <motion.div className={styles.card} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Confidence Alerts</span>
                <span className={styles.p0KpiSource}>Personalized threshold</span>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
                <select className={styles.formInput} value={comparator} onChange={(e) => setComparator(e.target.value as 'gte' | 'lte')} style={{ maxWidth: 96, height: 34 }}>
                    <option value="gte">&gt;=</option>
                    <option value="lte">&lt;=</option>
                </select>
                <input
                    className={styles.formInput}
                    type="number"
                    min={0}
                    max={1}
                    step={0.01}
                    value={threshold}
                    onChange={(e) => setThreshold(Math.max(0, Math.min(1, Number(e.target.value) || 0)))}
                    style={{ maxWidth: 110, height: 34 }}
                />
                <button className={styles.actionBtnPrimary} onClick={handleSave} disabled={saving} style={{ height: 34, padding: '0 12px' }}>
                    {saving ? 'Saving...' : 'Save'}
                </button>
            </div>

            <div style={{ display: 'grid', gap: 8, marginBottom: 10 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <label style={{ fontSize: '0.76rem', color: '#d1d5db', display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input type="checkbox" checked={channels.includes('in_app')} onChange={() => toggleChannel('in_app')} />
                        In-app
                    </label>
                    <label style={{ fontSize: '0.76rem', color: '#d1d5db', display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input type="checkbox" checked={channels.includes('email')} onChange={() => toggleChannel('email')} />
                        Email
                    </label>
                    <label style={{ fontSize: '0.76rem', color: '#d1d5db', display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input type="checkbox" checked={channels.includes('webhook')} onChange={() => toggleChannel('webhook')} />
                        Webhook
                    </label>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input
                        className={styles.formInput}
                        placeholder="Email destination"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        style={{ height: 34 }}
                    />
                    <input
                        className={styles.formInput}
                        placeholder="Webhook URL"
                        value={webhookUrl}
                        onChange={(e) => setWebhookUrl(e.target.value)}
                        style={{ height: 34 }}
                    />
                </div>
            </div>

            {loading && <div style={{ color: '#9ca3af', fontSize: '0.82rem' }}>Loading confidence alerts...</div>}
            {!loading && error && <div style={{ color: '#f59e0b', fontSize: '0.8rem' }}>{error}</div>}

            {!loading && !error && alerts.length === 0 && (
                <div style={{ color: '#9ca3af', fontSize: '0.8rem' }}>No confidence alerts for current preferences.</div>
            )}

            {!loading && alerts.length > 0 && (
                <div style={{ display: 'grid', gap: 8 }}>
                    {alerts.slice(0, 6).map((item) => (
                        <div key={item.decision_id} style={{ border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: 8 }}>
                            <div style={{ fontSize: '0.78rem', color: '#e5e7eb' }}>{item.message}</div>
                            <div style={{ marginTop: 4, fontSize: '0.7rem', color: '#9ca3af' }}>
                                {item.symbol} {item.timeframe} | {new Date(item.timestamp).toLocaleString()}
                            </div>
                            {Array.isArray(item.delivery) && item.delivery.length > 0 && (
                                <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                    {item.delivery.map((d, idx) => (
                                        <span
                                            key={`${item.decision_id}-del-${idx}`}
                                            style={{
                                                fontSize: '0.66rem',
                                                borderRadius: 12,
                                                padding: '2px 7px',
                                                border: '1px solid rgba(255,255,255,0.12)',
                                                color: d.status === 'sent' ? '#22c55e' : '#f59e0b',
                                            }}
                                        >
                                            {String(d.channel)}: {String(d.status)}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {!loading && deliveryLogs.length > 0 && (
                <div style={{ marginTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 8 }}>
                    <div style={{ color: '#9ca3af', fontSize: '0.72rem', marginBottom: 6 }}>Delivery Trace (latest)</div>
                    <div style={{ display: 'grid', gap: 5 }}>
                        {deliveryLogs.slice(0, 6).map((log, idx) => (
                            <div key={`${log.alert_id}-${idx}`} style={{ fontSize: '0.7rem', color: '#cbd5e1', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                                <span>{log.channel} / {log.status} / {log.reason}</span>
                                <span style={{ color: '#9ca3af' }}>{new Date(log.created_at).toLocaleTimeString()}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </motion.div>
    );
}
