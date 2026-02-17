'use client';

import { motion } from 'framer-motion';
import { SmartContractTemplate } from '@/lib/api/templates';
import { Copy, Check, Info } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import styles from './TemplatePreview.module.css';

interface Props {
  template: SmartContractTemplate;
  code?: string;
}

export default function TemplatePreview({ template, code }: Props) {
  const [copied, setCopied] = useState(false);

  if (!template) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <p>No template selected or generated yet.</p>
        </div>
      </div>
    );
  }

  const handleCopy = async () => {
    if (!code) return;
    await navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success('Code copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const complexityColor = {
    beginner: '#10b981',
    intermediate: '#f59e0b',
    advanced: '#ef4444',
  };

  return (
    <motion.div
      className={styles.container}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      {/* Header */}
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>{template.name}</h2>
          <p className={styles.description}>{template.description}</p>
        </div>
        <div className={styles.badges}>
          <span
            className={styles.complexity}
            style={{
              borderColor: template.complexity ? complexityColor[template.complexity] : '#gray',
              color: template.complexity ? complexityColor[template.complexity] : 'gray',
            }}
          >
            {template.complexity}
          </span>
          <span className={styles.audit}>{template.auditStatus}</span>
        </div>
      </div>

      {/* Metadata */}
      <div className={styles.metadata}>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Category</span>
          <span className={styles.metaValue}>{template.category}</span>
        </div>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Version</span>
          <span className={styles.metaValue}>{template.version}</span>
        </div>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Gas Usage</span>
          <span className={styles.metaValue}>{template.estimatedGasUsage}</span>
        </div>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Parameters</span>
          <span className={styles.metaValue}>{template.parameters?.length || 0}</span>
        </div>
      </div>

      {/* Tags */}
      <div className={styles.tagsSection}>
        <h3 className={styles.sectionTitle}>Tags</h3>
        <div className={styles.tags}>
          {template.tags?.map((tag) => (
            <span key={tag} className={styles.tag}>
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Imports */}
      {template.imports?.length > 0 && (
        <div className={styles.importsSection}>
          <h3 className={styles.sectionTitle}>Required Imports</h3>
          <div className={styles.imports}>
            {template.imports.map((imp, i) => (
              <code key={i} className={styles.import}>
                {imp}
              </code>
            ))}
          </div>
        </div>
      )}

      {/* Code Preview */}
      {code && (
        <div className={styles.codeSection}>
          <div className={styles.codeSectionHeader}>
            <div>
              <h3 className={styles.sectionTitle}>Generated Code</h3>
              <p className={styles.codeInfo}>
                <Info size={14} />
                Review and edit if needed
              </p>
            </div>
            <button
              className={`${styles.copyBtn} ${copied ? styles.copied : ''}`}
              onClick={handleCopy}
            >
              {copied ? <Check size={18} /> : <Copy size={18} />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <pre className={styles.code}>
            <code>{code}</code>
          </pre>
        </div>
      )}

      {/* Parameters Description */}
      {template.parameters?.length > 0 && (
        <div className={styles.paramsSection}>
          <h3 className={styles.sectionTitle}>Parameters to Fill</h3>
          <div className={styles.paramsList}>
            {template.parameters.map((param) => (
              <div key={param.key} className={styles.paramItem}>
                <div className={styles.paramHeader}>
                  <span className={styles.paramKey}>{param.key}</span>
                  <span
                    className={`${styles.paramRequired} ${param.required ? styles.isRequired : ''}`}
                  >
                    {param.required ? 'Required' : 'Optional'}
                  </span>
                </div>
                <p className={styles.paramLabel}>{param.label}</p>
                <p className={styles.paramDesc}>{param.description}</p>
                {param.type && (
                  <span className={styles.paramType}>Type: {param.type}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
