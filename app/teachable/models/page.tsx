'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bot, ArrowLeft, Key, ExternalLink, Copy, Check, Trash2, RefreshCw, Loader2 } from 'lucide-react';
import { teachableApi, getAuthToken } from '../services/teachableApi';
import TeachableTopBar from '../TeachableTopBar';
import styles from '../teachable.module.css';

interface Project {
    _id: string;
    name: string;
    modality: string;
    classes: Array<{ name: string; sampleCount: number }>;
    createdAt: string;
    shareToken?: string;
}

interface DeployedApi {
    _id: string;
    projectId: string;
    projectName: string;
    apiKey: string;
    endpointUrl: string;
    modality: string;
    createdAt: string;
}

export default function MyModelsPage() {
    const router = useRouter();
    const [projects, setProjects] = useState<Project[]>([]);
    const [apis, setApis] = useState<DeployedApi[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'projects' | 'apis'>('projects');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const token = getAuthToken();
        if (!token) {
            setError('Please log in to view your models');
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const [projectsData, apisData] = await Promise.all([
                teachableApi.listProjects(token),
                teachableApi.listDeployedApis(token),
            ]);
            setProjects(projectsData as Project[]);
            setApis(apisData as DeployedApi[]);
        } catch (err) {
            setError('Failed to load models');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const copyToClipboard = (text: string, id: string) => {
        navigator.clipboard.writeText(text);
        setCopiedKey(id);
        setTimeout(() => setCopiedKey(null), 2000);
    };

    const deleteProject = async (projectId: string) => {
        if (!confirm('Are you sure you want to delete this project?')) return;
        
        const token = getAuthToken();
        if (!token) return;

        try {
            await teachableApi.deleteProject(projectId, token);
            setProjects(projects.filter(p => p._id !== projectId));
        } catch (err) {
            console.error('Failed to delete project:', err);
        }
    };

    const revokeApi = async (projectId: string) => {
        if (!confirm('Are you sure you want to revoke this API key?')) return;
        
        const token = getAuthToken();
        if (!token) return;

        try {
            await teachableApi.revokeApi(projectId, token);
            setApis(apis.filter(a => a.projectId !== projectId));
        } catch (err) {
            console.error('Failed to revoke API:', err);
        }
    };

    return (
        <div className={styles.page}>
            <TeachableTopBar />

            <main className={styles.main} style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem' }}>
                {/* Header */}
                <div style={{ marginBottom: '2rem' }}>
                    <Link 
                        href="/teachable" 
                        style={{ 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '0.5rem', 
                            color: '#94a3b8', 
                            textDecoration: 'none',
                            marginBottom: '1rem'
                        }}
                    >
                        <ArrowLeft size={16} /> Back to Teachable AI
                    </Link>
                    <h1 style={{ fontSize: '2rem', fontWeight: 700, color: 'white', marginBottom: '0.5rem' }}>
                        My Models
                    </h1>
                    <p style={{ color: '#94a3b8' }}>
                        Manage your saved projects and API deployments
                    </p>
                </div>

                {/* Tabs */}
                <div style={{ 
                    display: 'flex', 
                    gap: '1rem', 
                    borderBottom: '1px solid rgba(255,255,255,0.1)', 
                    marginBottom: '2rem' 
                }}>
                    <button
                        onClick={() => setActiveTab('projects')}
                        style={{
                            padding: '0.75rem 1.5rem',
                            background: 'none',
                            border: 'none',
                            borderBottom: activeTab === 'projects' ? '2px solid #00f0ff' : 'none',
                            color: activeTab === 'projects' ? '#00f0ff' : '#94a3b8',
                            fontWeight: 600,
                            cursor: 'pointer',
                        }}
                    >
                        Saved Projects ({projects.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('apis')}
                        style={{
                            padding: '0.75rem 1.5rem',
                            background: 'none',
                            border: 'none',
                            borderBottom: activeTab === 'apis' ? '2px solid #00f0ff' : 'none',
                            color: activeTab === 'apis' ? '#00f0ff' : '#94a3b8',
                            fontWeight: 600,
                            cursor: 'pointer',
                        }}
                    >
                        API Deployments ({apis.length})
                    </button>
                </div>

                {loading ? (
                    <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>
                        <Loader2 size={32} style={{ animation: 'spin 1s linear infinite', marginBottom: '1rem' }} />
                        <p>Loading your models...</p>
                    </div>
                ) : error ? (
                    <div style={{ 
                        textAlign: 'center', 
                        padding: '3rem', 
                        background: 'rgba(239, 68, 68, 0.1)', 
                        borderRadius: '12px',
                        border: '1px solid rgba(239, 68, 68, 0.2)'
                    }}>
                        <p style={{ color: '#f87171' }}>{error}</p>
                    </div>
                ) : (
                    <>
                        {/* Projects Tab */}
                        {activeTab === 'projects' && (
                            <div style={{ display: 'grid', gap: '1rem' }}>
                                {projects.length === 0 ? (
                                    <div style={{ 
                                        textAlign: 'center', 
                                        padding: '3rem', 
                                        background: 'rgba(15, 23, 42, 0.5)',
                                        borderRadius: '12px',
                                        border: '1px solid rgba(255,255,255,0.1)'
                                    }}>
                                        <Bot size={48} style={{ color: '#8b5cf6', marginBottom: '1rem' }} />
                                        <h3 style={{ color: 'white', marginBottom: '0.5rem' }}>No saved projects yet</h3>
                                        <p style={{ color: '#94a3b8', marginBottom: '1rem' }}>
                                            Create your first teachable model to see it here
                                        </p>
                                        <Link 
                                            href="/teachable"
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '0.5rem',
                                                padding: '0.75rem 1.5rem',
                                                background: 'linear-gradient(135deg, #8b5cf6, #00f0ff)',
                                                borderRadius: '8px',
                                                color: 'white',
                                                textDecoration: 'none',
                                                fontWeight: 600,
                                            }}
                                        >
                                            Create Model
                                        </Link>
                                    </div>
                                ) : (
                                    projects.map(project => (
                                        <div 
                                            key={project._id}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                padding: '1.5rem',
                                                background: 'rgba(15, 23, 42, 0.5)',
                                                borderRadius: '12px',
                                                border: '1px solid rgba(255,255,255,0.1)',
                                            }}
                                        >
                                            <div>
                                                <h3 style={{ color: 'white', fontWeight: 600, marginBottom: '0.25rem' }}>
                                                    {project.name}
                                                </h3>
                                                <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
                                                    {project.modality.toUpperCase()} • {project.classes?.length || 0} classes • 
                                                    Created {new Date(project.createdAt).toLocaleDateString()}
                                                </p>
                                                {project.shareToken && (
                                                    <div style={{ 
                                                        display: 'flex', 
                                                        alignItems: 'center', 
                                                        gap: '0.5rem',
                                                        marginTop: '0.5rem',
                                                        fontSize: '0.75rem',
                                                        color: '#00f0ff'
                                                    }}>
                                                        <Key size={12} />
                                                        Shareable
                                                    </div>
                                                )}
                                            </div>
                                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                <button
                                                    onClick={() => router.push(`/teachable?project=${project._id}`)}
                                                    style={{
                                                        padding: '0.5rem 1rem',
                                                        background: 'rgba(139, 92, 246, 0.2)',
                                                        border: '1px solid rgba(139, 92, 246, 0.3)',
                                                        borderRadius: '8px',
                                                        color: '#8b5cf6',
                                                        cursor: 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '0.5rem',
                                                    }}
                                                >
                                                    <ExternalLink size={14} /> Open
                                                </button>
                                                <button
                                                    onClick={() => deleteProject(project._id)}
                                                    style={{
                                                        padding: '0.5rem',
                                                        background: 'rgba(239, 68, 68, 0.1)',
                                                        border: '1px solid rgba(239, 68, 68, 0.2)',
                                                        borderRadius: '8px',
                                                        color: '#f87171',
                                                        cursor: 'pointer',
                                                    }}
                                                    title="Delete"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}

                        {/* APIs Tab */}
                        {activeTab === 'apis' && (
                            <div style={{ display: 'grid', gap: '1rem' }}>
                                {apis.length === 0 ? (
                                    <div style={{ 
                                        textAlign: 'center', 
                                        padding: '3rem', 
                                        background: 'rgba(15, 23, 42, 0.5)',
                                        borderRadius: '12px',
                                        border: '1px solid rgba(255,255,255,0.1)'
                                    }}>
                                        <Key size={48} style={{ color: '#00f0ff', marginBottom: '1rem' }} />
                                        <h3 style={{ color: 'white', marginBottom: '0.5rem' }}>No API deployments yet</h3>
                                        <p style={{ color: '#94a3b8' }}>
                                            Deploy a model as an API to get your API keys
                                        </p>
                                    </div>
                                ) : (
                                    apis.map(api => (
                                        <div 
                                            key={api._id}
                                            style={{
                                                padding: '1.5rem',
                                                background: 'rgba(15, 23, 42, 0.5)',
                                                borderRadius: '12px',
                                                border: '1px solid rgba(255,255,255,0.1)',
                                            }}
                                        >
                                            <div style={{ 
                                                display: 'flex', 
                                                alignItems: 'center', 
                                                justifyContent: 'space-between',
                                                marginBottom: '1rem'
                                            }}>
                                                <div>
                                                    <h3 style={{ color: 'white', fontWeight: 600, marginBottom: '0.25rem' }}>
                                                        {api.projectName}
                                                    </h3>
                                                    <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
                                                        {api.modality.toUpperCase()} • Deployed {new Date(api.createdAt).toLocaleDateString()}
                                                    </p>
                                                </div>
                                                <button
                                                    onClick={() => revokeApi(api.projectId)}
                                                    style={{
                                                        padding: '0.5rem 1rem',
                                                        background: 'rgba(239, 68, 68, 0.1)',
                                                        border: '1px solid rgba(239, 68, 68, 0.2)',
                                                        borderRadius: '8px',
                                                        color: '#f87171',
                                                        cursor: 'pointer',
                                                        fontSize: '0.85rem',
                                                    }}
                                                >
                                                    <Trash2 size={14} style={{ marginRight: '0.5rem' }} /> Revoke
                                                </button>
                                            </div>

                                            {/* API Key */}
                                            <div style={{ marginBottom: '1rem' }}>
                                                <label style={{ 
                                                    display: 'block', 
                                                    color: '#94a3b8', 
                                                    fontSize: '0.75rem', 
                                                    marginBottom: '0.5rem',
                                                    textTransform: 'uppercase',
                                                    letterSpacing: '0.05em'
                                                }}>
                                                    API Key
                                                </label>
                                                <div style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '0.5rem',
                                                    padding: '0.75rem 1rem',
                                                    background: 'rgba(0, 0, 0, 0.3)',
                                                    borderRadius: '8px',
                                                    fontFamily: 'monospace',
                                                    fontSize: '0.85rem',
                                                }}>
                                                    <code style={{ flex: 1, color: '#00f0ff', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                        {api.apiKey}
                                                    </code>
                                                    <button
                                                        onClick={() => copyToClipboard(api.apiKey, api._id)}
                                                        style={{
                                                            padding: '0.4rem',
                                                            background: 'rgba(255,255,255,0.1)',
                                                            border: 'none',
                                                            borderRadius: '6px',
                                                            color: copiedKey === api._id ? '#22c55e' : 'white',
                                                            cursor: 'pointer',
                                                        }}
                                                        title="Copy API Key"
                                                    >
                                                        {copiedKey === api._id ? <Check size={16} /> : <Copy size={16} />}
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Endpoint */}
                                            <div>
                                                <label style={{ 
                                                    display: 'block', 
                                                    color: '#94a3b8', 
                                                    fontSize: '0.75rem', 
                                                    marginBottom: '0.5rem',
                                                    textTransform: 'uppercase',
                                                    letterSpacing: '0.05em'
                                                }}>
                                                    Endpoint URL
                                                </label>
                                                <div style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '0.5rem',
                                                    padding: '0.75rem 1rem',
                                                    background: 'rgba(0, 0, 0, 0.3)',
                                                    borderRadius: '8px',
                                                    fontFamily: 'monospace',
                                                    fontSize: '0.85rem',
                                                }}>
                                                    <code style={{ flex: 1, color: '#8b5cf6', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                        {api.endpointUrl}
                                                    </code>
                                                    <button
                                                        onClick={() => copyToClipboard(api.endpointUrl, `${api._id}-url`)}
                                                        style={{
                                                            padding: '0.4rem',
                                                            background: 'rgba(255,255,255,0.1)',
                                                            border: 'none',
                                                            borderRadius: '6px',
                                                            color: copiedKey === `${api._id}-url` ? '#22c55e' : 'white',
                                                            cursor: 'pointer',
                                                        }}
                                                        title="Copy URL"
                                                    >
                                                        {copiedKey === `${api._id}-url` ? <Check size={16} /> : <Copy size={16} />}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}
                    </>
                )}
            </main>
        </div>
    );
}
