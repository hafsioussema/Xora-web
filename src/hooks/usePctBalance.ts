'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuthStore } from '@/context/auth';
import { useHederaWeb3 } from '@/context/hedera-web3';

const BALANCE_REFRESH_COOLDOWN_MS = 15000;

let lastGlobalRefreshAt = 0;
let lastKnownPctBalance: string | null = null;
let lastRefreshIdentity: string | null = null;
let identityRefreshSet: Set<string> = new Set();

export function usePctBalance() {
  const { token } = useAuthStore();
  const { wallet, getAccountBalance } = useHederaWeb3();
  const [pcttBalance, setPcttBalance] = useState<string | null>(lastKnownPctBalance);

  const refreshPctBalance = useCallback(async () => {
    try {
      const bal = await getAccountBalance();
      const parsed = Number(bal.pcttBalance ?? 0);
      const nextBalance = Number.isFinite(parsed) ? String(parsed) : '0';
      lastKnownPctBalance = nextBalance;
      setPcttBalance(nextBalance);
    } catch {
      lastKnownPctBalance = '0';
      setPcttBalance('0');
    }
  }, [getAccountBalance]);

  useEffect(() => {
    const refreshIdentity = `${token ?? 'anon'}|${wallet.accountId ?? 'none'}|${wallet.isConnected ? '1' : '0'}`;
    const identityChanged = lastRefreshIdentity !== refreshIdentity;
    const hasRefreshedIdentity = identityRefreshSet.has(refreshIdentity);
    const shouldForceRefresh = Date.now() - lastGlobalRefreshAt > BALANCE_REFRESH_COOLDOWN_MS;
    const initialRefresh = window.setTimeout(() => {
      if (identityChanged || shouldForceRefresh || !hasRefreshedIdentity) {
        lastRefreshIdentity = refreshIdentity;
        identityRefreshSet.add(refreshIdentity);
        if (identityRefreshSet.size > 40) {
          identityRefreshSet = new Set(Array.from(identityRefreshSet).slice(-20));
        }
        lastGlobalRefreshAt = Date.now();
        void refreshPctBalance();
      }
    }, 0);

    const handlePctUpdate = (e: Event) => {
      const event = e as CustomEvent<number | string | undefined>;
      if (event.detail !== undefined) {
        const parsed = Number(event.detail);
        const nextBalance = Number.isFinite(parsed) ? String(parsed) : '0';
        lastKnownPctBalance = nextBalance;
        setPcttBalance(nextBalance);
      } else {
        lastGlobalRefreshAt = Date.now();
        void refreshPctBalance();
      }
    };

    window.addEventListener('pctt-balance-changed', handlePctUpdate);
    return () => {
      window.clearTimeout(initialRefresh);
      window.removeEventListener('pctt-balance-changed', handlePctUpdate);
    };
  }, [wallet.isConnected, wallet.accountId, token, refreshPctBalance]);

  return {
    pcttBalance,
    refreshPctBalance,
  };
}
