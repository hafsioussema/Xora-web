/**
 * Types pour l'authentification Web3 (SIWE / EIP-4361)
 */

export interface Web3NonceResponse {
  nonce: string;
  walletAddress: string;
}

export interface Web3VerifyRequest {
  message: string;
  signature: string;
  publicKey?: string; // Clé publique secp256k1 pour HashPack via WalletConnect (optionnelle)
}

export interface Web3LoginResponse {
  access_token: string;
  refresh_token: string;
  user: {
    id: string;
    walletAddress: string;
    email?: string;
  };
}

export interface SiweMessageParams {
  address: string;
  nonce: string;
  domain?: string;
  chainId?: number;
  statement?: string;
  uri?: string;
  expirationTime?: string;
  notBefore?: string;
  version?: string;
}
