'use client';

import DecisionWhatWorkedFailedCard from './DecisionWhatWorkedFailedCard';
import type { AdaptiveDecisionWeights, WhatWorkedFailedResponse } from '@/services/tradingApi';

interface WhatWorkedCardProps {
    loading: boolean;
    error?: string;
    days: number;
    onChangeDays: (days: number) => void;
    onRefresh: () => void;
    onRecalibrate: () => void;
    dashboard: WhatWorkedFailedResponse | null;
    adaptiveWeights: AdaptiveDecisionWeights | null;
    recalibrating: boolean;
}

export default function WhatWorkedCard(props: WhatWorkedCardProps) {
    return <DecisionWhatWorkedFailedCard {...props} />;
}
