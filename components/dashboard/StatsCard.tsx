'use client';

import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatsCardProps {
    title: string;
    value: string | number;
    icon?: LucideIcon;
    trend?: string;
    trendType?: 'positive' | 'negative' | 'neutral';
    color?: string; // Accent color
    subtext?: string;
}

export default function StatsCard({ title, value, trend, trendType = 'neutral', color = '#3b82f6' }: StatsCardProps) {
    const isPositive = trendType === 'positive';
    const isNegative = trendType === 'negative';
    const trendColor = isPositive ? '#4ade80' : isNegative ? '#ef4444' : '#9ca3af';

    return (
        <div style={{
            background: 'linear-gradient(145deg, #151921 0%, #0B0E14 100%)',
            borderRadius: '16px',
            padding: '24px',
            border: '1px solid rgba(255, 255, 255, 0.05)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            height: '100%',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: `inset 4px 0 0 0 ${color}, 0 10px 30px -10px rgba(0, 0, 0, 0.5)`,
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            cursor: 'default'
        }}
            onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                e.currentTarget.style.background = 'linear-gradient(145deg, #1A1F29 0%, #0B0E14 100%)';
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.05)';
                e.currentTarget.style.background = 'linear-gradient(145deg, #151921 0%, #0B0E14 100%)';
            }}>
            {/* Ambient Glow */}
            <div style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: '120px',
                background: `linear-gradient(90deg, ${color}25, transparent)`,
                pointerEvents: 'none',
                opacity: 0.8
            }} />

            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px', position: 'relative', zIndex: 1 }}>
                <span style={{
                    fontSize: '10px',
                    fontWeight: 800,
                    color: '#94a3b8',
                    textTransform: 'uppercase',
                    letterSpacing: '0.15em'
                }}>
                    {title}
                </span>
                {trend && (
                    <span style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: trendColor,
                        background: `${trendColor}10`,
                        padding: '2px 8px',
                        borderRadius: '100px',
                        border: `1px solid ${trendColor}20`
                    }}>
                        {trend}
                    </span>
                )}
            </div>

            {/* Footer Row */}
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', position: 'relative', zIndex: 1 }}>
                {/* Value */}
                <div style={{ fontSize: '36px', fontWeight: 800, color: '#fff', lineHeight: 1, letterSpacing: '-0.02em' }}>
                    {value}
                </div>

                {/* Signal Strength Bars (Decorative) */}
                <div style={{ display: 'flex', gap: '3px', alignItems: 'flex-end', height: '24px' }}>
                    <div style={{ width: '5px', height: '30%', background: color, opacity: 0.2, borderRadius: '1px' }} />
                    <div style={{ width: '5px', height: '50%', background: color, opacity: 0.4, borderRadius: '1px' }} />
                    <div style={{ width: '5px', height: '75%', background: color, opacity: 0.7, borderRadius: '2px' }} />
                    <div style={{ width: '5px', height: '100%', background: color, opacity: 1.0, borderRadius: '2px', boxShadow: `0 0 10px ${color}` }} />
                </div>
            </div>
        </div>
    );
}
