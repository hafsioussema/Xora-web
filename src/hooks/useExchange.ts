'use client';

import { useState, useCallback } from 'react';
import { useAuthStore } from '@/context/auth';
import { useHederaWeb3 } from '@/context/hedera-web3';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001') + '/api';

interface ExchangeQuote {
  direction: 'buy' | 'sell';
  inputAmount: number;
  inputCurrency: string;
  outputAmount: number;
  outputCurrency: string;
  rate: number;
  fee: number;
  expiresAt: string;
}

interface ExchangeResult {
  success: boolean;
  orderId?: string;
  direction?: string;
  inputAmount?: number;
  outputAmount?: number;
  outboundTxId?: string;
  error?: string;
}

interface ExchangeRate {
  rate: number;
  tokenId: string;
  decimals: number;
  symbol: string;
}

interface OnChainBalance {
  pcttBalance: number;
  hbarBalance: number;
  tokenId: string;
  isAssociated: boolean;
}

interface ExchangeOrder {
  orderId: string;
  direction: 'buy' | 'sell';
  amountHbar: number;
  amountPctt: number;
  status: string;
  outboundTxId: string | null;
  createdAt: string;
}

export function useExchange() {
  const { token } = useAuthStore();
  const { wallet, associateToken, getHashConnectProvider, approveTokenAllowance } = useHederaWeb3();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<ExchangeQuote | null>(null);
  const [lastResult, setLastResult] = useState<ExchangeResult | null>(null);

  const getAuthHeaders = useCallback(() => {
    const accessToken = typeof window !== 'undefined'
      ? (localStorage.getItem('access_token') || sessionStorage.getItem('access_token'))
      : null;
    return {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    };
  }, []);

  // ─── Get exchange rate ─────────────────────────────────

  const getRate = useCallback(async (): Promise<ExchangeRate | null> => {
    try {
      const res = await fetch(`${API_URL}/exchange/rate`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }, []);

  // ─── Get quote ─────────────────────────────────────────

  const getQuote = useCallback(async (direction: 'buy' | 'sell', amount: number): Promise<ExchangeQuote | null> => {
    setError(null);
    try {
      const res = await fetch(`${API_URL}/exchange/quote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ direction, amount }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message || 'Failed to get quote');
        return null;
      }
      const q = await res.json();
      setQuote(q);
      return q;
    } catch (err: any) {
      setError(err.message || 'Failed to get quote');
      return null;
    }
  }, []);

  // ─── Get on-chain balance ──────────────────────────────

  const getOnChainBalance = useCallback(async (accountId?: string): Promise<OnChainBalance | null> => {
    const acct = accountId || wallet.accountId;
    if (!acct) return null;
    try {
      const res = await fetch(`${API_URL}/exchange/balance/${acct}`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }, [wallet.accountId]);

  // ─── Check token association ───────────────────────────

  const checkTokenAssociation = useCallback(async (accountId?: string): Promise<boolean> => {
    const acct = accountId || wallet.accountId;
    if (!acct) return false;
    try {
      const res = await fetch(`${API_URL}/exchange/token-status/${acct}`);
      if (!res.ok) return false;
      const data = await res.json();
      return data.isAssociated;
    } catch {
      return false;
    }
  }, [wallet.accountId]);

  // ─── Check token allowance ─────────────────────────────

  const checkTokenAllowance = useCallback(async (accountId?: string): Promise<number> => {
    const acct = accountId || wallet.accountId;
    if (!acct) return 0;
    try {
      const res = await fetch(`${API_URL}/exchange/allowance-status/${acct}`);
      if (!res.ok) return 0;
      const data = await res.json();
      return data.allowance || 0;
    } catch {
      return 0;
    }
  }, [wallet.accountId]);

  const requestAllowance = useCallback(async (amount: number = 1000): Promise<boolean> => {
    if (!wallet.accountId) {
      setError('Wallet not connected');
      return false;
    }
    try {
      const res = await fetch(`${API_URL}/exchange/allowance-status/${wallet.accountId}`);
      if (!res.ok) return false;
      const data = await res.json();
      if (!data.tokenId || !data.spenderId) return false;

      return await approveTokenAllowance(data.tokenId, data.spenderId, amount);
    } catch {
      return false;
    }
  }, [wallet.accountId, approveTokenAllowance]);

  // ─── Ensure token is associated ────────────────────────

  const ensureTokenAssociated = useCallback(async (): Promise<boolean> => {
    if (!wallet.accountId) {
      setError('Wallet not connected');
      return false;
    }

    const isAssociated = await checkTokenAssociation();
    if (isAssociated) return true;

    const rate = await getRate();
    if (!rate) {
      setError('Could not get token info');
      return false;
    }

    return await associateToken(rate.tokenId);
  }, [wallet.accountId, checkTokenAssociation, getRate, associateToken]);

  // ─── Buy: HBAR → PCTT ─────────────────────────────────

  const executeBuy = useCallback(async (amountHbar: number): Promise<ExchangeResult> => {
    setIsLoading(true);
    setError(null);
    setLastResult(null);

    try {
      if (!wallet.isConnected || !wallet.accountId) {
        throw new Error('HashPack wallet not connected');
      }

      // Step 1: Ensure token is associated
      const associated = await ensureTokenAssociated();
      if (!associated) {
        throw new Error('You must associate the PCTT token before buying');
      }

      // Step 2: Get treasury info
      const treasuryRes = await fetch(`${API_URL}/deployment/treasury`);
      const treasuryData = await treasuryRes.json();
      const treasuryAccountId = treasuryData.treasuryAccountId;
      if (!treasuryAccountId) {
        throw new Error('Treasury account not ready');
      }

      // Step 3: Get HashConnect provider from context
      const provider = getHashConnectProvider();
      if (!provider) {
        throw new Error('HashConnect not initialized. Please reconnect your wallet.');
      }

      // Step 4: Send HBAR to treasury via HashConnect (same pattern as purchaseTokens)
      const { AccountId, TransferTransaction, Hbar, TransactionId } = await import('@hashgraph/sdk');

      const senderAccountId = AccountId.fromString(wallet.accountId);
      const receiverAccountId = AccountId.fromString(treasuryAccountId);

      // We explicitly set a transaction ID and a node account ID and freeze the transaction.
      // This prevents the Hashgraph SDK from throwing "list is locked" when HashConnect attempts to freeze it again.
      const txId = TransactionId.generate(senderAccountId);

      const transaction = new TransferTransaction()
        .setTransactionId(txId)
        .setNodeAccountIds([AccountId.fromString('0.0.3')]) // Safe fallback for testnet
        .addHbarTransfer(senderAccountId, new Hbar(-amountHbar))
        .addHbarTransfer(receiverAccountId, new Hbar(amountHbar))
        .freeze();

      const response = await provider.sendTransaction(senderAccountId, transaction);

      const txSuccess =
        response?.receipt?.status?.toString() === 'SUCCESS' ||
        response?.success ||
        (response && !response.error);

      if (!txSuccess) {
        throw new Error(response?.error || 'HBAR transaction rejected in HashPack');
      }

      // HashConnect might not return a clean transactionId property based on version, so fallback to the generated one
      const hbarTxId = response?.transactionId?.toString() || txId.toString();
      if (!hbarTxId) {
        throw new Error('No transaction ID available');
      }

      // Step 5: Confirm buy with backend (verifies on-chain + sends PCTT)
      const confirmRes = await fetch(`${API_URL}/exchange/confirm-buy`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hbarTxId,
          amountHbar,
          userAccountId: wallet.accountId,
        }),
      });

      const confirmData = await confirmRes.json();

      if (!confirmRes.ok || !confirmData.success) {
        throw new Error(confirmData.message || confirmData.error || 'Buy confirmation failed');
      }

      const result: ExchangeResult = {
        success: true,
        orderId: confirmData.orderId,
        direction: 'buy',
        inputAmount: amountHbar,
        outputAmount: confirmData.outputAmount,
        outboundTxId: confirmData.outboundTxId,
      };

      setLastResult(result);

      // Notify balance listeners
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('pctt-balance-changed'));
      }

      return result;
    } catch (err: any) {
      const errMsg = err.message || 'Buy failed';
      setError(errMsg);
      const result = { success: false, error: errMsg };
      setLastResult(result);
      return result;
    } finally {
      setIsLoading(false);
    }
  }, [wallet.isConnected, wallet.accountId, ensureTokenAssociated, getHashConnectProvider, getAuthHeaders]);

  // ─── Sell: PCTT → HBAR ────────────────────────────────

  const executeSell = useCallback(async (amountPctt: number): Promise<ExchangeResult> => {
    setIsLoading(true);
    setError(null);
    setLastResult(null);

    try {
      if (!wallet.isConnected || !wallet.accountId) {
        throw new Error('HashPack wallet not connected');
      }

      // Step 1: Initiate sell order with backend
      const initiateRes = await fetch(`${API_URL}/exchange/initiate-sell`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          amountPctt,
          userAccountId: wallet.accountId,
        }),
      });

      const initiateData = await initiateRes.json();
      if (!initiateRes.ok || initiateData.error) {
        throw new Error(initiateData.message || initiateData.error || 'Failed to create sell order');
      }

      const { orderId, treasuryAccountId, pcttTokenId } = initiateData;

      // Step 2: Get HashConnect provider
      const provider = getHashConnectProvider();
      if (!provider) {
        throw new Error('HashConnect not initialized. Please reconnect your wallet.');
      }

      // Step 3: Send PCTT to treasury via HashConnect
      const { AccountId, TransferTransaction, TokenId, TransactionId } = await import('@hashgraph/sdk');

      const senderAccountId = AccountId.fromString(wallet.accountId);
      
      // We explicitly set a transaction ID and a node account ID and freeze the transaction.
      // This prevents the Hashgraph SDK from throwing "list is locked" when HashConnect attempts to freeze it again.
      const txId = TransactionId.generate(senderAccountId);

      // We need to request tinytick transfer from the wallet
      const rawPcttAmount = Math.round(amountPctt * Math.pow(10, 2)); // PCTT has 2 decimals

      const transaction = new TransferTransaction()
        .setTransactionId(txId)
        .setNodeAccountIds([AccountId.fromString('0.0.3')]) // Safe fallback for testnet
        .addTokenTransfer(
          TokenId.fromString(pcttTokenId),
          senderAccountId,
          -rawPcttAmount,
        )
        .addTokenTransfer(
          TokenId.fromString(pcttTokenId),
          AccountId.fromString(treasuryAccountId),
          rawPcttAmount,
        )
        .freeze();

      const response = await provider.sendTransaction(senderAccountId, transaction);

      const txSuccess =
        response?.receipt?.status?.toString() === 'SUCCESS' ||
        response?.success ||
        (response && !response.error);

      if (!txSuccess) {
        throw new Error(response?.error || 'PCTT transaction rejected in HashPack');
      }

      // HashConnect might not return a clean transactionId property based on version, so fallback to the generated one
      const pcttTxId = response?.transactionId?.toString() || txId.toString();
      if (!pcttTxId) {
        throw new Error('No transaction ID available');
      }

      // Step 4: Confirm sell with backend (verifies on-chain + sends HBAR)
      const confirmRes = await fetch(`${API_URL}/exchange/confirm-sell`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ orderId, pcttTxId }),
      });

      const confirmData = await confirmRes.json();

      if (!confirmRes.ok || !confirmData.success) {
        throw new Error(confirmData.message || confirmData.error || 'Sell confirmation failed');
      }

      const result: ExchangeResult = {
        success: true,
        orderId: confirmData.orderId,
        direction: 'sell',
        inputAmount: amountPctt,
        outputAmount: confirmData.outputAmount,
        outboundTxId: confirmData.outboundTxId,
      };

      setLastResult(result);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('pctt-balance-changed'));
      }

      return result;
    } catch (err: any) {
      const errMsg = err.message || 'Sell failed';
      setError(errMsg);
      const result = { success: false, error: errMsg };
      setLastResult(result);
      return result;
    } finally {
      setIsLoading(false);
    }
  }, [wallet.isConnected, wallet.accountId, getHashConnectProvider, getAuthHeaders]);

  // ─── Order history ─────────────────────────────────────

  const getHistory = useCallback(async (): Promise<ExchangeOrder[]> => {
    try {
      const res = await fetch(`${API_URL}/exchange/history`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) return [];
      const data = await res.json();
      return data.orders || [];
    } catch {
      return [];
    }
  }, [getAuthHeaders]);

  return {
    isLoading,
    error,
    quote,
    lastResult,

    getRate,
    getQuote,
    getOnChainBalance,
    checkTokenAssociation,
    checkTokenAllowance,
    requestAllowance,
    ensureTokenAssociated,
    executeBuy,
    executeSell,
    getHistory,

    clearError: () => setError(null),
    clearQuote: () => setQuote(null),
    clearResult: () => setLastResult(null),
  };
}
