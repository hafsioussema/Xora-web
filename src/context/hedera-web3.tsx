'use client';

import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import { toast } from 'sonner';
import { LedgerId, TransferTransaction, Hbar, AccountId } from '@hashgraph/sdk';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';

// Dynamic import for HashConnect (not compatible with Turbopack SSR)
let HashConnectClass: any = null;

if (typeof window !== 'undefined') {
  try {
    // This import only happens in browser
    require('hashconnect').then?.((module: any) => {
      HashConnectClass = module.HashConnect;
    });
  } catch (e) {
    console.warn('HashConnect not available');
  }
}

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

let hashConnect: any = null;
let hashConnectInitPromise: Promise<any> | null = null;

const WALLET_STORAGE_KEY = 'hc_connected_wallet';

export function HederaWeb3Provider({ children }: { children: ReactNode }) {
  const coreApiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/$/, '');
  const [wallet, setWallet] = useState<HederaWalletState>({
    accountId: null,
    isConnected: false,
    isConnecting: false,
    network: 'testnet',
    error: null,
  });

  // Auto-reconnect from localStorage on mount
  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem(WALLET_STORAGE_KEY) : null;
    if (saved) {
      try {
        const { accountId, network } = JSON.parse(saved);
        console.log(`🔄 [HederaWeb3] Restoring session: ${accountId} on ${network}`);
        setWallet(prev => ({
          ...prev,
          accountId,
          isConnected: true,
          network: network || 'testnet',
        }));
        // Re-initialize HashConnect in the background to restore the WalletConnect session
        initializeHashConnect().catch(() => {
          console.warn('🔄 [HederaWeb3] Background re-init failed, clearing saved session');
          localStorage.removeItem(WALLET_STORAGE_KEY);
          setWallet(prev => ({ ...prev, accountId: null, isConnected: false }));
        });
      } catch {
        localStorage.removeItem(WALLET_STORAGE_KEY);
      }
    }

    return () => {
      hashConnectInitPromise = null;
    };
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

          const projectId = process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID || process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '748c69be564404cb925205b7ec8ad85c';

          // Determine correct LedgerId based on current network
          const ledgerId = wallet.network === 'mainnet' 
            ? LedgerId.MAINNET 
            : wallet.network === 'previewnet' 
              ? LedgerId.PREVIEWNET 
              : LedgerId.TESTNET;

          // Create a SINGLE HashConnect instance
          const instance = new HashConnect(ledgerId, projectId, metadata, true);
          await instance.init();
          console.log('✅ [HashConnect] Initialized and ready');

          // Listen for pairing events (when wallet connects)
          instance.pairingEvent.on((pairingData: any) => {
            console.log('✅ [HashConnect] Pairing event:', pairingData);
            if (pairingData?.accountIds?.length > 0) {
              const accountId = pairingData.accountIds[0].toString();
              setWallet(prev => ({
                ...prev,
                accountId,
                isConnected: true,
                error: null,
                isConnecting: false,
              }));
              // Persist to localStorage
              localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify({
                accountId,
                network: wallet.network,
                timestamp: Date.now(),
              }));
              toast.success(`✅ Connected: ${accountId}`);
            }
          });

          instance.disconnectionEvent.on(() => {
            console.log('👋 [HashConnect] Disconnected');
            localStorage.removeItem(WALLET_STORAGE_KEY);
            setWallet(prev => ({
              ...prev,
              accountId: null,
              isConnected: false,
            }));
          });

          hashConnect = instance;
          return instance;
        })();
      }

      hashConnect = await hashConnectInitPromise;

      const connectedIds = hashConnect?.connectedAccountIds;
      if (connectedIds?.length > 0) {
        const accountId = connectedIds[0].toString();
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
  }, []);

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

      console.log('📱 [connectWallet] Checking for existing connections...');

      const connectedIds = provider?.connectedAccountIds;
      if (connectedIds?.length > 0) {
        // Already have a paired wallet
        const accountId = connectedIds[0].toString();
        setWallet(prev => ({
          ...prev,
          accountId,
          isConnected: true,
          network: network as 'mainnet' | 'testnet' | 'previewnet',
          error: null,
          isConnecting: false,
        }));
        toast.success(`✅ Connected: ${accountId}`);
      } else {
        // No paired wallet — open HashConnect pairing modal
        console.log('📱 [connectWallet] No existing connection — opening pairing modal...');
        try {
          await provider.openPairingModal();
          console.log('📱 [connectWallet] Pairing modal opened');
        } catch (modalErr: any) {
          console.warn('📱 [connectWallet] openPairingModal not available, falling back:', modalErr.message);
        }
        setWallet(prev => ({
          ...prev,
          network: network as 'mainnet' | 'testnet' | 'previewnet',
          isConnecting: false,
        }));
        toast.info('👝 Approve the connection in your HashPack wallet');
      }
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
      localStorage.removeItem(WALLET_STORAGE_KEY);
      setWallet({
        accountId: null,
        isConnected: false,
        isConnecting: false,
        network: 'testnet',
        error: null,
      });
      toast.success('Wallet disconnected');
    } catch (error: any) {
      console.error('Disconnect error:', error);
      toast.error('Failed to disconnect');
    }
  }, [initializeHashConnect]);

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

      // Import Hedera SDK classes dynamically
      const { AccountAllowanceApproveTransaction, AccountId, TokenId: HederaTokenId } = await import('@hashgraph/sdk');

      const approveTx = new AccountAllowanceApproveTransaction()
        .approveTokenAllowance(
          HederaTokenId.fromString(tokenId),
          AccountId.fromString(wallet.accountId), // owner
          AccountId.fromString(spenderId), // spender
          amount
        );

      const result = await provider.sendTransaction(
        AccountId.fromString(wallet.accountId),
        approveTx,
      );

      console.log('[HederaWeb3] Allowance result:', result);
      toast.success('✅ Allowance approved successfully!', { id: 'hedera-allowance' });
      return true;
    } catch (error: any) {
      const msg = error.message || 'Allowance approval failed';
      console.error('[HederaWeb3] Allowance error:', msg);
      toast.error(`Allowance failed: ${msg}`, { id: 'hedera-allowance' });
      return false;
    }
  }, [wallet.isConnected, wallet.accountId, initializeHashConnect]);

  const getCollectionTokenId = useCallback(async (): Promise<string | null> => {
    try {
      // Prefer generic test token env var, fallback to legacy NFT token env var.
      const envTokenId =
        process.env.NEXT_PUBLIC_HEDERA_TEST_TOKEN_ID ||
        process.env.NEXT_PUBLIC_HEDERA_NFT_TOKEN_ID;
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
        console.log(`📡 [deployContract] Sending request to ${coreApiBase}/api/deployment/deploy`);
        const response = await fetch(`${coreApiBase}/api/deployment/deploy`, {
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
        // --- 1. Check and Handle Allowance first ---
        const allowanceRes = await fetch(`${coreApiBase}/api/exchange/allowance-status/${wallet.accountId}`);
        if (allowanceRes.ok) {
          const allowanceData = await allowanceRes.json();
          if (allowanceData.allowance < amount && allowanceData.tokenId && allowanceData.spenderId) {
             toast.error(`You need to approve an allowance of PCTT before spending.`);
             const approved = await approveTokenAllowance(allowanceData.tokenId, allowanceData.spenderId, 1000);
             if (!approved) {
                return { success: false, newBalance: 0, error: 'Allowance denied by user' };
             }
             // Wait a few seconds for mirror node to index the allowance approval
             await new Promise(resolve => setTimeout(resolve, 3000));
          }
        }

        // --- 2. Proceed with API deduction (which executes On-Chain mechanical pull) ---
        const response = await fetch(`${coreApiBase}/api/users/deduct-coins`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ amount, reason }),
        });

        const data = await response.json();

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
    [wallet.isConnected, wallet.accountId],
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
          pcttBalance: String(data.pcttBalance || 0),
        };
      }
      return { hbarBalance: '0', pcttBalance: '0' };
    } catch (error: any) {
      console.error('Failed to fetch balance from exchange API:', error);
      return { hbarBalance: '0', pcttBalance: '0' };
    }
  }, [wallet.isConnected, wallet.accountId, coreApiBase]);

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
