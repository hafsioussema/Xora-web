'use client';

import { useRef, useState, useCallback } from 'react';
import { X, FolderOpen, FolderInput, ArrowRight } from 'lucide-react';
import styles from './uploadModal.module.css';

interface UploadModalProps {
    classId: string;
    className: string;
    onClose: () => void;
    onFiles: (classId: string, files: File[]) => void;
}

export default function UploadModal({ classId, className, onClose, onFiles }: UploadModalProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);

    const handleFiles = useCallback(
        (files: File[]) => {
            const images = files.filter(f => f.type.startsWith('image/'));
            if (images.length === 0) return;
            onFiles(classId, images);
            onClose();
        },
        [classId, onFiles, onClose]
    );

    const onDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(Array.from(e.dataTransfer.files));
    };

    const onDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const onDragLeave = () => setIsDragging(false);

    const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.length) {
            handleFiles(Array.from(e.target.files));
        }
    };

    // Google Drive Picker via gapi
    const openGoogleDrive = () => {
        // Load the gapi script if not loaded yet, then show the Google Picker
        const showPicker = () => {
            const google = (window as any).google;
            if (!google) return;

            const view = new google.picker.DocsView(google.picker.ViewId.DOCS_IMAGES)
                .setIncludeFolders(false)
                .setMimeTypes('image/png,image/jpeg,image/gif,image/webp');

            const picker = new google.picker.PickerBuilder()
                .addView(view)
                .setTitle(`Add images to ${className}`)
                .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
                .setCallback(async (data: any) => {
                    if (data.action === google.picker.Action.PICKED) {
                        const driveFiles: File[] = [];
                        for (const doc of data.docs) {
                            try {
                                // Fetch via proxy to avoid CORS on drive
                                const url = `https://drive.google.com/uc?export=download&id=${doc.id}`;
                                const res = await fetch(url);
                                const blob = await res.blob();
                                driveFiles.push(new File([blob], doc.name, { type: blob.type }));
                            } catch (e) {
                                console.warn('Failed to download drive file:', doc.name, e);
                            }
                        }
                        handleFiles(driveFiles);
                    }
                })
                .build();

            picker.setVisible(true);
        };

        if (!(window as any).google?.picker) {
            const script = document.createElement('script');
            script.src = 'https://apis.google.com/js/api.js';
            script.onload = () => {
                (window as any).gapi.load('picker', showPicker);
            };
            document.body.appendChild(script);
        } else {
            showPicker();
        }
    };

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className={styles.header}>
                    <span className={styles.headerTitle}>Upload to <strong>{className}</strong></span>
                    <button className={styles.closeBtn} onClick={onClose}><X size={20} /></button>
                </div>

                {/* Drag & Drop Zone */}
                <div
                    className={`${styles.dropZone} ${isDragging ? styles.dragging : ''}`}
                    onDrop={onDrop}
                    onDragOver={onDragOver}
                    onDragLeave={onDragLeave}
                    onClick={() => fileInputRef.current?.click()}
                >
                    <FolderOpen size={36} className={styles.dropIcon} />
                    <p className={styles.dropText}>
                        Choose images from your files,<br />or drag &amp; drop here
                    </p>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        style={{ display: 'none' }}
                        onChange={onInputChange}
                    />
                </div>

                {/* Google Drive */}
                <div className={styles.driveZone} onClick={openGoogleDrive}>
                    <svg viewBox="0 0 87.3 78" className={styles.driveIcon} xmlns="http://www.w3.org/2000/svg">
                        <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da" />
                        <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z" fill="#00ac47" />
                        <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335" />
                        <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d" />
                        <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc" />
                        <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 27h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00" />
                    </svg>
                    <p className={styles.driveText}>Import images from<br /><strong>Google Drive</strong></p>
                </div>

                {/* Footer note */}
                <div className={styles.footer}>
                    <div className={styles.cropPreview}>
                        <div className={styles.cropBefore} />
                        <ArrowRight size={16} className={styles.cropArrow} />
                        <div className={styles.cropAfter} />
                    </div>
                    <span className={styles.footerNote}>Images will be cropped to square</span>
                </div>
            </div>
        </div>
    );
}
