'use client';

import { Zap, Github, Twitter } from 'lucide-react';
import styles from './Footer.module.css';

const footerLinks = {
    Product: ['Features', 'Pipeline', 'Security', 'Pricing'],
    Developers: ['Documentation', 'API Reference', 'Templates', 'Changelog'],
    Company: ['About', 'Blog', 'Careers', 'Contact'],
    Legal: ['Privacy', 'Terms', 'Cookie Policy'],
};

export default function Footer() {
    return (
        <footer className={styles.footer}>
            <div className={styles.container}>
                <div className={styles.top}>
                    {/* Brand */}
                    <div className={styles.brand}>
                        <div className={styles.logo}>
                            <div className={styles.logoIcon}>
                                <Zap size={18} />
                            </div>
                            <span className={styles.logoText}>
                                Prompt<span className={styles.logoAccent}>Chain</span>
                            </span>
                        </div>
                        <p className={styles.brandDesc}>
                            AI-powered smart contract generation platform.
                            Build, test, and deploy secure contracts in minutes.
                        </p>
                        <div className={styles.socials}>
                            <a href="#" className={styles.socialLink} aria-label="GitHub">
                                <Github size={18} />
                            </a>
                            <a href="#" className={styles.socialLink} aria-label="Twitter">
                                <Twitter size={18} />
                            </a>
                        </div>
                    </div>

                    {/* Links */}
                    {Object.entries(footerLinks).map(([category, links]) => (
                        <div key={category} className={styles.linkGroup}>
                            <h4 className={styles.linkGroupTitle}>{category}</h4>
                            {links.map((link) => (
                                <a key={link} href="#" className={styles.link}>
                                    {link}
                                </a>
                            ))}
                        </div>
                    ))}
                </div>

                <div className={styles.divider} />

                <div className={styles.bottom}>
                    <p className={styles.copyright}>
                        © 2026 PromptChain. All rights reserved.
                    </p>
                    <p className={styles.built}>
                        Built with <span className={styles.heart}>♥</span> for the blockchain community
                    </p>
                </div>
            </div>
        </footer>
    );
}
