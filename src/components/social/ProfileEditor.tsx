'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import * as api from '@/lib/api/social-trading';

export function ProfileEditor({ onSaved }: { onSaved?: () => void }) {
  const [form, setForm] = useState({ display_name: '', bio: '', is_public: false });
  const [loading, setLoading] = useState(false);
  
  const inputStyle: React.CSSProperties = { 
    width: '100%', padding: '10px 14px', background: 'rgba(255,255,255,0.04)', 
    border: '1px solid rgba(37,209,244,0.15)', borderRadius: 10, color: '#f0f0f0', 
    fontSize: 14, outline: 'none' 
  };

  const save = async () => {
    setLoading(true);
    try { 
      await api.updateTraderProfile(form); 
      toast.success('Social Trading Profile saved!'); 
      onSaved?.(); 
    }
    catch (e: any) { toast.error(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div style={{
      background: 'rgba(17,31,34,0.6)', border: '1px solid rgba(37,209,244,0.12)',
      borderRadius: 16, padding: '20px 24px', backdropFilter: 'blur(12px)',
    }}>
      <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 16, color: '#00f0ff' }}>👤 My Trader Profile (Social)</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <input value={form.display_name} onChange={e => setForm(f => ({ ...f, display_name: e.target.value }))} placeholder="Display name" style={inputStyle} />
        <textarea value={form.bio} onChange={e => setForm(f => ({ ...f, bio: e.target.value }))} placeholder="Bio (optional)" rows={2} style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit' }} />
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
          <div onClick={() => setForm(f => ({ ...f, is_public: !f.is_public }))} style={{
            width: 44, height: 24, borderRadius: 12, background: form.is_public ? 'linear-gradient(135deg,#00f0ff,#8b5cf6)' : 'rgba(255,255,255,0.1)',
            position: 'relative', transition: 'background 0.3s', cursor: 'pointer',
          }}>
            <div style={{ position: 'absolute', top: 3, left: form.is_public ? 22 : 3, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left 0.3s' }} />
          </div>
          <span style={{ fontSize: 14, color: 'rgba(240,240,240,0.7)' }}>{form.is_public ? '🌍 Public profile — visible on leaderboard' : '🔒 Private profile'}</span>
        </label>
        <button onClick={save} disabled={loading} style={{
          padding: '11px', borderRadius: 10, border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 14,
          background: 'linear-gradient(135deg,#00f0ff,#8b5cf6)', color: '#000', opacity: loading ? 0.6 : 1,
        }}>{loading ? 'Saving...' : 'Save Profile'}</button>
      </div>
    </div>
  );
}
