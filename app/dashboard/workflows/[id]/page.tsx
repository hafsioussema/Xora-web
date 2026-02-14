'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/context/auth';
import { workflowsApi, Workflow } from '@/lib/api/workflows';
import { useRouter, useParams } from 'next/navigation';
import {
    Activity, Play, Pause, Trash2, ArrowLeft,
    BarChart3, Clock, CheckCircle2, XCircle,
    Calendar, Shield, Zap, RefreshCw
} from 'lucide-react';
import styles from './workflows-detail.module.css';
import { toast } from 'sonner';

export default function WorkflowDetailsPage() {
    const { token } = useAuthStore();
    const router = useRouter();
    const params = useParams();
    const id = params.id as string;

    const [workflow, setWorkflow] = useState<Workflow | null>(null);
    const [stats, setStats] = useState<any>(null);
    const [executions, setExecutions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);

    const fetchData = async () => {
        if (!token || !id) return;
        try {
            const [wfData, statsData, execData] = await Promise.all([
                workflowsApi.getWorkflow(id, token),
                workflowsApi.getWorkflowStats(id, token).catch(() => null),
                workflowsApi.getWorkflowExecutions(id, token).catch(() => [])
            ]);
            setWorkflow(wfData);
            setStats(statsData);
            setExecutions(Array.isArray(execData) ? execData : ((execData as any).executions || []));
        } catch (error) {
            toast.error('Failed to load workflow details');
            router.push('/dashboard/workflows');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [token, id]);

    const handleToggle = async () => {
        if (!token || !workflow) return;
        setProcessing(true);
        try {
            if (workflow.isActive) {
                await workflowsApi.deactivateWorkflow(id, token);
                toast.success('Workflow deactivated');
            } else {
                await workflowsApi.activateWorkflow(id, token);
                toast.success('Workflow activated');
            }
            await fetchData();
        } catch (error: any) {
            toast.error(error.message || 'Failed to update status');
        } finally {
            setProcessing(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm('Are you sure? This action cannot be undone.')) return;
        if (!token) return;
        setProcessing(true);
        try {
            await workflowsApi.deleteWorkflow(id, token);
            toast.success('Workflow deleted');
            router.push('/dashboard/workflows');
        } catch (error) {
            toast.error('Failed to delete workflow');
            setProcessing(false);
        }
    };

    if (loading) {
        return (
            <div className={styles.container} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                <div className="animate-spin"><RefreshCw size={32} color="#00C6FB" /></div>
            </div>
        );
    }

    if (!workflow) return null;

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <div className={styles.titleSection}>
                    <button onClick={() => router.back()} style={{ background: 'none', border: 'none', color: '#a0a0a0', cursor: 'pointer', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <ArrowLeft size={16} /> Back to Workflows
                    </button>
                    <h1>{workflow.name}</h1>
                    <div className={styles.statusBadge} style={workflow.isActive ? { background: 'rgba(74, 222, 128, 0.1)', color: '#4ade80', borderColor: '#4ade80' } : { background: 'rgba(255, 255, 255, 0.1)', color: '#a0a0a0', borderColor: '#a0a0a0' }}>
                        {workflow.isActive ? <Play size={12} style={{ marginRight: '6px' }} /> : <Pause size={12} style={{ marginRight: '6px' }} />}
                        {workflow.isActive ? 'RUNNING' : 'PAUSED'}
                    </div>
                </div>
                <div className={styles.actions}>
                    <button
                        className={styles.btn}
                        style={{ background: workflow.isActive ? 'rgba(255, 215, 0, 0.1)' : 'rgba(74, 222, 128, 0.1)', color: workflow.isActive ? '#ffd700' : '#4ade80', border: `1px solid ${workflow.isActive ? '#ffd700' : '#4ade80'}` }}
                        onClick={handleToggle}
                        disabled={processing}
                    >
                        {workflow.isActive ? <Pause size={18} /> : <Play size={18} />}
                        {workflow.isActive ? 'Pause Workflow' : 'Activate Workflow'}
                    </button>
                    <button
                        className={`${styles.btn} ${styles.btnDestructive}`}
                        onClick={handleDelete}
                        disabled={processing}
                    >
                        <Trash2 size={18} />
                        Delete
                    </button>
                </div>
            </header>

            <div className={styles.grid}>
                {/* Main Stats Column */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

                    {/* KPI Cards */}
                    <div className={styles.statsGrid}>
                        <div className={styles.statItem}>
                            <div className={styles.statLabel}><Activity size={14} style={{ display: 'inline', marginRight: '5px' }} /> Total Executions</div>
                            <div className={styles.statValue}>{stats?.total || 0}</div>
                        </div>
                        <div className={styles.statItem}>
                            <div className={styles.statLabel}><CheckCircle2 size={14} style={{ display: 'inline', marginRight: '5px' }} /> Success Rate</div>
                            <div className={styles.statValue} style={{ color: '#4ade80' }}>{stats?.successRate || '100%'}</div>
                        </div>
                        <div className={styles.statItem}>
                            <div className={styles.statLabel}><Clock size={14} style={{ display: 'inline', marginRight: '5px' }} /> Last Run</div>
                            <div className={styles.statValue} style={{ fontSize: '1rem' }}>{stats?.lastExecution ? new Date(stats.lastExecution).toLocaleString() : 'Never'}</div>
                        </div>
                        <div className={styles.statItem}>
                            <div className={styles.statLabel}><Zap size={14} style={{ display: 'inline', marginRight: '5px' }} /> Trigger Type</div>
                            <div className={styles.statValue} style={{ fontSize: '1.2rem', textTransform: 'capitalize' }}>{workflow.triggerType}</div>
                        </div>
                    </div>

                    {/* Execution History */}
                    <div className={styles.card}>
                        <h3 className={styles.cardTitle}><BarChart3 size={20} /> Recent Executions</h3>
                        {executions.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '2rem', color: '#666' }}>No executions recorded yet.</div>
                        ) : (
                            <div className={styles.executionList}>
                                {executions.map((exec, i) => (
                                    <div key={i} className={styles.executionItem}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                            {exec.status === 'success' ? <CheckCircle2 size={16} color="#4ade80" /> : <XCircle size={16} color="#ef4444" />}
                                            <span style={{ color: '#fff', fontSize: '0.9rem' }}>Execution #{exec.id.substring(0, 6)}</span>
                                        </div>
                                        <div className={styles.execTime}>{new Date(exec.startedAt).toLocaleString()}</div>
                                        <div className={`${styles.execStatus} ${exec.status === 'success' ? styles.execSuccess : styles.execError}`}>
                                            {exec.status}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Sidebar Info */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <div className={styles.card}>
                        <h3 className={styles.cardTitle}><Shield size={20} /> Details</h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.9rem', color: '#b0b0b0' }}>
                            <div>
                                <strong style={{ color: '#fff', display: 'block', marginBottom: '0.2rem' }}>Workflow ID</strong>
                                <span style={{ fontFamily: 'monospace', background: 'rgba(255,255,255,0.1)', padding: '2px 6px', borderRadius: '4px' }}>{workflow._id}</span>
                            </div>
                            <div>
                                <strong style={{ color: '#fff', display: 'block', marginBottom: '0.2rem' }}>n8n ID</strong>
                                <span style={{ fontFamily: 'monospace', background: 'rgba(255,255,255,0.1)', padding: '2px 6px', borderRadius: '4px' }}>{workflow.n8nWorkflowId || 'Not Synced'}</span>
                            </div>
                            <div>
                                <strong style={{ color: '#fff', display: 'block', marginBottom: '0.2rem' }}>Created At</strong>
                                {new Date(workflow.createdAt).toLocaleDateString()}
                            </div>
                        </div>
                    </div>

                    <div className={styles.card}>
                        <h3 className={styles.cardTitle}>Prompt</h3>
                        <p style={{ fontSize: '0.85rem', color: '#a0a0a0', lineHeight: '1.5', maxHeight: '200px', overflowY: 'auto' }}>
                            {workflow.metadata?.prompt || 'No prompt provided.'}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
