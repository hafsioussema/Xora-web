/**
 * Context d'authentification pour gérer l'état global de l'authentification
 * Utilise Zustand pour la gestion d'état simple et performante
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { AuthContextType, User, LoginCredentials, RegisterCredentials, UpdateProfileData } from '@/types/auth';


import { apiService } from '@/services/api';

interface AuthStore extends AuthContextType {
  token: string | null;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setWalletConnected: (connected: boolean) => void;
  setWalletConnecting: (connecting: boolean) => void;
  initializeAuth: () => Promise<void>;
  loginWithWeb3: (walletAddress: string, signMessage: (message: string) => Promise<string>) => Promise<void>;
  _hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;
}

/**
 * Store d'authentification global
 */
export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      // État initial
      user: null,
      token: null,
      isLoading: false,
      isWeb3Loading: false,
      isAuthenticated: false,
      error: null,
      walletConnected: false,
      walletConnecting: false,
      _hasHydrated: false,

      // Hydration setter
      setHasHydrated: (state) => set({ _hasHydrated: state }),

      // Actions
      setUser: (user) => {
        set({ user, isAuthenticated: user !== null, walletConnected: user?.walletAddress ? true : false });
      },
      setLoading: (isLoading) => set({ isLoading }),
      setError: (error) => set({ error }),
      setWalletConnected: (connected) => set({ walletConnected: connected }),
      setWalletConnecting: (connecting) => set({ walletConnecting: connecting }),
      clearError: () => set({ error: null }),

      /**
       * Initialiser l'authentification (vérifier si l'utilisateur est toujours connecté)
       */
      initializeAuth: async () => {
        set({ isLoading: true });
        try {
          if (apiService.isAuthenticated()) {
            const user = await apiService.getCurrentUser();
            set({ user, isAuthenticated: true, walletConnected: !!user?.walletAddress, error: null });
          }
        } catch (error) {
          set({ user: null, isAuthenticated: false });
          apiService['clearTokens']?.();
        } finally {
          set({ isLoading: false });
        }
      },

      /**
       * Connexion
       */
      login: async (credentials: LoginCredentials) => {
        set({ isLoading: true, error: null });
        try {
          const response = await apiService.login(credentials);
          apiService.setTokens(response.access_token, response.refresh_token);
          set({ user: response.user, token: response.access_token, isAuthenticated: true, walletConnected: !!response.user?.walletAddress, error: null });
        } catch (error: any) {
          let errorMessage = 'Login failed';
          // Robust error extraction
          if (error?.response?.data?.message) {
            errorMessage = error.response.data.message;
            if (Array.isArray(errorMessage)) {
              errorMessage = errorMessage[0];
            }
          } else if (error?.message) {
            errorMessage = error.message;
          }
          set({ error: errorMessage, isAuthenticated: false });
          throw new Error(errorMessage);
        } finally {
          set({ isLoading: false });
        }
      },

      /**
       * Enregistrement
       */
      register: async (credentials: RegisterCredentials) => {
        set({ isLoading: true, error: null });
        try {
          const response = await apiService.register(credentials);
          apiService.setTokens(response.access_token, response.refresh_token);
          set({ user: response.user, token: response.access_token, isAuthenticated: true, walletConnected: !!response.user?.walletAddress, error: null });
        } catch (error: any) {
          let errorMessage = 'Registration failed';
          if (error?.response?.data?.message) {
            errorMessage = error.response.data.message;
            if (Array.isArray(errorMessage)) {
              errorMessage = errorMessage[0];
            }
          } else if (error?.message) {
            errorMessage = error.message;
          }
          set({ error: errorMessage, isAuthenticated: false });
          throw new Error(errorMessage);
        } finally {
          set({ isLoading: false });
        }
      },

      /**
       * Déconnexion
       */
      logout: async () => {
        set({ isLoading: true });
        try {
          await apiService.logout();
        } finally {
          set({ user: null, token: null, isAuthenticated: false, isLoading: false, error: null });
        }
      },

      /**
       * Mettre à jour le profil
       */
      updateProfile: async (data: UpdateProfileData) => {
        set({ isLoading: true, error: null });
        try {
          const updatedUser = await apiService.updateProfile(data);
          set({ user: updatedUser, error: null });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Erreur lors de la mise à jour';
          set({ error: errorMessage });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      /**
       * Connexion avec Web3 (SIWE)
       */
      loginWithWeb3: async (walletAddress: string, signMessage: (message: string) => Promise<string>) => {
        set({ isWeb3Loading: true, error: null });
        try {
          const response = await apiService.loginWithWeb3(walletAddress, signMessage);
          apiService.setTokens(response.access_token, response.refresh_token);
          set({ user: response.user, token: response.access_token, isAuthenticated: true, walletConnected: !!response.user?.walletAddress, error: null });
        } catch (error: any) {
          let errorMessage = 'Web3 login failed';
          if (error?.response?.data?.message) {
            errorMessage = error.response.data.message;
            if (Array.isArray(errorMessage)) {
              errorMessage = errorMessage[0];
            }
          } else if (error?.message) {
            errorMessage = error.message;
          }
          set({ error: errorMessage, isAuthenticated: false });
          throw new Error(errorMessage);
        } finally {
          set({ isWeb3Loading: false });
        }
      },

      /**
       * Connecter un wallet à un compte existant (authentifié)
       */
      connectWallet: async (walletAddress: string, signMessage: (message: string) => Promise<string>) => {
        set({ walletConnecting: true, error: null });
        try {
          await apiService.connectWallet(walletAddress, signMessage);
          const user = await apiService.getCurrentUser();
          set({ user, walletConnected: !!user?.walletAddress, error: null });
        } catch (error: any) {
          let errorMessage = 'Wallet connection failed';
          if (error?.response?.data?.message) {
            errorMessage = error.response.data.message;
            if (Array.isArray(errorMessage)) {
              errorMessage = errorMessage[0];
            }
          } else if (error?.message) {
            errorMessage = error.message;
          }
          set({ error: errorMessage, walletConnected: false });
          throw new Error(errorMessage);
        } finally {
          set({ walletConnecting: false });
        }
      },

      /**
       * Déconnecter le wallet du compte
       */
      disconnectWallet: async () => {
        set({ walletConnecting: true, error: null });
        try {
          await apiService.disconnectWallet();
          const user = await apiService.getCurrentUser();
          set({ user, walletConnected: false, error: null });
        } catch (error: any) {
          let errorMessage = 'Wallet disconnection failed';
          if (error?.response?.data?.message) {
            errorMessage = error.response.data.message;
            if (Array.isArray(errorMessage)) {
              errorMessage = errorMessage[0];
            }
          } else if (error?.message) {
            errorMessage = error.message;
          }
          set({ error: errorMessage });
          throw new Error(errorMessage);
        } finally {
          set({ walletConnecting: false });
        }
      },
    }),
    {
      name: 'auth-store',
      storage: createJSONStorage(() =>
        typeof window !== 'undefined'
          ? localStorage
          : {
            getItem: () => null,
            setItem: () => { },
            removeItem: () => { },
            clear: () => { }
          }
      ),
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        user: state.user,
        token: state.token,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

// Register unauthorized callback to clear store when API detects session expiry
apiService.setUnauthorizedCallback(() => {
  useAuthStore.getState().logout();
});
