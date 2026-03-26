'use client';

import { useState } from 'react';
import styles from '../editor.module.css';
import { RecommendationCard } from './RecommendationCard';

interface RecommendationsCarouselProps {
  categorized: any;
  onApplySingle: (rec: any) => Promise<void>;
}

export function RecommendationsCarousel({
  categorized,
  onApplySingle,
}: RecommendationsCarouselProps) {
  const [activeCategory, setActiveCategory] = useState<string>('security');

  const categories = [
    { id: 'security', label: 'Security', icon: '🔒' },
    { id: 'performance', label: 'Performance', icon: '⚡' },
    { id: 'cost', label: 'Cost', icon: '💰' },
    { id: 'error-handling', label: 'Error Handling', icon: '⚠️' },
    { id: 'efficiency', label: 'Efficiency', icon: '✨' },
  ];

  const recommendations = categorized[activeCategory] || [];

  return (
    <div className={styles.carouselContainer}>
      {/* Category Tabs */}
      <div className={styles.categoryTabs}>
        {categories.map((cat) => {
          const count = categorized[cat.id]?.length || 0;
          return (
            <button
              key={cat.id}
              className={`${styles.categoryTab} ${activeCategory === cat.id ? styles.active : ''}`}
              onClick={() => setActiveCategory(cat.id)}
              title={`${cat.label} (${count})`}
            >
              <span className={styles.categoryTabIcon}>{cat.icon}</span>
              <span className={styles.categoryTabLabel}>{cat.label}</span>
              {count > 0 && (
                <span className={styles.categoryTabCount}>{count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Recommendations List */}
      <div className={styles.recommendationsList}>
        {recommendations.length === 0 ? (
          <div className={styles.emptyState}>
            <p className={styles.emptyStateTitle}>No recommendations</p>
            <p className={styles.emptyStateText}>
              Your workflow is well-optimized in this category!
            </p>
          </div>
        ) : (
          recommendations.map((rec: any, idx: number) => (
            <RecommendationCard
              key={rec.id || idx}
              recommendation={rec}
              onApply={onApplySingle}
            />
          ))
        )}
      </div>
    </div>
  );
}
