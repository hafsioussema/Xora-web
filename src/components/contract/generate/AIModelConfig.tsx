'use client';

import { motion } from 'framer-motion';
import { Bot, Key, Settings2 } from 'lucide-react';
import styles from './AIModelConfig.module.css';

interface Props {
    selectedModel: string;
    onSelect: (model: string) => void;
}

export default function AIModelConfig({ selectedModel, onSelect }: Props) {
    const models = [
        { id: 'gpt-4o', name: 'GPT-4o', provider: 'OpenAI', speed: 'Fast', cost: '$$' },
        { id: 'claude-3-opus', name: 'Claude 3 Opus', provider: 'Anthropic', speed: 'Slow', cost: '$$$' },
        { id: 'deepseek-coder', name: 'DeepSeek Coder', provider: 'DeepSeek', speed: 'Fast', cost: '$' },
    ];

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <Settings2 size={14} className={styles.headerIcon} />
                <span>Model Configuration</span>
            </div>

            <div className={styles.models}>
                {models.map((model) => (
                    <button
                        key={model.id}
                        className={`${styles.modelBtn} ${selectedModel === model.id ? styles.selected : ''}`}
                        onClick={() => onSelect(model.id)}
                    >
                        <div className={styles.modelIcon}>
                            <Bot size={16} />
                        </div>
                        <div className={styles.modelInfo}>
                            <span className={styles.modelName}>{model.name}</span>
                            <span className={styles.modelProvider}>{model.provider}</span>
                        </div>
                        <div className={styles.modelTags}>
                            <span className={styles.tag}>{model.speed}</span>
                            <span className={styles.tag}>{model.cost}</span>
                        </div>
                    </button>
                ))}
            </div>

            <div className={styles.apiKey}>
                <div className={styles.keyLabel}>
                    <Key size={12} />
                    <span>API Key (Optional)</span>
                </div>
                <input
                    type="password"
                    placeholder="sk-..."
                    className={styles.keyInput}
                />
                <span className={styles.keyHelp}>Leave empty to use platform credits</span>
            </div>
        </div>
    );
}
