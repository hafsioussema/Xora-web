'use client';

import type { CSSProperties } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, ServerCrash } from 'lucide-react';
import {
  API_SERVER_DOWN_EVENT,
  API_SERVER_UP_EVENT,
} from '@/constants/events';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001') + '/api';

type ConnectionState = 'idle' | 'checking' | 'recovering';

export default function ServerDownGate() {
  const [isDown, setIsDown] = useState(false);
  const [state, setState] = useState<ConnectionState>('idle');
  const [lastError, setLastError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const statusLabel = useMemo(() => {
    if (state === 'checking') return 'Checking server health...';
    if (state === 'recovering') return 'Server still unavailable. Retrying...';
    return 'Server connection lost.';
  }, [state]);

  const checkHealth = async (manual = false): Promise<boolean> => {
    setState(manual ? 'checking' : 'recovering');
    try {
      const response = await fetch(`${API_BASE}/health`, {
        method: 'GET',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Health check failed (${response.status})`);
      }

      const data = await response.json().catch(() => null);
      if (data?.status !== 'ok') {
        throw new Error('Health endpoint returned non-ok status');
      }

      setLastError(null);
      setIsDown(false);
      setState('idle');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(API_SERVER_UP_EVENT));
      }
      return true;
    } catch (error: any) {
      setLastError(error?.message || 'Unable to reach API server');
      setIsDown(true);
      setState('recovering');
      return false;
    }
  };

  useEffect(() => {
    const onDown = () => {
      setIsDown(true);
      setState('recovering');
      setAttempt((prev) => prev + 1);
    };

    const onUp = () => {
      setIsDown(false);
      setState('idle');
      setLastError(null);
    };

    window.addEventListener(API_SERVER_DOWN_EVENT, onDown);
    window.addEventListener(API_SERVER_UP_EVENT, onUp);

    return () => {
      window.removeEventListener(API_SERVER_DOWN_EVENT, onDown);
      window.removeEventListener(API_SERVER_UP_EVENT, onUp);
    };
  }, []);

  useEffect(() => {
    if (!isDown) return;

    let stopped = false;
    const interval = setInterval(async () => {
      if (stopped) return;
      await checkHealth(false);
    }, 5000);

    // Run one immediate check as well.
    checkHealth(false).catch(() => undefined);

    return () => {
      stopped = true;
      clearInterval(interval);
    };
  }, [isDown, attempt]);

  if (!isDown) {
    return null;
  }

  return (
    <div style={overlayStyle} role="alert" aria-live="assertive">
      <div style={cardStyle}>
        <div style={iconWrapStyle}>
          <ServerCrash size={34} style={{ color: 'var(--neon-magenta)' }} />
        </div>
        <h2 style={titleStyle}>Server Unavailable</h2>
        <p style={subtitleStyle}>PromptChain API is currently unreachable.</p>

        <div style={statusRowStyle}>
          <Loader2 size={15} style={{ animation: 'rotate-slow 1s linear infinite' }} />
          <span>{statusLabel}</span>
        </div>

        {lastError && (
          <div style={errorBoxStyle}>
            <AlertTriangle size={14} />
            <span>{lastError}</span>
          </div>
        )}

        <button
          type="button"
          style={retryBtnStyle}
          onClick={() => {
            checkHealth(true).catch(() => undefined);
          }}
        >
          <RefreshCw size={14} /> Retry now
        </button>
      </div>
    </div>
  );
}

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 2000,
  background: 'radial-gradient(circle at 20% 20%, rgba(255, 0, 110, 0.14), transparent 45%), rgba(5, 5, 16, 0.94)',
  backdropFilter: 'blur(6px)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '24px',
};

const cardStyle: CSSProperties = {
  width: 'min(560px, 100%)',
  borderRadius: 18,
  border: '1px solid rgba(255, 255, 255, 0.14)',
  background: 'linear-gradient(165deg, rgba(15, 23, 42, 0.94), rgba(8, 11, 26, 0.94))',
  boxShadow: '0 24px 64px rgba(0, 0, 0, 0.45)',
  padding: '28px',
  display: 'flex',
  flexDirection: 'column',
  gap: '14px',
};

const iconWrapStyle: CSSProperties = {
  width: 58,
  height: 58,
  borderRadius: 14,
  border: '1px solid rgba(255, 0, 110, 0.45)',
  background: 'rgba(255, 0, 110, 0.10)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const titleStyle: CSSProperties = {
  fontFamily: "'Space Grotesk', sans-serif",
  fontSize: '1.55rem',
  fontWeight: 700,
  color: 'var(--text-primary)',
  lineHeight: 1.1,
};

const subtitleStyle: CSSProperties = {
  color: 'var(--text-secondary)',
  fontSize: '0.95rem',
};

const statusRowStyle: CSSProperties = {
  display: 'inline-flex',
  width: 'fit-content',
  alignItems: 'center',
  gap: '8px',
  borderRadius: 10,
  border: '1px solid rgba(0, 240, 255, 0.20)',
  background: 'rgba(0, 240, 255, 0.08)',
  color: '#9fe8f4',
  padding: '8px 11px',
  fontSize: '0.84rem',
  fontWeight: 600,
};

const errorBoxStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
  borderRadius: 10,
  border: '1px solid rgba(255, 109, 182, 0.28)',
  background: 'rgba(255, 109, 182, 0.08)',
  color: '#ffcce5',
  padding: '8px 11px',
  fontSize: '0.82rem',
};

const retryBtnStyle: CSSProperties = {
  marginTop: '8px',
  width: 'fit-content',
  border: '1px solid rgba(0, 240, 255, 0.36)',
  background: 'rgba(0, 240, 255, 0.10)',
  color: '#d9fbff',
  borderRadius: 10,
  padding: '10px 14px',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
  fontWeight: 700,
  fontSize: '0.84rem',
  cursor: 'pointer',
};
