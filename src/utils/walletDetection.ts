export type ChainType = 'ethereum' | 'hedera';

type WalletProviderStatus = {
  hasEthereum: boolean;
  hasHedera: boolean;
};

export function detectWalletProviders(): WalletProviderStatus {
  if (typeof window === 'undefined') {
    return { hasEthereum: false, hasHedera: false };
  }

  const hasEthereum = Boolean((window as any).ethereum);
  const hasHedera = Boolean(
    (window as any).hashpack ||
    (window as any).blade ||
    (window as any).hashconnect
  );

  return { hasEthereum, hasHedera };
}

export function getAvailableChains(): ChainType[] {
  const { hasEthereum, hasHedera } = detectWalletProviders();
  const chains: ChainType[] = [];

  if (hasEthereum) {
    chains.push('ethereum');
  }

  if (hasHedera) {
    chains.push('hedera');
  }

  return chains;
}

export function getHederaAccountId(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const hashpack = (window as any).hashpack;
  if (hashpack?.accountId) {
    return hashpack.accountId;
  }

  const blade = (window as any).blade;
  if (blade?.accountId) {
    return blade.accountId;
  }

  const hashconnect = (window as any).hashconnect;
  const pairing = hashconnect?.pairingData?.[0];
  const accountId = pairing?.accountIds?.[0];
  if (accountId) {
    return accountId;
  }

  return null;
}

export async function signHederaMessage(message: string): Promise<string> {
  if (typeof window === 'undefined') {
    throw new Error('Hedera wallet not available');
  }

  const hashpack = (window as any).hashpack;
  if (hashpack?.signMessage) {
    return hashpack.signMessage(message);
  }

  const blade = (window as any).blade;
  if (blade?.signMessage) {
    return blade.signMessage(message);
  }

  throw new Error('Hedera wallet signer not detected');
}
