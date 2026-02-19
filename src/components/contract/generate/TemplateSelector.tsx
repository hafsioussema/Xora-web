'use client';

import { motion } from 'framer-motion';
import { Database, Check, Star } from 'lucide-react';
import styles from './TemplateSelector.module.css';
import { SmartContractTemplate } from '@/lib/api/templates';

interface Props {
    templates: SmartContractTemplate[];
    selectedId: string | null;
    onSelect: (id: string) => void;
    isLoading?: boolean;
    matchScores?: Record<string, number>;
}

export default function TemplateSelector({ templates, selectedId, onSelect, isLoading, matchScores }: Props) {
    if (isLoading) {
        return (
            <div className={styles.container}>
                <div className={styles.header}>
                    <Database size={14} className={styles.headerIcon} />
                    <span>RAG Template Selection</span>
                </div>
                <div className={styles.emptyState}>Loading templates...</div>
            </div>
        );
    }

    if (!templates.length) {
        return (
            <div className={styles.container}>
                <div className={styles.header}>
                    <Database size={14} className={styles.headerIcon} />
                    <span>RAG Template Selection</span>
                </div>
                <div className={styles.emptyState}>No templates available.</div>
            </div>
        );
    }

    const bestMatchId = matchScores
        ? Object.keys(matchScores).reduce((best, id) =>
            matchScores[id] > (matchScores[best] || 0) ? id : best,
          Object.keys(matchScores)[0] || '')
        : '';

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <Database size={14} className={styles.headerIcon} />
                <span>RAG Template Selection</span>
            </div>

            <div className={styles.templates}>
                {templates.map((tpl, i) => (
                    <motion.button
                        key={tpl.id}
                        className={`${styles.template} ${selectedId === tpl.id ? styles.selected : ''}`}
                        onClick={() => onSelect(tpl.id)}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        whileHover={{ y: -2 }}
                    >
                        <div className={styles.tplHeader}>
                            <span className={styles.tplType}>{tpl.category}</span>
                            {typeof matchScores?.[tpl.id] === 'number' && (
                                <span className={styles.tplMatch}>{matchScores[tpl.id]}% match</span>
                            )}
                        </div>
                        <span className={styles.tplName}>{tpl.name}</span>
                        <div className={styles.tplTags}>
                            {tpl.tags.map((tag) => (
                                <span key={tag} className={styles.tplTag}>{tag}</span>
                            ))}
                        </div>
                        <div className={styles.tplFooter}>
                            {tpl.auditStatus === 'reviewed' && (
                                <span className={styles.tplAudited}>
                                    <Star size={10} />
                                    Audited
                                </span>
                            )}
                            {selectedId === tpl.id && (
                                <motion.span
                                    className={styles.tplCheck}
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                >
                                    <Check size={12} />
                                </motion.span>
                            )}
                        </div>
                        {bestMatchId && bestMatchId === tpl.id && (
                            <div className={styles.bestMatch}>Best Match</div>
                        )}
                    </motion.button>
                ))}
            </div>
        </div>
    );
}
