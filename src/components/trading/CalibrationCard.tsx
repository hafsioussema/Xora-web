'use client';

import DecisionConfidenceCalibrationCard from './DecisionConfidenceCalibrationCard';
import type { ConfidenceCalibrationResponse, ConfidenceDriftResponse } from '@/services/tradingApi';

interface CalibrationCardProps {
    loading: boolean;
    error?: string;
    calibration: ConfidenceCalibrationResponse | null;
    drift: ConfidenceDriftResponse | null;
    onRefresh: () => void;
}

export default function CalibrationCard(props: CalibrationCardProps) {
    return <DecisionConfidenceCalibrationCard {...props} />;
}
