/**
 * Quick Test Component for New Wallet Architecture
 * Use this to test wallet connections in isolation
 */

'use client';

import { useWallet } from '@/hooks/useWallet';
import { WalletType } from '@/services/wallet/WalletManager';

export function WalletTest() {
  const { 
    isConnected, 
    address, 
    walletType, 
    availableWallets,
    isConnecting,
    error,
    connect,
    disconnect,
    signMessage
  } = useWallet();
  
  const handleTestSign = async () => {
    if (!address) return;
    
    try {
      const message = `Test message from PromptChain\nAddress: ${address}\nTime: ${Date.now()}`;
      const signature = await signMessage(message);
      console.log('✅ Signature:', signature);
      alert('Signature successful! Check console.');
    } catch (error: any) {
      console.error('❌ Signature failed:', error);
      alert(`Signature failed: ${error.message}`);
    }
  };
  
  return (
    <div style={{ 
      padding: '20px', 
      background: 'rgba(255,255,255,0.05)', 
      borderRadius: '12px',
      maxWidth: '600px',
      margin: '20px auto'
    }}>
      <h2 style={{ fontSize: '1.5rem', marginBottom: '16px' }}>Wallet Test</h2>
      
      {/* Status */}
      <div style={{ marginBottom: '20px' }}>
        <p><strong>Connected:</strong> {isConnected ? '✅ Yes' : '❌ No'}</p>
        {address && <p><strong>Address:</strong> {address}</p>}
        {walletType && <p><strong>Wallet:</strong> {walletType}</p>}
        {isConnecting && <p><strong>Status:</strong> Connecting...</p>}
        {error && <p style={{ color: 'red' }}><strong>Error:</strong> {error}</p>}
      </div>
      
      {/* Available Wallets */}
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '1.2rem', marginBottom: '12px' }}>Available Wallets ({availableWallets.length})</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {availableWallets.map((wallet) => (
            <button
              key={wallet.type}
              onClick={() => connect(wallet.type)}
              disabled={isConnecting || isConnected}
              style={{
                padding: '12px',
                background: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                fontSize: '1rem'
              }}
            >
              <span style={{ fontSize: '24px' }}>{wallet.icon}</span>
              <div style={{ textAlign: 'left', flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{wallet.name}</div>
                <div style={{ fontSize: '0.85rem', opacity: 0.7 }}>{wallet.chainType}</div>
              </div>
            </button>
          ))}
        </div>
        
        {availableWallets.length === 0 && (
          <p style={{ color: 'orange' }}>No wallets detected. Install MetaMask or HashPack.</p>
        )}
      </div>
      
      {/* Actions */}
      {isConnected && (
        <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
          <button
            onClick={handleTestSign}
            style={{
              padding: '12px 24px',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              border: 'none',
              borderRadius: '8px',
              color: 'white',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Test Sign Message
          </button>
          
          <button
            onClick={disconnect}
            style={{
              padding: '12px 24px',
              background: 'rgba(255,0,0,0.2)',
              border: '1px solid rgba(255,0,0,0.5)',
              borderRadius: '8px',
              color: 'white',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}
