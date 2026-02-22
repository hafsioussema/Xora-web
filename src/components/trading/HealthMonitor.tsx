'use client';

import { useState, useEffect, useCallback } from 'react';
import { Activity, Wifi, WifiOff, Brain, Database } from 'lucide-react';
import { tradingApi } from '@/services/tradingApi';
import styles from './trading.module.css';

interface HealthStatus {
    backend: boolean;
    mongodb: boolean;
    ollamaHint: boolean;
    latencyMs: number | null;
    lastChecked: Date | null;
}

interface HealthMonitorProps {
    backendOnline?: boolean;
    wsConnected?: boolean;
    chartLoading?: boolean;
    prediction?: string | null;
    riskLevel?: string | null;
    lastUpdated?: Date | null;
}

export default function HealthMonitor({
    backendOnline,
    wsConnected,
    chartLoading,
    prediction,
    riskLevel,
    lastUpdated,
}: HealthMonitorProps) {
    const [health, setHealth] = useState<HealthStatus>({
        backend: false,
        mongodb: false,
        ollamaHint: false,
        latencyMs: null,
        lastChecked: null,
    });
    const [expanded, setExpanded] = useState(false);

    const checkHealth = useCallback(async () => {
        const start = Date.now();
        try {
            const data = await tradingApi.healthCheck();
            const latency = Date.now() - start;
            setHealth({
                backend: data !== null,
                mongodb: data?.mongodb === 'connected',
                ollamaHint: data?.mongodb === 'connected', // Ollama needs DB
                latencyMs: latency,
                lastChecked: new Date(),
            });
        } catch {
            setHealth({
                backend: false,
                mongodb: false,
                ollamaHint: false,
                latencyMs: null,
                lastChecked: new Date(),
            });
        }
    }, []);

    useEffect(() => {
        checkHealth();
        const interval = setInterval(checkHealth, 30_000); // Check every 30s
        return () => clearInterval(interval);
    }, [checkHealth]);

    const StatusDot = ({ active }: { active: boolean }) => (
        <span style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: active ? '#10b981' : '#ef4444',
            display: 'inline-block',
            boxShadow: active ? '0 0 6px rgba(16, 185, 129, 0.5)' : '0 0 6px rgba(239, 68, 68, 0.5)',
        }} />
    );

    const predictionReady = Boolean(prediction);
    const riskReady = Boolean(riskLevel) && riskLevel !== 'unknown';

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            padding: '8px 16px',
            borderRadius: 10,
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid rgba(255, 255, 255, 0.05)',
            fontSize: 12,
            color: '#9ca3af',
        }}>
            {/* Collapsed Header view */}
            <div
                style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}
                onClick={() => setExpanded(!expanded)}
            >
                {health.backend ? <Wifi size={13} color="#10b981" /> : <WifiOff size={13} color="#ef4444" />}
                <StatusDot active={health.backend} />
                <span style={{ fontWeight: 600, color: health.backend ? '#10b981' : '#ef4444' }}>
                    {health.backend ? 'System Online' : 'System Offline'}
                </span>

                {health.latencyMs !== null && !expanded && (
                    <span style={{
                        color: health.latencyMs < 200 ? '#10b981' : health.latencyMs < 500 ? '#f59e0b' : '#ef4444',
                        fontVariantNumeric: 'tabular-nums',
                        marginLeft: 8,
                        opacity: 0.8
                    }}>
                        ({health.latencyMs}ms)
                    </span>
                )}

                <span style={{ marginLeft: 'auto', opacity: 0.6, fontSize: 10 }}>
                    {expanded ? '▲ Hide Details' : '▼ Show Details'}
                </span>
            </div>

            {/* Expanded details view */}
            {expanded && (
                <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 16,
                    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
                    paddingTop: 8,
                    marginTop: 4
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Database size={13} color={health.mongodb ? '#10b981' : '#ef4444'} />
                        <StatusDot active={health.mongodb} />
                        <span>DB</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Brain size={13} color={health.ollamaHint ? '#8b5cf6' : '#6b7280'} />
                        <StatusDot active={health.ollamaHint} />
                        <span>AI</span>
                    </div>

                    {typeof wsConnected === 'boolean' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <StatusDot active={wsConnected} />
                            <span>Feed</span>
                        </div>
                    )}

                    {typeof chartLoading === 'boolean' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <StatusDot active={!chartLoading} />
                            <span>{chartLoading ? 'Chart: Loading' : 'Chart: Ready'}</span>
                        </div>
                    )}

                    {prediction !== undefined && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <StatusDot active={predictionReady} />
                            <span>Pred: {predictionReady ? prediction : 'Waiting'}</span>
                        </div>
                    )}

                    {riskLevel !== undefined && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <StatusDot active={riskReady} />
                            <span>Risk: {riskReady ? riskLevel : 'Pending'}</span>
                        </div>
                    )}

                    {lastUpdated && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Activity size={12} color="#6b7280" />
                            <span style={{ fontVariantNumeric: 'tabular-nums' }}>{lastUpdated.toLocaleTimeString()}</span>
                        </div>
                    )}

                    {health.latencyMs !== null && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto' }}>
                            <Activity size={12} color="#6b7280" />
                            <span style={{
                                color: health.latencyMs < 200 ? '#10b981' : health.latencyMs < 500 ? '#f59e0b' : '#ef4444',
                                fontVariantNumeric: 'tabular-nums',
                            }}>
                                {health.latencyMs}ms
                            </span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
