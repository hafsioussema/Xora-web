'use client';

import Link from 'next/link';

interface XoraLogoProps {
    size?: 'sm' | 'md' | 'lg';
    showText?: boolean;
    href?: string;
    className?: string;
}

export default function XoraLogo({ size = 'md', showText = true, href = '/', className = '' }: XoraLogoProps) {
    const sizeClasses = {
        sm: { icon: 28, text: '0.95rem' },
        md: { icon: 36, text: '1.15rem' },
        lg: { icon: 44, text: '1.4rem' },
    };

    const { icon: iconSize, text: textSize } = sizeClasses[size];

    const logoContent = (
        <>
            <div 
                className={className}
                style={{
                    width: iconSize,
                    height: iconSize,
                    borderRadius: Math.round(iconSize * 0.28),
                    background: 'linear-gradient(135deg, #00f0ff, #8b5cf6)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'black',
                    fontWeight: 900,
                    fontSize: iconSize * 0.55,
                    flexShrink: 0,
                }}
            >
                X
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