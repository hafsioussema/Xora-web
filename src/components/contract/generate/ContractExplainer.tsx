'use client';

import { motion } from 'framer-motion';
import { BookOpen, Lightbulb } from 'lucide-react';
import styles from './ContractExplainer.module.css';

interface Props {
    currentStep: number;
}

export default function ContractExplainer({ currentStep }: Props) {
    if (currentStep < 3) return null;

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <BookOpen size={14} className={styles.headerIcon} />
                <span>Explain Contract</span>
            </div>

            <div className={styles.content}>
                <div className={styles.section}>
                    <span className={styles.label}>Core Functionality</span>
                    <p>This contract creates a new token named <strong>PromptToken (PCT)</strong>. It follows the <strong>ERC20</strong> standard, meaning it works with all compatible wallets and exchanges.</p>
                </div>

                <div className={styles.section}>
                    <span className={styles.label}>Control Features</span>
                    <ul className={styles.list}>
                        <li>
                            <Lightbulb size={12} className={styles.bulletIcon} />
                            <span><strong>Burnable:</strong> Token holders can destroy their tokens to reduce total supply.</span>
                        </li>
                        <li>
                            <Lightbulb size={12} className={styles.bulletIcon} />
                            <span><strong>Ownable:</strong> Only you (the deployer) can mint more tokens initially.</span>
                        </li>
                    </ul>
                </div>
            </div>
        </div>
    );
}
