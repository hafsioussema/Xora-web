'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/context/auth';
import { workflowsApi, Workflow } from '@/lib/api/workflows';
import { useRouter } from 'next/navigation';
import {
    Plus, Bot, Calendar, ArrowRight, Loader2,
    Zap, Activity, Shield, BarChart3
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import styles from './workflows.module.css';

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

    useEffect(() => {
        if (token) {
            workflowsApi.getWorkflows(token)
                .then(setWorkflows)
                .catch(() => setWorkflows([]))
                .finally(() => setLoading(false));
        } else {
            setLoading(false);
        }
    }, [token]);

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
            {/* ─── Ambient Background ─── */}
            <div className={styles.bgOrb1} />
            <div className={styles.bgOrb2} />
            <div className={styles.bgOrb3} />
            <div className={styles.bgGrid} />

            <div className={styles.content}>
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
                    <button
                        className={styles.createBtn}
                        onClick={() => router.push('/dashboard/workflows/new')}
                    >
                        <Plus size={18} />
                        Create New
                    </button>
                </header>

                {/* ─── Stats Row ─── */}
                <div className={styles.statsRow}>
                    <div className={`${styles.statCard} ${styles.statCardCyan}`}>
                        <div className={`${styles.statIcon} ${styles.statIconCyan}`}>
                            <Bot size={18} />
                        </div>
                        <div className={styles.statValue}>{activeCount}</div>
                        <div className={styles.statLabel}>Active Bots</div>
                    </div>
                    <div className={`${styles.statCard} ${styles.statCardPurple}`}>
                        <div className={`${styles.statIcon} ${styles.statIconPurple}`}>
                            <Zap size={18} />
                        </div>
                        <div className={styles.statValue}>{workflows.length > 0 ? '—' : '0'}</div>
                        <div className={styles.statLabel}>Total Runs</div>
                    </div>
                    <div className={`${styles.statCard} ${styles.statCardGreen}`}>
                        <div className={`${styles.statIcon} ${styles.statIconGreen}`}>
                            <Shield size={18} />
                        </div>
                        <div className={styles.statValue}>{workflows.length > 0 ? '99.7%' : '—'}</div>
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
                            onClick={() => router.push('/dashboard/workflows/new')}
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
                                        onClick={() => {/* TODO: navigate to detail */ }}
                                    >
                                        <div className={styles.cardTop}>
                                            <div className={styles.cardIcon}>
                                                <Bot size={22} />
                                            </div>
                                            <span className={`${styles.statusBadge} ${workflow.isActive ? styles.statusActive : styles.statusPaused}`}>
                                                {workflow.isActive ? '● ACTIVE' : 'IDLE'}
                                            </span>
                                        </div>

                                        <div className={styles.cardTitle}>{workflow.name}</div>
                                        <div className={styles.cardDesc}>
                                            {workflow.description || 'Autonomous AI agent processing incoming requests and generating responses.'}
                                        </div>

                                        {/* Mini sparkline */}
                                        <div className={styles.cardActivity}>
                                            {sparkline().map((h, j) => (
                                                <div
                                                    key={j}
                                                    className={styles.activityBar}
                                                    style={{ height: `${Math.max(h, 12)}%` }}
                                                />
                                            ))}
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
                                    </motion.div>
                                ))}
                            </motion.div>
                        </AnimatePresence>

                        {/* Build New Agent CTA */}
                        <div
                            className={styles.ctaCard}
                            onClick={() => router.push('/dashboard/workflows/new')}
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
        </div>
    );
}
