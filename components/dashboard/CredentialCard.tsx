'use client';

import React from 'react';
import {
    Mail,
    Calendar,
    FileSpreadsheet,
    Key,
    Database,
    Globe,
    MessageSquare,
    Trash2
} from 'lucide-react';

interface CredentialCardProps {
    id: string;
    name: string;
    type: string;
    onDelete: (id: string) => void;
}

const ICONS: Record<string, any> = {
    gmail: Mail,
    google: Mail,
    calendar: Calendar,
    sheets: FileSpreadsheet,
    sheet: FileSpreadsheet,
    telegram: MessageSquare,
    postgres: Database,
    mongo: Database,
    mysql: Database,
    http: Globe,
    fallback: Key
};

const COLORS: Record<string, string> = {
    gmail: '#EA4335',
    google: '#4285F4',
    calendar: '#4285F4',
    sheets: '#0F9D58',
    sheet: '#0F9D58',
    telegram: '#2CA5E0',
    postgres: '#336791',
    fallback: '#555'
};

export default function CredentialCard({ id, name, type, onDelete }: CredentialCardProps) {
    const getIconKey = (t: string) => {
        const lower = t.toLowerCase();
        for (const key of Object.keys(ICONS)) {
            if (lower.includes(key)) return key;
        }
        return 'fallback';
    };

    const iconKey = getIconKey(type || name);
    const Icon = ICONS[iconKey] || ICONS.fallback;
    const accentColor = COLORS[iconKey] || COLORS.fallback;

    return (
        <div style={{
            background: 'linear-gradient(145deg, #151921 0%, #0B0E14 100%)',
            border: '1px solid rgba(255, 255, 255, 0.05)',
            boxShadow: `inset 4px 0 0 0 ${accentColor}, 0 10px 30px -10px rgba(0, 0, 0, 0.5)`,
            borderRadius: '20px',
            padding: '32px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            aspectRatio: '1/0.8',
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
            {/* Delete Button (Hidden by default, shown on hover) */}
            <button
                onClick={(e) => { e.stopPropagation(); onDelete(id); }}
                style={{
                    position: 'absolute',
                    top: '16px',
                    right: '16px',
                    background: 'rgba(255,255,255,0.05)',
                    border: 'none',
                    borderRadius: '50%',
                    padding: '8px',
                    cursor: 'pointer',
                    color: '#ef4444',
                    opacity: 0,
                    transition: 'opacity 0.2s'
                }}
                className="group-hover:opacity-100"
                title="Disconnect"
            >
                <Trash2 size={16} />
            </button>

            {/* Icon Box */}
            <div style={{
                width: '64px',
                height: '64px',
                borderRadius: '16px',
                background: `${accentColor}15`, // Very subtle background
                border: `1px solid ${accentColor}30`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '20px',
                boxShadow: `0 0 20px ${accentColor}10`
            }}>
                <Icon size={32} color={accentColor} />
            </div>

            {/* Name */}
            <h3 style={{
                color: '#fff',
                fontSize: '16px',
                fontWeight: 600,
                marginBottom: '12px',
                textAlign: 'center'
            }}>
                {name}
            </h3>

            {/* Status Indicator */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(74, 222, 128, 0.05)',
                padding: '4px 12px',
                borderRadius: '12px',
                border: '1px solid rgba(74, 222, 128, 0.1)'
            }}>
                <div style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: '#4ade80',
                    boxShadow: '0 0 8px #4ade80'
                }} />
                <span style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    color: '#4ade80',
                    letterSpacing: '0.05em'
                }}>
                    CONNECTED
                </span>
            </div>
        </div >
    );
}
