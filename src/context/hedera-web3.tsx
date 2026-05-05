'use client';

import React, { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react';
import { toast } from 'sonner';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';

// ─── Module-Level Singletons ─────────────────────────────
// These live outside React's lifecycle so they survive re-renders / navigations.
let hashConnect: any = null;
let hashConnectInitPromise: Promise<any> | null = null;
/** Skip “Connected” toast when restoring WalletConnect / HashConnect on first app load. */
let suppressHcPairingToast = false;

const STORAGE_HEDERA_NETWORK = 'promptchain_hedera_network';
const STORAGE_HEDERA_ACCOUNT = 'promptchain_hedera_account';

function readPersistedNetwork(): 'mainnet' | 'testnet' | 'previewnet' {
  if (typeof window === 'undefined') return 'testnet';
  try {
    const v = localStorage.getItem(STORAGE_HEDERA_NETWORK);
    if (v === 'mainnet' || v === 'testnet' || v === 'previewnet') return v;
  } catch {
    /* ignore */
  }
  return 'testnet';
}

function persistNetworkOnly(network: string) {
  if (typeof window === 'undefined') return;
  try {
    if (network === 'mainnet' || network === 'testnet' || network === 'previewnet') {
      localStorage.setItem(STORAGE_HEDERA_NETWORK, network);
    }
  } catch {
    /* ignore */
  }
}

function persistHederaSession(network: string, accountId: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (network === 'mainnet' || network === 'testnet' || network === 'previewnet') {
      localStorage.setItem(STORAGE_HEDERA_NETWORK, network);
    }
    if (accountId) {
      localStorage.setItem(STORAGE_HEDERA_ACCOUNT, accountId);
    } else {
      localStorage.removeItem(STORAGE_HEDERA_ACCOUNT);
    }
  } catch {
    /* ignore */
  }
}

function clearPersistedAccountOnly() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_HEDERA_ACCOUNT);
  } catch {
    /* ignore */
  }
}

// ─── Interfaces ──────────────────────────────────────────
import { AUTH_LOGOUT_HARD_EVENT } from '@/constants/events';
import { getApiBase } from '@/lib/runtime-config';

interface HederaWalletState {
  accountId: string | null;
  isConnected: boolean;
  isConnecting: boolean;
  network: 'mainnet' | 'testnet' | 'previewnet';
  error: string | null;
}

interface HederaWeb3ContextType {
  wallet: HederaWalletState;
  connectWallet: (network?: string) => Promise<void>;
  disconnectWallet: () => void;
  associateToken: (tokenId: string) => Promise<boolean>;
  approveTokenAllowance: (tokenId: string, spenderId: string, amount: number) => Promise<boolean>;
  getCollectionTokenId: () => Promise<string | null>;
  deployContract: (abi: string, bytecode: string, constructorArgs?: any[]) => Promise<{
    success: boolean;
    contractAddress?: string;
    transactionHash?: string;
    error?: string;
  }>;
  deductCoins: (amount: number, reason?: string) => Promise<{
    success: boolean;
    newBalance: number;
    error?: string;
  }>;
  getAccountBalance: () => Promise<{
    hbarBalance: string;
    pcttBalance: string;
  }>;
  getHashConnectProvider: () => any;
}

const HederaWeb3Context = createContext<HederaWeb3ContextType | undefined>(undefined);

// ─── Provider ────────────────────────────────────────────

const API_BASE = getApiBase();

