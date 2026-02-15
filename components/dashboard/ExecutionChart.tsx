'use client';

import React from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Cell
} from 'recharts';

interface ExecutionChartProps {
    data: any[];
}

export default function ExecutionChart({ data }: ExecutionChartProps) {
    // If no data, show mockup data to look good or empty state
    const chartData = data && data.length > 0 ? data : [];

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div style={{
                    background: '#1f2937',
                    border: '1px solid #374151',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                }}>
                    <p style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '4px' }}>{label}</p>
                    <p style={{ color: '#fff', fontSize: '14px', fontWeight: 600 }}>
                        {payload[0].value} executions
                    </p>
                </div>
            );
        }
        return null;
    };

    return (
        <div style={{ width: '100%', height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                    <defs>
                        <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#22d3ee" stopOpacity={1} />
                            <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0.6} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                    <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#64748b', fontSize: 10, fontWeight: 600 }}
                        dy={10}
                        interval={3}
                    />
                    <YAxis
                        hide={true}
                        axisLine={false}
                        tickLine={false}
                    />
                    <Tooltip
                        content={<CustomTooltip />}
                        cursor={{ fill: 'rgba(255,255,255,0.03)', radius: 4 }}
                        animationDuration={200}
                    />
                    <Bar
                        dataKey="count"
                        radius={[6, 6, 0, 0]}
                        fill="url(#barGradient)"
                        barSize={32}
                    >
                        {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} style={{ filter: 'drop-shadow(0 0 4px rgba(34, 211, 238, 0.2))' }} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}
