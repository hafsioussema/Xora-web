'use client';

import { useState, useCallback } from 'react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001') + '/api';

// Only these URL types need backend proxying
// All normal HTTPS CDN/S3 URLs work directly in <img> tags
function needsProxy(url: string): boolean {
    if (!url) return false;
    if (url.startsWith('ipfs://')) return true;
    // ipfs.io is often slow/blocked; swap to nftstorage.link directly in browser
    return false;
}

/**
 * Resolve the best displayable URL for an NFT image.
 * - ipfs:// → converts to nftstorage.link (fast public gateway)
 * - ipfs.io URLs → swap to nftstorage.link
 * - Everything else → use directly (browser handles CDN/S3 fine)
 */
export function proxyImgUrl(url: string | null | undefined): string {
    if (!url) return '';
    if (url.startsWith('data:') || url.startsWith('/')) return url;
    if (url.startsWith('ipfs://')) {
        return `${API_URL}/marketplace/img?url=${encodeURIComponent(url)}`;
    }
    if (url.includes('ipfs.io/ipfs/')) {
        // Swap to faster gateway directly — no server hop needed
        return url.replace('https://ipfs.io/ipfs/', 'https://nftstorage.link/ipfs/');
    }
    // Regular HTTPS URL — let the browser load it directly
    return url;
}

const IPFS_GATEWAYS = [
    'https://nftstorage.link/ipfs/',
    'https://cloudflare-ipfs.com/ipfs/',
    'https://dweb.link/ipfs/',
];

interface NFTImageProps {
    src: string | null | undefined;
    alt: string;
    className?: string;
    style?: React.CSSProperties;
}

/**
 * Smart NFT image component:
 * - ipfs:// URLs → tries multiple IPFS gateways in sequence
 * - Regular HTTPS URLs → loads directly (S3/CDN work fine in browser)
 * - Falls back to a clean 2-letter SVG avatar on complete failure
 */
export default function NFTImage({ src, alt, className, style }: NFTImageProps) {
    const resolved = proxyImgUrl(src);
    const [imgSrc, setImgSrc] = useState<string>(resolved);
    const [gatewayIdx, setGatewayIdx] = useState(0);
    const [failed, setFailed] = useState(false);

    const handleError = useCallback(() => {
        // For IPFS URLs, try next gateway before giving up
        const original = src || '';
        const cid = original.startsWith('ipfs://')
            ? original.slice(7)
            : original.includes('/ipfs/') ? original.split('/ipfs/')[1] : null;

        if (cid && gatewayIdx < IPFS_GATEWAYS.length - 1) {
            const next = gatewayIdx + 1;
            setGatewayIdx(next);
            setImgSrc(IPFS_GATEWAYS[next] + cid);
            return;
        }

        if (!failed) {
            setFailed(true);
            // Clean 2-letter avatar from collection name (strips " #12345")
            const shortName = (alt || 'NFT')
                .replace(/#\d+/g, '')
                .replace(/\[.*?\]/g, '')
                .trim()
                .slice(0, 20) || 'NFT';
            setImgSrc(
                `https://ui-avatars.com/api/?name=${encodeURIComponent(shortName)}&background=1a1a2e&color=8b5cf6&size=400&bold=true&length=2`
            );
        }
    }, [src, alt, gatewayIdx, failed]);

    // Reset if src prop changes
    const newResolved = proxyImgUrl(src);
    if (newResolved !== resolved && !failed) {
        setImgSrc(newResolved);
    }

    return (
        <img
            src={imgSrc}
            alt={alt}
            className={className}
            style={style}
            loading="lazy"
            onError={handleError}
        />
    );
}