export function HederaWeb3Provider({ children }: { children: ReactNode }) {
  const coreApiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/$/, '');

  /** Network must match the last WalletConnect session or HashConnect restores the wrong chain. */
  const [wallet, setWallet] = useState<HederaWalletState>(() => ({
    accountId: null,
    isConnected: false,
    isConnecting: false,
    network: readPersistedNetwork(),
    error: null,
  }));

  // Keep a ref of network so initializeHashConnect always sees the latest value
  const networkRef = useRef(wallet.network);
  useEffect(() => {
    networkRef.current = wallet.network;
  }, [wallet.network]);

  /** WalletConnect restores sessions after init(); pairingEvent only fires on new pairings — sync from connectedAccountIds. */
  const syncWalletFromHashConnect = useCallback((instance: any) => {
    if (!instance) return;
    try {
      const ids = instance.connectedAccountIds;
      if (ids && ids.length > 0) {
        const accountId = ids[0].toString();
        setWallet(prev => {
          const next = {
            ...prev,
            accountId,
            isConnected: true,
            isConnecting: false,
            error: null,
          };
          persistHederaSession(prev.network, accountId);
          return next;
        });
      }
    } catch (e) {
      console.warn('[HashConnect] syncWalletFromHashConnect failed:', e);
    }
  }, []);

  const linkHederaWalletToUser = useCallback(async (accountId: string) => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('access_token') || sessionStorage.getItem('access_token');
    if (!token) return; // only link for authenticated users
    const currentNetwork = networkRef.current;
    try {
      const res = await fetch(`${coreApiBase}/api/users/link-hedera-wallet`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ accountId, network: currentNetwork }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const message = err?.message || err?.error || res.statusText;
        console.warn('[HederaWeb3] Failed to link Hedera wallet:', message);
        toast.error(`Failed to link Hedera wallet: ${message}`);
      } else {
        const payload = await res.json().catch(() => ({}));
        if (!payload?.success) {
          console.warn('[HederaWeb3] Unexpected link-hedera-wallet response:', payload);
          toast.error('Failed to confirm Hedera wallet link on backend');
        }
      }
    } catch (e) {
      console.warn('[HederaWeb3] Failed to link Hedera wallet:', e);
      toast.error('Failed to link Hedera wallet. Please try reconnecting HashPack.');
    }
  }, [coreApiBase]);

  // ─── HashConnect Initialization ────────────────────────

  const initializeHashConnect = useCallback(async () => {
    if (typeof window === 'undefined') return null;

    // If already initialized and alive, return immediately
    if (hashConnect) {
      syncWalletFromHashConnect(hashConnect);
      return hashConnect;
    }

    // If initialization is already in progress, await it
    if (hashConnectInitPromise) {
      try {
        hashConnect = await hashConnectInitPromise;
        syncWalletFromHashConnect(hashConnect);
        return hashConnect;
      } catch {
        // Previous attempt failed — allow retry below
        hashConnectInitPromise = null;
      }
    }

    // Start fresh initialization
    hashConnectInitPromise = (async () => {
      const [{ HashConnect }, { LedgerId }] = await Promise.all([
        import('hashconnect'),
        import('@hashgraph/sdk'),
      ]);

      const metadata = {
        name: 'PromptChain',
        description: 'AI-Powered Smart Contract Generation on Hedera',
        icons: ['https://promptchain.app/logo.png'],
        url: window.location.origin,
      };

      const projectId = process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID
        || process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID
        || '748c69be564404cb925205b7ec8ad85c';

      // Use the ref so we always get the current network
      const currentNetwork = networkRef.current;
      const ledgerId = currentNetwork === 'mainnet'
        ? LedgerId.MAINNET
        : currentNetwork === 'previewnet'
          ? LedgerId.PREVIEWNET
          : LedgerId.TESTNET;

      const instance = new HashConnect(ledgerId, projectId, metadata, true);
      await instance.init();
      console.log('✅ [HashConnect] Initialized and ready');

      // ─── Event Listeners (set once per singleton) ──────
      instance.pairingEvent.on((pairingData: any) => {
        console.log('✅ [HashConnect] Pairing event:', pairingData);
        if (pairingData?.accountIds?.length > 0) {
          const accountId = pairingData.accountIds[0].toString();
          setWallet(prev => {
            persistHederaSession(prev.network, accountId);
            return {
              ...prev,
              accountId,
              isConnected: true,
              error: null,
              isConnecting: false,
            };
          });
          void linkHederaWalletToUser(accountId);
          if (!suppressHcPairingToast) {
            toast.success(`✅ Connected: ${accountId}`);
          }
        }
      });

      instance.disconnectionEvent.on(() => {
        console.log('👋 [HashConnect] Disconnection event');
        window.setTimeout(() => {
          try {
            const ids = instance.connectedAccountIds;
            if (ids && ids.length > 0) {
              const accountId = ids[0].toString();
              setWallet(prev => {
                persistHederaSession(prev.network, accountId);
                return {
                  ...prev,
                  accountId,
                  isConnected: true,
                  isConnecting: false,
                };
              });
              return;
            }
          } catch {
            /* fall through to clear */
          }
          setWallet(prev => ({
            ...prev,
            accountId: null,
            isConnected: false,
          }));
          clearPersistedAccountOnly();
        }, 150);
      });

      instance.connectionStatusChangeEvent?.on((state: string) => {
        if (state === 'Connected' || state === 'Paired') {
          syncWalletFromHashConnect(instance);
        }
      });

      syncWalletFromHashConnect(instance);
      try {
        const ids = instance.connectedAccountIds;
        if (ids && ids.length > 0) {
          void linkHederaWalletToUser(ids[0].toString());
        }
      } catch {
        /* ignore */
      }
      const resyncDelays = [120, 500, 2000];
      for (const ms of resyncDelays) {
        window.setTimeout(() => syncWalletFromHashConnect(instance), ms);
      }

      return instance;
    })();

    try {
      hashConnect = await hashConnectInitPromise;
      syncWalletFromHashConnect(hashConnect);

      return hashConnect;
    } catch (error: any) {
      hashConnectInitPromise = null;
      hashConnect = null;
      console.error('❌ [HashConnect] Initialization failed:', error);
      setWallet(prev => ({
        ...prev,
        error: error.message,
      }));
      throw error;
    }
  }, [syncWalletFromHashConnect, linkHederaWalletToUser]); // sync uses stable setWallet

  /** Restore WalletConnect session after navigation / hard refresh so `wallet` is not stuck disconnected. */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    suppressHcPairingToast = true;
    void initializeHashConnect().finally(() => {
      window.setTimeout(() => {
        suppressHcPairingToast = false;
      }, 2000);
    });
  }, [initializeHashConnect]);

  // ─── Public Methods ───────────────────────────────────

  const getHashConnectProvider = useCallback(() => {
    if (hashConnect) return hashConnect;
    console.warn('❌ [getHashConnectProvider] HashConnect not initialized');
    return null;
  }, []);

  const connectWallet = useCallback(async (network: string = 'testnet') => {
    const net = network as HederaWalletState['network'];
    persistNetworkOnly(net);
    networkRef.current = net;
    setWallet(prev => ({ ...prev, isConnecting: true, error: null, network: net }));

    try {
      const provider = await initializeHashConnect();
      if (!provider) {
        throw new Error('HashConnect not initialized. Please refresh the page.');
      }

      const freshProvider = await initializeHashConnect();
      if (!freshProvider) {
        throw new Error('HashConnect not initialized. Please refresh the page.');
      }

      console.log('📱 [connectWallet] Opening pairing modal...');
      try {
        await freshProvider.openPairingModal();
        console.log('📱 [connectWallet] Pairing modal opened');
      } catch (modalErr: any) {
        console.warn('📱 [connectWallet] openPairingModal not available:', modalErr.message);
      }
      setWallet(prev => ({
        ...prev,
        network: net,
        isConnecting: false,
      }));
      toast.info('👝 Approve the connection in your HashPack wallet');
    } catch (error: any) {
      const errorMsg = error.message || 'Failed to connect wallet';
      console.error('❌ [connectWallet] Error:', error);
      setWallet(prev => ({
        ...prev,
        error: errorMsg,
        isConnecting: false,
      }));
      toast.error(`❌ ${errorMsg}`);
    }
  }, [initializeHashConnect]);

  const disconnectWallet = useCallback(async () => {
    try {
      const provider = hashConnect || await initializeHashConnect();
      if (provider) {
        await provider.disconnect();
      }
      hashConnect = null;
      hashConnectInitPromise = null;
      setWallet(prev => {
        persistHederaSession(prev.network, null);
        return {
          accountId: null,
          isConnected: false,
          isConnecting: false,
          network: prev.network,
          error: null,
        };
      });
      toast.success('Wallet disconnected');
    } catch (error: any) {
      console.error('Disconnect error:', error);
      // Force-clear even on error
      hashConnect = null;
      hashConnectInitPromise = null;
      setWallet(prev => {
        persistHederaSession(prev.network, null);
        return {
          accountId: null,
          isConnected: false,
          isConnecting: false,
          network: prev.network,
          error: null,
        };
      });
      toast.error('Failed to disconnect cleanly');
    }
  }, [initializeHashConnect]);

  // ─── Token Association ────────────────────────────────

  const associateToken = useCallback(async (tokenId: string): Promise<boolean> => {
    if (!wallet.isConnected || !wallet.accountId) {
      toast.error('HashPack wallet not connected');
      return false;
    }

    try {
      const provider = await initializeHashConnect();
      if (!provider) {
        toast.error('HashConnect not initialized');
        return false;
      }

      console.log(`[HederaWeb3] Associating token ${tokenId} to ${wallet.accountId}...`);
      toast.loading('Please approve Token Association in HashPack...', { id: 'hedera-associate' });

      const { TokenAssociateTransaction, AccountId, TokenId: HederaTokenId } = await import('@hashgraph/sdk');

      const associateTx = new TokenAssociateTransaction()
        .setAccountId(AccountId.fromString(wallet.accountId))
        .setTokenIds([HederaTokenId.fromString(tokenId)]);

      const result = await provider.sendTransaction(
        AccountId.fromString(wallet.accountId),
        associateTx,
      );

      console.log('[HederaWeb3] Association result:', result);
      toast.success('✅ Token associated successfully!', { id: 'hedera-associate' });
      return true;
    } catch (error: any) {
      const msg = error.message || 'Token association failed';
      console.error('[HederaWeb3] Association error:', msg);

      if (msg.includes('TOKEN_ALREADY_ASSOCIATED') || msg.includes('already associated')) {
        console.log('[HederaWeb3] Token already associated — proceeding');
        toast.success('Token already associated ✓', { id: 'hedera-associate' });
        return true;
      }

      toast.error(`Association failed: ${msg}`, { id: 'hedera-associate' });
      return false;
    }
  }, [wallet.isConnected, wallet.accountId, initializeHashConnect]);

  // ─── Token Allowance ──────────────────────────────────

  const approveTokenAllowance = useCallback(async (tokenId: string, spenderId: string, amount: number): Promise<boolean> => {
    if (!wallet.isConnected || !wallet.accountId) {
      toast.error('HashPack wallet not connected');
      return false;
    }

    try {
      const provider = await initializeHashConnect();
      if (!provider) {
        toast.error('HashConnect not initialized');
        return false;
      }

      console.log(`[HederaWeb3] Approving allowance of ${amount} for token ${tokenId} to spender ${spenderId}...`);
      toast.loading('Please approve token spending allowance in HashPack...', { id: 'hedera-allowance' });

      const { AccountAllowanceApproveTransaction, AccountId, TokenId: HederaTokenId, TransactionId } = await import('@hashgraph/sdk');

      const senderAccountId = AccountId.fromString(wallet.accountId);
      const txId = TransactionId.generate(senderAccountId);

      const approveTx = new AccountAllowanceApproveTransaction()
        .setTransactionId(txId)
        .setNodeAccountIds([AccountId.fromString('0.0.3')])
        .approveTokenAllowance(
          HederaTokenId.fromString(tokenId),
          senderAccountId,
          AccountId.fromString(spenderId),
          amount
        )
        .freeze();

      const response = await provider.sendTransaction(
        senderAccountId,
        approveTx,
      );

      console.log('[HederaWeb3] Allowance raw response:', JSON.stringify(response, null, 2));
      console.log('[HederaWeb3] response.receipt:', response?.receipt);
      console.log('[HederaWeb3] response.receipt?.status:', response?.receipt?.status?.toString());
      console.log('[HederaWeb3] response.success:', response?.success);
      console.log('[HederaWeb3] response.error:', response?.error);

      // Strict success check: must have explicit success signal
      const receiptSuccess = response?.receipt?.status?.toString() === 'SUCCESS';
      const explicitSuccess = response?.success === true;
      const noError = !response?.error;

      console.log(`[HederaWeb3] receiptSuccess=${receiptSuccess}, explicitSuccess=${explicitSuccess}, noError=${noError}`);

      if (!receiptSuccess && !explicitSuccess) {
        throw new Error(response?.error || `Allowance transaction did not succeed. Receipt: ${response?.receipt?.status?.toString() || 'none'}`);
      }

      toast.success('✅ Allowance approved successfully!', { id: 'hedera-allowance' });
      return true;
    } catch (error: any) {
      const msg = error.message || 'Allowance approval failed';
      console.error('[HederaWeb3] Allowance error:', msg);
      toast.error(`Allowance failed: ${msg}`, { id: 'hedera-allowance' });
      return false;
    }
  }, [wallet.isConnected, wallet.accountId, initializeHashConnect]);

  // ─── Other Methods ────────────────────────────────────

  const getCollectionTokenId = useCallback(async (): Promise<string | null> => {
    try {
      const envTokenId =
        process.env.NEXT_PUBLIC_HEDERA_TEST_TOKEN_ID ||
        process.env.NEXT_PUBLIC_HEDERA_NFT_TOKEN_ID;
      if (envTokenId) return envTokenId;
      return null;
    } catch {
      return null;
    }
  }, []);

  const deployContract = useCallback(
    async (abi: string, bytecode: string, constructorArgs: any[] = []) => {
      if (!wallet.isConnected || !wallet.accountId) {
        toast.error('Wallet not connected');
        return { success: false, error: 'Wallet not connected' };
      }

      try {
        const cleanBytecode = bytecode?.replace(/^0x/, '') || '';
        if (!cleanBytecode || cleanBytecode.length < 2) {
          toast.error('❌ Cannot deploy: bytecode is empty. Compile the contract first.');
          return { success: false, error: 'Bytecode is empty — compile the contract first.' };
        }

        console.log('🚀 [deployContract] Starting deployment with accountId:', wallet.accountId);

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 90000);

        console.log(`📡 [deployContract] Sending request to ${coreApiBase}/api/deployment/deploy`);
        const response = await fetch(`${coreApiBase}/api/deployment/deploy`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            abi,
            bytecode,
            constructorArgs,
            network: wallet.network === 'mainnet' ? 'hedera' : `hedera-${wallet.network}`,
            accountId: wallet.accountId,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ message: `HTTP ${response.status}` }));
          throw new Error(errorData.message || `Deployment failed with status ${response.status}`);
        }

        const result = await response.json();

        if (result.success) {
          toast.success(`✅ Contract deployed: ${result.contractAddress}`);
        } else {
          toast.error(`❌ ${result.error}`);
        }

        return result;
      } catch (error: any) {
        const errorMsg = error?.name === 'AbortError'
          ? 'Deployment timeout (>90s). Backend may be slow or unreachable.'
          : error.message || 'Deployment failed';
        console.error('❌ [deployContract] Deployment error:', error);
        toast.error(`❌ ${errorMsg}`);
        return { success: false, error: errorMsg };
      }
    },
    [wallet.isConnected, wallet.accountId, wallet.network, coreApiBase],
  );

  const deductCoins = useCallback(
    async (amount: number, reason: string = 'contract-generation') => {
      if (!wallet.isConnected || !wallet.accountId) {
        return { success: false, newBalance: 0, error: 'Wallet not connected' };
      }

      const token = typeof window !== 'undefined'
        ? (localStorage.getItem('access_token') || sessionStorage.getItem('access_token'))
        : null;
      if (!token) {
        return { success: false, newBalance: 0, error: 'Not authenticated — please log in' };
      }

      try {
        // 1. Check current allowance via backend (which queries testnet mirror node)
        console.log(`[deductCoins] Checking allowance for ${wallet.accountId}...`);
        const allowanceRes = await fetch(`${coreApiBase}/api/exchange/allowance-status/${wallet.accountId}`);
        if (allowanceRes.ok) {
          const allowanceData = await allowanceRes.json();
          console.log('[deductCoins] Allowance data:', allowanceData);

          const pcttDecimals = parseInt(
            process.env.NEXT_PUBLIC_PCTT_DECIMALS ||
            process.env.NEXT_PUBLIC_HEDERA_TEST_TOKEN_DECIMALS ||
            '2',
            10,
          );
          const rawAmountNeeded = Math.round(amount * Math.pow(10, pcttDecimals));
          console.log(`[deductCoins] Raw amount needed: ${rawAmountNeeded}, current allowance: ${allowanceData.allowance}`);

          if (allowanceData.allowance < rawAmountNeeded && allowanceData.tokenId && allowanceData.spenderId) {
            console.log('[deductCoins] Insufficient allowance, requesting approval...');
            const approved = await approveTokenAllowance(allowanceData.tokenId, allowanceData.spenderId, 100000);
            console.log('[deductCoins] Approval result:', approved);
            if (!approved) {
              return { success: false, newBalance: 0, error: 'Allowance denied by user' };
            }
            // Wait for mirror node to reflect the new allowance
            console.log('[deductCoins] Waiting 5s for mirror node propagation...');
            await new Promise(resolve => setTimeout(resolve, 5000));

            // Verify the allowance actually landed on-chain
            const verifyRes = await fetch(`${coreApiBase}/api/exchange/allowance-status/${wallet.accountId}`);
            if (verifyRes.ok) {
              const verifyData = await verifyRes.json();
              console.log('[deductCoins] Post-approval allowance verification:', verifyData);
              if (verifyData.allowance < rawAmountNeeded) {
                console.error('[deductCoins] Allowance still insufficient after approval! On-chain:', verifyData.allowance, 'Needed:', rawAmountNeeded);
                return { success: false, newBalance: 0, error: 'Allowance approval did not propagate. Please try again in a moment.' };
              }
            }
          }
        } else {
          console.warn('[deductCoins] Allowance check failed:', allowanceRes.status, allowanceRes.statusText);
        }

        // 2. Proceed with API deduction (executes on-chain allowance pull)
        console.log(`[deductCoins] Calling deduct-coins API: amount=${amount}, reason=${reason}`);
        const response = await fetch(`${coreApiBase}/api/users/deduct-coins`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ amount, reason }),
        });

        const data = await response.json();
        console.log('[deductCoins] Deduction response:', data);

        if (data.success) {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('pctt-balance-changed', { detail: data.pcttBalance }));
          }
          return { success: true, newBalance: data.pcttBalance };
        } else {
          return { success: false, newBalance: data.pcttBalance || 0, error: data.error };
        }
      } catch (error: any) {
        console.error('❌ [deductCoins] Error:', error);
        return { success: false, newBalance: 0, error: error.message || 'Failed to deduct coins' };
      }
    },
    [wallet.isConnected, wallet.accountId, coreApiBase, approveTokenAllowance],
  );

  const getAccountBalance = useCallback(async () => {
    if (!wallet.isConnected || !wallet.accountId) {
      return { hbarBalance: '0', pcttBalance: '0' };
    }

    try {
      const res = await fetch(`${coreApiBase}/api/exchange/balance/${wallet.accountId}`);
      if (res.ok) {
        const data = await res.json();
        return {
          hbarBalance: Number(data.hbarBalance || 0).toFixed(4),
          pcttBalance: String(data.pcttBalance ?? 0),
        };
      }
      return { hbarBalance: '0', pcttBalance: '0' };
    } catch (error: any) {
      console.error('Failed to fetch balance from exchange API:', error);
      return { hbarBalance: '0', pcttBalance: '0' };
    }
  }, [wallet.isConnected, wallet.accountId, coreApiBase]);

  // ─── Context Value ────────────────────────────────────

  const value: HederaWeb3ContextType = {
    wallet,
    connectWallet,
    disconnectWallet,
    associateToken,
    approveTokenAllowance,
    getCollectionTokenId,
    deployContract,
    deductCoins,
    getAccountBalance,
    getHashConnectProvider,
  };

  return (
    <HederaWeb3Context.Provider value={value}>
      {children}
    </HederaWeb3Context.Provider>
  );
}

export function useHederaWeb3() {
  const context = useContext(HederaWeb3Context);
  if (context === undefined) {
    throw new Error('useHederaWeb3 must be used within HederaWeb3Provider');
  }
  return context;
}
