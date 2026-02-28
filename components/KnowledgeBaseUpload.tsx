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
        // Filter max 5MB and allowed types (PDF, DOCX, TXT)
        const newFiles = acceptedFiles
            .filter(f => {
                const isAllowedType = f.type === 'application/pdf' ||
                    f.type === 'text/plain' ||
                    f.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
                const isAllowedSize = f.size <= 5 * 1024 * 1024;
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
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
        },
        maxSize: 5242880, // 5MB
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
                className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition-colors ${isDragActive ? 'border-primary bg-primary/5' : 'border-gray-200 hover:border-primary/50'
                    }`}
            >
                <input {...getInputProps()} />
                <div className="flex flex-col items-center justify-center space-y-4">
                    <div className="p-4 bg-primary/10 rounded-full">
                        <Upload className="w-8 h-8 text-primary" />
                    </div>
                    <div>
                        <p className="text-lg font-medium text-gray-900">
                            {isDragActive ? "Déposez les fichiers ici..." : "Glissez-déposez vos fichiers ici"}
                        </p>
                        <p className="text-sm text-gray-500 mt-1">
                            ou cliquez pour sélectionner des fichiers
                        </p>
                    </div>
                    <div className="flex items-center space-x-2 text-xs text-gray-400">
                        <span>PDF, DOCX, TXT</span>
                        <span>•</span>
                        <span>Max 5MB</span>
                    </div>
                </div>
            </div>

            {fileRejections.length > 0 && (
                <div className="bg-red-50 text-red-600 p-4 rounded-md text-sm">
                    Certains fichiers "{fileRejections[0].file.name}" ont été rejetés (format non supporté ou taille &gt; 5MB).
                </div>
            )}

            {files.length > 0 && (
                <div className="space-y-4">
                    <h4 className="font-medium text-gray-900">Fichiers uploadés</h4>
                    <div className="space-y-3">
                        {files.map((fileObj, index) => (
                            <div key={index} className="bg-white border rounded-lg p-4 flex items-center justify-between">
                                <div className="flex items-center space-x-4 flex-1">
                                    <div className="p-2 bg-gray-50 rounded-md">
                                        <FileText className="w-5 h-5 text-gray-500" />
                                    </div>
                                    <div className="flex-1 w-full max-w-md">
                                        <p className="text-sm font-medium text-gray-900 truncate">
                                            {fileObj.file.name}
                                        </p>
                                        <div className="flex items-center justify-between mt-1">
                                            <p className="text-xs text-gray-500">
                                                {(fileObj.file.size / 1024 / 1024).toFixed(2)} MB
                                            </p>
                                            {fileObj.status === 'uploading' && (
                                                <p className="text-xs font-medium text-primary ml-auto">
                                                    {fileObj.progress}%
                                                </p>
                                            )}
                                        </div>
                                        {fileObj.status === 'uploading' && (
                                            <Progress value={fileObj.progress} className="h-1.5 mt-2" />
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center space-x-3 ml-4">
                                    {fileObj.status === 'uploading' && <Loader2 className="w-5 h-5 text-primary animate-spin" />}
                                    {fileObj.status === 'success' && <CheckCircle className="w-5 h-5 text-green-500" />}
                                    {fileObj.status === 'error' && (
                                        <div className="flex flex-col items-end group relative">
                                            <AlertCircle className="w-5 h-5 text-red-500 cursor-help" />
                                            <span className="absolute hidden group-hover:block bottom-full mb-1 bg-gray-800 text-white text-xs px-2 py-1 rounded w-max">
                                                {fileObj.error}
                                            </span>
                                        </div>
                                    )}
                                    {fileObj.status !== 'uploading' && (
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                removeFile(fileObj.file.name);
                                            }}
                                            className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded"
                                        >
                                            <X className="w-4 h-4" />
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
