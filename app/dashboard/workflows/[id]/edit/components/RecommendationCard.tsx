'use client';

import { useState } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import styles from '../editor.module.css';

interface RecommendationCardProps {
  recommendation: any;
  onApply: (rec: any) => Promise<void>;
}

export function RecommendationCard({
  recommendation,
  onApply,
}: RecommendationCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [applying, setApplying] = useState(false);

  const handleApply = async () => {
    setApplying(true);
    try {
      await onApply(recommendation);
    } finally {
      setApplying(false);
    }
  };

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'High':
        return '#ef4444';
      case 'Medium':
        return '#f59e0b';
      case 'Low':
        return '#3b82f6';
      default:
        return '#6b7280';
    }
  };

  const getEffortColor = (effort: string) => {
    switch (effort) {
      case 'Easy':
        return '#10b981';
      case 'Medium':
        return '#f59e0b';
      case 'Hard':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  };

  return (
    <div className={styles.recommendationCard}>
      {/* Card Header */}
      <div
        className={styles.cardHeader}
        onClick={() => setExpanded(!expanded)}
        style={{ cursor: 'pointer' }}
      >
        <div className={styles.cardTitleSection}>
          <h3 className={styles.cardTitle}>{recommendation.title}</h3>
          <span
            className={styles.cardBadge}
            style={{ backgroundColor: `${getImpactColor(recommendation.impact)}20` }}
          >
            {recommendation.impact} Impact
          </span>
        </div>
        <ChevronDown
          size={20}
          className={styles.cardChevron}
          style={{
            transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s',
          }}
        />
      </div>

      {/* Card Description (always visible) */}
      <p className={styles.cardDescription}>{recommendation.description}</p>

      {/* Expanded Content */}
      {expanded && (
        <div className={styles.cardExpandedContent}>
          {/* Stats */}
          <div className={styles.cardStats}>
            <div className={styles.statBadge}>
              <span className={styles.statLabel}>Impact</span>
              <span
                className={styles.statValue}
                style={{ color: getImpactColor(recommendation.impact) }}
              >
                {recommendation.impactScore}/10
              </span>
            </div>
            <div className={styles.statBadge}>
              <span className={styles.statLabel}>Effort</span>
              <span
                className={styles.statValue}
                style={{ color: getEffortColor(recommendation.effort) }}
              >
                {recommendation.effort}
              </span>
            </div>
            {recommendation.estimatedSavings && (
              <div className={styles.statBadge}>
                <span className={styles.statLabel}>Savings</span>
                <span className={styles.statValue}>{recommendation.estimatedSavings}</span>
              </div>
            )}
          </div>

          {/* Why This Helps */}
          <div className={styles.whyThisHelps}>
            <p className={styles.whyThisHelpsTitle}>Why This Helps:</p>
            <p className={styles.whyThisHelpsText}>{recommendation.whyThisHelps}</p>
          </div>

          {/* Preview */}
          {recommendation.preview && (
            <div className={styles.cardPreview}>
              <p className={styles.previewTitle}>What will change:</p>
              <ul className={styles.previewList}>
                {recommendation.preview.changes.map((change: string, idx: number) => (
                  <li key={idx} className={styles.previewItem}>
                    {change}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Actions */}
          <div className={styles.cardActions}>
            <button
              className={styles.applyBtn}
              onClick={handleApply}
              disabled={applying}
            >
              {applying ? (
                <>
                  <Loader2 size={14} className="animate-spin" /> Applying...
                </>
              ) : (
                'Apply'
              )}
            </button>
            <button
              className={styles.dismissBtn}
              onClick={() => setExpanded(false)}
              disabled={applying}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
