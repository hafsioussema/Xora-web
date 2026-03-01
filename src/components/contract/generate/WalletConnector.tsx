import React, { useState } from 'react';
import { Wallet, LogOut, AlertCircle } from 'lucide-react';
import { useHederaWeb3 } from '@/context/hedera-web3';
import styles from './WalletConnector.module.css';

export default function WalletConnector() {
  const { wallet, connectWallet, disconnectWallet } = useHederaWeb3();
  const [selectedNetwork, setSelectedNetwork] = useState('testnet');

  const handleConnect = async () => {
    console.log('🔄 Connect button clicked, using HashConnect...');
    await connectWallet(selectedNetwork);
  };

  if (wallet.isConnected) {
    return (
      <div className={styles.walletConnected}>
        <div className={styles.accountInfo}>
          <Wallet size={16} />
          <span className={styles.accountId}>{wallet.accountId}</span>
          <span className={styles.network}>{wallet.network}</span>
        </div>
        <button
          className={styles.disconnectBtn}
          onClick={disconnectWallet}
          title="Disconnect wallet"
        >
          <LogOut size={16} />
        </button>
      </div>
    );
  }

  return (
    <div className={styles.walletConnector}>
      {wallet.error && (
        <div className={styles.errorBanner}>
          <AlertCircle size={16} />
          <span>{wallet.error}</span>
        </div>
      )}

      <div className={styles.networkSelector}>
        <label>Hedera Network:</label>
        <select
          value={selectedNetwork}
          onChange={e => setSelectedNetwork(e.target.value)}
          disabled={wallet.isConnecting}
        >
          <option value="testnet">Testnet</option>
          <option value="mainnet">Mainnet</option>
          <option value="previewnet">Previewnet</option>
        </select>
      </div>

      <button
        className={styles.connectBtn}
        onClick={handleConnect}
        disabled={wallet.isConnecting}
      >
        {wallet.isConnecting ? (
          <>
            <span className={styles.spinner} />
            Connecting...
          </>
        ) : (
          <>
            <Wallet size={16} />
            Connect HashPack Wallet
          </>
        )}
      </button>

      <p className={styles.hint}>
        💡 Connect your Hedera wallet to deploy. Get HashPack or Blade at{' '}
        <a href="https://www.hashpack.app/" target="_blank" rel="noopener noreferrer">
          hashpack.app
        </a>
        <br />
        <small style={{ opacity: 0.7, marginTop: '8px', display: 'block' }}>
          👉 A QR code will appear to connect your wallet via your phone
        </small>
      </p>
    </div>
  );
}
