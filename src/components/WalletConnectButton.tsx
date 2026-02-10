'use client';

import { useState } from 'react';
import { useDisconnect } from 'wagmi';
import { useAuthStore } from '@/context/auth';
import { Wallet, Loader2, Check, X } from 'lucide-react';
import { useWeb3Account, useWeb3ModalOpen, useWeb3Sign } from '@/context/web3';

export function WalletConnectButton() {
  const { user, walletConnected, connectWallet, disconnectWallet, walletConnecting, error } = useAuthStore();
  const { address, isConnected } = useWeb3Account();
  const { open } = useWeb3ModalOpen();
  const { signMessage } = useWeb3Sign();
  const { disconnect } = useDisconnect();
  const [showMenu, setShowMenu] = useState(false);

  const isWalletLinked = walletConnected;

  const handleConnect = async () => {
    if (!isConnected) {
      try {
        await open();
      } catch (err) {
        console.error('Failed to connect wallet:', err);
        return;
      }
    }

    if (!address) {
      return;
    }

    try {
      await connectWallet(address, signMessage);
      setShowMenu(false);
    } catch (err) {
      console.error('Failed to link wallet:', err);
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnectWallet();
      if (isConnected) {
        disconnect();
      }
      setShowMenu(false);
    } catch (err) {
      console.error('Failed to disconnect wallet:', err);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setShowMenu(!showMenu)}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${
          isWalletLinked
            ? 'bg-green-100 hover:bg-green-200 text-green-800'
            : 'bg-blue-100 hover:bg-blue-200 text-blue-800'
        }`}
      >
        {walletConnecting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : isWalletLinked ? (
          <Check className="w-4 h-4" />
        ) : (
          <Wallet className="w-4 h-4" />
        )}
        {isWalletLinked ? 'Wallet Connected' : 'Connect Wallet'}
      </button>

      {/* Dropdown Menu */}
      {showMenu && (
        <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
          <div className="p-4">
            {isWalletLinked ? (
              <>
                <p className="text-sm text-gray-600 mb-3">
                  Wallet connected
                </p>
                <button
                  onClick={handleDisconnect}
                  disabled={walletConnecting}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded transition disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                  Disconnect Wallet
                </button>
              </>
            ) : (
              <>
                <p className="text-sm text-gray-600 mb-3">
                  Link your wallet to enable passwordless login
                </p>
                <button
                  onClick={handleConnect}
                  disabled={walletConnecting}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded transition disabled:opacity-50"
                >
                  {walletConnecting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Wallet className="w-4 h-4" />
                  )}
                  Connect Wallet
                </button>
              </>
            )}

            {error && (
              <p className="text-xs text-red-600 mt-3 p-2 bg-red-50 rounded">
                {error}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
