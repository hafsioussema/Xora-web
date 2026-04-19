'use client';

import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import { toast } from 'sonner';
import { AUTH_LOGOUT_HARD_EVENT } from '@/constants/events';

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
  getCollectionTokenId: () => Promise<string | null>;
  deployContract: (abi: string, bytecode: string, constructorArgs?: any[]) => Promise<{
    success: boolean;
    contractAddress?: string;
    transactionHash?: string;
    error?: string;
  }>;
  purchaseTokens: (amountHbar: number) => Promise<{
    success: boolean;
    pctAmount?: number;
    pctBalance?: number;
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
    pctBalance: string;
  }>;
  getHashConnectProvider: () => any;
}

const HederaWeb3Context = createContext<HederaWeb3ContextType | undefined>(undefined);

let hashConnect: any = null;
let hashConnectInitPromise: Promise<any> | null = null;

const BALANCE_CACHE_TTL_MS = 30000;

let cachedBalance: {
  key: string;
  value: { hbarBalance: string; pctBalance: string };
  ts: number;
} | null = null;

let inflightBalanceRequest: {
  key: string;
  promise: Promise<{ hbarBalance: string; pctBalance: string }>;
} | null = null;

const readAuthToken = () => {
  if (typeof window === 'undefined') {
    return null;
  }
  return localStorage.getItem('access_token') || sessionStorage.getItem('access_token');
};

