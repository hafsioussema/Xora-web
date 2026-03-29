'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/context/auth';
import { workflowsApi, Workflow } from '@/lib/api/workflows';
import { useRouter, useParams } from 'next/navigation';
import {
    Activity, Play, Pause, Trash2, ArrowLeft,
    Share2, MoreVertical, ExternalLink, Zap
} from 'lucide-react';
import styles from './workflows-detail.module.css';
import { toast } from 'sonner';
// import WorkflowPreview from '@/components/workflow/WorkflowPreview';
import { N8nCanvasPreview } from '@/components/workflow/N8nCanvasPreview';
import StatsCard from '@/components/dashboard/StatsCard';
import ExecutionChart from '@/components/dashboard/ExecutionChart';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { Database } from 'lucide-react';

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
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

    const [range, setRange] = useState<'24h' | '7d'>('24h');

    const fetchData = async (currentRange = range) => {
        if (!token || !id) return;
        try {
            const [wfData, statsData, execData] = await Promise.all([
                workflowsApi.getWorkflow(id, token),
                workflowsApi.getWorkflowStats(id, token, currentRange).catch(() => null),
                workflowsApi.getWorkflowExecutions(id, token).catch(() => [])
            ]);
            setWorkflow(wfData);
            setStats(statsData);
            setExecutions(Array.isArray(execData) ? execData : ((execData as any).executions || []));
        } catch (error) {
            console.error(error);
            toast.error('Failed to load workflow details');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [token, id, range]);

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

    const handleConfirmDelete = async () => {
        if (!token) return;
        setProcessing(true);
        setIsDeleteModalOpen(false);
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
            <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#09090b', color: '#fff' }}>
                <div className="animate-spin"><Activity size={32} color="#3b82f6" /></div>
            </div>
        );
    }

    if (!workflow) return null;

    return (
        <div style={{ padding: '32px', minHeight: '100vh', color: '#fff', fontFamily: 'Inter, sans-serif', position: 'relative' }}>
            {/* Header / Breadcrumb */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '32px' }}>
                <button
                    onClick={() => router.back()}
                    style={{
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '10px',
                        padding: '10px',
                        cursor: 'pointer',
                        color: '#94a3b8',
                        transition: 'all 0.2s',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.07)'; e.currentTarget.style.color = '#fff'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)'; e.currentTarget.style.color = '#94a3b8'; }}
                >
                    <ArrowLeft size={18} />
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ color: '#64748b', fontSize: '14px', fontWeight: 500 }}>Workflows</span>
                    <span style={{ color: '#334155' }}>/</span>
                    <span style={{ fontWeight: 600, fontSize: '18px', letterSpacing: '-0.01em', color: '#fff' }}>{workflow.name}</span>
                </div>

                <div style={{ marginLeft: 'auto', display: 'flex', gap: '12px' }}>
                    <div style={{
                        padding: '8px 16px',
                        borderRadius: '12px',
                        fontSize: '12px',
                        fontWeight: 700,
                        background: workflow.isActive ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                        color: workflow.isActive ? '#10b981' : '#ef4444',
                        border: `1px solid ${workflow.isActive ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)'}`,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        letterSpacing: '0.02em'
                    }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'currentColor', boxShadow: `0 0 10px ${workflow.isActive ? '#10b981' : '#ef4444'}` }} />
                        {workflow.isActive ? 'SYSTEM ACTIVE' : 'INACTIVE'}
                    </div>

                    <button
                        onClick={handleToggle}
                        disabled={processing}
                        style={{
                            background: '#151921', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '10px', padding: '10px 20px',
                            cursor: 'pointer', color: '#fff', fontSize: '13px', fontWeight: 600,
                            display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s'
                        }}
                    >
                        {workflow.isActive ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                        {workflow.isActive ? 'Pause' : 'Activate'}
                    </button>

                    {workflow.templateId?.includes('rag') && (
                        <button
                            onClick={() => router.push(`/dashboard/workflows/${id}/knowledge-base`)}
                            disabled={processing}
                            style={{
                                background: 'rgba(34, 211, 238, 0.05)', border: '1px solid rgba(34, 211, 238, 0.2)', borderRadius: '10px', padding: '10px 20px',
                                cursor: 'pointer', color: '#22d3ee', fontSize: '13px', fontWeight: 600,
                                display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s'
                            }}
                        >
                            <Database size={14} />
                            Knowledge Base
                        </button>
                    )}

                    <button
                        onClick={() => setIsDeleteModalOpen(true)}
                        disabled={processing}
                        style={{
                            background: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '10px', padding: '10px 20px',
                            cursor: 'pointer', color: '#ef4444', fontSize: '13px', fontWeight: 600,
                            display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s'
                        }}
                    >
                        <Trash2 size={14} />
                        Delete
                    </button>
                </div>
            </div>

            {/* Top Stats Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
                <StatsCard
                    title="Total Executions"
                    value={(stats?.total || 0).toLocaleString()}
                    color="#0ea5e9"
                    trend="+12%"
                    trendType="positive"
                />
                <StatsCard
                    title="Success Rate"
                    value={(stats?.successRate || 0) + '%'}
                    color="#22c55e"
                    trend="Stable"
                    trendType="positive"
                />
                <StatsCard
                    title="Avg Latency"
                    value={stats?.avgLatency || 'N/A'}
                    color="#a855f7"
                    trend="-40ms"
                    trendType="positive"
                />
                <StatsCard
                    title="Error Count"
                    value={(stats?.errorCount || 0).toString()}
                    color="#ef4444"
                    trend={stats?.errorCount > 0 ? 'High' : 'Low'}
                    trendType={stats?.errorCount > 0 ? 'negative' : 'positive'}
                />
            </div>

            {/* Main Content Info */}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px' }}>

                {/* Left Column */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

                    {/* Execution Volume Chart */}
                    <div style={{ background: '#151921', borderRadius: '16px', padding: '24px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
                            <div>
                                <h3 style={{ fontSize: '11px', fontWeight: 700, color: '#e2e8f0', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Execution Volume Trends</h3>
                                <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '4px' }}>{range === '24h' ? 'Real-time activity over the last 24 hours' : 'Activity over the last 7 days'}</p>
                            </div>
                            <div style={{
                                display: 'flex',
                                background: 'rgba(255, 255, 255, 0.03)',
                                padding: '4px',
                                borderRadius: '10px',
                                border: '1px solid rgba(255, 255, 255, 0.05)'
                            }}>
                                <button
                                    onClick={() => setRange('24h')}
                                    style={{
                                        padding: '6px 12px',
                                        borderRadius: '7px',
                                        fontSize: '12px',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        transition: 'all 0.2s',
                                        background: range === '24h' ? 'linear-gradient(90deg, #22d3ee 0%, #0ea5e9 100%)' : 'transparent',
                                        color: range === '24h' ? '#fff' : '#4b5563',
                                        border: 'none',
                                        boxShadow: range === '24h' ? '0 4px 10px rgba(14, 165, 233, 0.3)' : 'none'
                                    }}
                                >24H</button>
                                <button
                                    onClick={() => setRange('7d')}
                                    style={{
                                        padding: '6px 12px',
                                        borderRadius: '7px',
                                        fontSize: '12px',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        transition: 'all 0.2s',
                                        background: range === '7d' ? 'linear-gradient(90deg, #22d3ee 0%, #0ea5e9 100%)' : 'transparent',
                                        color: range === '7d' ? '#fff' : '#4b5563',
                                        border: 'none',
                                        boxShadow: range === '7d' ? '0 4px 10px rgba(14, 165, 233, 0.3)' : 'none'
                                    }}
                                >7D</button>
                            </div>
                        </div>
                        <ExecutionChart data={stats?.executionTrends || []} />
                    </div>

                    {/* Recent Executions Table */}
                    <div style={{ background: '#151921', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.05)', overflow: 'hidden', boxShadow: '0 10px 30px -10px rgba(0, 0, 0, 0.5)' }}>
                        <div style={{ padding: '24px', borderBottom: '1px solid rgba(255, 255, 255, 0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255, 255, 255, 0.01)' }}>
                            <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#e2e8f0', letterSpacing: '0.02em' }}>Recent Executions</h3>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', background: 'rgba(255, 255, 255, 0.05)', padding: '6px 12px', borderRadius: '8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>History Log</span>
                        </div>
                        <div>
                            {/* Header */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.5fr 1fr', padding: '16px 24px', background: 'rgba(0, 0, 0, 0.2)', fontSize: '10px', color: '#475569', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                                <span>Status</span>
                                <span>Trigger Source</span>
                                <span style={{ textAlign: 'right' }}>Completion Time</span>
                            </div>

                            {/* Rows */}
                            {executions.length === 0 ? (
                                <div style={{ padding: '48px', textAlign: 'center', color: '#475569', fontSize: '14px', fontStyle: 'italic' }}>No executions recorded in this cycle.</div>
                            ) : (
                                executions.slice(0, 5).map((exec, i) => (
                                    <div key={i} style={{
                                        display: 'grid', gridTemplateColumns: '1.2fr 1.5fr 1fr', padding: '18px 24px',
                                        borderBottom: '1px solid rgba(255, 255, 255, 0.03)', alignItems: 'center',
                                        fontSize: '13px', transition: 'all 0.2s'
                                    }} className="hover:bg-white/[0.03]">
                                        <div>
                                            <span style={{
                                                display: 'inline-flex', alignItems: 'center', gap: '8px',
                                                padding: '5px 12px', borderRadius: '8px', fontSize: '11px', fontWeight: 700,
                                                background: exec.status === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                                                color: exec.status === 'success' ? '#10b981' : '#ef4444',
                                                border: `1px solid ${exec.status === 'success' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)'}`,
                                                backdropFilter: 'blur(4px)',
                                                textTransform: 'uppercase',
                                                letterSpacing: '0.05em'
                                            }}>
                                                <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'currentColor', boxShadow: `0 0 8px currentColor` }} />
                                                {exec.status === 'success' ? 'Success' : 'Failed'}
                                            </span>
                                        </div>
                                        <div style={{ color: '#cbd5e1', fontWeight: 600, textTransform: 'capitalize' }}>
                                            {exec.mode || workflow.triggerType}
                                        </div>
                                        <div style={{ textAlign: 'right', color: '#94a3b8', fontWeight: 500 }}>
                                            {new Date(exec.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                        <div style={{ padding: '20px', textAlign: 'center', background: 'rgba(0,0,0,0.1)' }}>
                            <button style={{
                                background: 'rgba(34, 211, 238, 0.05)', border: '1px solid rgba(34, 211, 238, 0.2)',
                                color: '#22d3ee', padding: '10px 24px', borderRadius: '8px',
                                fontSize: '11px', fontWeight: 800, cursor: 'pointer', letterSpacing: '0.1em',
                                textTransform: 'uppercase', transition: 'all 0.2s'
                            }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(34, 211, 238, 0.1)'; e.currentTarget.style.borderColor = '#22d3ee'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(34, 211, 238, 0.05)'; e.currentTarget.style.borderColor = 'rgba(34, 211, 238, 0.2)'; }}
                            >
                                ACCESS FULL EXECUTION ARCHIVE
                            </button>
                        </div>
                    </div>

                </div>

                {/* Right Column */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    {/* Workflow Preview Card */}
                    <div style={{ background: '#151921', borderRadius: '16px', padding: '24px', border: '1px solid rgba(255, 255, 255, 0.05)', height: 'fit-content' }}>
                        <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h3 style={{ fontSize: '11px', fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Workflow Preview</h3>
                        </div>

                        <div style={{
                            border: '1px solid #3e4348',
                            borderRadius: '12px',
                            overflow: 'hidden',
                            background: '#1a1a1a',
                            minHeight: '380px',
                            display: 'flex',
                            flexDirection: 'column'
                        }}>
                            {workflow.n8nWorkflowJson ? (
                                <N8nCanvasPreview
                                    workflowId={id}
                                    n8nWorkflowId={workflow.n8nWorkflowId}
                                    workflowJson={workflow.n8nWorkflowJson}
                                    height={380}
                                />
                            ) : (
                                <div style={{ height: '380px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#52525b', fontSize: '13px' }}>
                                    No preview available
                                </div>
                            )}
                        </div>

                        <button style={{
                            width: '100%', marginTop: '20px', padding: '14px',
                            background: 'linear-gradient(90deg, #22d3ee 0%, #0ea5e9 100%)',
                            border: 'none', borderRadius: '10px', color: '#fff', fontWeight: 700, fontSize: '12px',
                            cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px',
                            boxShadow: '0 4px 15px rgba(14, 165, 233, 0.4)',
                            letterSpacing: '0.1em',
                            textTransform: 'uppercase',
                            transition: 'all 0.3s ease'
                        }}
                            onClick={() => router.push(`/dashboard/workflows/${id}/edit`)}
                            onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 0 20px rgba(34, 211, 238, 0.6)'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 4px 15px rgba(14, 165, 233, 0.4)'; e.currentTarget.style.transform = 'translateY(0)'; }}
                        >
                            EDIT IN VISUAL EDITOR <ExternalLink size={16} />
                        </button>
                    </div>
                </div>

            </div>

            <ConfirmModal
                isOpen={isDeleteModalOpen}
                title="Delete Workflow"
                message={`Are you sure you want to delete "${workflow.name}"? This action is permanent and all associated analytics and logs will be lost forever.`}
                confirmLabel="Delete Permanently"
                onConfirm={handleConfirmDelete}
                onCancel={() => setIsDeleteModalOpen(false)}
                type="danger"
            />
        </div>
    );
}
