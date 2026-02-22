'use client';

import { Bell, Check, AlertTriangle, Info, AlertCircle } from 'lucide-react';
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

interface AlertGroup {
    key: string;
    message: string;
    symbol: string;
    severity: string;
    count: number;
    latest_time: string;
    alert_ids: string[];
}

export default function AlertsPanel({ alerts, onAcknowledge, loading }: AlertsPanelProps) {
    const unacknowledged = alerts.filter((a) => !a.acknowledged);
    const count = unacknowledged.length;

    // Group identical alerts (same message and symbol)
    const groupedAlerts = unacknowledged.reduce((acc: Record<string, AlertGroup>, alert) => {
        const key = `${alert.symbol}-${alert.message}`;
        if (!acc[key]) {
            acc[key] = {
                key,
                message: alert.message,
                symbol: alert.symbol,
                severity: alert.severity,
                count: 0,
                latest_time: alert.created_at,
                alert_ids: [],
            };
        }
        acc[key].count += 1;
        acc[key].alert_ids.push(alert.alert_id);

        // Keep the most recent timestamp
        if (new Date(alert.created_at) > new Date(acc[key].latest_time)) {
            acc[key].latest_time = alert.created_at;
        }
        return acc;
    }, {});

    const displayGroups = Object.values(groupedAlerts).sort(
        (a, b) => new Date(b.latest_time).getTime() - new Date(a.latest_time).getTime()
    );

    const getRailStyle = (severity: string) => {
        if (severity === 'critical' || severity === 'high') return styles.alertsRailGroupCritical;
        if (severity === 'warning' || severity === 'medium') return styles.alertsRailGroupWarning;
        return styles.alertsRailGroupInfo;
    };

    const getIcon = (severity: string) => {
        if (severity === 'critical' || severity === 'high') return <AlertCircle size={14} color="#ff006e" />;
        if (severity === 'warning' || severity === 'medium') return <AlertTriangle size={14} color="#f59e0b" />;
        return <Info size={14} color="#3b82f6" />;
    };

    if (loading) return null;

    return (
        <div className={styles.alertsRail}>
            <div className={styles.alertsRailTitle}>
                <div className={styles.alertsRailTitleLeft}>
                    <Bell size={14} style={{ color: count > 0 ? '#ff9500' : 'inherit' }} />
                    Active Alerts
                </div>
                {count > 0 && (
                    <span className={styles.alertsRailCount} style={{ marginLeft: 0 }}>
                        {count} Total
                    </span>
                )}
            </div>

            <div className={styles.alertsRailContainer}>
                {displayGroups.length === 0 ? (
                    <div className={styles.alertsRailEmpty}>
                        <Check size={14} /> All systems operational.
                    </div>
                ) : (
                    displayGroups.map((group) => (
                        <div key={group.key} className={`${styles.alertsRailGroup} ${getRailStyle(group.severity)}`}>
                            <div className={styles.alertsRailHeader}>
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                                    <div style={{ marginTop: '2px' }}>{getIcon(group.severity)}</div>
                                    <span className={styles.alertsRailMessage}>
                                        {group.message}
                                    </span>
                                </div>
                                {group.count > 1 && (
                                    <span className={styles.alertsRailCount}>x{group.count}</span>
                                )}
                            </div>

                            <div className={styles.alertsRailFooter}>
                                <span className={styles.alertsRailMeta}>
                                    {group.symbol} • {new Date(group.latest_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                <button
                                    className={styles.alertsRailAckBtn}
                                    onClick={() => {
                                        // Acknowledge all alerts in this group
                                        group.alert_ids.forEach(id => onAcknowledge(id));
                                    }}
                                    title={`Acknowledge ${group.count > 1 ? `all ${group.count}` : ''}`}
                                >
                                    <Check size={14} />
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
