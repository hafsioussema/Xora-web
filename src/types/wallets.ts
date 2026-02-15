/**
 * Wallet types for multi-chain support
 */

export type ChainType = 'ethereum' | 'hedera' | 'polygon' | 'bsc';

export interface WalletResponse {
  id: string;
  address: string;
  chainType: ChainType;
  isPrimary: boolean;
  isVerified: boolean;
  verifiedAt: string | null;
  label: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WalletsListResponse {
  wallets: WalletResponse[];
  primaryWallet: WalletResponse | null;
}

export interface WalletNonceResponse {
  nonce: string;
  address: string;
  chainType: ChainType;
}