export function HederaWeb3Provider({ children }: { children: ReactNode }) {
  const [wallet, setWallet] = useState<HederaWalletState>({
    accountId: null,
    isConnected: false,
    isConnecting: false,
    network: 'testnet',
    error: null,
  });

  useEffect(() => {
    return () => {
      hashConnectInitPromise = null;
    };
  }, []);

  const resetWalletState = useCallback(() => {
    setWallet({
      accountId: null,
      isConnected: false,
      isConnecting: false,
      network: 'testnet',
      error: null,
    });
  }, []);

  const clearHashConnectRefs = useCallback(() => {
    hashConnect = null;
    hashConnectInitPromise = null;
  }, []);

  const invalidateBalanceCache = useCallback(() => {
    cachedBalance = null;
    inflightBalanceRequest = null;
  }, []);

  const initializeHashConnect = useCallback(async () => {
    if (typeof window === 'undefined') {
      return null;
    }

    try {
      if (hashConnect) {
        return hashConnect;
      }

      if (!hashConnectInitPromise) {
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

          const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '748c69be564404cb925205b7ec8ad85c';

          // Determine correct LedgerId based on current network
          const ledgerId = wallet.network === 'mainnet'
            ? LedgerId.MAINNET
            : wallet.network === 'previewnet'
              ? LedgerId.PREVIEWNET
              : LedgerId.TESTNET;

          // Initialize HashConnect with proper parameters
          hashConnect = new HashConnect(
            ledgerId, // ledgerId based on selected network
            projectId, // projectId for WalletConnect
            metadata, // dApp metadata
            true // debug
          );

          // Initialize HashConnect
          await hashConnect.init();
          console.log('✅ [HashConnect] Initialized and ready');

          // Listen for pairing events (when wallet connects)
          hashConnect.pairingEvent.on((pairingData: any) => {
            console.log('✅ [HashConnect] Pairing event:', pairingData);
            if (pairingData?.accountIds?.length > 0) {
              const accountId = pairingData.accountIds[0].toString();
              invalidateBalanceCache();
              setWallet(prev => ({
                ...prev,
                accountId,
                isConnected: true,
                error: null,
                isConnecting: false,
              }));
              toast.success(`✅ Connected: ${accountId}`);
            }
          });

          hashConnect.disconnectionEvent.on(() => {
            console.log('👋 [HashConnect] Disconnected');
            invalidateBalanceCache();
            setWallet(prev => ({
              ...prev,
              accountId: null,
              isConnected: false,
            }));
          });

          console.log('✅ [HashConnect] Event listeners attached');
          return hashConnect;
        })();
      }

      hashConnect = await hashConnectInitPromise;

      const connectedIds = hashConnect?.connectedAccountIds;
      if (connectedIds?.length > 0) {
        const accountId = connectedIds[0].toString();
        invalidateBalanceCache();
        setWallet(prev => ({
          ...prev,
          accountId,
          isConnected: true,
          error: null,
        }));
      }

      return hashConnect;
    } catch (error: any) {
      hashConnectInitPromise = null;
      console.error('❌ [HashConnect] Initialization failed:', error);
      setWallet(prev => ({
        ...prev,
        error: error.message,
      }));
      throw error;
    }
  

  // Restore wallet connection on mount (for page navigations)
  useEffect(() => {
    const restoreConnection = async () => {
      try {
        await initializeHashConnect();
      } catch (err) {
        console.log('[HederaWeb3] No existing connection to restore');
      }
    };
    restoreConnection();
  }, [initializeHashConnect]);

  // Note: We intentionally don't clear hashConnectInitPromise on unmount
  // so that the wallet connection persists across page navigations
  }, [invalidateBalanceCache, wallet.network]);

  const getHashConnectProvider = useCallback(() => {
    if (hashConnect) {
      console.log('✅ [getHashConnectProvider] HashConnect available');
      return hashConnect;
    }
    console.warn('❌ [getHashConnectProvider] HashConnect not initialized');
    return null;
  }, []);

  const connectWallet = useCallback(async (network: string = 'testnet') => {
    setWallet(prev => ({ ...prev, isConnecting: true, error: null }));

    try {
      const provider = await initializeHashConnect();
      if (!provider) {
        throw new Error('HashConnect not initialized. Please refresh the page.');
      }

      console.log('📱 [connectWallet] Opening pairing modal...');

      // This generates the WC pairing string, sends postMessage to
      // HashPack extension, and shows the QR modal as fallback.
      await provider.openPairingModal('dark', '#0d0f1a', '#00ff88', '#00ff88', '8px');

      console.log('📝 [connectWallet] Modal opened. Approve the connection in HashPack...');

      // Poll until the user approves in HashPack (up to 2 minutes)
      const accountId = await new Promise<string>((resolve, reject) => {
        let elapsed = 0;
        const interval = setInterval(() => {
          const connectedIds = provider?.connectedAccountIds;
          if (connectedIds && connectedIds.length > 0) {
            clearInterval(interval);
            resolve(connectedIds[0].toString());
          }
          elapsed += 500;
          if (elapsed > 120000) {
            clearInterval(interval);
            reject(new Error('Pairing timed out. Please try again.'));
          }
        }, 500);
      });

      setWallet(prev => ({
        ...prev,
        accountId,
        isConnected: true,
        network: network as 'mainnet' | 'testnet' | 'previewnet',
        error: null,
        isConnecting: false,
      }));
      toast.success(`✅ Connected: ${accountId}`);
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

  const forceDisconnectWalletSession = useCallback(async (showToast: boolean) => {
    try {
      const provider = hashConnect;
      if (provider) {
        await provider.disconnect();
      }
      clearHashConnectRefs();
      invalidateBalanceCache();
      resetWalletState();

      if (showToast) {
        toast.success('Wallet disconnected');
      }
    } catch (error: any) {
      console.error('Disconnect error:', error);
      clearHashConnectRefs();
      invalidateBalanceCache();
      resetWalletState();

      if (showToast) {
        toast.error('Failed to disconnect');
      }
    }
  }, [clearHashConnectRefs, invalidateBalanceCache, resetWalletState]);

  const disconnectWallet = useCallback(async () => {
    await forceDisconnectWalletSession(true);
  }, [forceDisconnectWalletSession]);

  useEffect(() => {
    const handleHardLogout = () => {
      void forceDisconnectWalletSession(false);

      if (typeof window !== 'undefined') {
        Object.keys(localStorage)
          .filter((key) => key.startsWith('wc@2:') || key.includes('walletconnect') || key.includes('hashconnect'))
          .forEach((key) => {
            localStorage.removeItem(key);
          });

        Object.keys(sessionStorage)
          .filter((key) => key.startsWith('wc@2:') || key.includes('walletconnect') || key.includes('hashconnect'))
          .forEach((key) => {
            sessionStorage.removeItem(key);
          });
      }
    };

    window.addEventListener(AUTH_LOGOUT_HARD_EVENT, handleHardLogout);
    return () => {
      window.removeEventListener(AUTH_LOGOUT_HARD_EVENT, handleHardLogout);
    };
  }, [forceDisconnectWalletSession]);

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

      // Import Hedera SDK classes dynamically
      const { TokenAssociateTransaction, AccountId, TokenId: HederaTokenId } = await import('@hashgraph/sdk');

      const associateTx = new TokenAssociateTransaction()
        .setAccountId(AccountId.fromString(wallet.accountId))
        .setTokenIds([HederaTokenId.fromString(tokenId)]);

      // Use HashConnect to send the transaction for the user to sign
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

      // If the token is already associated, that's fine — we can proceed
      if (msg.includes('TOKEN_ALREADY_ASSOCIATED') || msg.includes('already associated')) {
        console.log('[HederaWeb3] Token already associated — proceeding');
        toast.success('Token already associated ✓', { id: 'hedera-associate' });
        return true;
      }

      toast.error(`Association failed: ${msg}`, { id: 'hedera-associate' });
      return false;
    }
  }, [wallet.isConnected, wallet.accountId, initializeHashConnect]);

  const getCollectionTokenId = useCallback(async (): Promise<string | null> => {
    try {
      // Try to get it from env first
      const envTokenId = process.env.NEXT_PUBLIC_HEDERA_NFT_TOKEN_ID;
      if (envTokenId) return envTokenId;

      // Otherwise, fetch from backend (the mint endpoint creates the collection on first use)
      return null;
    } catch {
      return null;
    }
  }, []);

  const deployContract = useCallback(
    async (abi: string, bytecode: string, constructorArgs: any[] = []) => {
      if (!wallet.isConnected || !wallet.accountId) {
        toast.error('Wallet not connected');
        return {
          success: false,
          error: 'Wallet not connected',
        };
      }

      try {
        // Validate bytecode before sending
        const cleanBytecode = bytecode?.replace(/^0x/, '') || '';
        if (!cleanBytecode || cleanBytecode.length < 2) {
          toast.error('❌ Cannot deploy: bytecode is empty. Compile the contract first.');
          return { success: false, error: 'Bytecode is empty — compile the contract first.' };
        }

        console.log('🚀 [deployContract] Starting deployment with accountId:', wallet.accountId);
        console.log('📊 Contract details:', { abiLength: abi.length, bytecodeLength: bytecode.length, network: wallet.network });

        // Create AbortController with 90 second timeout (backend has 60s internal timeout)
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 90000);

        // For testnet, use service account on backend (no private key from user)
        console.log('📡 [deployContract] Sending request to http://localhost:3001/api/deployment/deploy');
        const response = await fetch('http://localhost:3001/api/deployment/deploy', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            abi,
            bytecode,
            constructorArgs,
            network: wallet.network === 'mainnet' ? 'hedera' : `hedera-${wallet.network}`,
            accountId: wallet.accountId,
            // Service account deployment - no user private key needed
          }),
          signal: controller.signal,
        });

        clearTimeout(timeout);
        console.log('✅ [deployContract] Response received, status:', response.status);

        if (!response.ok) {
          console.error('❌ [deployContract] Response not OK:', response.status);
          const errorData = await response.json().catch(() => ({ message: `HTTP ${response.status}` }));
          throw new Error(errorData.message || `Deployment failed with status ${response.status}`);
        }

        const result = await response.json();
        console.log('✅ [deployContract] Result:', result);

        if (result.success) {
          console.log('✅ [deployContract] Deployment success:', result.contractAddress);
          toast.success(`✅ Contract deployed: ${result.contractAddress}`);
        } else {
          console.error('❌ [deployContract] Deployment failed:', result.error);
          toast.error(`❌ ${result.error}`);
        }

        return result;
      } catch (error: any) {
        const errorMsg = error?.name === 'AbortError'
          ? 'Deployment timeout (>90s). Backend may be slow or unreachable.'
          : error.message || 'Deployment failed';
        console.error('❌ [deployContract] Deployment error:', error);
        toast.error(`❌ ${errorMsg}`);
        return {
          success: false,
          error: errorMsg,
        };
      }
    },
    [wallet.isConnected, wallet.accountId, wallet.network],
  );

  const purchaseTokens = useCallback(
    async (amountHbar: number) => {
      if (!wallet.isConnected || !wallet.accountId) {
        toast.error('Wallet not connected');
        return { success: false, error: 'Wallet not connected' };
      }

      try {
        const provider = await initializeHashConnect();
        if (!provider) {
          toast.error('HashConnect not initialized');
          return { success: false, error: 'HashConnect not initialized' };
        }

        const { AccountId, TransferTransaction, Hbar } = await import('@hashgraph/sdk');

        // 1. Fetch treasury account from backend
        const treasuryRes = await fetch('http://localhost:3001/api/deployment/treasury');
        const treasuryData = await treasuryRes.json();
        const treasuryAccountId = treasuryData.treasuryAccountId;

        if (!treasuryAccountId) {
          throw new Error('Treasury account not ready. Please try again in a few seconds.');
        }

        const senderAccountId = AccountId.fromString(wallet.accountId);
        const receiverAccountId = AccountId.fromString(treasuryAccountId);

        console.log(`💰 [purchaseTokens] Transfer: ${amountHbar} HBAR from ${wallet.accountId} → ${treasuryAccountId}`);

        // 2. Build a real TransferTransaction to treasury
        const transaction = new TransferTransaction()
          .addHbarTransfer(senderAccountId, new Hbar(-amountHbar))
          .addHbarTransfer(receiverAccountId, new Hbar(amountHbar));

        // 3. Send via HashConnect — user approves in HashPack
        const response = await provider.sendTransaction(senderAccountId, transaction);

        console.log('✅ [purchaseTokens] HashPack response:', response);

        // 4. Verify the transaction succeeded
        const txSuccess =
          response?.receipt?.status?.toString() === 'SUCCESS' ||
          response?.success ||
          (response && !response.error);

        if (!txSuccess) {
          throw new Error(response?.error || 'Transaction rejected in HashPack');
        }

        // 5. Confirm purchase with backend → credits PCT tokens (JWT-based, per-user)
        const token = readAuthToken();
        if (!token) {
          throw new Error('Not authenticated — please log in to credit your purchase');
        }

        const pctAmount = amountHbar * 100; // 1 HBAR = 100 PCT
        const confirmRes = await fetch('http://localhost:3001/api/users/credit-coins', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ amount: pctAmount }),
        });

        const confirmData = await confirmRes.json();

        if (confirmData.success) {
          invalidateBalanceCache();
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('pct-balance-changed', { detail: confirmData.pctBalance }));
          }
          toast.success(`✅ Purchased ${pctAmount.toLocaleString()} PCT tokens!`);
        }

        return {
          success: true,
          pctAmount: pctAmount,
          pctBalance: confirmData.pctBalance,
          transactionHash: response?.transactionId?.toString() || '',
        };
      } catch (error: any) {
        const errorMsg = error.message || 'Token purchase failed';
        console.error('❌ [purchaseTokens] Error:', error);
        toast.error(`❌ ${errorMsg}`);
        return { success: false, error: errorMsg };
      }
    },
    [wallet.isConnected, wallet.accountId, initializeHashConnect, invalidateBalanceCache],
  );

  const deductCoins = useCallback(
    async (amount: number, reason: string = 'contract-generation') => {
      if (!wallet.isConnected || !wallet.accountId) {
        return { success: false, newBalance: 0, error: 'Wallet not connected' };
      }

      const token = readAuthToken();
      if (!token) {
        return { success: false, newBalance: 0, error: 'Not authenticated — please log in' };
      }

      try {
        const response = await fetch('http://localhost:3001/api/users/deduct-coins', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ amount, reason }),
        });

        const data = await response.json();

        if (data.success) {
          invalidateBalanceCache();
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('pct-balance-changed', { detail: data.pctBalance }));
          }
          return { success: true, newBalance: data.pctBalance };
        } else {
          return { success: false, newBalance: data.pctBalance || 0, error: data.error };
        }
      } catch (error: any) {
        console.error('❌ [deductCoins] Error:', error);
        return { success: false, newBalance: 0, error: error.message || 'Failed to deduct coins' };
      }
    },
    [wallet.isConnected, wallet.accountId, invalidateBalanceCache],
  );

  const getAccountBalance = useCallback(async () => {
    const token = readAuthToken();
    const cacheKey = [
      wallet.isConnected ? 'connected' : 'disconnected',
      wallet.accountId || 'none',
      wallet.network,
      token || 'anon',
    ].join('|');

    const now = Date.now();
    if (cachedBalance && cachedBalance.key === cacheKey && now - cachedBalance.ts < BALANCE_CACHE_TTL_MS) {
      return cachedBalance.value;
    }

    if (inflightBalanceRequest && inflightBalanceRequest.key === cacheKey) {
      return inflightBalanceRequest.promise;
    }

    const requestPromise = (async () => {
      try {
        if (!wallet.isConnected || !wallet.accountId) {
          if (!token) {
            return { hbarBalance: '0', pctBalance: '0' };
          }

          const profileRes = await fetch('http://localhost:3001/api/users/me', {
            headers: { Authorization: `Bearer ${token}` },
          });

          if (!profileRes.ok) {
            return { hbarBalance: '0', pctBalance: '0' };
          }

          const profileData = await profileRes.json();
          const pctFromProfile = profileData?.pctBalance ?? profileData?.user?.pctBalance ?? 0;

          return { hbarBalance: '0', pctBalance: String(pctFromProfile) };
        }

        const baseUrl = wallet.network === 'mainnet'
          ? 'https://mainnet-public.mirrornode.hedera.com'
          : 'https://testnet.mirrornode.hedera.com';

        const fetchPromises: Promise<Response>[] = [
          fetch(`${baseUrl}/api/v1/accounts/${wallet.accountId}`),
        ];

        if (token) {
          fetchPromises.push(
            fetch('http://localhost:3001/api/users/me', {
              headers: { Authorization: `Bearer ${token}` },
            })
          );
        } else {
          fetchPromises.push(
            fetch(`http://localhost:3001/api/deployment/pct-balance/${wallet.accountId}`)
          );
        }

        const [mirrorRes, pctRes] = await Promise.all(fetchPromises);

        let hbarBalance = '0';
        if (mirrorRes.ok) {
          const mirrorData = await mirrorRes.json();
          hbarBalance = (Number(mirrorData.balance?.balance || 0) / 1e8).toFixed(4);
        }

        let pctBalance = '0';
        if (pctRes.ok) {
          const pctData = await pctRes.json();
          pctBalance = String(pctData?.pctBalance ?? pctData?.user?.pctBalance ?? 0);
        }

        return { hbarBalance, pctBalance };
      } catch (error: any) {
        console.error('Failed to fetch balance:', error);
        return { hbarBalance: '0', pctBalance: '0' };
      }
    })();

    inflightBalanceRequest = { key: cacheKey, promise: requestPromise };

    const value = await requestPromise;
    cachedBalance = { key: cacheKey, value, ts: Date.now() };

    if (inflightBalanceRequest?.key === cacheKey) {
      inflightBalanceRequest = null;
    }

    return value;
  }, [wallet.isConnected, wallet.accountId, wallet.network]);

  const value: HederaWeb3ContextType = {
    wallet,
    connectWallet,
    disconnectWallet,
    associateToken,
    getCollectionTokenId,
    deployContract,
    purchaseTokens,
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
