'use client';

import Link from 'next/link';
import { ArrowRight, BrainCircuit, CheckCircle2, ShieldCheck, Sparkles, SlidersHorizontal, TrendingUp, Wallet } from 'lucide-react';
import { useAuthStore } from '@/context/auth';
import { normalizeMarkets } from './profile-shared';
import { ProfileEditor } from '@/components/social/ProfileEditor';
import styles from './profile.module.css';

function formatConfidence(confidence?: number | null) {
  if (typeof confidence !== 'number') return 'n/a';
  return `${Math.round(confidence * 100)}%`;
}

export default function TraderProfilePage() {
  const user = useAuthStore((state) => state.user);

  const inferredLevel = user?.walletAnalysis?.inferredLevel || user?.traderLevel || 'beginner';
  const inferredRisk = user?.walletAnalysis?.inferredRiskTolerance || user?.riskTolerance || 'medium';
  const inferredMarkets = normalizeMarkets(user?.walletAnalysis?.inferredPreferredMarkets || user?.preferredMarkets || []);
  const confidence = formatConfidence(user?.walletAnalysis?.confidence);
  const behaviorStyle = inferredRisk === 'aggressive' ? 'High conviction' : inferredRisk === 'conservative' ? 'Preservation-first' : 'Balanced';
  const tone = inferredLevel === 'expert' ? 'Fast, selective, and data-led' : inferredLevel === 'intermediate' ? 'Guided by signals with room to learn' : 'Gentle defaults with clear explanations';

  return (
    <main className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <p className={styles.eyebrow}>Trading Assistant</p>
          <h1 className={styles.title}>Behavior analysis</h1>
          <p className={styles.subtitle}>
            This page reads your wallet pattern first, then lets you decide if the assistant should be more strict, more active, or more cautious.
          </p>
        </div>
        <div className={styles.headerActions}>
          <Link href="/trading-assistant/profile/parameters" className={styles.primaryLink}>
            Change parameters
            <ArrowRight size={16} />
          </Link>
          <Link href="/trading-assistant" className={styles.backLink}>Back to Trading Assistant</Link>
          <Link href="/dashboard" className={styles.backLink}>Back to Dashboard</Link>
        </div>
      </div>

      <section className={`${styles.card} ${styles.heroCard}`}>
        <div className={styles.heroTopRow}>
          <div className={styles.heroIcon}>
            <Sparkles size={18} />
          </div>
          <div>
            <p className={styles.heroEyebrow}>Your current behavior snapshot</p>
            <h2 className={styles.heroTitle}>The assistant is currently tuned as {behaviorStyle.toLowerCase()}.</h2>
            <p className={styles.heroText}>
              The model is seeing a {tone.toLowerCase()} profile with {inferredMarkets.join(', ')} as the primary focus.
            </p>
          </div>
        </div>

        <div className={styles.heroSteps}>
          <div className={styles.heroStep}>
            <CheckCircle2 size={16} />
            <span>Behavior is inferred from wallet activity and saved preferences.</span>
          </div>
          <div className={styles.heroStep}>
            <CheckCircle2 size={16} />
            <span>Parameters can be changed later without losing the analysis.</span>
          </div>
          <div className={styles.heroStep}>
            <CheckCircle2 size={16} />
            <span>Alerts, backtests, and chat guidance all use the same profile.</span>
          </div>
        </div>
      </section>

      <section className={styles.metricGrid}>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Level</span>
          <strong className={styles.metricValue}>{inferredLevel}</strong>
          <span className={styles.metricNote}>How the assistant should explain trades</span>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Risk posture</span>
          <strong className={styles.metricValue}>{inferredRisk}</strong>
          <span className={styles.metricNote}>How much caution to apply by default</span>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Market focus</span>
          <strong className={styles.metricValue}>{inferredMarkets.join(', ')}</strong>
          <span className={styles.metricNote}>Markets the assistant should prioritize</span>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Confidence</span>
          <strong className={styles.metricValue}>{confidence}</strong>
          <span className={styles.metricNote}>How sure the wallet analyzer is</span>
        </article>
      </section>

      <section className={styles.twoColumnGrid}>
        <article className={styles.card}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionIcon}><BrainCircuit size={18} /></div>
            <div>
              <h2 className={styles.cardTitle}>Behavioral summary</h2>
              <p className={styles.cardSubtitle}>A readable version of what the system thinks about your trading style.</p>
            </div>
          </div>

          <div className={styles.summaryList}>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Trading style</span>
              <strong className={styles.summaryValue}>{tone}</strong>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Decision pace</span>
              <strong className={styles.summaryValue}>{behaviorStyle === 'High conviction' ? 'Fast' : behaviorStyle === 'Balanced' ? 'Measured' : 'Careful'}</strong>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Primary guidance</span>
              <strong className={styles.summaryValue}>
                {inferredRisk === 'aggressive' ? 'Tighter guardrails on size and exits' : inferredRisk === 'conservative' ? 'Protect capital before chasing upside' : 'Keep trades simple and transparent'}
              </strong>
            </div>
          </div>
        </article>

        <article className={styles.card}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionIcon}><Wallet size={18} /></div>
            <div>
              <h2 className={styles.cardTitle}>What this affects</h2>
              <p className={styles.cardSubtitle}>The same profile powers your assistant, backtests, and alerts.</p>
            </div>
          </div>

          <div className={styles.calloutStack}>
            <div className={styles.callout}>
              <ShieldCheck size={16} />
              <span>The assistant adjusts risk language and alert urgency.</span>
            </div>
            <div className={styles.callout}>
              <TrendingUp size={16} />
              <span>Market suggestions are filtered by your preferred focus.</span>
            </div>
            <div className={styles.callout}>
              <SlidersHorizontal size={16} />
              <span>Any future parameter edits stay in sync across the app.</span>
            </div>
          </div>

          <div className={styles.ctaRow}>
            <Link href="/trading-assistant/profile/parameters" className={styles.primaryLink}>
              Edit parameters
              <ArrowRight size={16} />
            </Link>
            <span className={styles.helperText}>Move to the detailed settings page.</span>
          </div>
        </article>
      </section>

      <section style={{ marginTop: 40 }}>
        <h2 className={styles.cardTitle} style={{ marginBottom: 16 }}>Social Trading Public Profile</h2>
        <ProfileEditor />
      </section>
    </main>
  );
}
