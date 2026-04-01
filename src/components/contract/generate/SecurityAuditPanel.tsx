'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { SecurityAuditResult, Vulnerability, auditContract } from '@/lib/api/integration';
import { Coins } from 'lucide-react';
import { useHederaWeb3 } from '@/context/hedera-web3';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import { toast } from 'sonner';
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

  const { wallet, getAccountBalance } = useHederaWeb3();
  const [pctBalance, setPctBalance] = useState<number>(0);
  const [showBuyModal, setShowBuyModal] = useState(false);

  const refreshPctBalance = useCallback(async () => {
    try {
      if (wallet?.isConnected) {
        const bal = await getAccountBalance();
        setPctBalance(Number(bal.pctBalance) || 0);
      } else {
        const token = localStorage.getItem('access_token');
        if (token) {
           const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/auth/profile`, {
             headers: { Authorization: `Bearer ${token}` }
           });
           const data = await res.json();
           setPctBalance(Number(data.pctBalance) || 0);
        }
      }
    } catch {
      setPctBalance(0);
    }
  }, [wallet?.isConnected, getAccountBalance]);

  useEffect(() => {
    refreshPctBalance();
  }, [refreshPctBalance, showBuyModal]);

  const handleRunAudit = async () => {
    if (!code) return;
    
    // Check balance
    const lines = code.split('\n').filter(l => l.trim()).length;
    const cost = Math.max(10, Math.ceil(lines * 0.10));
    
    if (pctBalance < cost) {
      toast.error(`Insufficient PCT balance. You need ${cost} PCT to audit this contract.`);
      setShowBuyModal(true);
      return;
    }

    setIsAuditing(true);
    console.log('[Audit] Starting audit...', { contractName, lines, cost });
    
    try {
      const result = await auditContract(code, contractName);
      console.log('[Audit] Result received:', result);
      
      if (!result) {
        throw new Error('No result returned from audit');
      }
      
      if (result.pctNewBalance !== undefined) {
         setPctBalance(result.pctNewBalance);
      }
      toast.success(`Audit complete! Score: ${result.overallScore}/100`);
      setAudit(result);
      onAuditComplete?.(result);
    } catch (error: any) {
      console.error('[Audit] Error:', error);
      if (error.message && error.message.toLowerCase().includes('balance')) {
        setShowBuyModal(true);
      }
      toast.error(error.message || 'Audit failed');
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

      <BuyCoinsModal isOpen={showBuyModal} onClose={() => setShowBuyModal(false)} />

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
          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          {isAuditing ? (
            <>
              <span className={styles.spinner} />
              Auditing...
            </>
          ) : (
            <>
              🔍 {audit ? 'Re-Audit' : 'Run Audit'}
              {code && (
                <span style={{ fontSize: '0.75rem', opacity: 0.8, backgroundColor: 'rgba(0,0,0,0.15)', padding: '2px 6px', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                  <Coins size={10} /> {Math.max(10, Math.ceil(code.split('\n').filter(l => l.trim()).length * 0.10))}
                </span>
              )}
            </>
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

      {/* Debug: Show raw audit state */}
      {audit && (
        <div style={{ padding: '10px', background: '#1a1a2e', borderRadius: '8px', marginBottom: '10px', fontSize: '12px', fontFamily: 'monospace' }}>
          <div>Debug: Audit received</div>
          <div>Score: {audit.overallScore}</div>
          <div>Vulns: {audit.vulnerabilities?.length}</div>
          <div>Badge: {audit.badge}</div>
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
