'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuthStore } from '@/context/auth';
import { workflowsApi, Workflow } from '@/lib/api/workflows';
import { ragApi, KnowledgeBase } from '@/lib/api/rag';
import { useRouter, useParams } from 'next/navigation';
import {
    ArrowLeft, Database, Trash2, FileText,
    BookOpen, Bell, Filter, Upload, MoreVertical,
    ChevronRight, Zap, User, Loader2
} from 'lucide-react';
import { toast } from 'sonner';
import { KnowledgeBaseUpload } from '@/components/KnowledgeBaseUpload';
import ConfirmModal from '@/components/ui/ConfirmModal';
import styles from './knowledgebase.module.css';

/* ── Helpers ────────────────────────────────────────────────────────── */

/**
 * Returns icon style class + label based on file extension.
 */
function getFileTypeConfig(filename: string) {
    const safeName = filename || '';
    const ext = safeName.split('.').pop()?.toLowerCase() || '';
    switch (ext) {
        case 'pdf': return { iconClass: styles.docIconPdf, label: 'PDF' };
        case 'doc':
        case 'docx': return { iconClass: styles.docIconDoc, label: 'DOCX' };
        case 'txt': return { iconClass: styles.docIconTxt, label: 'TXT' };
        case 'json': return { iconClass: styles.docIconJson, label: 'JSON' };
        default: return { iconClass: styles.docIconDefault, label: ext.toUpperCase() || 'FILE' };
    }
}

/**
 * Formats file size for display.
 */
function formatFileSize(bytes: number): string {
    if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `${(bytes / 1024).toFixed(0)} KB`;
}

/* ── Component ──────────────────────────────────────────────────────── */

