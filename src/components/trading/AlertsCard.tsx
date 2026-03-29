'use client';

import ConfidenceAlertsCard from './ConfidenceAlertsCard';
import type { ConfidenceAlertItem, ConfidenceAlertPreferences } from '@/services/tradingApi';

interface AlertsCardProps {
    preferences: ConfidenceAlertPreferences | null;
    alerts: ConfidenceAlertItem[];
    deliveryLogs: Array<{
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

export default function AlertsCard(props: AlertsCardProps) {
    return <ConfidenceAlertsCard {...props} />;
}
