'use client';

import { Download } from 'lucide-react';
import styles from '../editor.module.css';

interface AnalysisSummaryProps {
  result: any;
  onGeneratePDF: () => Promise<void>;
}

export function AnalysisSummary({ result, onGeneratePDF }: AnalysisSummaryProps) {
  const { scores, summary, stats, recommendations } = result;

  const categoryLabels = {
    security: 'Security',
    performance: 'Performance',
    cost: 'Cost',
    errorhandling: 'Error Handling',
    efficiency: 'Efficiency',
  };

  const getCategoryColor = (score: number) => {
    if (score >= 8) return '#10b981'; // green
    if (score >= 6) return '#f59e0b'; // amber
    return '#ef4444'; // red
  };

  return (
    <div className={styles.analysisSummaryContainer}>
      {/* Overall Score */}
      <div className={styles.overallScoreCard}>
        <div className={styles.overallScoreCircle}>
          <div className={styles.overallScoreNumber}>{scores.overall}</div>
          <div className={styles.overallScoreLabel}>/ 10</div>
        </div>
        <div className={styles.overallScoreText}>
          <p className={styles.overallScoreTitle}>Overall Optimization Score</p>
          <p className={styles.overallScoreSubtext}>
            {scores.overall >= 8
              ? 'Great! Your workflow is well optimized.'
              : scores.overall >= 6
              ? 'Good. There are some opportunities for improvement.'
              : 'Consider implementing the recommendations below.'}
          </p>
        </div>
      </div>

      {/* Category Scores Grid */}
      <div className={styles.categoryScoresGrid}>
        {Object.entries(categoryLabels).map(([key, label]) => {
          const scoreKey = key as keyof typeof scores;
          const score = scores[scoreKey] || 0;
          const color = getCategoryColor(score);

          return (
            <div key={key} className={styles.categoryScoreCard}>
              <div className={styles.categoryScoreCircle}>
                <svg width="80" height="80" style={{ transform: 'rotate(-90deg)' }}>
                  <circle
                    cx="40"
                    cy="40"
                    r="36"
                    fill="none"
                    stroke="rgba(255,255,255,0.1)"
                    strokeWidth="4"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="36"
                    fill="none"
                    stroke={color}
                    strokeWidth="4"
                    strokeDasharray={`${(score / 10) * 226.19} 226.19`}
                    style={{ transition: 'stroke-dasharray 0.3s' }}
                  />
                </svg>
                <div className={styles.categoryScoreNumber}>{score}</div>
              </div>
              <p className={styles.categoryScoreLabel}>{label}</p>
            </div>
          );
        })}
      </div>

      {/* Summary */}
      <div className={styles.summaryBox}>
        <p className={styles.summaryTitle}>Summary</p>
        <p className={styles.summaryText}>{summary}</p>
      </div>

      {/* Stats */}
      {stats && (
        <div className={styles.statsBox}>
          <div className={styles.statItem}>
            <span className={styles.statLabel}>Total Recommendations</span>
            <span className={styles.statValue}>{stats.totalRecommendations}</span>
          </div>
          {stats.estimatedMonthlySavings && (
            <div className={styles.statItem}>
              <span className={styles.statLabel}>Est. Monthly Savings</span>
              <span className={styles.statValue}>${stats.estimatedMonthlySavings}</span>
            </div>
          )}
          {stats.criticalSecurityIssues > 0 && (
            <div className={styles.statItem}>
              <span className={styles.statLabel}>Security Issues</span>
              <span className={styles.statValue}>{stats.criticalSecurityIssues}</span>
            </div>
          )}
        </div>
      )}

      {/* Generate PDF Button */}
      <button
        className={styles.generatePdfButton}
        onClick={onGeneratePDF}
      >
        <Download size={16} /> Download Report
      </button>
    </div>
  );
}
