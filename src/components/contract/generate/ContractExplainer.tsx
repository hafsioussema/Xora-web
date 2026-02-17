'use client';

import { motion } from 'framer-motion';
import { BookOpen, Lightbulb } from 'lucide-react';
import styles from './ContractExplainer.module.css';
import { AnalysisResponse } from '@/types/analysis';
import { CodeGenerationResponse } from '@/lib/api/integration';

interface Props {
    currentStep: number;
    analysisData?: AnalysisResponse | null;
    codeGeneration?: CodeGenerationResponse | null;
}

export default function ContractExplainer({ currentStep, analysisData, codeGeneration }: Props) {
    if (!analysisData && !codeGeneration) return null;

    const contractName = codeGeneration?.codeGeneration?.blueprint?.contractName || 'Smart Contract';
    const features = analysisData?.features || [];
    const description = codeGeneration?.codeGeneration?.blueprint?.description || analysisData?.summary || 'No description available.';

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <BookOpen size={14} className={styles.headerIcon} />
                <span>Explain Contract</span>
            </div>

            <div className={styles.content}>
                <div className={styles.section}>
                    <span className={styles.label}>Core Functionality</span>
                    <p>This contract <strong>{contractName}</strong> is designed to: {description}</p>
                </div>

                {features.length > 0 && (
                    <div className={styles.section}>
                        <span className={styles.label}>Features Detected</span>
                        <ul className={styles.list}>
                            {features.map((feature, i) => (
                                <li key={i}>
                                    <Lightbulb size={12} className={styles.bulletIcon} />
                                    <span><strong>{feature}</strong></span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </div>
    );
}
