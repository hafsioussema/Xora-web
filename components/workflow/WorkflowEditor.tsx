'use client';

import { useEffect, useState, useRef } from 'react';
import { workflowsApi } from '@/lib/api/workflows';
import { useAuthStore } from '@/context/auth';
import { Loader2, AlertCircle, ExternalLink, RefreshCw } from 'lucide-react';

interface WorkflowEditorProps {
  workflowId: string;
  onError?: (error: string) => void;
}

export function WorkflowEditor({ workflowId, onError }: WorkflowEditorProps) {
  const { token } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [iframeUrl, setIframeUrl] = useState<string | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const loadEditorSession = async () => {
    if (!token) return;
    
    setLoading(true);
    setError(null);

    try {
      const data = await workflowsApi.createEditorSession(workflowId, token);
      
      if (data.n8nAuthCookie) {
        // Since we are running on localhost:3000 and n8n is on localhost:5678,
        // they are identical top-level sites (localhost), so SameSite=Lax will be sent in cross-port iframe
        document.cookie = `n8n-auth=${data.n8nAuthCookie}; path=/; max-age=86400; SameSite=Lax`;
        console.log('n8n auth cookie injected locally');
      }

      setIframeUrl(data.iframeUrl);
      setSessionToken(data.sessionToken);
      setLoading(false);
    } catch (err: any) {
      console.error('Editor session error:', err);
      const errorMsg = err.response?.data?.message || err.message || 'Failed to create editor session';
      setError(errorMsg);
      setLoading(false);
      onError?.(errorMsg);
    }
  };

  useEffect(() => {
    loadEditorSession();

    // Cleanup session on unmount
    return () => {
      if (sessionToken && token) {
        workflowsApi.revokeEditorSession(sessionToken, token).catch(console.error);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workflowId, token]);

  const openInNewTab = () => {
    if (iframeUrl) {
      window.open(iframeUrl, '_blank');
    }
  };

  if (loading) {
    return (
      <div style={{ height: '700px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#0B0E14', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.05)' }}>
        <Loader2 className="animate-spin mb-4" size={32} color="#0ea5e9" />
        <p style={{ color: '#94a3b8', fontSize: '14px' }}>Connexion sécurisée à l'éditeur en cours...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        background: 'rgba(239, 68, 68, 0.05)',
        border: '1px solid rgba(239, 68, 68, 0.2)',
        borderRadius: '12px',
        padding: '16px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px'
      }}>
        <AlertCircle className="w-5 h-5 text-red-500" />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#fca5a5', fontSize: '14px' }}>
          <span><strong>Erreur:</strong> {error}</span>
          <button
            onClick={loadEditorSession}
            style={{
              padding: '6px 12px', borderRadius: '6px', fontSize: '12px',
              background: 'rgba(239, 68, 68, 0.1)', color: '#fca5a5',
              display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', border: 'none'
            }}
          >
            <RefreshCw size={12} /> Réessayer
          </button>
        </div>
      </div>
    );
  }

  // Same styles as the official editor container you requested
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
      {/* Editor Controls Bar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: '#151921', padding: '16px 20px', borderRadius: '12px',
        border: '1px solid rgba(255, 255, 255, 0.05)'
      }}>
        <div>
          <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#e2e8f0', margin: 0 }}>Éditeur Visuel (n8n)</h3>
          <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0 0' }}>Modifiez votre workflow directement depuis l'interface</p>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={openInNewTab}
            style={{
              background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px', padding: '8px 16px', cursor: 'pointer', color: '#e2e8f0',
              fontSize: '13px', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '8px',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'}
          >
            <ExternalLink size={14} /> Fullscreen (Nouvel Onglet)
          </button>
        </div>
      </div>

      {/* Embedded Iframe Wrapper */}
      <div style={{
        flex: 1,
        minHeight: '750px',
        background: '#0B0E14',
        borderRadius: '16px',
        border: '1px solid rgba(255, 255, 255, 0.05)',
        overflow: 'hidden',
        position: 'relative'
      }}>
        {iframeUrl && (
          <iframe
            ref={iframeRef}
            src={iframeUrl}
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              background: 'transparent'
            }}
            title="n8n Visual Editor"
          />
        )}
      </div>
    </div>
  );
}
