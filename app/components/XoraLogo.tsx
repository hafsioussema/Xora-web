'use client';

import Link from 'next/link';
import Image from 'next/image';

interface XoraLogoProps {
    size?: 'sm' | 'md' | 'lg';
    showText?: boolean;
    href?: string;
    className?: string;
}

export default function XoraLogo({ size = 'md', showText = true, href = '/', className = '' }: XoraLogoProps) {
    const sizeClasses = {
        sm: { icon: 28, height: 28, text: '0.95rem' },
        md: { icon: 36, height: 36, text: '1.15rem' },
        lg: { icon: 44, height: 44, text: '1.4rem' },
    };

    const { icon: iconWidth, height: iconHeight, text: textSize } = sizeClasses[size];

    const logoContent = (
        <>
            <div className={className} style={{ position: 'relative', flexShrink: 0 }}>
                <Image
                    src="/logo.png"
                    alt="Xora"
                    width={iconWidth * 2.5}
                    height={iconHeight * 2.5}
                    style={{ 
                        width: 'auto', 
                        height: iconHeight, 
                        objectFit: 'contain',
                    }}
                    priority
                />
            </div>
            {showText && (
                <span 
                    style={{
                        fontFamily: "'Space Grotesk', sans-serif",
                        fontWeight: 800,
                        fontSize: textSize,
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        color: 'white',
                        whiteSpace: 'nowrap',
                    }}
                >
                    xor<span style={{ color: '#00f0ff' }}>a</span>
                </span>
            )}
        </>
    );

    if (href) {
        return (
            <Link 
                href={href} 
                style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '10px', 
                    textDecoration: 'none',
                    cursor: 'pointer',
                }}
            >
                {logoContent}
            </Link>
        );
    }

    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {logoContent}
        </div>
    );
}