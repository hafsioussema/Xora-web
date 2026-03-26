'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/context/auth';
import { workflowsApi, Workflow } from '@/lib/api/workflows';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, Activity, Loader2 } from 'lucide-react';
import { WorkflowEditor } from '@/components/workflow/WorkflowEditor';
import styles from './editor.module.css';

export default function EditWorkflowPage() {
  const { token } = useAuthStore();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleExit = async (path: string) => {
    if (!token || !id) {
      router.push(path);
      return;
    }
    
    setIsSyncing(true);
    try {
      await workflowsApi.syncWorkflowFromN8n(id, token);
    } catch (error) {
      console.error('Failed to sync workflow before exit:', error);
    } finally {
      setIsSyncing(false);
      router.push(path);
    }
  };

  useEffect(() => {
    const fetchWorkflow = async () => {
      if (!token || !id) return;
      try {
        const data = await workflowsApi.getWorkflow(id, token);
        setWorkflow(data);
      } catch (error) {
        console.error('Failed to load workflow for editor:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchWorkflow();
  }, [id, token]);

  if (loading) {
    return (
      <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#09090b', color: '#fff' }}>
        <div className="animate-spin"><Activity size={32} color="#3b82f6" /></div>
      </div>
    );
  }

  if (!workflow) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <button className={styles.backButton} onClick={() => router.back()}>
            <ArrowLeft size={18} />
          </button>
          <div className={styles.breadcrumbCurrent}>Workflow Not Found</div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button
          className={styles.backButton}
          onClick={() => handleExit(`/dashboard/workflows/${id}`)}
          title="Return to Details"
          disabled={isSyncing}
        >
          {isSyncing ? <Loader2 size={18} className="animate-spin" /> : <ArrowLeft size={18} />}
        </button>
        <div className={styles.breadcrumb}>
          <span className={styles.breadcrumbLink} onClick={() => handleExit('/dashboard/workflows')} style={{cursor: 'pointer'}}>Workflows</span>
          <span className={styles.breadcrumbDivider}>/</span>
          <span className={styles.breadcrumbLink} onClick={() => handleExit(`/dashboard/workflows/${id}`)} style={{cursor: 'pointer'}}>{workflow.name}</span>
          <span className={styles.breadcrumbDivider}>/</span>
          <span className={styles.breadcrumbCurrent}>{isSyncing ? 'Syncing...' : 'Edit'}</span>
        </div>
      </div>

      <div className={styles.editorContainer}>
        <WorkflowEditor workflowId={id} />
      </div>
    </div>
  );
}
