'use client';

import { useState, FormEvent, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useDisconnect } from 'wagmi';
import { useAuthStore } from '@/context/auth';
import { Mail, Lock, AlertCircle, Loader2, ArrowRight, Wallet, Zap } from 'lucide-react';
import { toast } from 'sonner';
import Web3LoginButton from '@/app/components/Web3LoginButton';

export default function LoginPage() {
  const router = useRouter();
  const { disconnect } = useDisconnect();
  const { login, isLoading, isAuthenticated, _hasHydrated } = useAuthStore();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [fieldError, setFieldError] = useState<string | null>(null);

  // Disconnect wallet on page load
  useEffect(() => {
    disconnect();
  }, [disconnect]);

  // Redirect if already authenticated
  useEffect(() => {
    if (_hasHydrated && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [_hasHydrated, isAuthenticated, router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFieldError(null);

    if (!formData.email || !formData.password) {
      toast.error('Please fill in all fields');
      return;
    }

    try {
      await login(formData);
      toast.success('Login successful! Welcome back.', { duration: 3000 });
      router.replace('/dashboard');
    } catch (error: any) {
      console.error('Login error:', error);
      const msg = error.message || "Unknown error";

      if (msg.toLowerCase().includes('email') || msg.toLowerCase().includes('password')) {
        toast.error('Invalid credentials');
        setFieldError('credentials');
      } else {
        toast.error('Login error: ' + msg);
      }
    }
  };

  if (!_hasHydrated || isAuthenticated) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'var(--bg-primary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <Loader2 style={{ width: 48, height: 48, color: 'var(--neon-cyan)', animation: 'rotate-slow 1s linear infinite' }} />
      </div>
    );
  }

  return (
    <div style={{
      position: 'relative',
      minHeight: '100vh',
      overflow: 'hidden',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '16px',
    }}>
      <div style={{ position: 'relative', zIndex: 10, width: '100%', maxWidth: '520px' }}>

        {/* Logo Area */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '40px' }}>
          <div style={{
            position: 'relative',
            width: 42,
            height: 42,
            background: 'linear-gradient(135deg, rgba(0, 240, 255, 0.15), rgba(139, 92, 246, 0.15))',
            border: '1px solid rgba(0, 240, 255, 0.3)',
            borderRadius: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--neon-cyan)',
          }}>
            <Zap size={22} />
          </div>
          <h1 style={{
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: '1.5rem',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            color: 'var(--text-primary)',
          }}>
            Prompt<span className="gradient-text" style={{ WebkitTextFillColor: 'transparent' }}>Chain</span>
          </h1>
        </div>

        {/* Glass Card */}
        <div className="auth-glass-card" style={{ padding: '40px' }}>

          {/* Header */}
          <div style={{ marginBottom: '32px' }}>
            <h2 style={{
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: '2rem',
              fontWeight: 800,
              color: 'var(--text-primary)',
              marginBottom: '8px',
              letterSpacing: '-0.02em',
            }}>
              Welcome Back
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Sign in to access the blockchain future.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

            {/* Email Input */}
            <div>
              <label className="auth-label">EMAIL</label>
              <div style={{ position: 'relative' }}>
                <Mail style={{
                  position: 'absolute',
                  left: 16,
                  top: 14,
                  width: 18,
                  height: 18,
                  color: fieldError === 'credentials' ? 'var(--neon-magenta)' : 'var(--text-tertiary)',
                  transition: 'color 0.3s ease',
                }} />
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="user@promptchain.com"
                  required
                  className={`auth-input ${fieldError === 'credentials' ? 'error' : ''}`}
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <label className="auth-label">PASSWORD</label>
              <div style={{ position: 'relative' }}>
                <Lock style={{
                  position: 'absolute',
                  left: 16,
                  top: 14,
                  width: 18,
                  height: 18,
                  color: fieldError === 'credentials' ? 'var(--neon-magenta)' : 'var(--text-tertiary)',
                  transition: 'color 0.3s ease',
                }} />
                <input
                  id="password"
                  name="password"
                  type="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••••••"
                  required
                  className={`auth-input ${fieldError === 'credentials' ? 'error' : ''}`}
                />
              </div>
            </div>

            {/* Submit Button */}
            <button type="submit" disabled={isLoading} className="auth-btn">
              {isLoading ? (
                <Loader2 style={{ width: 20, height: 20, animation: 'rotate-slow 1s linear infinite' }} />
              ) : (
                <>
                  Login to Dashboard
                  <ArrowRight style={{ width: 18, height: 18 }} />
                </>
              )}
              <span className="shimmer" style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.3), transparent)',
                animation: 'shimmer 3s ease-in-out infinite',
              }} />
            </button>
          </form>

          {/* Divider */}
          <div style={{ padding: '24px 0', display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ flex: 1, height: 1, background: 'rgba(255, 255, 255, 0.06)' }} />
            <span style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              color: 'var(--text-tertiary)',
              fontFamily: "'JetBrains Mono', monospace",
              letterSpacing: '0.1em',
            }}>OR</span>
            <div style={{ flex: 1, height: 1, background: 'rgba(255, 255, 255, 0.06)' }} />
          </div>

          {/* Connect Wallet */}
          <Web3LoginButton />

          {/* Footer Links */}
          <div style={{ marginTop: '32px', textAlign: 'center' }}>
            <button style={{
              background: 'none',
              border: 'none',
              fontSize: '0.85rem',
              color: 'var(--text-tertiary)',
              cursor: 'pointer',
              marginBottom: '12px',
              transition: 'color 0.3s ease',
            }}>
              Forgot Password?
            </button>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '8px' }}>
              Don&apos;t have an account?{' '}
              <Link href="/auth/register" style={{
                color: 'var(--neon-cyan)',
                fontWeight: 600,
                textDecoration: 'none',
                transition: 'color 0.3s ease',
              }}>
                Create Account
              </Link>
            </p>
            <p style={{ color: 'var(--text-tertiary)', fontSize: '0.8rem' }}>
              <Link href="/wallets" style={{
                color: 'var(--neon-magenta)',
                fontWeight: 500,
                textDecoration: 'none',
                transition: 'color 0.3s ease',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}>
                🔗 View Supported Wallets
              </Link>
            </p>
          </div>

        </div>

        {/* Version Tag */}
        <div style={{
          marginTop: '32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          opacity: 0.5,
        }}>
          <div style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: 'var(--neon-cyan)',
            animation: 'pulse-glow 2s ease-in-out infinite',
          }} />
          <span style={{
            fontSize: '0.65rem',
            fontWeight: 700,
            letterSpacing: '0.15em',
            color: 'var(--text-tertiary)',
            fontFamily: "'JetBrains Mono', monospace",
          }}>V1.0.5 PROTOCOL ACTIVE</span>
        </div>

      </div>
    </div>
  );
}
