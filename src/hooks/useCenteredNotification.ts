/**
 * Centered Notification Hook
 * Replaces toast notifications with centered modal popups
 */

import { useState, useCallback } from 'react';

export type NotificationType = 'success' | 'error' | 'info' | 'loading';

export interface Notification {
    id: string;
    type: NotificationType;
    title: string;
    message: string;
    duration?: number;
}

export function useCenteredNotification() {
    const [notifications, setNotifications] = useState<Notification[]>([]);

    const showNotification = useCallback((type: NotificationType, title: string, message: string, duration: number = 4000) => {
        const id = `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const notification: Notification = { id, type, title, message, duration };
        
        setNotifications(prev => [...prev, notification]);

        // Auto-dismiss after duration (except for loading which stays until manually dismissed)
        if (duration > 0 && type !== 'loading') {
            setTimeout(() => {
                dismissNotification(id);
            }, duration);
        }

        return id;
    }, []);

    const dismissNotification = useCallback((id: string) => {
        setNotifications(prev => prev.filter(n => n.id !== id));
    }, []);

    const updateNotification = useCallback((id: string, updates: Partial<Notification>) => {
        setNotifications(prev => prev.map(n => 
            n.id === id ? { ...n, ...updates } : n
        ));
    }, []);

    // Convenience methods
    const success = useCallback((title: string, message: string = '', duration?: number) => {
        return showNotification('success', title, message, duration);
    }, [showNotification]);

    const error = useCallback((title: string, message: string = '', duration?: number) => {
        return showNotification('error', title, message, duration || 5000);
    }, [showNotification]);

    const info = useCallback((title: string, message: string = '', duration?: number) => {
        return showNotification('info', title, message, duration);
    }, [showNotification]);

    const loading = useCallback((title: string, message: string = '') => {
        return showNotification('loading', title, message, 0); // 0 = no auto-dismiss
    }, [showNotification]);

    return {
        notifications,
        showNotification,
        dismissNotification,
        updateNotification,
        success,
        error,
        info,
        loading,
    };
}
