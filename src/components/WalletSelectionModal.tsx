/**
 * WalletSelectionModal - Multi-wallet selection UI
 * Redesigned for a premium, simplified Clean/Glass look
 */

'use client';

import { useState } from 'react';
import { X, Loader2, RefreshCw, AlertTriangle, ExternalLink } from 'lucide-react';
import { WalletType } from '@/services/wallet/WalletManager';

interface Wallet {
  type: WalletType;
  name: string;
  icon: string;
  chainType: 'ethereum' | 'hedera';
}

interface WalletSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectWallet: (type: WalletType) => Promise<void>;
  wallets: Wallet[];
}

export function WalletSelectionModal({
  isOpen,
  onClose,
  onSelectWallet,
  wallets,
}: WalletSelectionModalProps) {
  const [connecting, setConnecting] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<WalletType | null>(null);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<{
    type: 'LEDGER_NOT_SUPPORTED' | 'DECRYPTION_ERROR' | 'UNKNOWN';
    message: string;
    walletType: WalletType | null;
  } | null>(null);

  if (!isOpen) return null;

  const handleSelect = async (type: WalletType) => {
    setConnecting(true);
    setSelectedWallet(type);
    setError(null);

    try {
      await onSelectWallet(type);
      onClose();
    } catch (error: any) {
      console.error('Failed to connect wallet:', error);
      if (error.message?.includes('LEDGER_NOT_SUPPORTED')) {
        setError({ type: 'LEDGER_NOT_SUPPORTED', message: error.message, walletType: type });
      } else if (error.message?.includes('DECRYPTION_ERROR') || error.message?.includes('Invalid encrypted text')) {
        setError({
          type: 'DECRYPTION_ERROR',
          message: 'Connection mismatch. Please clear local data below.',
          walletType: type
        });
      } else {
        setError({ type: 'UNKNOWN', message: error.message || 'Connection failed', walletType: type });
      }
    } finally {
      setConnecting(false);
      setSelectedWallet(null);
    }
  };

  const handleResetHashPack = async () => {
    setResetting(true);
    try {
      Object.keys(localStorage).forEach(key => {
        if (key.includes('hashconnect') || key.includes('hashpack') || key.toLowerCase().includes('hedera')) {
          localStorage.removeItem(key);
        }
      });
      setTimeout(() => {
        alert('Data cleared. Please try connecting.');
        setResetting(false);
      }, 500);
    } catch (e) {
      setResetting(false);
    }
  };

  const ethereumWallets = wallets.filter(w => w.chainType === 'ethereum');
  const hederaWallets = wallets.filter(w => w.chainType === 'hedera');

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      animation: 'fadeIn 0.2s ease-out'
    }}>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(5, 5, 16, 0.85)',
          backdropFilter: 'blur(8px)',
        }}
      />

      {/* Modal Card */}
      <div style={{
        position: 'relative',
        width: '100%',
        maxWidth: '420px',
        background: 'rgba(15, 15, 30, 0.6)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '24px',
        padding: '32px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        backdropFilter: 'blur(20px)',
        animation: 'slideUp 0.3s ease-out'
      }}>

        {/* Close Button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            background: 'transparent',
            border: 'none',
            color: 'rgba(255, 255, 255, 0.4)',
            cursor: 'pointer',
            padding: '8px',
            borderRadius: '50%',
            transition: 'all 0.2s'
          }}
          className="hover:bg-white/5 hover:text-white"
        >
          <X size={20} />
        </button>

        {/* Title */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <h2 style={{
            fontSize: '1.5rem',
            fontWeight: 700,
            color: '#fff',
            marginBottom: '8px',
            fontFamily: "'Space Grotesk', sans-serif"
          }}>
            Connect Wallet
          </h2>
          <p style={{ color: 'rgba(255, 255, 255, 0.5)', fontSize: '0.9rem' }}>
            Select your preferred wallet to continue
          </p>
        </div>

        {/* Error Display */}
        {error && (
          <div style={{
            marginBottom: '24px',
            padding: '16px',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.2)',
            borderRadius: '12px',
            display: 'flex',
            gap: '12px',
            alignItems: 'start'
          }}>
            <AlertTriangle size={18} color="#ef4444" style={{ marginTop: '2px' }} />
            <div>
              <p style={{ color: '#ef4444', fontSize: '0.9rem', fontWeight: 600, margin: 0 }}>
                Connection Failed
              </p>
              <p style={{ color: 'rgba(239, 68, 68, 0.8)', fontSize: '0.85rem', margin: '4px 0 0 0' }}>
                {error.message}
              </p>
            </div>
          </div>
        )}

        {/* Wallet Lists */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

          {/* Hedera Section */}
          {hederaWallets.length > 0 && (
            <div>
              <div style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                color: 'rgba(255, 255, 255, 0.4)',
                marginBottom: '12px',
                paddingLeft: '4px',
                letterSpacing: '0.05em'
              }}>
                HEDERA NETWORK
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {hederaWallets.map(wallet => (
                  <WalletButton
                    key={wallet.type}
                    wallet={wallet}
                    isConnecting={connecting && selectedWallet === wallet.type}
                    isDisabled={connecting}
                    onClick={() => handleSelect(wallet.type)}
                    accentColor="#C084FC" // Purple/Pink for Hedera/HashPack usually
                  />
                ))}
              </div>

              {/* Reset Tool for HashPack */}
              <button
                onClick={handleResetHashPack}
                disabled={resetting}
                style={{
                  marginTop: '12px',
                  background: 'transparent',
                  border: 'none',
                  color: 'rgba(255, 255, 255, 0.3)',
                  fontSize: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  paddingLeft: '4px',
                  transition: 'color 0.2s'
                }}
                className="hover:text-white/60"
              >
                <RefreshCw size={12} className={resetting ? 'animate-spin' : ''} />
                {resetting ? 'Clearing cache...' : 'Troubleshoot: Clear HashPack Data'}
              </button>
            </div>
          )}

          {/* Ethereum Section */}
          {ethereumWallets.length > 0 && (
            <div>
              <div style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                color: 'rgba(255, 255, 255, 0.4)',
                marginBottom: '12px',
                paddingLeft: '4px',
                letterSpacing: '0.05em'
              }}>
                ETHEREUM NETWORK
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {ethereumWallets.map(wallet => (
                  <WalletButton
                    key={wallet.type}
                    wallet={wallet}
                    isConnecting={connecting && selectedWallet === wallet.type}
                    isDisabled={connecting}
                    onClick={() => handleSelect(wallet.type)}
                    accentColor="#00f0ff" // Cyan for EVM/MetaMask
                  />
                ))}
              </div>
            </div>
          )}
        </div>



      </div>

      <style jsx>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        .hover\\:bg-white\\/5:hover { background: rgba(255, 255, 255, 0.05) !important; }
        .hover\\:text-white:hover { color: #fff !important; }
        .hover\\:text-white\\/60:hover { color: rgba(255, 255, 255, 0.6) !important; }
      `}</style>
    </div>
  );
}

// Sub-component for buttons to keep main logic clean
function WalletButton({
  wallet,
  isConnecting,
  isDisabled,
  onClick,
  accentColor
}: {
  wallet: Wallet,
  isConnecting: boolean,
  isDisabled: boolean,
  onClick: () => void,
  accentColor: string
}) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <button
      onClick={onClick}
      disabled={isDisabled}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        width: '100%',
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: isHovered ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.02)',
        border: `1px solid ${isHovered ? accentColor : 'rgba(255, 255, 255, 0.08)'}`,
        borderRadius: '14px',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        position: 'relative',
        transform: isHovered && !isDisabled ? 'translateY(-1px)' : 'none',
        boxShadow: isHovered && !isDisabled ? `0 4px 12px ${accentColor}20` : 'none'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ fontSize: '24px', lineHeight: 1 }}>{wallet.icon}</div>
        <div style={{ textAlign: 'left' }}>
          <div style={{
            fontSize: '0.95rem',
            fontWeight: 600,
            color: '#fff',
            fontFamily: "'Space Grotesk', sans-serif"
          }}>
            {wallet.name}
          </div>
        </div>
      </div>

      {isConnecting ? (
        <Loader2 size={18} style={{ color: accentColor }} className="animate-spin" />
      ) : (
        <div style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: isHovered ? accentColor : 'rgba(255, 255, 255, 0.1)',
          transition: 'background 0.2s',
          boxShadow: isHovered ? `0 0 8px ${accentColor}` : 'none'
        }} />
      )}
    </button>
  );
}
