import Link from 'next/link';
import { ChevronRight, Cpu, Shield, Zap, Globe, Activity, Layers } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 border-b border-white/10 bg-black/50 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-gradient-to-br from-violet-600 to-indigo-600 rounded-lg shadow-[0_0_15px_rgba(139,92,246,0.5)]">
              <Cpu className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-widest text-white">PROMPTCHAIN</h1>
          </div>

          <div className="flex gap-4">
            <Link href="/auth/login" className="px-5 py-2 text-slate-300 hover:text-white transition-colors font-medium text-sm">
              Login
            </Link>
            <Link href="/auth/register" className="px-5 py-2 bg-white text-black font-bold rounded-lg hover:bg-slate-200 transition-all flex items-center gap-2 text-sm">
              Get Started
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-grow">
        <div className="max-w-7xl mx-auto px-6 pt-32 pb-20 text-center relative z-10">

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-[var(--primary)] mb-8 animate-fade-in-up">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-violet-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-violet-500"></span>
            </span>
            SYSTEM ONLINE V1.0.5
          </div>

          <h1 className="text-5xl md:text-7xl font-bold text-white mb-6 tracking-tight animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
            The Future of <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-indigo-400">AI & Blockchain</span>
          </h1>

          <p className="text-xl text-slate-400 mb-10 max-w-2xl mx-auto animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            Automate, secure, and scale your digital assets with the world's first neural-blockchain protocol.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
            <Link
              href="/auth/register"
              className="px-8 py-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:shadow-[0_0_30px_rgba(139,92,246,0.4)] text-white font-bold rounded-xl transition-all transform hover:-translate-y-1 flex items-center justify-center gap-2"
            >
              Initialize Protocol
              <Zap className="w-5 h-5" />
            </Link>
            <Link
              href="/auth/login"
              className="px-8 py-4 border border-white/10 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl transition-all backdrop-blur-sm flex items-center justify-center gap-2"
            >
              Access Terminal
            </Link>
          </div>
        </div>

        {/* Features Grid */}
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="glass-card p-8 rounded-3xl border border-white/10 bg-black/40 backdrop-blur-md hover:border-[var(--primary)]/50 transition-colors group">
              <div className="w-12 h-12 bg-violet-500/20 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <Cpu className="w-6 h-6 text-violet-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Neural Processing</h3>
              <p className="text-slate-400 leading-relaxed">
                Access state-of-the-art AI models optimized for distributed blockchain computing.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="glass-card p-8 rounded-3xl border border-white/10 bg-black/40 backdrop-blur-md hover:border-[var(--primary)]/50 transition-colors group">
              <div className="w-12 h-12 bg-indigo-500/20 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <Layers className="w-6 h-6 text-indigo-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Layer-2 Scaling</h3>
              <p className="text-slate-400 leading-relaxed">
                Lightning fast transactions using our proprietary ZK-Rollup technology.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="glass-card p-8 rounded-3xl border border-white/10 bg-black/40 backdrop-blur-md hover:border-[var(--primary)]/50 transition-colors group">
              <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <Shield className="w-6 h-6 text-blue-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Quantum Security</h3>
              <p className="text-slate-400 leading-relaxed">
                End-to-end encryption secured by post-quantum cryptographic algorithms.
              </p>
            </div>
          </div>
        </div>

        {/* Stats Section */}
        <div className="border-t border-white/5 bg-black/20 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-6 py-16">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              <div className="text-center">
                <div className="text-4xl font-bold text-white mb-2">10K+</div>
                <div className="text-sm font-bold text-indigo-400 tracking-wider uppercase">Active Nodes</div>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold text-white mb-2">99.9%</div>
                <div className="text-sm font-bold text-indigo-400 tracking-wider uppercase">Network Uptime</div>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold text-white mb-2">~0.1s</div>
                <div className="text-sm font-bold text-indigo-400 tracking-wider uppercase">Latency</div>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold text-white mb-2">$0</div>
                <div className="text-sm font-bold text-indigo-400 tracking-wider uppercase">Gas Fees</div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-black/60 backdrop-blur-xl py-12">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2 opacity-50">
            <Cpu className="w-4 h-4 text-white" />
            <span className="text-sm font-bold text-white tracking-widest">PROMPTCHAIN</span>
          </div>
          <p className="text-slate-500 text-sm">
            © 2026 PromptChain Protocol. All systems nominal.
          </p>
          <div className="flex gap-6">
            <Globe className="w-5 h-5 text-slate-500 hover:text-white transition-colors cursor-pointer" />
            <Activity className="w-5 h-5 text-slate-500 hover:text-white transition-colors cursor-pointer" />
          </div>
        </div>
      </footer>
    </div>
  );
}
