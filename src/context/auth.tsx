/**
 * Context d'authentification pour gérer l'état global de l'authentification
 * Utilise Zustand pour la gestion d'état simple et performante
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { AuthContextType, User, LoginCredentials, RegisterCredentials, UpdateProfileData } from '@/types/auth';


import { apiService } from '@/services/api';

interface AuthStore extends AuthContextType {
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  initializeAuth: () => Promise<void>;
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
      isLoading: false,
      isAuthenticated: false,
      error: null,
      _hasHydrated: false,

      // Hydration setter
      setHasHydrated: (state) => set({ _hasHydrated: state }),

      // Actions
      setUser: (user) => set({ user, isAuthenticated: user !== null }),
      setLoading: (isLoading) => set({ isLoading }),
      setError: (error) => set({ error }),
      clearError: () => set({ error: null }),

      /**
       * Initialiser l'authentification (vérifier si l'utilisateur est toujours connecté)
       */
      initializeAuth: async () => {
        set({ isLoading: true });
        try {
          if (apiService.isAuthenticated()) {
            const user = await apiService.getCurrentUser();
            set({ user, isAuthenticated: true, error: null });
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
          set({ user: response.user, isAuthenticated: true, error: null });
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
          set({ user: response.user, isAuthenticated: true, error: null });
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
          set({ user: null, isAuthenticated: false, isLoading: false, error: null });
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
    }),
    {
      name: 'auth-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        user: state.user,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
