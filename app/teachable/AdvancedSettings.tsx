'use client';

import { useState } from 'react';
import { Settings, ChevronDown, ChevronUp, Zap, Target, Crosshair } from 'lucide-react';
import styles from './teachable.module.css';

export interface HyperParams {
    epochs: number;
    learningRate: number;
    batchSize: number;
}

interface AdvancedSettingsProps {
    params: HyperParams;
    onChange: (params: HyperParams) => void;
    disabled?: boolean;
}

const PRESETS: { label: string; icon: React.ReactNode; params: HyperParams; desc: string }[] = [
    { label: 'Fast', icon: <Zap size={14} />, params: { epochs: 10, learningRate: 0.01, batchSize: 32 }, desc: 'Quick results, lower accuracy' },
    { label: 'Balanced', icon: <Target size={14} />, params: { epochs: 50, learningRate: 0.001, batchSize: 16 }, desc: 'Good trade-off' },
    { label: 'Accurate', icon: <Crosshair size={14} />, params: { epochs: 200, learningRate: 0.0001, batchSize: 16 }, desc: 'Best accuracy, slower training' },
];

const LR_OPTIONS = [0.1, 0.01, 0.001, 0.0001, 0.00001];
const BATCH_OPTIONS = [8, 16, 32, 64, 128];

export default function AdvancedSettings({ params, onChange, disabled }: AdvancedSettingsProps) {
    const [isOpen, setIsOpen] = useState(false);

    const activePreset = PRESETS.find(
        p => p.params.epochs === params.epochs && p.params.learningRate === params.learningRate && p.params.batchSize === params.batchSize
    );

    return (
        <div className={styles.advancedPanel}>
            <button
                className={styles.advancedToggle}
                onClick={() => setIsOpen(!isOpen)}
                disabled={disabled}
            >
                <div className={styles.advancedToggleLeft}>
                    <Settings size={16} />
                    <span>Advanced Settings</span>
                    {activePreset && <span className={styles.presetBadge}>{activePreset.label}</span>}
                </div>
                {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {isOpen && (
                <div className={styles.advancedBody}>
                    {/* Presets */}
                    <div className={styles.presetsRow}>
                        {PRESETS.map(preset => (
                            <button
                                key={preset.label}
                                className={`${styles.presetBtn} ${activePreset?.label === preset.label ? styles.presetActive : ''}`}
                                onClick={() => onChange(preset.params)}
                                title={preset.desc}
                                disabled={disabled}
                            >
                                {preset.icon}
                                {preset.label}
                            </button>
                        ))}
                    </div>

                    {/* Epochs Slider */}
                    <div className={styles.paramGroup}>
                        <div className={styles.paramHeader}>
                            <label className={styles.paramLabel}>Epochs</label>
                            <span className={styles.paramValue}>{params.epochs}</span>
                        </div>
                        <input
                            type="range"
                            min={1}
                            max={300}
                            value={params.epochs}
                            onChange={e => onChange({ ...params, epochs: parseInt(e.target.value) })}
                            className={styles.slider}
                            disabled={disabled}
                        />
                        <div className={styles.sliderLabels}>
                            <span>1</span>
                            <span>300</span>
                        </div>
                    </div>

                    {/* Learning Rate */}
                    <div className={styles.paramGroup}>
                        <div className={styles.paramHeader}>
                            <label className={styles.paramLabel}>Learning Rate</label>
                            <span className={styles.paramValue}>{params.learningRate}</span>
                        </div>
                        <div className={styles.chipRow}>
                            {LR_OPTIONS.map(lr => (
                                <button
                                    key={lr}
                                    className={`${styles.chip} ${params.learningRate === lr ? styles.chipActive : ''}`}
                                    onClick={() => onChange({ ...params, learningRate: lr })}
                                    disabled={disabled}
                                >
                                    {lr}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Batch Size */}
                    <div className={styles.paramGroup}>
                        <div className={styles.paramHeader}>
                            <label className={styles.paramLabel}>Batch Size</label>
                            <span className={styles.paramValue}>{params.batchSize}</span>
                        </div>
                        <div className={styles.chipRow}>
                            {BATCH_OPTIONS.map(bs => (
                                <button
                                    key={bs}
                                    className={`${styles.chip} ${params.batchSize === bs ? styles.chipActive : ''}`}
                                    onClick={() => onChange({ ...params, batchSize: bs })}
                                    disabled={disabled}
                                >
                                    {bs}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
