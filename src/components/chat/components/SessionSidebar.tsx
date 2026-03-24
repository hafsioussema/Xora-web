/**
 * SessionSidebar Component
 * 
 * Displays the list of chat sessions with management functionality.
 * Handles session creation, selection, pinning, and deletion.
 * 
 * Responsibilities:
 * - Display list of chat sessions
 * - Handle session selection
 * - Create new sessions
 * - Pin/unpin sessions
 * - Delete sessions with confirmation
 */

import React, { useCallback, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Plus, 
    FolderOpen, 
    Star, 
    Trash2, 
    Search,
    MessageCircle,
    ChevronDown
} from 'lucide-react';
import styles from './SessionSidebar.module.css';

// Types
interface ChatSession {
    session_id: string;
    title: string;
    updated_at?: string;
    preview?: string;
    message_count?: number;
    pinned?: boolean;
}

interface SessionSidebarProps {
    sessions: ChatSession[];
    currentSessionId: string | null;
    onSelectSession: (sessionId: string) => void;
    onCreateSession: () => void;
    onDeleteSession: (sessionId: string) => void;
    onTogglePin: (sessionId: string) => void;
    searchQuery?: string;
    onSearchChange?: (query: string) => void;
}

export const SessionSidebar: React.FC<SessionSidebarProps> = ({
    sessions,
    currentSessionId,
    onSelectSession,
    onCreateSession,
    onDeleteSession,
    onTogglePin,
    searchQuery = '',
    onSearchChange,
}) => {
    const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
    const [isSearchFocused, setIsSearchFocused] = useState(false);

    // Filter and sort sessions
    const filteredSessions = useMemo(() => {
        let result = [...sessions];
        
        // Filter by search
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            result = result.filter(s => 
                s.title.toLowerCase().includes(query) ||
                s.preview?.toLowerCase().includes(query)
            );
        }
        
        // Sort: pinned first, then by updated_at
        result.sort((a, b) => {
            if (a.pinned && !b.pinned) return -1;
            if (!a.pinned && b.pinned) return 1;
            const dateA = new Date(a.updated_at || 0).getTime();
            const dateB = new Date(b.updated_at || 0).getTime();
            return dateB - dateA;
        });
        
        return result;
    }, [sessions, searchQuery]);

    const pinnedCount = useMemo(() => 
        sessions.filter(s => s.pinned).length,
        [sessions]
    );

    const handleDeleteClick = useCallback((e: React.MouseEvent, sessionId: string) => {
        e.stopPropagation();
        setDeleteConfirmId(sessionId);
    }, []);

    const confirmDelete = useCallback((sessionId: string) => {
        onDeleteSession(sessionId);
        setDeleteConfirmId(null);
    }, [onDeleteSession]);

    const handleTogglePin = useCallback((e: React.MouseEvent, sessionId: string) => {
        e.stopPropagation();
        onTogglePin(sessionId);
    }, [onTogglePin]);

    const formatDate = (dateStr?: string) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        
        if (days === 0) return 'Today';
        if (days === 1) return 'Yesterday';
        if (days < 7) return `${days} days ago`;
        return date.toLocaleDateString();
    };

    return (
        <div className={styles.sidebar}>
            {/* Header */}
            <div className={styles.header}>
                <h2 className={styles.title}>
                    <MessageCircle size={18} />
                    Chat History
                </h2>
                <button 
                    onClick={onCreateSession}
                    className={styles.newChatButton}
                    title="New Chat"
                >
                    <Plus size={18} />
                </button>
            </div>

            {/* Search */}
            {onSearchChange && (
                <div className={`${styles.searchContainer} ${isSearchFocused ? styles.focused : ''}`}>
                    <Search size={16} className={styles.searchIcon} />
                    <input
                        type="text"
                        placeholder="Search chats..."
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        onFocus={() => setIsSearchFocused(true)}
                        onBlur={() => setIsSearchFocused(false)}
                        className={styles.searchInput}
                    />
                    {searchQuery && (
                        <button 
                            onClick={() => onSearchChange('')}
                            className={styles.clearSearch}
                        >
                            ×
                        </button>
                    )}
                </div>
            )}

            {/* Session List */}
            <div className={styles.sessionList}>
                <AnimatePresence>
                    {filteredSessions.map((session) => (
                        <motion.div
                            key={session.session_id}
                            className={`${styles.sessionItem} ${
                                session.session_id === currentSessionId ? styles.active : ''
                            }`}
                            onClick={() => onSelectSession(session.session_id)}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ duration: 0.15 }}
                        >
                            {/* Icon */}
                            <div className={styles.sessionIcon}>
                                <FolderOpen size={16} />
                            </div>

                            {/* Content */}
                            <div className={styles.sessionContent}>
                                <div className={styles.sessionTitle}>
                                    {session.pinned && (
                                        <Star size={12} className={styles.pinIcon} />
                                    )}
                                    {session.title || 'New Chat'}
                                </div>
                                <div className={styles.sessionMeta}>
                                    {session.preview && (
                                        <span className={styles.preview}>
                                            {session.preview.slice(0, 40)}...
                                        </span>
                                    )}
                                    <span className={styles.date}>
                                        {formatDate(session.updated_at)}
                                    </span>
                                </div>
                            </div>

                            {/* Actions */}
                            <div className={styles.sessionActions}>
                                <button
                                    onClick={(e) => handleTogglePin(e, session.session_id)}
                                    className={`${styles.actionBtn} ${session.pinned ? styles.pinned : ''}`}
                                    title={session.pinned ? 'Unpin' : 'Pin'}
>
                                    <Star size={14} fill={session.pinned ? 'currentColor' : 'none'} />
                                </button>
                                
                                {deleteConfirmId === session.session_id ? (
                                    <div className={styles.deleteConfirm}>
                                        <button 
                                            onClick={() => confirmDelete(session.session_id)}
                                            className={styles.confirmDelete}
                                        >
                                            Delete?
                                        </button>
                                        <button 
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setDeleteConfirmId(null);
                                            }}
                                            className={styles.cancelDelete}
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        onClick={(e) => handleDeleteClick(e, session.session_id)}
                                        className={styles.actionBtn}
                                        title="Delete"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                )}
                            </div>
                        </motion.div>
                    ))}
                </AnimatePresence>

                {filteredSessions.length === 0 && (
                    <div className={styles.emptyState}>
                        {searchQuery ? (
                            <>
                                <Search size={24} />
                                <p>No chats found</p>
                            </>
                        ) : (
                            <>
                                <MessageCircle size={24} />
                                <p>No chats yet</p>
                                <button 
                                    onClick={onCreateSession}
                                    className={styles.emptyCreateBtn}
                                >
                                    Start a new chat
                                </button>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Stats */}
            {pinnedCount > 0 && (
                <div className={styles.stats}>
                    <Star size={12} />
                    {pinnedCount} pinned {pinnedCount === 1 ? 'chat' : 'chats'}
                </div>
            )}
        </div>
    );
};

export default SessionSidebar;
