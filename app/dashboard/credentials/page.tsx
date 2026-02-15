'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/context/auth';
import { workflowsApi } from '@/lib/api/workflows';
import { Loader2, Key, ShieldCheck } from 'lucide-react';
import styles from './credentials.module.css';
import { toast } from 'sonner';
import CredentialCard from '@/components/dashboard/CredentialCard';
import ConfirmModal from '@/components/ui/ConfirmModal';

export default function CredentialsPage() {
    const { token } = useAuthStore();
    const [credentials, setCredentials] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; credId: string | null }>({
        isOpen: false,
        credId: null
    });

    const fetchCredentials = async () => {
        if (!token) return;
        try {
            setLoading(true);
            const data = await workflowsApi.getCredentials(token);
            setCredentials(data);
        } catch (error) {
            toast.error('Failed to load credentials');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCredentials();
    }, [token]);

    const handleDeleteClick = (id: string) => {
        setDeleteModal({ isOpen: true, credId: id });
    };

    const handleConfirmDelete = async () => {
        const id = deleteModal.credId;
        if (!id || !token) return;

        setDeleteModal({ isOpen: false, credId: null });
        try {
            await workflowsApi.deleteCredential(id, token);
            toast.success('Credential deleted successfully');
            fetchCredentials();
        } catch (error) {
            toast.error('Failed to delete credential');
        }
    };

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <div>
                    <h1>Authentication Vault</h1>
                    <p className={styles.subtitle}>Manage your connected services and API keys securely.</p>
                </div>
                <div className={styles.statBadge}>
                    <ShieldCheck size={16} color="#4ade80" />
                    <span style={{ marginLeft: '8px', color: '#4ade80' }}>
                        {loading ? '...' : `${credentials.length} Secure Keys`}
                    </span>
                </div>
            </div>

            {loading ? (
                <div className={styles.loadingSpinner}>
                    <Loader2 className="animate-spin" size={32} color="#00C6FB" />
                </div>
            ) : credentials.length === 0 ? (
                <div className={styles.emptyState}>
                    <Key size={48} color="#555" style={{ marginBottom: '1rem' }} />
                    <h3>No Credentials Found</h3>
                    <p style={{ color: '#888' }}>
                        Credentials are created automatically when you connect services in your workflows.
                    </p>
                </div>
            ) : (
                <div className={styles.cardGrid}>
                    {credentials.map((cred) => (
                        <CredentialCard
                            key={cred.id}
                            id={cred.id}
                            name={cred.name}
                            type={cred.type}
                            onDelete={handleDeleteClick}
                        />
                    ))}
                </div>
            )}

            <ConfirmModal
                isOpen={deleteModal.isOpen}
                title="Delete Credential"
                message="Are you sure you want to delete this credential? This might break any active workflows that rely on these authentication keys."
                confirmLabel="Delete Security Key"
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeleteModal({ isOpen: false, credId: null })}
                type="danger"
            />
        </div>
    );
}
