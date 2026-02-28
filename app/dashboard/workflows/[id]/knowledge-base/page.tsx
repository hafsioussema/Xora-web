'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/context/auth';
import { workflowsApi, Workflow } from '@/lib/api/workflows';
import { useRouter, useParams } from 'next/navigation';
import { Activity, ArrowLeft, Database, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { KnowledgeBaseUpload } from '@/components/KnowledgeBaseUpload';

export default function KnowledgeBaseManagementPage() {
    const { token } = useAuthStore();
    const router = useRouter();
    const params = useParams();
    const id = params.id as string;

    const [workflow, setWorkflow] = useState<Workflow | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchWorkflow = async () => {
            if (!token || !id) return;
            try {
                const wfData = await workflowsApi.getWorkflow(id, token);
                setWorkflow(wfData);
            } catch (error) {
                console.error(error);
                toast.error('Failed to load workflow details');
            } finally {
                setLoading(false);
            }
        };

        fetchWorkflow();
    }, [token, id]);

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
                    <span style={{ color: '#64748b', fontSize: '14px', fontWeight: 500 }}>{workflow.name}</span>
                    <span style={{ color: '#334155' }}>/</span>
                    <span style={{ fontWeight: 600, fontSize: '18px', letterSpacing: '-0.01em', color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Database size={18} color="var(--neon-cyan)" />
                        Knowledge Base
                    </span>
                </div>
            </div>

            <div style={{ maxWidth: '800px' }}>
                <div style={{ marginBottom: '24px' }}>
                    <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '8px' }}>Manage Knowledge Base</h1>
                    <p style={{ color: '#94a3b8', fontSize: '14px' }}>
                        Upload documents (PDF, DOCX, TXT) to provide custom knowledge for your RAG Agent.
                        The agent will use these documents to answer user queries.
                    </p>
                </div>

                <div style={{ background: '#151921', borderRadius: '16px', padding: '24px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                    <KnowledgeBaseUpload workflowId={id} />
                </div>
            </div>
        </div>
    );
}
