'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import styles from './CTASection.module.css';

export default function CTASection() {
    const ref = useRef(null);
    const isInView = useInView(ref, { once: true, margin: '-100px' });

    return (
        <section className={styles.section} ref={ref}>
            <div className={styles.container}>
                <motion.div
                    className={styles.card}
                    initial={{ opacity: 0, y: 50 }}
                    animate={isInView ? { opacity: 1, y: 0 } : {}}
                    transition={{ duration: 0.8 }}
                >
                    {/* Background effects */}
                    <div className={styles.cardOrb1} />
                    <div className={styles.cardOrb2} />
                    <div className={styles.cardGrid} />

                    <div className={styles.content}>
                        <motion.div
                            className={styles.iconBadge}
                            animate={{ rotate: [0, 10, -10, 0] }}
                            transition={{ duration: 4, repeat: Infinity }}
                        >
                            <Sparkles size={28} />
                        </motion.div>

                        <h2 className={styles.title}>
                            Ready to Build the Future of
                            <br />
                            <span className={styles.titleGradient}>Smart Contracts?</span>
                        </h2>

                        <p className={styles.desc}>
                            Start describing your contract in plain language. Let our 13 AI agents
                            handle the rest — from generation to deployment.
                        </p>

                        <div className={styles.ctaRow}>
                            <motion.a
                                href="#"
                                className={styles.ctaPrimary}
                                whileHover={{ scale: 1.05, boxShadow: '0 0 60px rgba(0, 240, 255, 0.3)' }}
                                whileTap={{ scale: 0.95 }}
                            >
                                Get Started Free
                                <ArrowRight size={18} />
                                <div className={styles.shimmer} />
                            </motion.a>
                            <motion.a
                                href="#"
                                className={styles.ctaSecondary}
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                            >
                                View Documentation
                            </motion.a>
                        </div>

                        <p className={styles.note}>
                            No credit card required · Free tier available · Deploy in minutes
                        </p>
                    </div>
                </motion.div>
            </div>
        </section>
    );
}
