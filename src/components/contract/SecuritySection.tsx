'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { Shield, Lock, Eye, FileCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';
import styles from './SecuritySection.module.css';

const securityLayers = [
    { icon: <Eye size={20} />, title: 'Intent Verification', desc: 'AI validates coherence before generation', status: 'active' },
    { icon: <Shield size={20} />, title: 'Vulnerability Scanning', desc: 'DevSecOps checks for Solidity exploits', status: 'active' },
    { icon: <AlertTriangle size={20} />, title: 'Permission Auditing', desc: 'Role hierarchy and access control review', status: 'active' },
    { icon: <FileCheck size={20} />, title: 'Automated Testing', desc: 'AI-generated tests cover edge cases', status: 'active' },
    { icon: <Lock size={20} />, title: 'Security Gates', desc: 'All agents must approve before deploy', status: 'active' },
    { icon: <CheckCircle2 size={20} />, title: 'Reliability Score', desc: 'Composite security & quality metric', status: 'active' },
];

export default function SecuritySection() {
    const ref = useRef(null);
    const isInView = useInView(ref, { once: true, margin: '-100px' });

    return (
        <section id="security" className={styles.section}>
            <div className={styles.container} ref={ref}>
                <div className={styles.layout}>
                    {/* Left content */}
                    <motion.div
                        className={styles.content}
                        initial={{ opacity: 0, x: -40 }}
                        animate={isInView ? { opacity: 1, x: 0 } : {}}
                        transition={{ duration: 0.8 }}
                    >
                        <span className={styles.tag}>🛡️ Security-First Architecture</span>
                        <h2 className={styles.title}>
                            Defense in Depth for
                            <br />
                            <span className={styles.titleGradient}>Every Smart Contract</span>
                        </h2>
                        <p className={styles.desc}>
                            Six layers of automated security ensure no vulnerable contract ever
                            reaches production. Every step is logged and auditable via event sourcing.
                        </p>

                        <div className={styles.metrics}>
                            {[
                                { value: '6', label: 'Security Layers' },
                                { value: '0', label: 'Vulnerabilities Deployed' },
                                { value: '100%', label: 'Audit Coverage' },
                            ].map((m) => (
                                <div key={m.label} className={styles.metric}>
                                    <span className={styles.metricValue}>{m.value}</span>
                                    <span className={styles.metricLabel}>{m.label}</span>
                                </div>
                            ))}
                        </div>
                    </motion.div>

                    {/* Right: Security layers */}
                    <motion.div
                        className={styles.layers}
                        initial={{ opacity: 0, x: 40 }}
                        animate={isInView ? { opacity: 1, x: 0 } : {}}
                        transition={{ duration: 0.8, delay: 0.2 }}
                    >
                        {securityLayers.map((layer, i) => (
                            <motion.div
                                key={layer.title}
                                className={styles.layer}
                                initial={{ opacity: 0, y: 20 }}
                                animate={isInView ? { opacity: 1, y: 0 } : {}}
                                transition={{ delay: 0.4 + i * 0.1 }}
                                whileHover={{ x: 8, transition: { duration: 0.2 } }}
                            >
                                <div className={styles.layerIcon}>{layer.icon}</div>
                                <div className={styles.layerContent}>
                                    <h4 className={styles.layerTitle}>{layer.title}</h4>
                                    <p className={styles.layerDesc}>{layer.desc}</p>
                                </div>
                                <div className={styles.layerStatus}>
                                    <div className={styles.statusPulse} />
                                    <span>Active</span>
                                </div>
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </div>
        </section>
    );
}
