'use client';

/**
 * Web3 Login Button - Nouvelle architecture avec useWallet hook
 * Auto-détection et connexion simplifiée
 */

import { useState, useEffect } from 'react';
import { Wallet, Loader2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useWallet } from '@/hooks/useWallet';
import { WalletSelectionModal } from './WalletSelectionModal';
import { WalletType } from '@/services/wallet/WalletManager';

export function Web3LoginButton() {
  const router = useRouter();
  const { loginWithWeb3, isWeb3Loading } = useAuthStore();
  const {
    isConnected,
    address,
    walletType,
    availableWallets,
    isConnecting,
    error: walletError,
    connect,
    disconnect,
    signMessage
  } = useWallet();

  const [showWalletModal, setShowWalletModal] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // Auto-login when wallet connects
  useEffect(() => {
    if (isConnected && address && !isAuthenticating) {
      handleAuthentication();
    }
  }, [isConnected, address]);

  const handleConnectClick = async () => {
    console.log('🔍 Available wallets:', availableWallets);

    // Case 1: No wallets
    if (availableWallets.length === 0) {
      toast.error('No wallet found. Please install MetaMask or HashPack.');
      return;
    }

    // Case 2: Only one wallet - auto-connect
    if (availableWallets.length === 1) {
      const wallet = availableWallets[0];
      console.log('✅ Auto-connecting to:', wallet.name);
      toast.info(`Connecting to ${wallet.name}...`);

      try {
        await connect(wallet.type);
      } catch (error: any) {
        toast.error(error.message || 'Connection failed');
      }
      return;
    }

    // Case 3: Multiple wallets - show modal
    console.log('🎯 Multiple wallets - showing modal');
    toast.info(`${availableWallets.length} wallets detected. Please select one.`);
    setShowWalletModal(true);
  };

  const handleWalletSelect = async (type: WalletType) => {
    try {
      await connect(type);
      setShowWalletModal(false);
    } catch (error: any) {
      console.error('Connection failed:', error);
      toast.error(error.message || 'Failed to connect wallet');
    }
  };

  const handleAuthentication = async () => {
    if (!address || !walletType) return;

    setIsAuthenticating(true);

    try {
      console.log('🔐 Authenticating with backend...');

      // Get chain type from available wallets
      const chainType = availableWallets.find(w => w.type === walletType)?.chainType || 'ethereum';

      // Use loginWithWeb3 which handles the full nonce flow
      await loginWithWeb3(address, chainType);

      toast.success('🎉 Successfully logged in!');
      router.push('/dashboard');

    } catch (error: any) {
      console.error('❌ Authentication failed:', error);
      toast.error(error.message || 'Authentication failed');

      // Disconnect wallet on auth failure
      await disconnect();
    } finally {
      setIsAuthenticating(false);
    }
  };

  const isLoading = isConnecting || isAuthenticating || isWeb3Loading;

  return (
    <>
      <button
        onClick={handleConnectClick}
        disabled={isLoading || isConnected}
        className="auth-wallet-btn"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>
              {isConnecting && 'Connecting...'}
              {isAuthenticating && 'Authenticating...'}
              {isWeb3Loading && 'Processing...'}
            </span>
          </>
        ) : isConnected ? (
          <>
            <Wallet className="w-5 h-5" />
            <span>Connected: {address?.slice(0, 6)}...{address?.slice(-4)}</span>
          </>
        ) : (
          <>
            <Wallet className="w-5 h-5" />
            <span>Connect Wallet</span>
          </>
        )}
      </button>

      {walletError && (
        <div className="mt-2 flex items-center gap-2 text-sm text-red-500">
          <AlertCircle className="w-4 h-4" />
          <span>{walletError}</span>
        </div>
      )}

      <WalletSelectionModal
        isOpen={showWalletModal}
        onClose={() => setShowWalletModal(false)}
        onSelectWallet={handleWalletSelect}
        wallets={availableWallets}
      />
    </>
  );
}

export default Web3LoginButton;
