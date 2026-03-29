'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import styles from '../editor.module.css';

interface RecommendationCardProps {
  recommendation: any;
}

export function RecommendationCard({
  recommendation,
}: RecommendationCardProps) {
  const [expanded, setExpanded] = useState(false);

  const getImpactClass = (impact: string) => {
    switch (impact) {
      case 'High':
        return styles.impactHigh;
      case 'Medium':
        return styles.impactMedium;
      case 'Low':
        return styles.impactLow;
      default:
        return styles.impactDefault;
    }
  };

  const getEffortClass = (effort: string) => {
    switch (effort) {
      case 'Easy':
        return styles.effortEasy;
      case 'Medium':
        return styles.effortMedium;
      case 'Hard':
        return styles.effortHard;
      default:
        return styles.effortDefault;
    }
  };

  return (
    <div className={styles.recommendationCard}>
      {/* Card Header */}
      <div
        className={`${styles.cardHeader} ${styles.cardHeaderClickable}`}
        onClick={() => setExpanded(!expanded)}
      >
        <div className={styles.cardTitleSection}>
          <h3 className={styles.cardTitle}>{recommendation.title}</h3>
          <span
            className={`${styles.cardBadge} ${getImpactClass(recommendation.impact)}`}
          >
            {recommendation.impact} Impact
          </span>
        </div>
        <ChevronDown
          size={20}
          className={`${styles.cardChevron} ${expanded ? styles.cardChevronExpanded : styles.cardChevronCollapsed}`}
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
                className={`${styles.statValue} ${getImpactClass(recommendation.impact)}`}
              >
                {recommendation.impactScore}/10
              </span>
            </div>
            <div className={styles.statBadge}>
              <span className={styles.statLabel}>Effort</span>
              <span
                className={`${styles.statValue} ${getEffortClass(recommendation.effort)}`}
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
              className={styles.dismissBtn}
              onClick={() => setExpanded(false)}
            >
              Close Details
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
