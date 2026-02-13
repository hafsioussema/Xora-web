'use client';

import { useState } from 'react';
import { Wallet, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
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
      <div className="flex flex-col gap-4">
        <button
          onClick={handleConnect}
          disabled={isWeb3Loading}
          className="w-full h-14 relative overflow-hidden bg-gradient-to-r from-blue-600 to-purple-600 hover:shadow-[0_0_25px_rgba(59,130,246,0.4)] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2 group"
        >
          {isWeb3Loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Connecting...</span>
            </>
          ) : (
            <>
              <Wallet className="w-5 h-5" />
              <span>Connect Wallet</span>
            </>
          )}
          <span className="shimmer absolute inset-0" style={{
            background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent)',
            animation: 'shimmer 3s ease-in-out infinite',
          }} />
        </button>
      </div>
    );
  }

  // État: wallet connecté, prêt à signer
  return (
    <div className="flex flex-col gap-4">
      {/* Status Indicator - Badge Non-interactif */}
      <div className="inline-flex items-center gap-2 px-3 py-2 bg-emerald-400/5 rounded-lg w-fit cursor-default">
        <CheckCircle className="w-4 h-4 text-emerald-400" />
        <span className="text-xs font-medium text-emerald-300">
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

      {/* Bouton Switch Wallet */}
      <button
        onClick={handleConnect}
        className="w-full h-14 flex items-center justify-center text-sm text-slate-400 hover:text-slate-300 border border-slate-600/50 hover:border-slate-400/50 rounded-xl transition-colors"
      >
        Switch Wallet
      </button>
    </div>
  );
}
