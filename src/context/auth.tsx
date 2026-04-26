import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { AuthContextType, User, LoginCredentials, RegisterCredentials, UpdateProfileData } from '@/types/auth';
import { apiService } from '@/services/api';
import { AUTH_FORCE_LOGOUT_EVENT, AUTH_LOGOUT_HARD_EVENT } from '@/constants/events';

interface AuthStore extends AuthContextType {
  token: string | null;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  initializeAuth: () => Promise<void>;
  _hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isLoading: false,
      isAuthenticated: false,
      error: null,
      _hasHydrated: false,

      setHasHydrated: (state) => set({ _hasHydrated: state }),
      setUser: (user) => set({ user, isAuthenticated: user !== null }),
      setLoading: (isLoading) => set({ isLoading }),
      setError: (error) => set({ error }),
      clearError: () => set({ error: null }),

      initializeAuth: async () => {
        set({ isLoading: true });
        try {
          if (apiService.isAuthenticated()) {
            const user = await apiService.getCurrentUser();
            set({ user, isAuthenticated: true, error: null });
          }
        } catch {
          set({ user: null, isAuthenticated: false });
          apiService.clearTokens();
        } finally {
          set({ isLoading: false });
        }
      },

      login: async (credentials: LoginCredentials) => {
        set({ isLoading: true, error: null });
        try {
          const response = await apiService.login(credentials);
          apiService.setTokens(response.access_token, response.refresh_token);
          set({ user: response.user, token: response.access_token, isAuthenticated: true, error: null });
        } catch (error: any) {
          let msg = 'Login failed';
          if (error?.response?.data?.message) msg = Array.isArray(error.response.data.message) ? error.response.data.message[0] : error.response.data.message;
          else if (error?.message) msg = error.message;
          set({ error: msg, isAuthenticated: false });
          throw new Error(msg);
        } finally {
          set({ isLoading: false });
        }
      },

      register: async (credentials: RegisterCredentials) => {
        set({ isLoading: true, error: null });
        try {
          const response = await apiService.register(credentials);
          apiService.setTokens(response.access_token, response.refresh_token);
          set({ user: response.user, token: response.access_token, isAuthenticated: true, error: null });
        } catch (error: any) {
          let msg = 'Registration failed';
          if (error?.response?.data?.message) msg = Array.isArray(error.response.data.message) ? error.response.data.message[0] : error.response.data.message;
          else if (error?.message) msg = error.message;
          set({ error: msg, isAuthenticated: false });
          throw new Error(msg);
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        set({ isLoading: true });
        try {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event(AUTH_LOGOUT_HARD_EVENT));
          }
          await apiService.logout();
        } finally {
          set({ user: null, token: null, isAuthenticated: false, isLoading: false, error: null });
        }
      },

      updateProfile: async (data: UpdateProfileData) => {
        set({ isLoading: true, error: null });
        try {
          const updatedUser = await apiService.updateProfile(data);
          set({ user: updatedUser, error: null });
        } catch (error) {
          const msg = error instanceof Error ? error.message : 'Update failed';
          set({ error: msg });
          throw error;
        } finally {
          set({ isLoading: false });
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
      partialize: (state) => ({ isAuthenticated: state.isAuthenticated, user: state.user, token: state.token }),
      onRehydrateStorage: () => (state) => { state?.setHasHydrated(true); },
    }
  )
);

const forceLogoutToLogin = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_LOGOUT_HARD_EVENT));
  }

  apiService.clearTokens();
  useAuthStore.setState({
    user: null,
    token: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,
  });

  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/auth/login')) {
    window.location.replace('/auth/login');
  }
};

// Register unauthorized callback to force logout + redirect when session expires.
apiService.setUnauthorizedCallback(() => {
  forceLogoutToLogin();
});

if (typeof window !== 'undefined') {
  const w = window as Window & { __promptchainAuthForceLogoutListener?: boolean };
  if (!w.__promptchainAuthForceLogoutListener) {
    window.addEventListener(AUTH_FORCE_LOGOUT_EVENT, () => {
      forceLogoutToLogin();
    });
    w.__promptchainAuthForceLogoutListener = true;
  }
}
