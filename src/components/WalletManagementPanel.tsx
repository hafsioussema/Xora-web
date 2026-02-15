'use client';

import { useEffect, useMemo, useState } from 'react';
import { Wallet, Plus, Star, AlertTriangle } from 'lucide-react';
import { apiService } from '@/services/api';
import { useAuthStore } from '@/context/auth';
import { useWeb3Account, useWeb3ModalOpen, useWeb3Sign } from '@/context/web3';
import { ChainType, WalletResponse, WalletsListResponse } from '@/types/wallets';
import { detectWalletProviders, getAvailableChains, getHederaAccountId, signHederaMessage } from '@/utils/walletDetection';
import styles from './WalletManagementPanel.module.css';

const chainLabels: Record<ChainType, string> = {
  ethereum: 'Ethereum',
  hedera: 'Hedera',
  polygon: 'Polygon',
  bsc: 'BSC',
};

const chainBadgeClass: Record<ChainType, string> = {
  ethereum: styles.chainEthereum,
  hedera: styles.chainHedera,
  polygon: styles.chainEthereum,
  bsc: styles.chainEthereum,
};

export function WalletManagementPanel() {
  const { connectWallet } = useAuthStore();
  const { address, isConnected } = useWeb3Account();
  const { open } = useWeb3ModalOpen();
  const { signMessage } = useWeb3Sign();

  const [wallets, setWallets] = useState<WalletResponse[]>([]);
  const [primaryWallet, setPrimaryWallet] = useState<WalletResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [labelDrafts, setLabelDrafts] = useState<Record<string, string>>({});
  const [modalOpen, setModalOpen] = useState(false);

  const availableChains = useMemo(() => getAvailableChains(), []);
  const providerStatus = useMemo(() => detectWalletProviders(), []);

  const loadWallets = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const data: WalletsListResponse = await apiService.getWallets();
      setWallets(data.wallets || []);
      setPrimaryWallet(data.primaryWallet || null);
    } catch (err: any) {
      setError(err?.message || 'Failed to load wallets');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadWallets();
  }, []);

  const handleSetPrimary = async (walletId: string) => {
    try {
      await apiService.setPrimaryWallet(walletId);
      await loadWallets();
    } catch (err: any) {
      setError(err?.message || 'Failed to set primary wallet');
    }
  };

  const handleDisconnect = async (walletId: string) => {
    try {
      await apiService.disconnectWalletById(walletId);
      await loadWallets();
    } catch (err: any) {
      setError(err?.message || 'Failed to disconnect wallet');
    }
  };

  const handleLabelSave = async (walletId: string) => {
    const label = labelDrafts[walletId];
    if (!label) {
      return;
    }

    try {
      await apiService.updateWalletLabel(walletId, label);
      await loadWallets();
    } catch (err: any) {
      setError(err?.message || 'Failed to update label');
    }
  };

  const ensureEthereumConnection = async () => {
    if (!isConnected) {
      await open();
    }
  };

  const connectEthereumWallet = async () => {
    await ensureEthereumConnection();

    if (!address) {
      throw new Error('Ethereum wallet not connected');
    }

    await connectWallet(address, 'ethereum', signMessage);
  };

  const connectHederaWallet = async () => {
    const accountId = getHederaAccountId();
    if (!accountId) {
      throw new Error('Hedera wallet not detected');
    }

    await connectWallet(accountId, 'hedera', async (message: string) => {
      return signHederaMessage(message);
    });
  };

  const handleConnectChain = async (chainType: ChainType) => {
    try {
      setError(null);
      if (chainType === 'hedera') {
        await connectHederaWallet();
      } else {
        await connectEthereumWallet();
      }

      await loadWallets();
      setModalOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Failed to connect wallet');
    }
  };

  const formatAddress = (addr: string) => {
    if (addr.includes('.')) {
      return addr;
    }

    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Wallet Management</h2>
          <p className={styles.panelSubtitle}>Connect, verify, and switch between chains</p>
        </div>
        <button className={styles.addBtn} onClick={() => setModalOpen(true)}>
          <Plus size={16} /> Add Wallet
        </button>
      </div>

      {error && (
        <div className={styles.walletCard}>
          <div className={styles.walletRow}>
            <AlertTriangle size={16} color="#ff4d91" />
            <span className={styles.walletAddress}>{error}</span>
          </div>
        </div>
      )}

      <div className={styles.walletGrid}>
        {isLoading ? (
          <div className={styles.walletCard}>
            <div className={styles.walletRow}>
              <span className={styles.walletAddress}>Loading wallets...</span>
            </div>
          </div>
        ) : wallets.length === 0 ? (
          <div className={styles.walletCard}>
            <div className={styles.walletRow}>
              <Wallet size={18} />
              <span className={styles.walletAddress}>No wallets connected yet.</span>
            </div>
          </div>
        ) : (
          wallets.map((wallet) => {
            const isPrimary = wallet.isPrimary;
            return (
              <div
                key={wallet.id}
                className={`${styles.walletCard} ${isPrimary ? styles.walletCardPrimary : ''}`}
              >
                <div className={styles.walletRow}>
                  <div className={styles.walletMeta}>
                    <span className={styles.walletLabel}>
                      {wallet.label || `${chainLabels[wallet.chainType]} Wallet`}
                    </span>
                    <span className={styles.walletAddress}>{formatAddress(wallet.address)}</span>
                  </div>
                  <div className={styles.walletRow}>
                    <span className={`${styles.chainBadge} ${chainBadgeClass[wallet.chainType]}`}>
                      {chainLabels[wallet.chainType]}
                    </span>
                    {isPrimary && <span className={styles.primaryBadge}><Star size={10} /> Primary</span>}
                  </div>
                </div>

                <input
                  className={styles.labelInput}
                  placeholder="Label this wallet"
                  value={labelDrafts[wallet.id] ?? wallet.label ?? ''}
                  onChange={(e) =>
                    setLabelDrafts((prev) => ({ ...prev, [wallet.id]: e.target.value }))
                  }
                />

                <div className={styles.actions}>
                  {!isPrimary && (
                    <button className={styles.actionBtn} onClick={() => handleSetPrimary(wallet.id)}>
                      Set Primary
                    </button>
                  )}
                  <button className={styles.actionBtn} onClick={() => handleLabelSave(wallet.id)}>
                    Save Label
                  </button>
                  <button
                    className={`${styles.actionBtn} ${styles.dangerBtn}`}
                    onClick={() => handleDisconnect(wallet.id)}
                  >
                    Disconnect
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {modalOpen && (
        <div className={styles.modalBackdrop}>
          <div className={styles.modal}>
            <div>
              <h3 className={styles.modalTitle}>Select Wallet Type</h3>
              <p className={styles.panelSubtitle}>
                Choose a chain to connect as your next wallet.
              </p>
            </div>

            <div className={styles.chainList}>
              {(['ethereum', 'hedera'] as ChainType[]).map((chain) => {
                const available = chain === 'ethereum' ? providerStatus.hasEthereum : providerStatus.hasHedera;
                return (
                  <button
                    key={chain}
                    className={`${styles.chainOption} ${!available ? styles.chainOptionDisabled : ''}`}
                    onClick={() => available && handleConnectChain(chain)}
                    type="button"
                  >
                    <span>{chainLabels[chain]}</span>
                    <span className={styles.chainBadge}>{available ? 'Detected' : 'Not detected'}</span>
                  </button>
                );
              })}
            </div>

            <div className={styles.modalActions}>
              <button className={styles.secondaryBtn} onClick={() => setModalOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
