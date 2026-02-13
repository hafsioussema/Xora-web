'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/context/auth';
import { useRouter, usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import styles from '@/app/dashboard/dashboard.module.css';

const PUBLIC_ROUTES = ['/', '/auth/login', '/auth/register'];

export default function AuthGuard({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const { isAuthenticated, _hasHydrated, initializeAuth } = useAuthStore();

    const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

    // Verify session with backend on app initialization
    useEffect(() => {
        if (_hasHydrated && isAuthenticated) {
            initializeAuth();
        }
    }, [_hasHydrated, isAuthenticated, initializeAuth]);

    // Redirect if not authenticated and on protected route
    useEffect(() => {
        if (_hasHydrated && !isAuthenticated && !isPublicRoute) {
            router.replace('/auth/login');
        }
    }, [_hasHydrated, isAuthenticated, isPublicRoute, router]);

    // Show loading during hydration if on a protected route
    if (!_hasHydrated && !isPublicRoute) {
        return (
            <div className={styles.loadingScreen}>
                <Loader2 className={styles.spinner} />
                <p className={styles.loadingText}>Loading...</p>
            </div>
        );
    }

    // If unauthenticated and on protected route, show redirect screen
    if (_hasHydrated && !isAuthenticated && !isPublicRoute) {
        return (
            <div className={styles.loadingScreen}>
                <Loader2 className={styles.spinner} />
                <p className={styles.loadingText}>Redirecting...</p>
            </div>
        );
    }

    return <>{children}</>;
}
