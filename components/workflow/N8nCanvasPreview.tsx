'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Maximize2, Minimize2, AlertCircle, Copy, Check } from 'lucide-react';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'n8n-demo': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & {
        workflow?: string;
        theme?: string;
        frame?: string;
        clicktointeract?: string;
        disableinteractivity?: string;
      }, HTMLElement>;
    }
  }
}

interface N8nCanvasPreviewProps {
  /** The PromptChain workflow ID (MongoDB _id) */
  workflowId?: string;
  /** The n8n workflow ID used to build the iframe URL (legacy) */
  n8nWorkflowId?: string;
  /** The actual n8n JSON workflow representation */
  workflowJson?: any;
  /** Optional fixed height (default 420) */
  height?: number;
}

/**
 * Renders the official n8n Vue.js canvas natively using the official @n8n_io/n8n-demo-component
 * without needing an iframe proxy or creating a new editor session.
 */
export function N8nCanvasPreview({
  workflowJson,
  height = 420,
}: N8nCanvasPreviewProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Dynamically load the necessary Web Component polyfills and the n8n-demo component
    const scriptsToLoad = [
      { src: 'https://cdn.jsdelivr.net/npm/@webcomponents/webcomponentsjs@2.0.0/webcomponents-loader.js', id: 'wc-polyfill' },
      { src: 'https://www.unpkg.com/lit@2.0.0-rc.2/polyfill-support.js', id: 'lit-polyfill' },
      { src: 'https://cdn.jsdelivr.net/npm/@n8n_io/n8n-demo-component/n8n-demo.bundled.js', id: 'n8n-demo-script', type: 'module' }
    ];

    let loadedCount = 0;
    const totalScripts = scriptsToLoad.length;

    const onScriptLoad = () => {
      loadedCount++;
      if (loadedCount === totalScripts) {
        setLoading(false);
      }
    };

    const onScriptError = () => {
      setError('Failed to load n8n preview engine components.');
      setLoading(false);
    };

    scriptsToLoad.forEach(({ src, id, type }) => {
      if (!document.getElementById(id)) {
        const script = document.createElement('script');
        script.src = src;
        script.id = id;
        script.crossOrigin = 'anonymous';
        if (type) script.type = type;
        script.onload = onScriptLoad;
        script.onerror = onScriptError;
        document.body.appendChild(script);
      } else {
        // Script already exists
        onScriptLoad();
      }
    });
  }, []);

  // ESC to exit fullscreen
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  const handleCopy = async () => {
    try {
      const text = typeof workflowJson === 'string' ? workflowJson : JSON.stringify(workflowJson, null, 2);
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy workflow:', err);
    }
  };

  if (loading) {
    return (
      <div style={{
        height: `${height}px`, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        background: '#1a1a1a', borderRadius: '12px',
      }}>
        <Loader2 className="animate-spin" size={24} color="#6e7b8a" />
        <p style={{ color: '#6e7b8a', fontSize: '12px', marginTop: '12px' }}>
          Loading n8n preview engine…
        </p>
      </div>
    );
  }

  if (error || !workflowJson) {
    return (
      <div style={{
        height: `${height}px`, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: '8px',
        background: '#1a1a1a', borderRadius: '12px', color: '#ef4444',
      }}>
        <AlertCircle size={20} />
        <p style={{ fontSize: '12px' }}>{error || 'No workflow JSON provided for preview'}</p>
      </div>
    );
  }

  const containerStyle: React.CSSProperties = isFullscreen
    ? {
        position: 'fixed', top: 0, left: 0,
        width: '100vw', height: '100vh',
        zIndex: 9999, background: '#1a1a1a',
      }
    : {
        width: '100%', height: `${height}px`,
        borderRadius: '12px', overflow: 'hidden',
        position: 'relative', background: '#1a1a1a',
      };

  const workflowString = typeof workflowJson === 'string' ? workflowJson : JSON.stringify(workflowJson);

  return (
    <div style={containerStyle} className="n8n-canvas-preview-container group">
      {/* Top Right Controls Overlay */}
      <div style={{
        position: 'absolute', top: '12px', right: '12px', zIndex: 10,
        display: 'flex', gap: '8px',
      }}>
        {/* Copy button */}
        <button
          onClick={handleCopy}
          style={{
            background: 'rgba(30,30,30,0.85)', border: '1px solid #3e4348',
            borderRadius: '6px', padding: '6px', cursor: 'pointer',
            color: copied ? '#10b981' : '#9ca3af', display: 'flex', alignItems: 'center',
            backdropFilter: 'blur(8px)', transition: 'all 0.2s ease',
          }}
          title="Copy workflow to clipboard"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
        </button>

        {/* Fullscreen toggle */}
        <button
          onClick={() => setIsFullscreen(!isFullscreen)}
          style={{
            background: 'rgba(30,30,30,0.85)', border: '1px solid #3e4348',
            borderRadius: '6px', padding: '6px', cursor: 'pointer',
            color: '#9ca3af', display: 'flex', alignItems: 'center',
            backdropFilter: 'blur(8px)', transition: 'all 0.2s ease',
          }}
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        >
          {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
      </div>

      <n8n-demo
        workflow={workflowString}
        theme="dark"
        frame="false"
        clicktointeract="true"
        disableinteractivity="false"
        style={{
           display: 'block',
           width: '100%',
           height: '100%',
           minHeight: isFullscreen ? '100vh' : `${height}px`,
        }}
      />
    </div>
  );
}

