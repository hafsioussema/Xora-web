'use client';

import { ShieldCheck, ShieldAlert, Activity } from 'lucide-react';
import styles from './AuditWidget.module.css';

interface Props {
  data: any;
}

export default function AuditWidget({ data }: Props) {
  if (!data || !data.categories) {
    return <div className={styles.container}>No audit data available.</div>;
  }

  const { overallScore, badge, badgeColor, categories, vulnerabilities } = data;

  return (
    <div className={styles.container} style={{ '--badge-color': badgeColor } as React.CSSProperties}>
      <div className={styles.header}>
        <div className={styles.scoreCircle}>
          <span className={styles.scoreValue}>{overallScore}</span>
        </div>
        <div className={styles.titleInfo}>
          <h4 className={styles.title}>Omni-Chain Security Audit</h4>
          <div className={styles.badge} style={{ color: badgeColor, borderColor: badgeColor }}>
            {badge === 'Safe' ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />} {badge}
          </div>
        </div>
      </div>

      <div className={styles.summary}>
        {data.summary}
      </div>

      <div className={styles.categoriesGrid}>
        {categories.slice(0, 4).map((cat: any, i: number) => (
          <div key={i} className={styles.categoryCard}>
            <div className={styles.catHeader}>
              <span>{cat.icon} {cat.category}</span>
              <span className={styles.catScore}>{cat.score}/100</span>
            </div>
            <div className={styles.catProgressBg}>
              <div 
                className={styles.catProgressFill} 
                style={{ 
                  width: `${cat.score}%`,
                  background: cat.score > 80 ? '#00e676' : cat.score > 50 ? '#ffab00' : '#ff1744'
                }} 
              />
            </div>
          </div>
        ))}
      </div>

      {vulnerabilities && vulnerabilities.length > 0 && (
        <div className={styles.vulnBox}>
          <div className={styles.vulnBoxHeader}>
             <Activity size={14} /> Detected Vulnerabilities ({vulnerabilities.length})
          </div>
          <ul className={styles.vulnList}>
            {vulnerabilities.slice(0, 3).map((v: any, i: number) => (
              <li key={i} className={styles.vulnItem}>
                <span className={styles.vulnSeverity} style={{ 
                    color: v.severity === 'critical' || v.severity === 'high' ? '#ff1744' : '#ffab00' 
                }}>
                  [{v.severity.toUpperCase()}]
                </span> {v.title}
              </li>
            ))}
            {vulnerabilities.length > 3 && (
              <li className={styles.vulnMore}>+ {vulnerabilities.length - 3} more issues</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
