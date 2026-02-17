import React from 'react';
import { motion } from 'framer-motion';
import { Bot, Zap, Check } from 'lucide-react';
import styles from './GenerationModeSelector.module.css';

interface Props {
    mode: 'ai' | 'template';
    onChange: (mode: 'ai' | 'template') => void;
}

export default function GenerationModeSelector({ mode, onChange }: Props) {
    return (
        <div className={styles.container}>
            <h3 className={styles.title}>Generation Strategy</h3>

            <div className={styles.grid}>
                {/* Template Mode Option */}
                <motion.div
                    className={`${styles.option} ${mode === 'template' ? styles.active : ''}`}
                    onClick={() => onChange('template')}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                >
                    <div className={styles.iconWrapper} style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
                        <Zap size={24} />
                    </div>
                    <div className={styles.content}>
                        <div className={styles.header}>
                            <span className={styles.optionTitle}>Standard Template</span>
                            {mode === 'template' && <Check size={16} className={styles.check} />}
                        </div>
                        <p className={styles.description}>
                            Use pre-audited, secure templates. Instant & 100% reliable. Best for ERC20, NFT, DAO.
                        </p>
                    </div>
                </motion.div>

                {/* AI Mode Option */}
                <motion.div
                    className={`${styles.option} ${mode === 'ai' ? styles.active : ''}`}
                    onClick={() => onChange('ai')}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                >
                    <div className={styles.iconWrapper} style={{ background: 'rgba(139, 92, 246, 0.1)', color: '#8b5cf6' }}>
                        <Bot size={24} />
                    </div>
                    <div className={styles.content}>
                        <div className={styles.header}>
                            <span className={styles.optionTitle}>Custom AI</span>
                            {mode === 'ai' && <Check size={16} className={styles.check} />}
                        </div>
                        <p className={styles.description}>
                            Generate custom logic from scratch. Flexible but slower. Best for unique requirements.
                        </p>
                    </div>
                </motion.div>
            </div>
        </div>
    );
}
