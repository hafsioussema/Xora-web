'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/context/auth';
import { Mail, Lock, User, Loader2, ArrowLeft, Rocket, Zap } from 'lucide-react';
import { toast } from 'sonner';

export default function RegisterPage() {
  const router = useRouter();
  const { register, isLoading } = useAuthStore();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    bio: '',
  });
  const [fieldError, setFieldError] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFieldError(null);

    if (!formData.email.includes('@')) {
      toast.error('Invalid email format');
      setFieldError('email');
      return;
    }
    if (formData.password.length < 8) {
      toast.error('Password must be at least 8 characters');
      setFieldError('password');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      setFieldError('confirmPassword');
      return;
    }

    try {
      const { confirmPassword, ...registerData } = formData;
      await register({
        ...registerData,
        bio: formData.bio || undefined,
      });
      toast.success('Account created successfully!');
      router.push('/dashboard');
    } catch (error: any) {
      console.error('Registration error:', error);
      const msg = error.message || "Unknown error";

      if (
        msg.toLowerCase().includes('email') &&
        (msg.toLowerCase().includes('already') || msg.toLowerCase().includes('déjà'))
      ) {
        toast.error('This email is already in use');
        setFieldError('email');
      } else {
        toast.error('Error: ' + msg);
      }
    }
  };

  const inputStyle = (hasError: boolean) => ({
    width: '100%',
    padding: '14px 16px 14px 48px',
    background: hasError ? 'rgba(255, 0, 110, 0.03)' : 'rgba(255, 255, 255, 0.03)',
    border: `1px solid ${hasError ? 'rgba(255, 0, 110, 0.4)' : 'rgba(255, 255, 255, 0.08)'}`,
    borderRadius: 14,
    color: 'var(--text-primary)',
    fontSize: '0.95rem',
    outline: 'none',
    transition: 'all 0.3s ease',
    fontFamily: 'inherit',
  });

  const iconStyle = (hasError: boolean) => ({
    position: 'absolute' as const,
    left: 16,
    top: 14,
    width: 18,
    height: 18,
    color: hasError ? 'var(--neon-magenta)' : 'var(--text-tertiary)',
    transition: 'color 0.3s ease',
  });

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
      <div style={{ position: 'relative', zIndex: 10, width: '100%', maxWidth: '640px' }}>

        {/* Back Link */}
        <div style={{ marginBottom: '24px' }}>
          <Link href="/auth/login" style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            color: 'var(--text-tertiary)',
            textDecoration: 'none',
            fontSize: '0.9rem',
            transition: 'color 0.3s ease',
          }}>
            <ArrowLeft style={{ width: 16, height: 16 }} />
            <span>Back to Login</span>
          </Link>
        </div>

        {/* Glass Card */}
        <div className="auth-glass-card" style={{ padding: '40px' }}>

          {/* Header */}
          <div style={{ marginBottom: '32px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
              <div style={{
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
                <Zap size={20} />
              </div>
              <h2 style={{
                fontFamily: "'Space Grotesk', sans-serif",
                fontSize: '2rem',
                fontWeight: 800,
                color: 'var(--text-primary)',
                letterSpacing: '-0.02em',
              }}>
                Create Account
              </h2>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Join the protocol. Start building today.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>

            {/* Name Fields */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label className="auth-label">FIRST NAME</label>
                <div style={{ position: 'relative' }}>
                  <User style={iconStyle(false)} />
                  <input id="firstName" name="firstName" type="text" value={formData.firstName} onChange={handleChange} required
                    className="auth-input" />
                </div>
              </div>
              <div>
                <label className="auth-label">LAST NAME</label>
                <div style={{ position: 'relative' }}>
                  <User style={iconStyle(false)} />
                  <input id="lastName" name="lastName" type="text" value={formData.lastName} onChange={handleChange} required
                    className="auth-input" />
                </div>
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="auth-label">EMAIL ADDRESS</label>
              <div style={{ position: 'relative' }}>
                <Mail style={iconStyle(fieldError === 'email')} />
                <input id="email" name="email" type="email" value={formData.email} onChange={handleChange}
                  placeholder="user@promptchain.com" required
                  className={`auth-input ${fieldError === 'email' ? 'error' : ''}`} />
              </div>
              {fieldError === 'email' && (
                <p style={{
                  color: 'var(--neon-magenta)',
                  fontSize: '0.75rem',
                  marginTop: '4px',
                  marginLeft: '4px',
                  fontFamily: "'JetBrains Mono', monospace",
                }}>Email already in use or invalid</p>
              )}
            </div>

            {/* Password */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label className="auth-label">PASSWORD</label>
                <div style={{ position: 'relative' }}>
                  <Lock style={iconStyle(fieldError === 'password')} />
                  <input id="password" name="password" type="password" value={formData.password} onChange={handleChange}
                    placeholder="••••••••••••" required
                    className={`auth-input ${fieldError === 'password' ? 'error' : ''}`} />
                </div>
              </div>
              <div>
                <label className="auth-label">CONFIRM PASSWORD</label>
                <div style={{ position: 'relative' }}>
                  <Lock style={iconStyle(fieldError === 'confirmPassword')} />
                  <input id="confirmPassword" name="confirmPassword" type="password" value={formData.confirmPassword} onChange={handleChange}
                    placeholder="••••••••••••" required
                    className={`auth-input ${fieldError === 'confirmPassword' ? 'error' : ''}`} />
                </div>
              </div>
            </div>

            {/* Bio */}
            <div>
              <label className="auth-label">BIO (OPTIONAL)</label>
              <textarea id="bio" name="bio" value={formData.bio} onChange={handleChange} rows={2}
                style={{
                  width: '100%',
                  padding: '14px 16px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: 14,
                  color: 'var(--text-primary)',
                  fontSize: '0.95rem',
                  outline: 'none',
                  transition: 'all 0.3s ease',
                  resize: 'none',
                  fontFamily: 'inherit',
                }} />
            </div>

            {/* Register Button */}
            <button type="submit" disabled={isLoading} className="auth-btn" style={{ marginTop: '8px' }}>
              {isLoading ? (
                <Loader2 style={{ width: 20, height: 20, animation: 'rotate-slow 1s linear infinite' }} />
              ) : (
                <>
                  Initialize Account
                  <Rocket style={{ width: 18, height: 18 }} />
                </>
              )}
              <span style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.3), transparent)',
                animation: 'shimmer 3s ease-in-out infinite',
              }} />
            </button>
          </form>

        </div>
      </div>
    </div>
  );
}
