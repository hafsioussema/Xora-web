'use client';

import React, { memo } from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import {
    Send,
    FileSpreadsheet,
    GitFork,
    Code,
    Globe,
    Clock,
    Box,
    Zap,
    MessageSquare,
    Database,
    Cpu
} from 'lucide-react';

const ICONS: Record<string, any> = {
    telegram: Send,
    sheets: FileSpreadsheet,
    switch: GitFork,
    if: GitFork,
    code: Code,
    http: Globe,
    trigger: Zap,
    ai: Cpu,
    wait: Clock,
    set: Database,
    fallback: Box,
};

const COLORS: Record<string, string> = {
    telegram: '#2CA5E0',
    sheets: '#0F9D58',
    switch: '#E67E22',
    if: '#E67E22',
    code: '#F39C12',
    http: '#E74C3C',
    trigger: '#2ECC71',
    ai: '#8E44AD', // Purple for AI
    wait: '#34495E',
    set: '#3498DB',
    fallback: '#333333', // Dark gray fallback
};

export default memo(function N8nNode({ data }: NodeProps) {
    const type = (data.n8nType || 'fallback') as string;

    // Simple helper to match n8n types to our keys
    const getStyleKey = (t: string, label?: string) => {
        const lower = t.toLowerCase();
        const nameLower = (label || '').toLowerCase();
        // Trigger nodes: explicit trigger type OR named "trigger" in workflow
        if (lower.includes('trigger')) return 'trigger';
        if (nameLower.includes('trigger')) return 'trigger';
        if (lower.includes('telegram')) return 'telegram';
        if (lower.includes('sheet')) return 'sheets';
        if (lower.includes('switch') || lower.includes('if')) return 'switch';
        if (lower.includes('code') || lower.includes('function')) return 'code';
        if (lower.includes('http') || lower.includes('webhook')) return 'http';
        if (lower.includes('ai') || lower.includes('chain') || lower.includes('model')) return 'ai';
        if (lower.includes('wait') || lower.includes('schedule')) return 'wait';
        if (lower.includes('set')) return 'set';
        return 'fallback';
    };

    const styleKey = getStyleKey(type, String(data.label || ''));
    const isTrigger = styleKey === 'trigger' || !!data.webhook;
    const Icon = ICONS[styleKey] || ICONS.fallback;
    const headerColor = COLORS[styleKey] || COLORS.fallback;

    return (
        <div style={{
            minWidth: '160px',
            background: '#fff',
            borderRadius: '8px',
            boxShadow: isTrigger
                ? `0 4px 12px -1px ${headerColor}55`
                : '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
            overflow: 'hidden',
            fontFamily: 'Inter, sans-serif',
            border: isTrigger ? `2px solid ${headerColor}` : '1px solid #e5e7eb',
        }}>
            {/* Trigger nodes have no incoming connections */}
            {!isTrigger && (
                <Handle
                    type="target"
                    position={Position.Left}
                    style={{ width: '8px', height: '8px', background: '#666', border: '2px solid #fff' }}
                />
            )}

            {/* Header Strip */}
            <div style={{
                height: '6px',
                width: '100%',
                background: headerColor,
            }} />

            {/* Body */}
            <div style={{
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
            }}>
                {/* Icon Container */}
                <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '6px',
                    background: `${headerColor}20`, // 20 = low opacity hex
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: headerColor,
                }}>
                    <Icon size={18} />
                </div>

                {/* Text Content */}
                <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <div style={{
                        fontSize: '13px',
                        fontWeight: 600,
                        color: '#1f2937',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '120px'
                    }}>
                        {String(data.label || 'Node')}
                    </div>
                </div>

                {!!data.webhook && (
                    <div style={{
                        position: 'absolute',
                        top: '8px',
                        right: '8px',
                    }}>
                        <Zap size={10} fill="#E67E22" color="#E67E22" />
                    </div>
                )}
            </div>

            <Handle
                type="source"
                position={Position.Right}
                style={{
                    width: '8px',
                    height: '8px',
                    background: '#666',
                    border: '2px solid #fff'
                }}
            />
        </div>
    );
});
