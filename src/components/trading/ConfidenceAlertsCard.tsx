'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, Mail, Webhook, Smartphone, Settings, Activity, CheckCircle2, AlertCircle } from 'lucide-react';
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

    const SectionHeader = ({ title, icon }: { title: string, icon: React.ReactNode }) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#9ca3af', fontSize: '0.75rem', letterSpacing: '0.05em', marginBottom: 12, fontWeight: 700 }}>
            {icon}
            {title.toUpperCase()}
        </div>
    );

    return (
        <motion.div className={styles.card} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>Confidence Alerts</span>
                <span className={styles.p0KpiSource}>Personalized notifications</span>
            </div>

            {loading && <div style={{ color: '#9ca3af', fontSize: '0.82rem', marginBottom: 12 }}>Loading confidence alerts...</div>}
            {!loading && error && <div style={{ color: '#f59e0b', fontSize: '0.8rem', padding: '12px', background: 'rgba(245, 158, 11, 0.1)', borderRadius: 8, marginBottom: 16 }}>{error}</div>}

            <div style={{
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.05)',
                borderRadius: 8,
                padding: 16,
                marginBottom: 16
            }}>
                <SectionHeader title="Trigger Settings" icon={<Settings size={14} />} />
                
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(0,0,0,0.2)', padding: '6px 12px', borderRadius: 6 }}>
                        <span style={{ fontSize: '0.8rem', color: '#d1d5db' }}>Notify me when confidence is</span>
                        <select className={styles.formInput} value={comparator} onChange={(e) => setComparator(e.target.value as 'gte' | 'lte')} style={{ width: 60, height: 30, padding: '0 8px' }}>
                            <option value="gte">&ge;</option>
                            <option value="lte">&le;</option>
                        </select>
                        <input
                            className={styles.formInput}
                            type="number"
                            min={0}
                            max={1}
                            step={0.01}
                            value={threshold}
                            onChange={(e) => setThreshold(Math.max(0, Math.min(1, Number(e.target.value) || 0)))}
                            style={{ width: 70, height: 30, padding: '0 8px' }}
                        />
                    </div>
                </div>

                <SectionHeader title="Delivery Channels" icon={<Bell size={14} />} />
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 16 }}>
                    <label style={{
                        display: 'flex', flexDirection: 'column', gap: 8,
                        padding: 12, borderRadius: 8,
                        border: `1px solid ${channels.includes('in_app') ? 'rgba(99, 102, 241, 0.5)' : 'rgba(255,255,255,0.08)'}`,
                        background: channels.includes('in_app') ? 'rgba(99, 102, 241, 0.05)' : 'transparent',
                        cursor: 'pointer', transition: 'all 0.2s'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#e5e7eb', fontSize: '0.85rem', fontWeight: 600 }}>
                            <input type="checkbox" checked={channels.includes('in_app')} onChange={() => toggleChannel('in_app')} style={{ accentColor: '#6366f1' }} />
                            <Smartphone size={16} color={channels.includes('in_app') ? '#818cf8' : '#9ca3af'} />
                            In-App Push
                        </div>
                    </label>

                    <label style={{
                        display: 'flex', flexDirection: 'column', gap: 8,
                        padding: 12, borderRadius: 8,
                        border: `1px solid ${channels.includes('email') ? 'rgba(99, 102, 241, 0.5)' : 'rgba(255,255,255,0.08)'}`,
                        background: channels.includes('email') ? 'rgba(99, 102, 241, 0.05)' : 'transparent',
                        cursor: 'pointer', transition: 'all 0.2s'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#e5e7eb', fontSize: '0.85rem', fontWeight: 600 }}>
                            <input type="checkbox" checked={channels.includes('email')} onChange={() => toggleChannel('email')} style={{ accentColor: '#6366f1' }} />
                            <Mail size={16} color={channels.includes('email') ? '#818cf8' : '#9ca3af'} />
                            Email
                        </div>
                        {channels.includes('email') && (
                            <input
                                className={styles.formInput}
                                placeholder="name@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                style={{ height: 32, fontSize: '0.8rem' }}
                                onClick={(e) => e.stopPropagation()}
                            />
                        )}
                    </label>

                    <label style={{
                        display: 'flex', flexDirection: 'column', gap: 8,
                        padding: 12, borderRadius: 8,
                        border: `1px solid ${channels.includes('webhook') ? 'rgba(99, 102, 241, 0.5)' : 'rgba(255,255,255,0.08)'}`,
                        background: channels.includes('webhook') ? 'rgba(99, 102, 241, 0.05)' : 'transparent',
                        cursor: 'pointer', transition: 'all 0.2s'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#e5e7eb', fontSize: '0.85rem', fontWeight: 600 }}>
                            <input type="checkbox" checked={channels.includes('webhook')} onChange={() => toggleChannel('webhook')} style={{ accentColor: '#6366f1' }} />
                            <Webhook size={16} color={channels.includes('webhook') ? '#818cf8' : '#9ca3af'} />
                            Webhook
                        </div>
                        {channels.includes('webhook') && (
                            <input
                                className={styles.formInput}
                                placeholder="https://api.example.com/hook"
                                value={webhookUrl}
                                onChange={(e) => setWebhookUrl(e.target.value)}
                                style={{ height: 32, fontSize: '0.8rem' }}
                                onClick={(e) => e.stopPropagation()}
                            />
                        )}
                    </label>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                        className={styles.refreshBtn}
                        onClick={handleSave}
                        disabled={saving}
                        style={{ height: 36, padding: '0 20px', minWidth: 120, display: 'flex', justifyContent: 'center', alignItems: 'center' }}
                    >
                        {saving ? <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}><Activity size={16} /></motion.div> : 'Save Preferences'}
                    </button>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
                <div>
                    <SectionHeader title="Recent Alerts" icon={<Bell size={14} />} />
                    {!loading && !error && alerts.length === 0 && (
                        <div style={{ color: '#9ca3af', fontSize: '0.8rem', padding: '16px 0', textAlign: 'center', background: 'rgba(0,0,0,0.1)', borderRadius: 8 }}>
                            No confidence alerts triggered yet.
                        </div>
                    )}
                    {!loading && alerts.length > 0 && (
                        <div style={{ display: 'grid', gap: 8 }}>
                            {alerts.slice(0, 4).map((item) => (
                                <div key={item.decision_id} style={{
                                    border: '1px solid rgba(255,255,255,0.06)',
                                    borderRadius: 8,
                                    padding: '12px',
                                    background: 'rgba(255,255,255,0.015)'
                                }}>
                                    <div style={{ fontSize: '0.85rem', color: '#e5e7eb', marginBottom: 6, display: 'flex', justifyContent: 'space-between' }}>
                                        <span>{item.message}</span>
                                        <span style={{ fontSize: '0.7rem', color: '#9ca3af', whiteSpace: 'nowrap', marginLeft: 12 }}>
                                            {new Date(item.timestamp).toLocaleString(undefined, { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })}
                                        </span>
                                    </div>
                                    <div style={{ fontSize: '0.75rem', color: '#9ca3af', display: 'flex', gap: 12, alignItems: 'center' }}>
                                        <span style={{ background: 'rgba(0,0,0,0.2)', padding: '2px 8px', borderRadius: 4 }}>{item.symbol} {item.timeframe}</span>
                                        {Array.isArray(item.delivery) && item.delivery.length > 0 && (
                                            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                                {item.delivery.map((d, idx) => (
                                                    <span key={`del-${idx}`} style={{ display: 'flex', alignItems: 'center', gap: 4, color: d.status === 'sent' ? '#34d399' : '#f87171' }}>
                                                        {d.status === 'sent' ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                                                        {String(d.channel)}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {deliveryLogs && deliveryLogs.length > 0 && (
                    <div>
                        <SectionHeader title="Delivery Trace" icon={<Activity size={14} />} />
                        <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {deliveryLogs.slice(0, 4).map((log, idx) => (
                                <div key={`${log.alert_id}-${idx}`} style={{
                                    fontSize: '0.75rem',
                                    color: '#d1d5db',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    borderBottom: idx !== Math.min(deliveryLogs.length, 4) - 1 ? '1px dashed rgba(255,255,255,0.05)' : 'none',
                                    paddingBottom: idx !== Math.min(deliveryLogs.length, 4) - 1 ? 8 : 0
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <span style={{ color: log.status === 'sent' ? '#34d399' : '#f87171' }}>{log.status === 'sent' ? '✓' : '✗'}</span>
                                        <span style={{ color: '#9ca3af', width: 60 }}>{log.channel}</span>
                                        <span>{log.reason}</span>
                                    </div>
                                    <span style={{ color: '#6b7280', fontSize: '0.7rem' }}>
                                        {new Date(log.created_at).toLocaleTimeString()}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </motion.div>
    );
}
