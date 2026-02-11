'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, Zap } from 'lucide-react';
import styles from './NavBar.module.css';

const navLinks = [
    { label: 'Features', href: '#features' },
    { label: 'Pipeline', href: '#pipeline' },
    { label: 'How it Works', href: '#how-it-works' },
    { label: 'Security', href: '#security' },
];

export default function NavBar() {
    const [scrolled, setScrolled] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 50);
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    return (
        <motion.nav
            className={`${styles.nav} ${scrolled ? styles.scrolled : ''}`}
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
            <div className={styles.container}>
                {/* Logo */}
                <motion.a
                    href="/"
                    className={styles.logo}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                >
                    <div className={styles.logoIcon}>
                        <Zap size={22} />
                        <div className={styles.logoGlow} />
                    </div>
                    <span className={styles.logoText}>
                        Prompt<span className={styles.logoAccent}>Chain</span>
                    </span>
                </motion.a>

                {/* Desktop Links */}
                <div className={styles.desktopLinks}>
                    {navLinks.map((link, i) => (
                        <motion.a
                            key={link.label}
                            href={link.href}
                            className={styles.navLink}
                            initial={{ opacity: 0, y: -20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 * i + 0.3, duration: 0.5 }}
                            whileHover={{ y: -2 }}
                        >
                            {link.label}
                            <span className={styles.linkUnderline} />
                        </motion.a>
                    ))}
                </div>

                {/* CTA Buttons */}
                <div className={styles.ctaGroup}>

                    <motion.a
                        href="/smart-contract/generate"
                        className={styles.btnPrimary}
                        whileHover={{ scale: 1.05, boxShadow: '0 0 30px rgba(0, 240, 255, 0.4)' }}
                        whileTap={{ scale: 0.95 }}
                    >
                        <span>Launch App</span>
                        <div className={styles.btnShimmer} />
                    </motion.a>
                </div>

                {/* Mobile toggle */}
                <button
                    className={styles.mobileToggle}
                    onClick={() => setMobileOpen(!mobileOpen)}
                    aria-label="Toggle menu"
                >
                    {mobileOpen ? <X size={24} /> : <Menu size={24} />}
                </button>
            </div>

            {/* Mobile Menu */}
            <AnimatePresence>
                {mobileOpen && (
                    <motion.div
                        className={styles.mobileMenu}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3 }}
                    >
                        {navLinks.map((link) => (
                            <a
                                key={link.label}
                                href={link.href}
                                className={styles.mobileLink}
                                onClick={() => setMobileOpen(false)}
                            >
                                {link.label}
                            </a>
                        ))}
                        <a href="#" className={styles.btnPrimary} style={{ marginTop: '16px', textAlign: 'center' }}>
                            Launch App
                        </a>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.nav>
    );
}
