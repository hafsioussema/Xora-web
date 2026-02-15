'use client';

import React, { useState } from 'react';
import { SecurityAuditResult, Vulnerability, auditContract } from '@/lib/api/integration';
import styles from './SecurityAuditPanel.module.css';

interface SecurityAuditPanelProps {
  code: string | null;
  contractName?: string;
  auditResult?: SecurityAuditResult | null;
  onAuditComplete?: (result: SecurityAuditResult) => void;
}

export default function SecurityAuditPanel({
  code,
  contractName,
  auditResult: initialAudit,
  onAuditComplete,
  isExpertMode = true,
}: SecurityAuditPanelProps & { isExpertMode?: boolean }) {
  const [audit, setAudit] = useState<SecurityAuditResult | null>(initialAudit || null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [expandedVuln, setExpandedVuln] = useState<string | null>(null);

  const handleRunAudit = async () => {
    if (!code) return;
    setIsAuditing(true);
    try {
      const result = await auditContract(code, contractName);
      setAudit(result);
      onAuditComplete?.(result);
    } catch (error) {
      console.error('Audit failed:', error);
    } finally {
      setIsAuditing(false);
    }
  };

  // Update from props when auto-audit arrives
  React.useEffect(() => {
    if (initialAudit && !audit) {
      setAudit(initialAudit);
    }
  }, [initialAudit]);

  const circumference = 2 * Math.PI * 50; // radius = 50
  const strokeDashoffset = audit
    ? circumference - (audit.overallScore / 100) * circumference
    : circumference;

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#00e676';
    if (score >= 50) return '#ffab00';
    return '#ff1744';
  };

  const getBadgeClass = (badge: string) => {
    switch (badge) {
      case 'Safe': return styles.badgeSafe;
      case 'Warning': return styles.badgeWarning;
      case 'Critical': return styles.badgeCritical;
      default: return styles.badgeSafe;
    }
  };

  const getSeverityClass = (severity: string) => {
    switch (severity) {
      case 'critical': return styles.severityCritical;
      case 'high': return styles.severityHigh;
      case 'medium': return styles.severityMedium;
      case 'low': return styles.severityLow;
      case 'info': return styles.severityInfo;
      default: return styles.severityMedium;
    }
  };

  const getVulnCardClass = (severity: string) => {
    switch (severity) {
      case 'critical': return styles.vulnCardCritical;
      case 'high': return styles.vulnCardHigh;
      case 'medium': return styles.vulnCardMedium;
      case 'low': return styles.vulnCardLow;
      case 'info': return styles.vulnCardInfo;
      default: return styles.vulnCardMedium;
    }
  };

  return (
    <div className={styles.auditPanel}>
      {/* Header */}
      <div className={styles.auditHeader}>
        <div className={styles.auditTitle}>
          <span className={styles.auditTitleIcon}>🛡️</span>
          Security Audit
        </div>
        <button
          className={styles.runAuditBtn}
          onClick={handleRunAudit}
          disabled={!code || isAuditing}
        >
          {isAuditing ? (
            <>
              <span className={styles.spinner} />
              Auditing...
            </>
          ) : (
            <>🔍 {audit ? 'Re-Audit' : 'Run Audit'}</>
          )}
        </button>
      </div>

      {/* Loading State */}
      {isAuditing && (
        <div className={styles.loadingState}>
          <div className={styles.loadingSpinner} />
          <div className={styles.loadingText}>
            Analyzing contract for vulnerabilities...
          </div>
        </div>
      )}

      {/* Audit Result */}
      {audit && !isAuditing && (
        <>
          {/* Score Ring + Badge */}
          <div className={styles.scoreSection}>
            <div className={styles.scoreRing}>
              <svg viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="50" className={styles.scoreBg} />
                <circle
                  cx="60" cy="60" r="50"
                  className={styles.scoreProgress}
                  stroke={getScoreColor(audit.overallScore)}
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <div className={styles.scoreValue}>
                <span
                  className={styles.scoreNumber}
                  style={{ color: getScoreColor(audit.overallScore) }}
                >
                  {audit.overallScore}
                </span>
                <span className={styles.scoreLabel}>/100</span>
              </div>
            </div>

            <div className={styles.scoreInfo}>
              <div className={`${styles.badge} ${getBadgeClass(audit.badge)}`}>
                {audit.badge === 'Safe' && '✅'}
                {audit.badge === 'Warning' && '⚠️'}
                {audit.badge === 'Critical' && '🚨'}
                {audit.badge}
              </div>
              <div className={styles.scoreSummary}>{audit.summary}</div>
              <div className={styles.scoreMeta}>
                {audit.linesOfCode} lines &bull; {audit.vulnerabilities.length} issue(s) &bull; Audited {new Date(audit.auditedAt).toLocaleTimeString()}
              </div>
            </div>
          </div>

          {/* Expert Details */}
          {isExpertMode && (
            <>
              {/* Category Grid */}
              <div className={styles.categoriesGrid}>
                {audit.categories.map((cat) => (
                  <div key={cat.category} className={styles.categoryCard}>
                    <div className={styles.categoryIcon}>{cat.icon}</div>
                    <div className={styles.categoryName}>{cat.category}</div>
                    <div className={styles.categoryScoreBar}>
                      <div
                        className={styles.categoryScoreFill}
                        style={{
                          width: `${cat.score}%`,
                          backgroundColor: getScoreColor(cat.score),
                        }}
                      />
                    </div>
                    <div
                      className={styles.categoryScoreText}
                      style={{ color: getScoreColor(cat.score) }}
                    >
                      {cat.score}/100
                    </div>
                    {cat.findings > 0 && (
                      <div className={styles.categoryFindings}>
                        {cat.findings} finding(s)
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Vulnerabilities */}
              <div className={styles.section}>
                <div className={styles.sectionTitle}>
                  🔴 Vulnerabilities ({audit.vulnerabilities.length})
                </div>
                {audit.vulnerabilities.length === 0 ? (
                  <div className={styles.noVulns}>
                    ✨ No vulnerabilities found! Your contract looks secure.
                  </div>
                ) : (
                  <div className={styles.vulnList}>
                    {audit.vulnerabilities
                      .sort((a, b) => {
                        const order = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
                        return (order[a.severity] ?? 5) - (order[b.severity] ?? 5);
                      })
                      .map((vuln) => (
                        <div
                          key={vuln.id}
                          className={`${styles.vulnCard} ${getVulnCardClass(vuln.severity)}`}
                          onClick={() => setExpandedVuln(expandedVuln === vuln.id ? null : vuln.id)}
                        >
                          <div className={styles.vulnHeader}>
                            <span className={styles.vulnTitle}>{vuln.title}</span>
                            <span className={`${styles.severityBadge} ${getSeverityClass(vuln.severity)}`}>
                              {vuln.severity}
                            </span>
                          </div>
                          <div className={styles.vulnDescription}>{vuln.description}</div>
                          {expandedVuln === vuln.id && (
                            <>
                              <div className={styles.vulnRecommendation}>
                                <strong>Fix: </strong>{vuln.recommendation}
                              </div>
                              <div className={styles.vulnMeta}>
                                {vuln.lineNumbers && vuln.lineNumbers.length > 0 && (
                                  <span>Lines: {vuln.lineNumbers.join(', ')}</span>
                                )}
                                {vuln.cweId && <span>{vuln.cweId}</span>}
                                <span>Category: {vuln.category}</span>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* Gas Optimizations */}
              {audit.gasOptimizations.length > 0 && (
                <div className={styles.section}>
                  <div className={styles.sectionTitle}>⛽ Gas Optimizations</div>
                  <div className={styles.listItems}>
                    {audit.gasOptimizations.map((opt, i) => (
                      <div key={i} className={styles.gasItem}>{opt}</div>
                    ))}
                  </div>
                </div>
              )}

              {/* Best Practices */}
              {audit.bestPractices.length > 0 && (
                <div className={styles.section}>
                  <div className={styles.sectionTitle}>✅ Best Practices</div>
                  <div className={styles.listItems}>
                    {audit.bestPractices.map((bp, i) => (
                      <div key={i} className={styles.bestPracticeItem}>{bp}</div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* No audit yet */}
      {!audit && !isAuditing && (
        <div className={styles.noVulns}>
          Click &quot;Run Audit&quot; to analyze your contract for security vulnerabilities, gas optimizations, and best practices.
        </div>
      )}
    </div>
  );
}
