'use client';

import { useRef, useEffect, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, Shield, Cpu, Sparkles } from 'lucide-react';
import styles from './HeroSection.module.css';

const codeLines = [
    '// 🤖 AI-Generated Smart Contract',
    'pragma solidity ^0.8.20;',
    '',
    'import "@openzeppelin/contracts/token/ERC20/ERC20.sol";',
    'import "@openzeppelin/contracts/access/Ownable.sol";',
    '',
    'contract PromptToken is ERC20, Ownable {',
    '    uint256 public constant MAX_SUPPLY = 1_000_000 * 10**18;',
    '    ',
    '    constructor() ERC20("PromptToken", "PCTT") {',
    '        _mint(msg.sender, MAX_SUPPLY);',
    '    }',
    '',
    '    function burn(uint256 amount) external {',
    '        _burn(msg.sender, amount);',
    '    }',
    '}',
];

export default function HeroSection() {
    const sectionRef = useRef<HTMLDivElement>(null);
    const { scrollYProgress } = useScroll({
        target: sectionRef,
        offset: ['start start', 'end start'],
    });

    const yBg = useTransform(scrollYProgress, [0, 1], [0, 200]);
    const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
    const scale = useTransform(scrollYProgress, [0, 0.8], [1, 0.9]);

    const [visibleLines, setVisibleLines] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => {
            setVisibleLines((prev) => {
                if (prev >= codeLines.length) {
                    clearInterval(timer);
                    return prev;
                }
                return prev + 1;
            });
        }, 150);
        return () => clearInterval(timer);
    }, []);

    const badges = [
        { icon: <Shield size={14} />, label: 'Security First', color: '#00ff87' },
        { icon: <Cpu size={14} />, label: 'Multi-Agent AI', color: '#00f0ff' },
        { icon: <Sparkles size={14} />, label: 'Auto-Optimized', color: '#8b5cf6' },
    ];

    return (
        <motion.section
            ref={sectionRef}
            className={styles.hero}
            style={{ opacity, scale }}
        >
            {/* Gradient orbs */}
            <motion.div className={styles.orbCyan} style={{ y: yBg }} />
            <motion.div className={styles.orbPurple} style={{ y: yBg }} />
            <motion.div className={styles.orbMagenta} style={{ y: yBg }} />

            {/* Grid background */}
            <div className={styles.gridOverlay} />
            <div className={styles.scanLine} />

            <div className={styles.container}>
                <div className={styles.content}>
                    {/* Badges */}
                    <motion.div
                        className={styles.badges}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.2 }}
                    >
                        {badges.map((badge, i) => (
                            <motion.div
                                key={badge.label}
                                className={styles.badge}
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.3 + i * 0.1 }}
                                style={{ '--badge-color': badge.color } as React.CSSProperties}
                            >
                                {badge.icon}
                                <span>{badge.label}</span>
                            </motion.div>
                        ))}
                    </motion.div>

                    {/* Title */}
                    <motion.h1
                        className={styles.title}
                        initial={{ opacity: 0, y: 40 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    >
                        Generate Secure
                        <br />
                        <span className={styles.titleGradient}>Smart Contracts</span>
                        <br />
                        with AI Agents
                    </motion.h1>

                    {/* Subtitle */}
                    <motion.p
                        className={styles.subtitle}
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.6 }}
                    >
                        Describe your contract in plain language. Our multi-agent AI pipeline
                        analyzes, generates, secures, tests, and optimizes your smart contracts
                        — ready for deployment on any chain.
                    </motion.p>

                    {/* CTA */}
                    <motion.div
                        className={styles.ctaRow}
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.8 }}
                    >
                        <motion.a
                            href="/generate"
                            className={styles.ctaPrimary}
                            whileHover={{ scale: 1.05, boxShadow: '0 0 50px rgba(0, 240, 255, 0.3)' }}
                            whileTap={{ scale: 0.95 }}
                        >
                            <span>Start Building Free</span>
                            <ArrowRight size={18} />
                            <div className={styles.ctaShimmer} />
                        </motion.a>
                        <motion.a
                            href="#pipeline"
                            className={styles.ctaSecondary}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                        >
                            See How It Works
                        </motion.a>
                    </motion.div>

                    {/* Stats */}
                    <motion.div
                        className={styles.stats}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 1, delay: 1.2 }}
                    >
                        {[
                            { value: '13', label: 'AI Agents' },
                            { value: '99.7%', label: 'Security Score' },
                            { value: '<30s', label: 'Generation Time' },
                            { value: '5+', label: 'Chains Supported' },
                        ].map((stat) => (
                            <div key={stat.label} className={styles.stat}>
                                <span className={styles.statValue}>{stat.value}</span>
                                <span className={styles.statLabel}>{stat.label}</span>
                            </div>
                        ))}
                    </motion.div>
                </div>

                {/* Code Preview */}
                <motion.div
                    className={styles.codeContainer}
                    initial={{ opacity: 0, x: 60, rotateY: -15 }}
                    animate={{ opacity: 1, x: 0, rotateY: 0 }}
                    transition={{ duration: 1, delay: 0.6, ease: [0.16, 1, 0.3, 1] }}
                >
                    <div className={styles.codeWindow}>
                        <div className={styles.codeHeader}>
                            <div className={styles.codeDots}>
                                <span style={{ background: '#ff5f56' }} />
                                <span style={{ background: '#ffbd2e' }} />
                                <span style={{ background: '#27c93f' }} />
                            </div>
                            <span className={styles.codeTitle}>PromptToken.sol</span>
                            <div className={styles.codeStatus}>
                                <div className={styles.statusDot} />
                                AI Generated
                            </div>
                        </div>
                        <div className={styles.codeBody}>
                            <pre>
                                <code>
                                    {codeLines.map((line, i) => (
                                        <motion.div
                                            key={i}
                                            className={styles.codeLine}
                                            initial={{ opacity: 0, x: -20 }}
                                            animate={i < visibleLines ? { opacity: 1, x: 0 } : {}}
                                            transition={{ duration: 0.3, ease: 'easeOut' }}
                                        >
                                            <span className={styles.lineNum}>{i + 1}</span>
                                            <span
                                                className={
                                                    line.startsWith('//')
                                                        ? styles.comment
                                                        : line.includes('contract') || line.includes('function') || line.includes('import') || line.includes('pragma')
                                                            ? styles.keyword
                                                            : line.includes('"')
                                                                ? styles.string
                                                                : ''
                                                }
                                            >
                                                {line}
                                            </span>
                                        </motion.div>
                                    ))}
                                    <motion.div
                                        className={styles.cursor}
                                        animate={{ opacity: [1, 0] }}
                                        transition={{ duration: 0.8, repeat: Infinity }}
                                    />
                                </code>
                            </pre>
                        </div>

                        {/* Floating security badge */}
                        <motion.div
                            className={styles.floatingBadge}
                            initial={{ opacity: 0, scale: 0 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 2.5, type: 'spring' }}
                        >
                            <Shield size={16} />
                            <span>Security: 98/100</span>
                        </motion.div>

                        {/* Floating optimize badge */}
                        <motion.div
                            className={`${styles.floatingBadge} ${styles.floatingOptimize}`}
                            initial={{ opacity: 0, scale: 0 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 3, type: 'spring' }}
                        >
                            <Sparkles size={16} />
                            <span>Gas: Optimized</span>
                        </motion.div>
                    </div>

                    {/* Glow behind code */}
                    <div className={styles.codeGlow} />
                </motion.div>
            </div>

            {/* Scroll indicator */}
            <motion.div
                className={styles.scrollIndicator}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 2 }}
            >
                <motion.div
                    className={styles.scrollDot}
                    animate={{ y: [0, 12, 0] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                />
            </motion.div>
        </motion.section>
    );
}
