"use client";

import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, X, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useAuthStore } from '@/context/auth';
import { ragApi } from '@/lib/api/rag';
import { toast } from 'sonner';

interface KnowledgeBaseUploadProps {
    workflowId: string;
    onUploadSuccess?: () => void;
}

interface UploadingFile {
    file: File;
    progress: number;
    status: 'uploading' | 'success' | 'error';
    error?: string;
}

export function KnowledgeBaseUpload({ workflowId, onUploadSuccess }: KnowledgeBaseUploadProps) {
    const { token } = useAuthStore();
    const [files, setFiles] = useState<UploadingFile[]>([]);
    const [isUploading, setIsUploading] = useState(false);

    const onDrop = useCallback((acceptedFiles: File[]) => {
        // Filter max 50MB and allowed types (PDF, DOCX, TXT, JSON)
        const newFiles = acceptedFiles
            .filter(f => {
                const isAllowedType = f.type === 'application/pdf' ||
                    f.type === 'text/plain' ||
                    f.type === 'application/json' ||
                    f.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
                const isAllowedSize = f.size <= 50 * 1024 * 1024;
                return isAllowedType && isAllowedSize;
            })
            .map(file => ({
                file,
                progress: 0,
                status: 'uploading' as const
            }));

        if (newFiles.length === 0) return;

        setFiles(prev => [...prev, ...newFiles]);
        handleUpload(newFiles);
    }, [workflowId]);

    const { getRootProps, getInputProps, isDragActive, fileRejections } = useDropzone({
        onDrop,
        accept: {
            'application/pdf': ['.pdf'],
            'text/plain': ['.txt'],
            'application/json': ['.json'],
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
        },
        maxSize: 52428800, // 50MB
    });

    const handleUpload = async (filesToUpload: UploadingFile[]) => {
        if (!token) {
            toast.error('Session expirée. Veuillez vous reconnecter.');
            return;
        }

        setIsUploading(true);

        try {
            // 1. Check if knowledge base exists for this workflow
            let kb = await ragApi.getKnowledgeBaseByWorkflow(workflowId, token);

            // 2. Create if not exists
            if (!kb) {
                kb = await ragApi.createKnowledgeBase({
                    workflowId,
                    name: `KB for Workflow ${workflowId}`,
                    description: 'Auto-created knowledge base'
                }, token);
            }

            const kbId = kb._id;

            // 3. Upload files to the KB
            for (let currentFile of filesToUpload) {
                try {
                    await ragApi.uploadFile(kbId, currentFile.file, token, (progress) => {
                        setFiles(prev => prev.map(f => {
                            if (f.file.name === currentFile.file.name && f.status === 'uploading') {
                                return { ...f, progress };
                            }
                            return f;
                        }));
                    });

                    setFiles(prev => prev.map(f =>
                        f.file.name === currentFile.file.name
                            ? { ...f, progress: 100, status: 'success' }
                            : f
                    ));

                    if (onUploadSuccess) {
                        onUploadSuccess();
                    }
                } catch (error: any) {
                    setFiles(prev => prev.map(f =>
                        f.file.name === currentFile.file.name
                            ? { ...f, status: 'error', error: error.response?.data?.message || error.message }
                            : f
                    ));
                }
            }
        } catch (error: any) {
            toast.error('Erreur lors de la configuration de la base de connaissances');
            console.error(error);
        } finally {
            setIsUploading(false);
        }
    };

    const removeFile = (fileName: string) => {
        setFiles(prev => prev.filter(f => f.file.name !== fileName));
    };

    return (
        <div className="space-y-6">
            <div
                {...getRootProps()}
                className={`rounded-2xl p-12 flex flex-col items-center justify-center text-center gap-4 transition-all overflow-hidden cursor-pointer group`}
                style={{
                    background: isDragActive ? 'rgba(0,240,255,0.06)' : 'rgba(255,255,255,0.02)',
                    border: isDragActive ? '1px dashed rgba(0,240,255,0.4)' : '1px dashed rgba(255,255,255,0.1)',
                    boxShadow: isDragActive ? '0 0 30px rgba(0,240,255,0.1)' : 'none',
                }}
            >
                <input {...getInputProps()} />

                <div
                    className="h-16 w-16 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform"
                    style={{
                        background: 'linear-gradient(135deg, rgba(0,240,255,0.1), rgba(139,92,246,0.1))',
                        border: '1px solid rgba(0,240,255,0.2)',
                        color: 'var(--neon-cyan)',
                    }}
                >
                    <Upload className="w-7 h-7" />
                </div>

                <div>
                    <p style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {isDragActive ? "Release to upload..." : "Drop your files here"}
                    </p>
                    <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', marginTop: '4px' }}>
                        Supports PDF, DOCX, TXT, and JSON up to 50MB
                    </p>
                </div>

                <button
                    type="button"
                    style={{
                        background: 'linear-gradient(135deg, #00f0ff, #8b5cf6)',
                        color: '#050510',
                        padding: '10px 28px',
                        borderRadius: '10px',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        border: 'none',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease',
                        marginTop: '8px',
                    }}
                >
                    Browse Files
                </button>
            </div>

            {fileRejections.length > 0 && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-500 p-5 rounded-[2rem] text-sm font-bold flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
                    <AlertCircle className="w-6 h-6 flex-shrink-0" />
                    <p>
                        Security Protocol: One or more files rejected. Must be <span className="text-white">PDF, DOCX, TXT, or JSON</span> under <span className="text-white">50MB</span>.
                    </p>
                </div>
            )}

            {files.length > 0 && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-8 duration-700">
                    <div className="flex items-center justify-between px-3">
                        <div className="flex items-center gap-3">
                            <div className="w-1 h-3 bg-[var(--neon-cyan)] rounded-full animate-pulse" />
                            <h4 className="text-sm font-black text-slate-400 uppercase tracking-[0.2em]">Neural Memory Queue</h4>
                        </div>
                        <span className="text-[10px] font-black tracking-widest text-[#050510] bg-[var(--neon-cyan)] px-3 py-1 rounded-full shadow-[0_0_10px_rgba(0,240,255,0.3)]">{files.length} ITEMS</span>
                    </div>
                    <div className="space-y-4">
                        {files.map((fileObj, index) => (
                            <div key={index} className="group/item relative bg-white/[0.02] border border-white/5 rounded-[2rem] p-5 flex items-center justify-between transition-all duration-300 hover:bg-white/[0.04] hover:border-white/10 hover:translate-x-1">
                                <div className="flex items-center space-x-5 flex-1">
                                    <div className="p-4 bg-white/5 rounded-2xl border border-white/5 group-hover/item:border-[var(--neon-cyan)]/30 transition-all duration-500">
                                        <FileText className="w-6 h-6 text-slate-400 group-hover/item:text-[var(--neon-cyan)]" />
                                    </div>
                                    <div className="flex-1 min-w-0 pr-6">
                                        <div className="flex items-center justify-between mb-3">
                                            <p className="text-base font-black text-white truncate tracking-tight">
                                                {fileObj.file.name}
                                            </p>
                                            <span className="text-[10px] font-black font-mono text-slate-500 bg-white/5 px-2 py-0.5 rounded border border-white/5">
                                                {(fileObj.file.size / 1024 / 1024).toFixed(2)} MB
                                            </span>
                                        </div>

                                        {fileObj.status === 'uploading' ? (
                                            <div className="space-y-3 w-full">
                                                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full"
                                                        style={{ width: `${fileObj.progress}%`, background: '#25d1f4', boxShadow: '0 0 15px rgba(37,209,244,0.4)' }}
                                                    />
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                                        <Loader2 className="w-3 h-3 animate-spin" style={{ color: '#25d1f4' }} />
                                                        Synchronizing Neural Fragments...
                                                    </span>
                                                    <span className="text-xs font-bold" style={{ color: '#25d1f4' }}>{fileObj.progress}%</span>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-3">
                                                {fileObj.status === 'success' ? (
                                                    <span className="text-[10px] font-black text-[var(--neon-green)] uppercase tracking-[0.15em] flex items-center gap-2 bg-[var(--neon-green)]/10 px-3 py-1 rounded-full border border-[var(--neon-green)]/20 animate-in fade-in zoom-in-95 duration-500">
                                                        <CheckCircle className="w-3.5 h-3.5" />
                                                        Memory Engram Secured
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] font-black text-red-500 uppercase tracking-[0.15em] flex items-center gap-2 bg-red-500/10 px-3 py-1 rounded-full border border-red-500/20">
                                                        <AlertCircle className="w-3.5 h-3.5" />
                                                        Neural Interface Failure
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center space-x-3">
                                    {fileObj.status === 'error' && (
                                        <div className="group/error relative">
                                            <AlertCircle className="w-6 h-6 text-red-500 cursor-help animate-pulse" />
                                            <div className="absolute hidden group-hover/error:block bottom-full right-0 mb-3 p-4 bg-[#050510] text-white text-[10px] rounded-[1.5rem] shadow-2xl border border-red-500/30 w-64 z-50">
                                                <div className="flex gap-2 items-center mb-2 text-red-500 font-black uppercase tracking-tighter border-b border-red-500/20 pb-1.1">
                                                    <AlertCircle size={14} /> Diagnostic Log
                                                </div>
                                                <p className="leading-relaxed font-medium text-slate-400">
                                                    {fileObj.error}
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                    {fileObj.status !== 'uploading' && (
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                removeFile(fileObj.file.name);
                                            }}
                                            className="p-3 text-slate-600 hover:text-white hover:bg-white/10 rounded-2xl transition-all duration-300"
                                        >
                                            <X className="w-5 h-5" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
