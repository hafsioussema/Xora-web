'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/context/auth';
import { workflowsApi, Workflow } from '@/lib/api/workflows';
import { useRouter } from 'next/navigation';
import {
    Plus, Bot, Calendar, ArrowRight, Loader2,
    Zap, Activity, Shield, BarChart3, Trash2, Play, Pause, Key, Sparkles, LayoutTemplate, PenTool, Image
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import styles from './workflows.module.css';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ui/ConfirmModal';
import WorkflowPageNav from '@/components/workflow/WorkflowPageNav';

/**
 * AI Workflows Dashboard — List page
 * Displays all user workflows with stats, filtering, and premium card design
 */
export default function WorkflowsPage() {
    const { token } = useAuthStore();
    const router = useRouter();
    const [workflows, setWorkflows] = useState<Workflow[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'all' | 'active' | 'paused'>('all');
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [summaryStats, setSummaryStats] = useState<any>(null);
    const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; workflowId: string | null }>({
        isOpen: false,
        workflowId: null
    });
    const [creationModalOpen, setCreationModalOpen] = useState(false);
    const [creatingManual, setCreatingManual] = useState(false);

    const fetchWorkflows = async () => {
        if (token) {
            try {
                // Fetch with stats
                const data = await workflowsApi.getWorkflows(token, true);
                setWorkflows(data);
            } catch (error) {
                setWorkflows([]);
            } finally {
                setLoading(false);
            }
        } else {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchWorkflows();
        if (token) {
            workflowsApi.getStatsSummary(token)
                .then(data => setSummaryStats(data))
                .catch(() => { /* ignore */ });
        }
    }, [token]);

    useEffect(() => {
        router.prefetch('/dashboard/workflows/new');
        router.prefetch('/dashboard/workflows/ai');
        router.prefetch('/dashboard/workflows/screenshot-sketch');
    }, [router]);

    const handleToggle = async (e: React.MouseEvent, workflow: Workflow) => {
        e.stopPropagation();
        if (!token) return;
        setProcessingId(workflow._id);
        try {
            if (workflow.isActive) {
                await workflowsApi.deactivateWorkflow(workflow._id, token);
                toast.success('Workflow deactivated');
            } else {
                await workflowsApi.activateWorkflow(workflow._id, token);
                toast.success('Workflow activated');
            }
            await fetchWorkflows();
        } catch (error: any) {
            toast.error(error.message || 'Failed to update status');
        } finally {
            setProcessingId(null);
        }
    };

    const handleDeleteClick = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        setDeleteModal({ isOpen: true, workflowId: id });
    };

    const handleConfirmDelete = async () => {
        const id = deleteModal.workflowId;
        if (!id || !token) return;

        setProcessingId(id);
        setDeleteModal({ isOpen: false, workflowId: null });

        try {
            await workflowsApi.deleteWorkflow(id, token);
            toast.success('Workflow deleted');
            await fetchWorkflows();
        } catch (error) {
            toast.error('Failed to delete workflow');
        } finally {
            setProcessingId(null);
        }
    };

    const handleCreateManual = async () => {
        if (!token || creatingManual) return;

        setCreatingManual(true);
        try {
            const created = await workflowsApi.createWorkflow({
                name: `Manual Workflow ${Date.now()}`,
                triggerType: 'manual',
                templateId: 'manual',
                prompt: 'Manual workflow created from dashboard',
                metadata: {},
            }, token);
            toast.success('Empty workflow created');
            setCreationModalOpen(false);
            router.push(`/dashboard/workflows/${created._id}/edit`);
        } catch (error: any) {
            toast.error(error.message || 'Failed to create manual workflow');
        } finally {
            setCreatingManual(false);
        }
    };

    const filtered = workflows.filter((w) => {
        if (filter === 'active') return w.isActive;
        if (filter === 'paused') return !w.isActive;
        return true;
    });

    const activeCount = workflows.filter(w => w.isActive).length;

    /** Generate random sparkline bars for visual richness */
    const sparkline = () =>
        Array.from({ length: 12 }, () => Math.random() * 100);

    return (
        <div className={styles.shell}>
            <div className={styles.content}>
                <WorkflowPageNav
                    onBack={() => router.push('/dashboard')}
                    backLabel="Back to Dashboard"
                    currentLabel="Workflows"
                />
                {/* ─── Header ─── */}
                <header className={styles.header}>
                    <div className={styles.headerLeft}>
                        <h1>
                            <span className={styles.gradientText}>AI Workflow</span> Dashboard
                        </h1>
                        <p className={styles.headerSubtitle}>
                            Manage your autonomous agents and deployment pipelines.
                        </p>
                    </div>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        <button
                            className={styles.manageCredsBtn}
                            onClick={() => router.push('/dashboard/credentials')}
                        >
                            <Key size={18} />
                            Credentials
                        </button>
                        <button
                            className={styles.createBtn}
                            onClick={() => setCreationModalOpen(true)}
                        >
                            <Plus size={18} />
                            Create New
                        </button>
                    </div>
                </header>

                {/* ─── Stats Row ─── */}
                <div className={styles.statsRow}>
                    <div className={`${styles.statCard} ${styles.statCardCyan}`}>
                        <div className={`${styles.statIcon} ${styles.statIconCyan}`}>
                            <Bot size={18} />
                        </div>
                        <div className={styles.statValue}>{summaryStats?.activeAgents ?? activeCount}</div>
                        <div className={styles.statLabel}>Active Bots</div>
                    </div>
                    <div className={`${styles.statCard} ${styles.statCardPurple}`}>
                        <div className={`${styles.statIcon} ${styles.statIconPurple}`}>
                            <Zap size={18} />
                        </div>
                        <div className={styles.statValue}>{summaryStats?.totalRuns ?? 0}</div>
                        <div className={styles.statLabel}>Total Runs</div>
                    </div>
                    <div className={`${styles.statCard} ${styles.statCardGreen}`}>
                        <div className={`${styles.statIcon} ${styles.statIconGreen}`}>
                            <Shield size={18} />
                        </div>
                        <div className={styles.statValue}>{summaryStats ? `${summaryStats.uptime}%` : '—'}</div>
                        <div className={styles.statLabel}>Uptime</div>
                    </div>
                    <div className={`${styles.statCard} ${styles.statCardOrange}`}>
                        <div className={`${styles.statIcon} ${styles.statIconOrange}`}>
                            <BarChart3 size={18} />
                        </div>
                        <div className={styles.statValue}>{workflows.length}</div>
                        <div className={styles.statLabel}>Total Agents</div>
                    </div>
                </div>

                {/* ─── Filter Bar ─── */}
                <div className={styles.filterBar}>
                    {(['all', 'active', 'paused'] as const).map(f => (
                        <button
                            key={f}
                            className={`${styles.filterBtn} ${filter === f ? styles.filterActive : ''}`}
                            onClick={() => setFilter(f)}
                        >
                            {f === 'all' ? 'ALL' : f.toUpperCase()}
                        </button>
                    ))}
                </div>

                {/* ─── Section Title ─── */}
                <div className={styles.sectionTitle}>
                    <span className={styles.sectionTitleDot} />
                    Bot Library
                </div>

                {/* ─── Content ─── */}
                {loading ? (
                    <div className={styles.loadingScreen}>
                        <Loader2 className={styles.spinner} />
                        <span className={styles.loadingText}>LOADING AGENTS...</span>
                    </div>
                ) : filtered.length === 0 && workflows.length === 0 ? (
                    <div className={styles.emptyState}>
                        <div className={styles.emptyIcon}>
                            <Bot size={36} />
                        </div>
                        <h3 className={styles.emptyTitle}>No agents deployed yet</h3>
                        <p className={styles.emptySubtitle}>
                            Create your first AI workflow to start automating with intelligent chatbots.
                        </p>
                        <button
                            className={styles.emptyBtn}
                            onClick={() => setCreationModalOpen(true)}
                        >
                            <Plus size={16} />
                            Build New Agent
                        </button>
                    </div>
                ) : (
                    <>
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={filter}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className={styles.cardsGrid}
                            >
                                {filtered.map((workflow, i) => (
                                    <motion.div
                                        key={workflow._id}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: i * 0.08 }}
                                        className={styles.workflowCard}
                                        onClick={() => router.push(`/dashboard/workflows/${workflow._id}`)}
                                    >
                                        <div className={styles.cardHeader}>
                                            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                                <div className={styles.cardIcon}>
                                                    <Bot size={22} />
                                                </div>
                                                <div className={`${styles.statusBadge} ${workflow.isActive ? styles.statusActive : styles.statusPaused}`}>
                                                    {workflow.isActive ? '● ACTIVE' : 'IDLE'}
                                                </div>
                                            </div>
                                            <button
                                                className={styles.deleteBtn}
                                                onClick={(e) => handleDeleteClick(e, workflow._id)}
                                                title="Delete"
                                                disabled={processingId === workflow._id}
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>

                                        <div className={styles.cardTitle}>{workflow.name}</div>
                                        <div className={styles.cardDesc}>
                                            {workflow.description || 'Autonomous AI agent processing incoming requests and generating responses.'}
                                        </div>

                                        <div style={{ display: 'flex', gap: '1rem', margin: '0.8rem 0', fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <Activity size={14} color="var(--neon-cyan)" />
                                                <span>{(workflow as any).stats?.total || 0} runs</span>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <Shield size={14} color="var(--neon-green)" />
                                                <span>{(workflow as any).stats?.successRate || 0}% success</span>
                                            </div>
                                        </div>

                                        <div className={styles.cardMeta}>
                                            <div className={styles.cardPlatform}>
                                                <span className={styles.platformDot} />
                                                {workflow.triggerType || 'telegram'}
                                            </div>
                                            <div className={styles.cardDate}>
                                                <Calendar size={12} />
                                                {new Date(workflow.createdAt).toLocaleDateString()}
                                            </div>
                                            <ArrowRight size={16} className={styles.cardArrow} />
                                        </div>

                                        <div className={styles.cardActions}>
                                            <button
                                                className={styles.actionBtn}
                                                onClick={(e) => handleToggle(e, workflow)}
                                                title={workflow.isActive ? "Pause" : "Activate"}
                                                disabled={processingId === workflow._id}
                                                style={{ width: '100%', borderRadius: '8px', justifyContent: 'center' }}
                                            >
                                                {processingId === workflow._id ? <Loader2 size={16} className="animate-spin" /> : (workflow.isActive ? <Pause size={16} /> : <Play size={16} />)}
                                                <span style={{ marginLeft: '8px' }}>{workflow.isActive ? 'Pause Agent' : 'Activate Agent'}</span>
                                            </button>
                                        </div>
                                    </motion.div>
                                ))}
                            </motion.div>
                        </AnimatePresence>

                        {/* Build New Agent CTA */}
                        <div
                            className={styles.ctaCard}
                            onClick={() => setCreationModalOpen(true)}
                        >
                            <div className={styles.ctaIcon}>
                                <Plus size={22} />
                            </div>
                            <div className={styles.ctaText}>
                                <h3>Build New Agent</h3>
                                <p>Start from a template or describe your bot</p>
                            </div>
                        </div>
                    </>
                )}
            </div>

            <ConfirmModal
                isOpen={deleteModal.isOpen}
                title="Delete Workflow"
                message="Are you sure you want to delete this workflow? This action is permanent and all associated data will be removed."
                confirmLabel="Delete Agent"
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeleteModal({ isOpen: false, workflowId: null })}
                type="danger"
            />

            <AnimatePresence>
                {creationModalOpen && (
                    <motion.div
                        className={styles.creationOverlay}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setCreationModalOpen(false)}
                    >
                        <motion.div
                            className={styles.creationModal}
                            initial={{ opacity: 0, y: 20, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 16, scale: 0.98 }}
                            transition={{ duration: 0.2 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h3 className={styles.creationTitle}>Choose creation method</h3>
                            <p className={styles.creationSubtitle}>Start from a ready template, generate with AI, or begin from an empty canvas.</p>

                            <button
                                className={styles.creationOption}
                                onClick={() => {
                                    setCreationModalOpen(false);
                                    router.push('/dashboard/workflows/new');
                                }}
                            >
                                <div className={styles.creationOptionIcon}><LayoutTemplate size={18} /></div>
                                <div>
                                    <div className={styles.creationOptionTitle}>Create from templates</div>
                                    <div className={styles.creationOptionText}>Use the existing wizard and launch quickly</div>
                                </div>
                            </button>

                            <button
                                className={styles.creationOption}
                                onClick={() => {
                                    setCreationModalOpen(false);
                                    router.push('/dashboard/workflows/ai');
                                }}
                            >
                                <div className={styles.creationOptionIcon}><Sparkles size={18} /></div>
                                <div>
                                    <div className={styles.creationOptionTitle}>Create from AI</div>
                                    <div className={styles.creationOptionText}>Describe your bot, then jump directly to the editor</div>
                                </div>
                            </button>

                            <button
                                className={styles.creationOption}
                                onClick={() => {
                                    setCreationModalOpen(false);
                                    router.push('/dashboard/workflows/screenshot-sketch');
                                }}
                            >
                                <div className={styles.creationOptionIcon}><Image size={18} /></div>
                                <div>
                                    <div className={styles.creationOptionTitle}>Upload or Sketch</div>
                                    <div className={styles.creationOptionText}>Upload a screenshot or draw your workflow diagram</div>
                                </div>
                            </button>

                            <button
                                className={styles.creationOption}
                                onClick={handleCreateManual}
                                disabled={creatingManual}
                            >
                                <div className={styles.creationOptionIcon}><PenTool size={18} /></div>
                                <div>
                                    <div className={styles.creationOptionTitle}>Create manually</div>
                                    <div className={styles.creationOptionText}>Create an empty workflow and build it yourself</div>
                                </div>
                                {creatingManual && <Loader2 size={16} className={styles.spinner} />}
                            </button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
