'use client';

import dynamic from 'next/dynamic';

const TeachableApp = dynamic(() => import('./TeachableApp'), { 
    ssr: false,
    loading: () => (
        <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '1rem', background: '#0a0a0f', color: '#fff' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', border: '3px solid rgba(139, 92, 246, 0.3)', borderTopColor: '#8b5cf6', animation: 'spin 1s linear infinite' }}></div>
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
            `}</style>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem', fontFamily: 'Space Grotesk, sans-serif' }}>Initializing AI Engine...</p>
        </div>
    )
});

export default function Page() {
    return <TeachableApp />;
}
