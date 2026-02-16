'use client';

import { Bell, Check } from 'lucide-react';
import styles from './trading.module.css';

interface Alert {
    alert_id: string;
    type: string;
    severity: string;
    symbol: string;
    message: string;
    acknowledged: boolean;
    created_at: string;
}

interface AlertsPanelProps {
    alerts: Alert[];
    onAcknowledge: (id: string) => void;
    loading: boolean;
}

export default function AlertsPanel({ alerts, onAcknowledge, loading }: AlertsPanelProps) {
    const unacknowledged = alerts.filter((a) => !a.acknowledged);
    const count = unacknowledged.length;

    const dotClass = (severity: string) => {
        if (severity === 'critical' || severity === 'high') return styles.alertDotCritical;
        if (severity === 'warning' || severity === 'medium') return styles.alertDotWarning;
        return styles.alertDotInfo;
    };

    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>
                    Alerts {count > 0 && `(${count})`}
                </span>
                <div className={styles.cardIcon} style={{ background: 'rgba(255, 149, 0, 0.08)', color: '#ff9500' }}>
                    <Bell size={16} />
                </div>
            </div>

            {loading ? (
                <div className={styles.loadingPulse}>Loading alerts…</div>
            ) : alerts.length === 0 ? (
                <div className={styles.emptyState}>
                    <Check size={24} className={styles.emptyIcon} />
                    <span>No active alerts</span>
                </div>
            ) : (
                <div className={styles.alertsList}>
                    {alerts.slice(0, 10).map((alert) => (
                        <div
                            key={alert.alert_id}
                            className={`${styles.alertItem} ${alert.acknowledged ? styles.alertAcknowledged : ''}`}
                        >
                            <div className={`${styles.alertDot} ${dotClass(alert.severity)}`} />
                            <div className={styles.alertContent}>
                                <p className={styles.alertMessage}>{alert.message}</p>
                                <span className={styles.alertMeta}>
                                    {alert.symbol} · {new Date(alert.created_at).toLocaleTimeString()}
                                </span>
                            </div>
                            {!alert.acknowledged && (
                                <button
                                    className={styles.alertAckBtn}
                                    onClick={() => onAcknowledge(alert.alert_id)}
                                >
                                    Dismiss
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
