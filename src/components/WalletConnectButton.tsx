'use client';

import { useState, useEffect } from 'react';
import { useDisconnect } from 'wagmi';
import { useAuthStore } from '@/context/auth';
import { Wallet, Loader2, Check, X, AlertCircle } from 'lucide-react';
import { useWallet } from '@/hooks/useWallet';
import { walletManager } from '@/services/wallet/WalletManager';
import { WalletSelectionModal } from '@/components/WalletSelectionModal';
import type { WalletType } from '@/services/wallet/WalletManager';

interface WalletConnectButtonProps {
  onConnect?: () => void;
}

export function WalletConnectButton({ onConnect }: WalletConnectButtonProps) {
  const { user, walletConnected, connectWallet: authConnectWallet, disconnectWallet: authDisconnectWallet, walletConnecting, error: authError } = useAuthStore();
  const { disconnect } = useDisconnect();

  // Use new wallet system
  const {
    isConnected: walletIsConnected,
    address,
    walletType,
    availableWallets,
    connect,
    disconnect: walletDisconnect,
    signMessage,
    error: walletError,
    isConnecting: walletIsConnecting,
  } = useWallet();

  const [showMenu, setShowMenu] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const isWalletLinked = walletConnected || walletIsConnected;
  const isConnecting = walletConnecting || walletIsConnecting;

  /**
   * Main connection handler - Auto-detect or show modal
   */
  const handleConnect = async () => {
    setConnectionError(null);

    try {
      // Case 1: No wallets detected
      if (availableWallets.length === 0) {
        setConnectionError('No wallet providers detected. Please install MetaMask or HashPack.');
        return;
      }

      // Case 2: Only one wallet detected - auto-connect
      if (availableWallets.length === 1) {
        const wallet = availableWallets[0];
        await connectToWallet(wallet.type);
        setShowMenu(false);
        return;
      }

      // Case 3: Multiple wallets - show selection modal
      setShowWalletModal(true);
    } catch (err) {
      console.error('Connection error:', err);
      setConnectionError(err instanceof Error ? err.message : 'Connection failed');
    }
  };

  /**
   * Connect to specific wallet provider
   */
  const connectToWallet = async (providerType: WalletType) => {
    try {
      setConnectionError(null);

      // Use new WalletManager to connect (throws on error)
      await connect(providerType);

      // Get connected address directly from WalletManager after connect
      const walletChainType = availableWallets.find(w => w.type === providerType)?.chainType || 'ethereum';

      const currentConnection = walletManager.getConnection();
      const currentAddress = currentConnection?.address || null;
      if (!currentAddress) {
        throw new Error('Wallet connected but address not available');
      }

      await authConnectWallet(currentAddress, walletChainType as any);

      setShowMenu(false);
      setShowWalletModal(false);
    } catch (err) {
      console.error('Failed to connect wallet:', err);
      setConnectionError(err instanceof Error ? err.message : 'Connection failed');
    }
  };

  // Helper removed: WalletManager provides connection synchronously after connect

  const handleDisconnect = async () => {
    try {
      await authDisconnectWallet();
      await walletDisconnect();
      disconnect();
      setShowMenu(false);
    } catch (err) {
      console.error('Failed to disconnect wallet:', err);
    }
  };

  const btnStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 16px',
    borderRadius: '10px',
    border: isWalletLinked
      ? '1px solid rgba(0, 255, 135, 0.3)'
      : '1px solid rgba(0, 240, 255, 0.3)',
    background: isWalletLinked
      ? 'rgba(0, 255, 135, 0.08)'
      : 'rgba(0, 240, 255, 0.08)',
    color: isWalletLinked ? '#00ff87' : '#00f0ff',
    fontSize: '0.82rem',
    fontWeight: 600,
    fontFamily: 'inherit',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    whiteSpace: 'nowrap',
  };

  const dropdownStyle: React.CSSProperties = {
    position: 'absolute',
    right: 0,
    marginTop: '8px',
    width: '260px',
    padding: '16px',
    background: 'rgba(18, 20, 38, 0.95)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '14px',
    boxShadow: '0 16px 48px rgba(0, 0, 0, 0.5)',
    zIndex: 50,
  };

  /* ═══════ Label Logic ═══════ */
  const [walletLabel, setWalletLabel] = useState<string | null>(null);

  useEffect(() => {
    const fetchLabel = async () => {
      if (!isWalletLinked || !address || !user) {
        setWalletLabel(null);
        return;
      }

      try {
        // Check if we can find the label in the user's wallet list
        // We need to fetch the list because 'user' object might not have it
        // Optimally this should be in a store, but for now we fetch
        // We only fetch if we are connected
        const { apiService } = await import('@/services/api');
        const data = await apiService.getWallets();
        const currentWallet = data.wallets.find(w => w.address.toLowerCase() === address.toLowerCase());

        if (currentWallet?.label) {
          setWalletLabel(currentWallet.label);
        } else {
          setWalletLabel(null);
        }
      } catch (e) {
        console.error('Failed to fetch wallet label', e);
      }
    };
    fetchLabel();
  }, [isWalletLinked, address, user]);

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => {
          if (!isWalletLinked && onConnect) {
            onConnect();
          } else {
            setShowMenu(!showMenu);
          }
        }}
        style={btnStyle}
        // ...
        onMouseEnter={(e) => {
          e.currentTarget.style.background = isWalletLinked
            ? 'rgba(0, 255, 135, 0.15)'
            : 'rgba(0, 240, 255, 0.15)';
          e.currentTarget.style.boxShadow = isWalletLinked
            ? '0 0 20px rgba(0, 255, 135, 0.15)'
            : '0 0 20px rgba(0, 240, 255, 0.15)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = isWalletLinked
            ? 'rgba(0, 255, 135, 0.08)'
            : 'rgba(0, 240, 255, 0.08)';
          e.currentTarget.style.boxShadow = 'none';
        }}
      >
        {isConnecting || walletConnecting ? (
          <Loader2 style={{ width: 16, height: 16, animation: 'spin 1s linear infinite' }} />
        ) : isWalletLinked ? (
          <Check style={{ width: 16, height: 16 }} />
        ) : (
          <Wallet style={{ width: 16, height: 16 }} />
        )}
        {isWalletLinked ? (
          <span style={{ fontFamily: 'monospace' }}>
            {walletLabel || (address ? `${address.slice(0, 6)}...${address.slice(-4)}` : 'Connected')}
          </span>
        ) : 'Connect Wallet'}
      </button>

      {/* Dropdown Menu */}
      {showMenu && (
        <div style={dropdownStyle}>
          {isWalletLinked ? (
            <>
              <p style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.5)', marginBottom: '12px' }}>
                Wallet connected
              </p>
              <button
                onClick={handleDisconnect}
                disabled={walletConnecting}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 12px',
                  fontSize: '0.85rem',
                  color: '#ff4080',
                  background: 'none',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  transition: 'background 0.2s ease',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 0, 128, 0.08)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; }}
              >
                <X style={{ width: 16, height: 16 }} />
                Disconnect Wallet
              </button>
            </>
          ) : (
            <>
              <p style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.5)', marginBottom: '12px' }}>
                {availableWallets.length > 0
                  ? availableWallets.length === 1
                    ? `${availableWallets[0].name} detected`
                    : `${availableWallets.length} wallets detected`
                  : 'No wallet detected'}
              </p>
              <button
                onClick={handleConnect}
                disabled={isConnecting}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 12px',
                  fontSize: '0.85rem',
                  color: availableWallets.some(w => w.chainType === 'hedera') ? '#00ff87' : '#00f0ff',
                  background: availableWallets.some(w => w.chainType === 'hedera')
                    ? 'rgba(0, 255, 135, 0.06)'
                    : 'rgba(0, 240, 255, 0.06)',
                  border: availableWallets.some(w => w.chainType === 'hedera')
                    ? '1px solid rgba(0, 255, 135, 0.2)'
                    : '1px solid rgba(0, 240, 255, 0.2)',
                  borderRadius: '8px',
                  cursor: availableWallets.length === 0 || isConnecting ? 'not-allowed' : 'pointer',
                  fontFamily: 'inherit',
                  transition: 'all 0.2s ease',
                  opacity: availableWallets.length === 0 || isConnecting ? 0.5 : 1,
                }}
                onMouseEnter={(e) => {
                  if (availableWallets.length > 0 && !isConnecting) {
                    e.currentTarget.style.background = availableWallets.some(w => w.chainType === 'hedera')
                      ? 'rgba(0, 255, 135, 0.12)'
                      : 'rgba(0, 240, 255, 0.12)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = availableWallets.some(w => w.chainType === 'hedera')
                    ? 'rgba(0, 255, 135, 0.06)'
                    : 'rgba(0, 240, 255, 0.06)';
                }}
              >
                {isConnecting ? (
                  <Loader2 style={{ width: 16, height: 16, animation: 'spin 1s linear infinite' }} />
                ) : (
                  <Wallet style={{ width: 16, height: 16 }} />
                )}
                {availableWallets.length > 0
                  ? availableWallets.length === 1
                    ? `Connect ${availableWallets[0].name}`
                    : 'Select Wallet'
                  : 'No Wallet Available'}
              </button>
            </>
          )}

          {/* Error Display */}
          {(connectionError || authError || walletError) && (
            <div style={{
              fontSize: '0.75rem',
              color: '#ff4080',
              marginTop: '12px',
              padding: '8px 10px',
              background: 'rgba(255, 0, 128, 0.06)',
              border: '1px solid rgba(255, 0, 128, 0.15)',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
            }}>
              <AlertCircle style={{ width: 14, height: 14, marginTop: '1px', flexShrink: 0 }} />
              <span>{connectionError || authError || walletError}</span>
            </div>
          )}
        </div>
      )}

      {/* Wallet Selection Modal */}
      <WalletSelectionModal
        isOpen={showWalletModal}
        onClose={() => setShowWalletModal(false)}
        onSelectWallet={connectToWallet}
        wallets={availableWallets}
      />

      <style jsx>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
