'use client';

import { useState } from 'react';
import { Wallet, Loader2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useWeb3Account, useWeb3ModalOpen, useWeb3Sign } from '@/context/web3';

/**
 * Composant bouton de connexion Web3 (SIWE)
 * Cohérent avec le design des autres boutons Login
 */
export default function Web3LoginButton() {
  const router = useRouter();
  const { loginWithWeb3, isWeb3Loading } = useAuthStore();
  const { address, isConnected } = useWeb3Account();
  const { open } = useWeb3ModalOpen();
  const { signMessage } = useWeb3Sign();
  const [isSigningMessage, setIsSigningMessage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async () => {
    try {
      setError(null);

      // Ouvrir le modal de sélection de wallet
      await open();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur de connexion';
      setError(message);
      toast.error(message);
    }
  };

  const handleSignAndLogin = async () => {
    if (!isConnected || !address) {
      setError('Wallet not connected');
      toast.error('Veuillez connecter votre wallet d\'abord');
      return;
    }

    setIsSigningMessage(true);
    setError(null);

    try {
      // Utiliser la méthode de connexion Web3 du store d'authentification
      await loginWithWeb3(address, signMessage);

      toast.success('Connexion Web3 réussie !', { duration: 3000 });
      router.replace('/dashboard');
    } catch (err: any) {
      const message = err?.message || 'Erreur lors de la connexion Web3';
      setError(message);
      toast.error(message);
      console.error('Web3 login error:', err);
    } finally {
      setIsSigningMessage(false);
    }
  };

  // État: wallet non connecté
  if (!isConnected) {
    return (
      <button
        onClick={handleConnect}
        disabled={isWeb3Loading}
        className="w-full py-3 border border-white/10 hover:bg-white/5 hover:border-white/20 rounded-xl text-white flex items-center justify-center gap-2 transition-all hover:shadow-[0_0_15px_rgba(168,85,247,0.2)] disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isWeb3Loading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Connecting...</span>
          </>
        ) : (
          <>
            <Wallet className="w-5 h-5 text-slate-400" />
            <span>Connect Wallet</span>
          </>
        )}
      </button>
    );
  }

  // État: wallet connecté, prêt à signer
  return (
    <div className="space-y-3">
      <div className="px-4 py-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
        <span className="text-xs text-emerald-400">
          Wallet connected
        </span>
      </div>

      {/* Bouton de signature et connexion */}
      <button
        onClick={handleSignAndLogin}
        disabled={isSigningMessage || isWeb3Loading}
        className="w-full h-14 bg-gradient-to-r from-emerald-600 to-teal-600 hover:shadow-[0_0_20px_rgba(16,185,129,0.4)] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2 group"
      >
        {isSigningMessage || isWeb3Loading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Signing Message...</span>
          </>
        ) : (
          <>
            <Wallet className="w-5 h-5" />
            <span>Sign & Login</span>
          </>
        )}
      </button>

      {/* Message d'erreur */}
      {error && (
        <div className="px-4 py-3 bg-red-500/10 border border-red-500/30 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm text-red-300 font-medium">Error</p>
            <p className="text-xs text-red-200">{error}</p>
          </div>
        </div>
      )}

      {/* Bouton de déconnexion */}
      <button
        onClick={handleConnect}
        className="w-full py-2 text-xs text-slate-400 hover:text-slate-300 border border-slate-600/50 hover:border-slate-400/50 rounded-lg transition-colors"
      >
        Switch Wallet
      </button>
    </div>
  );
}
