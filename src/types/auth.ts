/**
 * Types d'authentification utilisés dans l'application
 */

export interface User {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  role?: 'user' | 'admin' | 'developer';
  bio?: string;
  walletAddress?: string | null;
  credits?: number;
  googleTokens?: {
    accessToken: string;
    refreshToken: string;
    expiryDate: number;
    n8nCredentialId?: string;
  };
  n8nCredentials?: Record<string, string>;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  user: User;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  bio?: string;
  walletAddress?: string;
}

export interface UpdateProfileData {
  firstName?: string;
  lastName?: string;
  bio?: string;
  walletAddress?: string;
  profilePicture?: string;
}

export interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isWeb3Loading: boolean;
  isAuthenticated: boolean;
  error: string | null;
  walletConnected: boolean;
  walletConnecting: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (credentials: RegisterCredentials) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: UpdateProfileData) => Promise<void>;
  connectWallet: (walletAddress: string, signMessage: (message: string) => Promise<string>) => Promise<void>;
  disconnectWallet: () => Promise<void>;
  clearError: () => void;
}
