'use client';

import { CheckCircle, XCircle, Info, Loader2, X } from 'lucide-react';
import { Notification, NotificationType } from '@/src/hooks/useCenteredNotification';
import styles from './CenteredNotification.module.css';

interface CenteredNotificationProps {
    notifications: Notification[];
    onDismiss: (id: string) => void;
}

const iconMap: Record<NotificationType, React.ReactNode> = {
    success: <CheckCircle size={28} />,
    error: <XCircle size={28} />,
    info: <Info size={28} />,
    loading: <Loader2 size={28} className={styles.spinner} />,
};

export default function CenteredNotification({ notifications, onDismiss }: CenteredNotificationProps) {
    if (notifications.length === 0) return null;

    // Only show the most recent notification
    const notification = notifications[notifications.length - 1];
    const { id, type, title, message } = notification;

    return (
        <div className={styles.overlay} onClick={() => type !== 'loading' && onDismiss(id)}>
            <div className={`${styles.notification} ${styles[type]}`} onClick={e => e.stopPropagation()}>
                <div className={styles.icon}>
                    {iconMap[type]}
                </div>
                
                <h3 className={styles.title}>{title}</h3>
                
                {message && <p className={styles.message}>{message}</p>}
                
                <div className={styles.actions}>
                    {type === 'loading' ? (
                        <button 
                            className={`${styles.btn} ${styles.btnSecondary}`}
                            onClick={() => onDismiss(id)}
                        >
                            Cancel
                        </button>
                    ) : (
                        <button 
                            className={`${styles.btn} ${styles.btnPrimary}`}
                            onClick={() => onDismiss(id)}
                        >
                            OK
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