export default function KnowledgeBaseManagementPage() {
    const { token, user } = useAuthStore();
    const router = useRouter();
    const params = useParams();
    const id = params.id as string;

    const [workflow, setWorkflow] = useState<Workflow | null>(null);
    const [kb, setKb] = useState<KnowledgeBase | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshTrigger, setRefreshTrigger] = useState(0);
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; fileId: string | null }>({
        isOpen: false,
        fileId: null
    });
    const menuRef = useRef<HTMLDivElement>(null);

    const fetchData = useCallback(async () => {
        if (!token || !id) return;
        try {
            const [wfData, kbData] = await Promise.all([
                workflowsApi.getWorkflow(id, token),
                ragApi.getKnowledgeBaseByWorkflow(id, token)
            ]);
            setWorkflow(wfData);
            setKb(kbData);
        } catch (error) {
            console.error(error);
            toast.error('Failed to load knowledge base details');
        } finally {
            setLoading(false);
        }
    }, [token, id]);

    useEffect(() => { fetchData(); }, [fetchData, refreshTrigger]);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setOpenMenuId(null);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    /** Opens the delete confirmation modal */
    const handleDeleteClick = (fileId: string) => {
        setOpenMenuId(null);
        setDeleteModal({ isOpen: true, fileId });
    };

    /** Confirms and executes file deletion */
    const handleConfirmDelete = async () => {
        const fileId = deleteModal.fileId;
        if (!token || !kb || !fileId) return;
        setDeleteModal({ isOpen: false, fileId: null });
        try {
            await ragApi.deleteFile(kb._id, fileId, token);
            toast.success('Document deleted');
            setRefreshTrigger(prev => prev + 1);
        } catch (error) {
            console.error(error);
            toast.error('Failed to delete document');
        }
    };

    const totalFiles = kb?.files.length || 0;
    const totalSizeMB = kb ? kb.files.reduce((acc, f) => acc + (f.size || 0), 0) / 1024 / 1024 : 0;
    const usagePercent = Math.min(100, (totalSizeMB / 500) * 100);

    /* ── Loading state ── */
    if (loading) {
        return (
            <div className={styles.shell}>
                <div className={styles.bgOrb1} />
                <div className={styles.bgOrb2} />
                <div className={styles.bgGrid} />
                <div className={styles.loadingScreen}>
                    <Loader2 className={styles.spinner} />
                    <span className={styles.loadingText}>Loading knowledge base…</span>
                </div>
            </div>
        );
    }

    if (!workflow) return null;

    return (
        <div className={styles.shell}>
            {/* ─── Ambient Background ─── */}
            <div className={styles.bgOrb1} />
            <div className={styles.bgOrb2} />
            <div className={styles.bgGrid} />

            {/* ═══════════════════ TOP BAR ═══════════════════ */}
            <header className={styles.topBar}>
                <div className={styles.topBarInner}>
                    <div className={styles.topBarLeft}>
                        <button onClick={() => router.push('/dashboard')} className={styles.logoLink}>
                            <div className={styles.logoIcon}>
                                <Zap size={20} />
                            </div>
                            <span className={styles.logoText}>
                                Prompt<span className={styles.logoAccent}>Chain</span>
                            </span>
                        </button>

                        <nav className={styles.breadcrumb}>
                            <button className={styles.breadcrumbBtn} onClick={() => router.push('/dashboard/workflows')}>
                                Workflows
                            </button>
                            <ChevronRight size={14} className={styles.breadcrumbSep} />
                            <button className={styles.breadcrumbBtn} onClick={() => router.push(`/dashboard/workflows/${id}`)}>
                                {workflow.name}
                            </button>
                            <ChevronRight size={14} className={styles.breadcrumbSep} />
                            <span className={styles.breadcrumbCurrent}>Knowledge Base</span>
                        </nav>
                    </div>

                    <div className={styles.topBarRight}>
                        <button className={styles.iconBtn} aria-label="Notifications">
                            <Bell size={18} />
                        </button>
                        <div className={styles.avatar}>
                            <User size={16} />
                        </div>
                    </div>
                </div>
            </header>

            {/* ═══════════════════ CONTENT ═══════════════════ */}
            <div className={styles.content}>

                {/* ─── Page Header Banner ─── */}
                <section className={styles.pageHeader}>
                    <div className={styles.headerContent}>
                        <div className={styles.headerLeft}>
                            <h1 className={styles.pageTitle}>
                                <span className={styles.gradientText}>Knowledge</span> Base
                            </h1>
                            <p className={styles.pageSubtitle}>
                                Upload and manage documents for intelligent RAG retrieval across your agents.
                            </p>
                        </div>
                        <div className={styles.headerIcon}>
                            <Database size={28} />
                        </div>
                    </div>
                </section>

                {/* ─── Main Grid: Left + Sidebar ─── */}
                <div className={styles.mainGrid}>

                    {/* ── Left Column ── */}
                    <div>
                        {/* Back Button */}
                        <button className={styles.backBtn} onClick={() => router.push(`/dashboard/workflows/${id}`)} style={{ marginBottom: '24px' }}>
                            <ArrowLeft size={16} /> Back to Workflow
                        </button>

                        {/* ── Memory Documents ── */}
                        <section>
                            <div className={styles.sectionHeader}>
                                <div className={styles.sectionTitle}>
                                    <span className={styles.sectionDot} />
                                    Memory Documents
                                    {totalFiles > 0 && <span className={styles.sectionCount}>{totalFiles}</span>}
                                </div>
                                <button className={styles.filterBtn}>
                                    <Filter size={14} /> Filter
                                </button>
                            </div>

                            {!kb || kb.files.length === 0 ? (
                                <div className={styles.docsGrid}>
                                    <div className={styles.emptyState}>
                                        <div className={styles.emptyIcon}>
                                            <BookOpen size={28} />
                                        </div>
                                        <h3 className={styles.emptyTitle}>No knowledge sources yet</h3>
                                        <p className={styles.emptySubtitle}>Upload your first document below to start training your agent.</p>
                                    </div>
                                </div>
                            ) : (
                                <div className={styles.docsGrid} ref={menuRef}>
                                    {kb.files.map((file: any) => {
                                        const config = getFileTypeConfig(file.originalName || file.originalname);
                                        const fileId = file.id || file._id;
                                        return (
                                            <div key={fileId} className={styles.docCard}>
                                                {/* File Type Icon */}
                                                <div className={`${styles.docIcon} ${config.iconClass}`}>
                                                    <FileText size={20} />
                                                </div>

                                                {/* File Info */}
                                                <div className={styles.docInfo}>
                                                    <div className={styles.docName}>{file.originalName || file.originalname || 'Untitled Document'}</div>
                                                    <div className={styles.docMeta}>
                                                        <span>{formatFileSize(file.size || 0)}</span>
                                                        <span className={styles.docMetaDot} />
                                                        <span>{new Date(file.uploadedAt || file.createdAt || Date.now()).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}</span>
                                                    </div>
                                                </div>

                                                {/* Actions */}
                                                <button
                                                    className={styles.menuBtn}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        const id = file.id || file._id;
                                                        setOpenMenuId(openMenuId === id ? null : id);
                                                    }}
                                                >
                                                    <MoreVertical size={16} />
                                                </button>

                                                {openMenuId && openMenuId === (file.id || file._id) && (
                                                    <div className={styles.dropdown}>
                                                        <button
                                                            className={styles.dropdownItem}
                                                            onClick={() => handleDeleteClick(file.id || file._id)}
                                                        >
                                                            <Trash2 size={14} /> Delete
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </section>

                        {/* ── Upload Section ── */}
                        <section className={styles.uploadSection}>
                            <div className={styles.sectionHeader}>
                                <div className={styles.sectionTitle}>
                                    <span className={styles.sectionDot} />
                                    Ingest New Knowledge
                                </div>
                            </div>
                            <KnowledgeBaseUpload
                                workflowId={id}
                                onUploadSuccess={() => setRefreshTrigger(prev => prev + 1)}
                            />
                        </section>
                    </div>

                    {/* ── Right Sidebar ── */}
                    <aside className={styles.sidebar}>
                        <div className={styles.statsCard}>
                            <div className={styles.statsCardHeader}>
                                <h3 className={styles.statsCardTitle}>Status</h3>
                                <div className={styles.statusBadge}>
                                    <span className={styles.statusDot} />
                                    Active
                                </div>
                            </div>

                            <div className={styles.statsList}>
                                {/* Total Sources */}
                                <div className={styles.statItem}>
                                    <div className={styles.statLabel}>Total Sources</div>
                                    <div>
                                        <span className={styles.statValue}>{totalFiles}</span>
                                        {totalFiles > 0 && <span className={styles.statAccent}>indexed</span>}
                                    </div>
                                </div>

                                {/* Memory Usage */}
                                <div className={styles.statItem}>
                                    <div className={styles.statLabel}>Memory Usage</div>
                                    <div>
                                        <span className={styles.statValue}>
                                            {totalSizeMB.toFixed(1)}
                                            <span className={styles.statUnit}>MB</span>
                                        </span>
                                        <span className={styles.statUnit}>/ 500 MB</span>
                                    </div>
                                    <div className={styles.progressTrack}>
                                        <div
                                            className={styles.progressBar}
                                            style={{ width: `${Math.max(usagePercent, 2)}%` }}
                                        />
                                    </div>
                                </div>

                                {/* Indexing Precision */}
                                <div className={styles.statItem}>
                                    <div className={styles.statLabel}>Indexing</div>
                                    <div className={styles.statRow}>
                                        <span className={styles.statRowLabel}>Precision</span>
                                        <span className={`${styles.statRowValue} ${styles.statRowValuePurple}`}>99.2%</span>
                                    </div>
                                </div>

                                {/* Retrieval Accuracy */}
                                <div className={styles.statItem}>
                                    <div className={styles.statLabel}>Retrieval</div>
                                    <div className={styles.statRow}>
                                        <span className={styles.statRowLabel}>Top-K Relevance</span>
                                        <span className={`${styles.statRowValue} ${styles.statRowValueGreen}`}>97.8%</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </aside>
                </div>
            </div>

            <ConfirmModal
                isOpen={deleteModal.isOpen}
                title="Delete Document"
                message="Are you sure you want to delete this document? This will permanently remove it and its indexed vectors from the knowledge base."
                confirmLabel="Delete Document"
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeleteModal({ isOpen: false, fileId: null })}
                type="danger"
            />
        </div>
    );
}
