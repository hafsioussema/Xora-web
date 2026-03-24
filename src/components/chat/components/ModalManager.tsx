/**
 * ModalManager Component
 * 
 * Centralized modal management for chat interface.
 * Handles delete confirmations, rename dialogs, and other modals.
 * 
 * Responsibilities:
 * - Render different modal types based on state
 * - Handle modal confirmations and cancellations
 * - Provide consistent modal styling and animations
 * - Handle backdrop clicks and escape key
 */

import React, { useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    AlertTriangle, 
    Trash2, 
    Pencil, 
    X,
    Check,
    XCircle
} from 'lucide-react';
import styles from './ModalManager.module.css';

// Types
type ModalType = 
    | { type: 'delete_message'; messageId: string }
    | { type: 'delete_chat' }
    | { type: 'rename_chat'; currentTitle?: string }
    | null;

interface ModalManagerProps {
    modal: ModalType;
    onClose: () => void;
    onConfirm: (action: string, data?: any) => void;
}

interface ModalConfig {
    icon: React.ComponentType<any>;
    title: string;
    message: string;
    confirmLabel: string;
    confirmStyle: string;
    hasInput?: boolean;
}

// Modal content configurations
const MODAL_CONFIG: Record<string, ModalConfig> = {
    delete_message: {
        icon: Trash2,
        title: 'Delete Message',
        message: 'Are you sure you want to delete this message? This action cannot be undone.',
        confirmLabel: 'Delete',
        confirmStyle: 'danger',
    },
    delete_chat: {
        icon: AlertTriangle,
        title: 'Delete Chat',
        message: 'Are you sure you want to delete this entire chat? All messages will be permanently removed.',
        confirmLabel: 'Delete Chat',
        confirmStyle: 'danger',
    },
    rename_chat: {
        icon: Pencil,
        title: 'Rename Chat',
        message: '',
        confirmLabel: 'Save',
        confirmStyle: 'primary',
        hasInput: true,
    },
};

export const ModalManager: React.FC<ModalManagerProps> = ({
    modal,
    onClose,
    onConfirm,
}) => {
    const [inputValue, setInputValue] = React.useState('');

    // Handle escape key
    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };

        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [onClose]);

    // Reset input when modal changes
    useEffect(() => {
        if (modal?.type === 'rename_chat') {
            setInputValue(modal.currentTitle || '');
        }
    }, [modal]);

    // Handle backdrop click
    const handleBackdropClick = useCallback((e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            onClose();
        }
    }, [onClose]);

    // Handle confirm
    const handleConfirm = useCallback(() => {
        if (!modal) return;
        
        if (modal.type === 'rename_chat') {
            onConfirm('rename', { title: inputValue });
        } else if (modal.type === 'delete_message') {
            onConfirm(modal.type, { messageId: modal.messageId });
        } else {
            onConfirm(modal.type, {});
        }
        onClose();
    }, [modal, inputValue, onConfirm, onClose]);

    // Get modal config
    const getModalConfig = () => {
        if (!modal) return null;
        return MODAL_CONFIG[modal.type as keyof typeof MODAL_CONFIG];
    };

    const config = getModalConfig();
    const Icon = config?.icon || AlertTriangle;

    return (
        <AnimatePresence>
            {modal && config && (
                <motion.div
                    className={styles.backdrop}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    onClick={handleBackdropClick}
                >
                    <motion.div
                        className={styles.modal}
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ duration: 0.15 }}
                    >
                        {/* Header */}
                        <div className={styles.header}>
                            <div className={`${styles.icon} ${styles[config.confirmStyle]}`}>
                                <Icon size={20} />
                            </div>
                            <h3 className={styles.title}>{config.title}</h3>
                            <button onClick={onClose} className={styles.closeButton}>
                                <X size={18} />
                            </button>
                        </div>

                        {/* Content */}
                        <div className={styles.content}>
                            {config.hasInput ? (
                                <input
                                    type="text"
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    className={styles.input}
                                    placeholder="Enter new title..."
                                    autoFocus
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            handleConfirm();
                                        }
                                    }}
                                />
                            ) : (
                                <p className={styles.message}>{config.message}</p>
                            )}
                        </div>

                        {/* Footer */}
                        <div className={styles.footer}>
                            <button onClick={onClose} className={styles.cancelButton}>
                                <XCircle size={16} />
                                Cancel
                            </button>
                            <button 
                                onClick={handleConfirm} 
                                className={`${styles.confirmButton} ${styles[config.confirmStyle]}`}
                            >
                                <Check size={16} />
                                {config.confirmLabel}
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default ModalManager;
