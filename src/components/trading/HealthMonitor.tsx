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
        <div className={styles.healthMonitor}>
            {/* Collapsed Header view */}
            <div className={styles.healthMonitorHeader} onClick={() => setExpanded(!expanded)}>
                {health.backend ? <Wifi size={13} className={styles.healthMonitorStatusOnline} /> : <WifiOff size={13} className={styles.healthMonitorStatusOffline} />}
                <StatusDot active={health.backend} />
                <span className={health.backend ? styles.healthMonitorStatusOnline : styles.healthMonitorStatusOffline}>
                    {health.backend ? 'System Online' : 'System Offline'}
                </span>

                {health.latencyMs !== null && !expanded && (
                    <span
                        className={
                            health.latencyMs < 200 ? styles.healthMonitorLatencyGood :
                                health.latencyMs < 500 ? styles.healthMonitorLatencyWarn :
                                    styles.healthMonitorLatencyBad
                        }
                    >
                        ({health.latencyMs}ms)
                    </span>
                )}

                <span className={styles.healthMonitorToggleText}>
                    {expanded ? '▲ Hide Details' : '▼ Show Details'}
                </span>
            </div>

            {/* Expanded details view */}
            {expanded && (
                <div className={styles.healthMonitorDetails}>
                    <div className={styles.healthMonitorItem}>
                        <Database size={13} style={{ color: health.mongodb ? 'var(--semantic-success)' : 'var(--semantic-error)' }} />
                        <StatusDot active={health.mongodb} />
                        <span>DB</span>
                    </div>

                    <div className={styles.healthMonitorItem}>
                        <Brain size={13} style={{ color: health.ollamaHint ? '#8b5cf6' : 'var(--semantic-neutral)' }} />
                        <StatusDot active={health.ollamaHint} />
                        <span>AI</span>
                    </div>

                    {typeof wsConnected === 'boolean' && (
                        <div className={styles.healthMonitorItem}>
                            <StatusDot active={wsConnected} />
                            <span>Feed</span>
                        </div>
                    )}

                    {typeof chartLoading === 'boolean' && (
                        <div className={styles.healthMonitorItem}>
                            <StatusDot active={!chartLoading} />
                            <span>{chartLoading ? 'Chart: Loading' : 'Chart: Ready'}</span>
                        </div>
                    )}

                    {prediction !== undefined && (
                        <div className={styles.healthMonitorItem}>
                            <StatusDot active={predictionReady} />
                            <span>Pred: {predictionReady ? prediction : 'Waiting'}</span>
                        </div>
                    )}

                    {riskLevel !== undefined && (
                        <div className={styles.healthMonitorItem}>
                            <StatusDot active={riskReady} />
                            <span>Risk: {riskReady ? riskLevel : 'Pending'}</span>
                        </div>
                    )}

                    {lastUpdated && (
                        <div className={styles.healthMonitorItem}>
                            <Activity size={12} style={{ color: 'var(--semantic-neutral)' }} />
                            <span style={{ fontVariantNumeric: 'tabular-nums' }}>{lastUpdated.toLocaleTimeString()}</span>
                        </div>
                    )}

                    {health.latencyMs !== null && (
                        <div className={`${styles.healthMonitorItem} ${styles.healthMonitorItemLatency}`}>
                            <Activity size={12} style={{ color: 'var(--semantic-neutral)' }} />
                            <span className={
                                health.latencyMs < 200 ? styles.healthMonitorLatencyGood :
                                    health.latencyMs < 500 ? styles.healthMonitorLatencyWarn :
                                        styles.healthMonitorLatencyBad
                            }>
                                {health.latencyMs}ms
                            </span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
