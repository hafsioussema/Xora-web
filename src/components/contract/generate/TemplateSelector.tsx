'use client';

import { motion } from 'framer-motion';
import { Database, Check, Star } from 'lucide-react';
import styles from './TemplateSelector.module.css';

interface Template {
    name: string;
    type: string;
    match: number;
    tags: string[];
    audited: boolean;
}

const templates: Template[] = [
    { name: 'ERC20 + Burnable + Ownable', type: 'Token', match: 97, tags: ['Mint', 'Burn', 'Access'], audited: true },
    { name: 'ERC20 Standard', type: 'Token', match: 82, tags: ['Basic', 'Transfer'], audited: true },
    { name: 'ERC721 NFT Collection', type: 'NFT', match: 35, tags: ['Mint', 'Metadata'], audited: true },
    { name: 'DAO Governance', type: 'DAO', match: 18, tags: ['Vote', 'Proposal'], audited: true },
];

interface Props {
    selected: string;
    onSelect: (name: string) => void;
}

export default function TemplateSelector({ selected, onSelect }: Props) {
    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <Database size={14} className={styles.headerIcon} />
                <span>RAG Template Selection</span>
            </div>

            <div className={styles.templates}>
                {templates.map((tpl, i) => (
                    <motion.button
                        key={tpl.name}
                        className={`${styles.template} ${selected === tpl.name ? styles.selected : ''}`}
                        onClick={() => onSelect(tpl.name)}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        whileHover={{ y: -2 }}
                    >
                        <div className={styles.tplHeader}>
                            <span className={styles.tplType}>{tpl.type}</span>
                            <span className={styles.tplMatch}>{tpl.match}% match</span>
                        </div>
                        <span className={styles.tplName}>{tpl.name}</span>
                        <div className={styles.tplTags}>
                            {tpl.tags.map((tag) => (
                                <span key={tag} className={styles.tplTag}>{tag}</span>
                            ))}
                        </div>
                        <div className={styles.tplFooter}>
                            {tpl.audited && (
                                <span className={styles.tplAudited}>
                                    <Star size={10} />
                                    Audited
                                </span>
                            )}
                            {selected === tpl.name && (
                                <motion.span
                                    className={styles.tplCheck}
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                >
                                    <Check size={12} />
                                </motion.span>
                            )}
                        </div>
                        {i === 0 && <div className={styles.bestMatch}>Best Match</div>}
                    </motion.button>
                ))}
            </div>
        </div>
    );
}
