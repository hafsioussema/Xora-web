'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/context/auth';
import { Mail, Lock, User, AlertCircle, Loader2, ArrowLeft, Rocket, Wallet, Tag } from 'lucide-react';
import { toast } from 'sonner';

export default function RegisterPage() {
  const router = useRouter();
  const { register, isLoading } = useAuthStore();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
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

    // Simple validation
    if (!formData.email.includes('@')) {
      toast.error('Format email invalide');
      setFieldError('email');
      return;
    }
    if (formData.password.length < 8) {
      toast.error('Le mot de passe doit contenir au moins 8 caractères');
      setFieldError('password');
      return;
    }

    try {
      await register({
        ...formData,
        bio: formData.bio || undefined,
      });
      toast.success('Compte créé avec succès !');
      router.push('/dashboard');
    } catch (error: any) {
      console.error('Erreur d\'enregistrement:', error);
      const msg = error.message || "Erreur inconnue";

      if (msg.toLowerCase().includes('email') && msg.toLowerCase().includes('déjà')) {
        toast.error('Cet email est déjà utilisé');
        setFieldError('email');
      } else {
        toast.error('Erreur: ' + msg);
      }
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center p-4">
      {/* Layer 3: Content */}
      <div className="relative z-10 w-full max-w-2xl animate-fade-in-up">
        {/* Back Link */}
        <div className="mb-6">
          <Link href="/auth/login" className="inline-flex items-center gap-2 text-slate-400 hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Login</span>
          </Link>
        </div>

        {/* Glass Card */}
        <div className="glass-card rounded-3xl p-8 shadow-2xl relative overflow-hidden backdrop-blur-xl bg-black/40 border border-white/10">

          {/* Header */}
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-white mb-2">Create Account</h2>
            <p className="text-slate-400">Join the protocol. Start building today.</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">

            {/* Name Fields */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2 tracking-wider">FIRST NAME</label>
                <div className="relative group">
                  <User className="absolute left-4 top-3.5 w-5 h-5 text-slate-400 group-focus-within:text-[var(--primary)] transition-colors" />
                  <input id="firstName" name="firstName" type="text" value={formData.firstName} onChange={handleChange} required
                    className="w-full pl-12 pr-4 py-3 bg-[var(--input-fill)] border border-[var(--border-color)] rounded-xl text-white focus:ring-2 focus:ring-[var(--primary)] outline-none transition-all" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2 tracking-wider">LAST NAME</label>
                <div className="relative group">
                  <User className="absolute left-4 top-3.5 w-5 h-5 text-slate-400 group-focus-within:text-[var(--primary)] transition-colors" />
                  <input id="lastName" name="lastName" type="text" value={formData.lastName} onChange={handleChange} required
                    className="w-full pl-12 pr-4 py-3 bg-[var(--input-fill)] border border-[var(--border-color)] rounded-xl text-white focus:ring-2 focus:ring-[var(--primary)] outline-none transition-all" />
                </div>
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-2 tracking-wider">EMAIL ADDRESS</label>
              <div className="relative group">
                <Mail className={`absolute left-4 top-3.5 w-5 h-5 transition-colors ${fieldError === 'email' ? 'text-red-500' : 'text-slate-400 group-focus-within:text-[var(--primary)]'}`} />
                <input id="email" name="email" type="email" value={formData.email} onChange={handleChange} placeholder="user@promptchain.com" required
                  className={`w-full pl-12 pr-4 py-3 bg-[var(--input-fill)] border rounded-xl text-white focus:ring-2 outline-none transition-all
                  ${fieldError === 'email'
                      ? 'border-red-500/50 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-[var(--border-color)] focus:ring-[var(--primary)]'
                    }`} />
              </div>
              {fieldError === 'email' && (
                <p className="text-red-400 text-xs mt-1 ml-1 animate-pulse">Email déjà utilisé ou invalide</p>
              )}
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-2 tracking-wider">PASSWORD</label>
              <div className="relative group">
                <Lock className={`absolute left-4 top-3.5 w-5 h-5 transition-colors ${fieldError === 'password' ? 'text-red-500' : 'text-slate-400 group-focus-within:text-[var(--primary)]'}`} />
                <input id="password" name="password" type="password" value={formData.password} onChange={handleChange} placeholder="••••••••••••" required
                  className={`w-full pl-12 pr-4 py-3 bg-[var(--input-fill)] border rounded-xl text-white focus:ring-2 outline-none transition-all
                  ${fieldError === 'password'
                      ? 'border-red-500/50 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-[var(--border-color)] focus:ring-[var(--primary)]'
                    }`} />
              </div>
            </div>

            {/* Bio */}
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-2 tracking-wider">BIO (OPTIONAL)</label>
              <textarea id="bio" name="bio" value={formData.bio} onChange={handleChange} rows={2}
                className="w-full px-4 py-3 bg-[var(--input-fill)] border border-[var(--border-color)] rounded-xl text-white focus:ring-2 focus:ring-[var(--primary)] outline-none transition-all resize-none" />
            </div>

            {/* Register Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-14 mt-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:shadow-[0_0_20px_rgba(139,92,246,0.4)] disabled:opacity-50 text-white font-bold rounded-xl transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2 group"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  Initialize Account
                  <Rocket className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

        </div>
      </div>
    </div>
  );
}
