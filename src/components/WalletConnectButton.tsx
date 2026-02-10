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

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => setShowMenu(!showMenu)}
        style={btnStyle}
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
        {walletConnecting ? (
          <Loader2 style={{ width: 16, height: 16, animation: 'spin 1s linear infinite' }} />
        ) : isWalletLinked ? (
          <Check style={{ width: 16, height: 16 }} />
        ) : (
          <Wallet style={{ width: 16, height: 16 }} />
        )}
        {isWalletLinked ? 'Connected' : 'Connect Wallet'}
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
                Link your wallet to enable passwordless login
              </p>
              <button
                onClick={handleConnect}
                disabled={walletConnecting}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 12px',
                  fontSize: '0.85rem',
                  color: '#00f0ff',
                  background: 'rgba(0, 240, 255, 0.06)',
                  border: '1px solid rgba(0, 240, 255, 0.2)',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(0, 240, 255, 0.12)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(0, 240, 255, 0.06)';
                }}
              >
                {walletConnecting ? (
                  <Loader2 style={{ width: 16, height: 16, animation: 'spin 1s linear infinite' }} />
                ) : (
                  <Wallet style={{ width: 16, height: 16 }} />
                )}
                Connect Wallet
              </button>
            </>
          )}

          {error && (
            <p style={{
              fontSize: '0.75rem',
              color: '#ff4080',
              marginTop: '12px',
              padding: '8px 10px',
              background: 'rgba(255, 0, 128, 0.06)',
              border: '1px solid rgba(255, 0, 128, 0.15)',
              borderRadius: '8px',
            }}>
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
