/**
 * Types d'authentification utilisés dans l'application
 */

export interface NotificationSettings {
  in_app?: {
    enabled?: boolean;
    granularity?: 'all' | 'important' | 'critical';
  };
  email?: {
    enabled?: boolean;
    digestFrequency?: 'realtime' | 'hourly' | 'daily' | 'weekly';
  };
  sms?: {
    enabled?: boolean;
  };
  push?: {
    enabled?: boolean;
    granularity?: 'all' | 'important' | 'critical';
  };
  telegram?: {
    enabled?: boolean;
    handle?: string;
  };
  webhook?: {
    enabled?: boolean;
    url?: string;
    secret?: string;
  };
}

export interface User {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  role?: 'user' | 'admin' | 'developer';
  bio?: string;
  walletAddress?: string | null;
  hederaAccountId?: string | null;
  hederaNetwork?: 'mainnet' | 'testnet' | 'previewnet' | null;
  credits?: number;


  traderLevel?: 'beginner' | 'intermediate' | 'expert';
  preferredMarkets?: string[];
  riskTolerance?: 'conservative' | 'medium' | 'aggressive';
  currency?: 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD' | 'CHF';
  timezone?: string;
  locale?: string;
  notificationChannels?: Array<'in_app' | 'email' | 'sms' | 'push' | 'telegram' | 'webhook'>;
  notificationSettings?: NotificationSettings;
  onboardingComplete?: boolean;
  sessionCount?: number;
  sandboxTradeCount?: number;
  walletAnalysis?: {
    inferredLevel?: 'beginner' | 'intermediate' | 'expert';
    inferredRiskTolerance?: 'conservative' | 'medium' | 'aggressive';
    inferredPreferredMarkets?: string[];
    confidence?: number;
    analyzedAt?: string;
  };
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
}

export interface UpdateProfileData {
  email?: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  bio?: string;
  profilePicture?: string;
  traderLevel?: 'beginner' | 'intermediate' | 'expert';
  preferredMarkets?: string[];
  riskTolerance?: 'conservative' | 'medium' | 'aggressive';
  currency?: 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD' | 'CHF';
  timezone?: string;
  locale?: string;
  notificationChannels?: Array<'in_app' | 'email' | 'sms' | 'push' | 'telegram' | 'webhook'>;
  notificationSettings?: NotificationSettings;
  onboardingComplete?: boolean;
}

export interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (credentials: RegisterCredentials) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: UpdateProfileData) => Promise<void>;
  clearError: () => void;
}
