'use client';

import { useState, FormEvent, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/context/auth';
import { Mail, Lock, AlertCircle, Loader2, ArrowRight, Wallet, Cpu } from 'lucide-react';
import { toast } from 'sonner';

export default function LoginPage() {
  const router = useRouter();
  const { login, isLoading, isAuthenticated, _hasHydrated } = useAuthStore();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [fieldError, setFieldError] = useState<string | null>(null);

  // Redirect if already authenticated
  useEffect(() => {
    if (_hasHydrated && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [_hasHydrated, isAuthenticated, router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldError(null); // Clear specific field error on typing
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFieldError(null);

    // Client-side simple validation
    if (!formData.email || !formData.password) {
      toast.error('Veuillez remplir tous les champs');
      return;
    }

    try {
      await login(formData);
      toast.success('Connexion réussie ! Bienvenue.', { duration: 3000 });
      router.replace('/dashboard');
    } catch (error: any) {
      console.error('Erreur de connexion:', error);
      const msg = error.message || "Erreur inconnue";

      // Smart Error Handling
      if (msg.toLowerCase().includes('email') || msg.toLowerCase().includes('mot de passe')) {
        toast.error('Identifiants incorrects');
        setFieldError('credentials');
      } else {
        toast.error('Erreur de connexion: ' + msg);
      }
    }
  };

  // Show loading while hydrating or if already authenticated
  if (!_hasHydrated || isAuthenticated) {
    return (
      <div className="min-h-screen bg-[var(--background-dark)] flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-[var(--primary)] animate-spin" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center p-4">
      {/* Layer 3: Content */}
      <div className="relative z-10 w-full max-w-xl animate-fade-in-up">

        {/* Logo Area */}
        <div className="flex items-center justify-center gap-3 mb-10">
          <div className="p-2 bg-gradient-to-br from-violet-600 to-indigo-600 rounded-xl shadow-[0_0_20px_rgba(139,92,246,0.5)]">
            <Cpu className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-widest text-white">PROMPTCHAIN</h1>
        </div>

        {/* Glass Card */}
        <div className="glass-card rounded-3xl p-8 shadow-2xl relative overflow-hidden backdrop-blur-xl bg-black/40 border border-white/10">

          {/* Header */}
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-white mb-2">Login</h2>
            <p className="text-slate-400">Welcome back to the future of blockchain.</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">

            {/* Email Input */}
            <div>
              <label htmlFor="email" className="block text-xs font-bold text-slate-500 mb-2 tracking-wider">
                EMAIL / USERNAME
              </label>
              <div className="relative group">
                <Mail className={`absolute left-4 top-3.5 w-5 h-5 transition-colors ${fieldError === 'credentials' ? 'text-red-500' : 'text-slate-400 group-focus-within:text-[var(--primary)]'}`} />
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="user@promptchain.com"
                  required
                  className={`w-full pl-12 pr-4 py-3 bg-[var(--input-fill)] border rounded-xl text-white placeholder-slate-600 focus:ring-2 outline-none transition-all
                    ${fieldError === 'credentials'
                      ? 'border-red-500/50 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-[var(--border-color)] focus:ring-[var(--primary)] focus:border-transparent'
                    }`}
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <label htmlFor="password" className="block text-xs font-bold text-slate-500 mb-2 tracking-wider">
                PASSWORD
              </label>
              <div className="relative group">
                <Lock className={`absolute left-4 top-3.5 w-5 h-5 transition-colors ${fieldError === 'credentials' ? 'text-red-500' : 'text-slate-400 group-focus-within:text-[var(--primary)]'}`} />
                <input
                  id="password"
                  name="password"
                  type="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••••••"
                  required
                  className={`w-full pl-12 pr-4 py-3 bg-[var(--input-fill)] border rounded-xl text-white placeholder-slate-600 focus:ring-2 outline-none transition-all
                    ${fieldError === 'credentials'
                      ? 'border-red-500/50 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-[var(--border-color)] focus:ring-[var(--primary)] focus:border-transparent'
                    }`}
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-14 bg-gradient-to-r from-violet-600 to-indigo-600 hover:shadow-[0_0_20px_rgba(139,92,246,0.4)] disabled:opacity-50 text-white font-bold rounded-xl transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2 group"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  Login to Dashboard
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          <div className="py-6 flex items-center gap-4">
            <div className="flex-1 h-px bg-white/10"></div>
            <span className="text-xs font-bold text-slate-600">OR</span>
            <div className="flex-1 h-px bg-white/10"></div>
          </div>

          {/* Connect Wallet */}
          <button type="button" className="w-full py-3 border border-white/10 hover:bg-white/5 rounded-xl text-white flex items-center justify-center gap-2 transition-colors">
            <Wallet className="w-5 h-5 text-slate-400" />
            <span>Connect Wallet</span>
          </button>

          {/* Footer Links */}
          <div className="mt-8 text-center space-y-4">
            <button className="text-sm text-slate-400 hover:text-white transition-colors">
              Forgot Password?
            </button>
            <p className="text-slate-400">
              Don't have an account?{' '}
              <Link href="/auth/register" className="text-[var(--primary)] font-bold hover:text-[var(--primary-accent)] transition-colors">
                Create Account
              </Link>
            </p>
          </div>

        </div>

        {/* Version Tag */}
        <div className="mt-8 flex items-center justify-center gap-2 opacity-50">
          <div className="w-2 h-2 rounded-full bg-[var(--primary)] animate-pulse"></div>
          <span className="text-[10px] font-bold tracking-[0.2em] text-slate-500">V1.0.5 PROTOCOL ACTIVE</span>
        </div>

      </div>
    </div>
  );
}
