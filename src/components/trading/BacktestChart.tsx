import React from 'react';
import { motion } from 'framer-motion';
import EquityChart from './EquityChart';

interface BacktestChartProps {
    data: any[];
}

export default function BacktestChart({ data }: BacktestChartProps) {
    if (!data || data.length === 0) return null;

    return (
        <div style={{ marginTop: 24 }}>
            <div style={{
                fontSize: '0.75rem',
                color: '#9ca3af',
                marginBottom: 12,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                fontWeight: 700,
            }}>
                Equity Curve
            </div>
            <div style={{ height: 260, border: '1px solid rgba(255,255,255,0.05)', borderRadius: 8, padding: '12px 0', background: 'rgba(0,0,0,0.1)' }}>
                <EquityChart data={data} height={236} />
            </div>
        </div>
    );
}
