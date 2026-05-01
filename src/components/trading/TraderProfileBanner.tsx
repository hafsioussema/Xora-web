'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronRight, Sparkles, X } from 'lucide-react';
import { useAuthStore } from '@/context/auth';
import styles from './trader-profile-banner.module.css';

const BANNER_DISMISSED_PREFIX = 'trader_profile_banner_dismissed';
const BANNER_DISMISSED_AT_PREFIX = 'trader_profile_banner_dismissed_at';
const BANNER_FALLBACK_SESSIONS_PREFIX = 'trader_profile_banner_sessions_fallback';

const LEVEL_OPTIONS = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'expert', label: 'Expert' },
] as const;

const MARKET_OPTIONS = [
  { value: 'crypto', label: 'Crypto' },
  { value: 'defi', label: 'DeFi' },
  { value: 'nft', label: 'NFT' },
  { value: 'stablecoins', label: 'Stablecoins' },
  { value: 'l2', label: 'L2' },
] as const;

const RISK_OPTIONS = [
  { value: 'conservative', label: 'Conservative' },
  { value: 'medium', label: 'Medium' },
  { value: 'aggressive', label: 'Aggressive' },
] as const;

function storageKey(prefix: string, walletAddress?: string | null) {
  return `${prefix}:${(walletAddress || 'anonymous').toLowerCase()}`;
}

export default function TraderProfileBanner() {
  const user = useAuthStore((state) => state.user);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const [isHydrated, setIsHydrated] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<UserLevel>('beginner');
  const [selectedMarkets, setSelectedMarkets] = useState<string[]>(['crypto']);
  const [selectedRisk, setSelectedRisk] = useState<RiskTolerance>('medium');
  const sessionRecordedRef = useRef<string | null>(null);

  type UserLevel = 'beginner' | 'intermediate' | 'expert';
  type RiskTolerance = 'conservative' | 'medium' | 'aggressive';

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const walletKey = user?.walletAddress || 'anonymous';
    if (sessionRecordedRef.current === walletKey) {
      setIsHydrated(true);
      return;
    }
    sessionRecordedRef.current = walletKey;

    const bannerKey = storageKey(BANNER_DISMISSED_PREFIX, user?.walletAddress);
    const sessionKey = storageKey(BANNER_FALLBACK_SESSIONS_PREFIX, user?.walletAddress);
    const dismissedAtKey = storageKey(BANNER_DISMISSED_AT_PREFIX, user?.walletAddress);

    const backendSessions = Number(user?.sessionCount || 0);
    const fallbackSessions = Number(localStorage.getItem(sessionKey) || '0') + 1;
    localStorage.setItem(sessionKey, String(fallbackSessions));
    const currentSessions = backendSessions > 0 ? backendSessions : fallbackSessions;
    setSessionCount(currentSessions);

    let wasDismissed = localStorage.getItem(bannerKey) === 'true';
    // DEV: Comment out 3-session snooze for development
    // if (wasDismissed) {
    //   const dismissedAt = Number(localStorage.getItem(dismissedAtKey) || String(currentSessions));
    //   const sessionsSinceDismiss = currentSessions - dismissedAt;
    //   if (sessionsSinceDismiss >= 3) {
    //     wasDismissed = false;
    //     localStorage.setItem(bannerKey, 'false');
    //   }
    // }
    setDismissed(wasDismissed);

    const inferredLevel = user?.walletAnalysis?.inferredLevel as UserLevel | undefined;
    const inferredRisk = user?.walletAnalysis?.inferredRiskTolerance as RiskTolerance | undefined;
    const inferredMarkets = user?.walletAnalysis?.inferredPreferredMarkets || [];

    setSelectedLevel((user?.traderLevel as UserLevel) || inferredLevel || 'beginner');
    setSelectedMarkets((user?.preferredMarkets && user.preferredMarkets.length > 0) ? user.preferredMarkets : (inferredMarkets.length > 0 ? inferredMarkets : ['crypto']));
    setSelectedRisk((user?.riskTolerance as RiskTolerance) || inferredRisk || 'medium');
    setIsHydrated(true);
  }, [user]);

  const shouldShow = Boolean(
    isHydrated
    && user
    && !user.onboardingComplete
    && !dismissed
    && sessionCount > 0,
  );

  if (!isHydrated || !shouldShow) return null;

  const toggleMarket = (market: string) => {
    setSelectedMarkets((current) => {
      if (current.includes(market)) {
        const next = current.filter((item) => item !== market);
        return next.length > 0 ? next : ['crypto'];
      }
      return [...current, market];
    });
  };

  const handleDismiss = () => {
    if (typeof window !== 'undefined') {
      const bannerKey = storageKey(BANNER_DISMISSED_PREFIX, user?.walletAddress);
      const dismissedAtKey = storageKey(BANNER_DISMISSED_AT_PREFIX, user?.walletAddress);
      localStorage.setItem(bannerKey, 'true');
      localStorage.setItem(dismissedAtKey, String(sessionCount));
    }
    setDismissed(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setSubmitMessage(null);
    try {
      await updateProfile({
        traderLevel: selectedLevel,
        preferredMarkets: selectedMarkets,
        riskTolerance: selectedRisk,
        onboardingComplete: true,
      });
      if (typeof window !== 'undefined') {
        const bannerKey = storageKey(BANNER_DISMISSED_PREFIX, user?.walletAddress);
        localStorage.setItem(bannerKey, 'true');
      }
      setDismissed(true);
      setSubmitMessage('Profile saved');
    } catch (error) {
      setSubmitMessage(error instanceof Error ? error.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className={styles.modalBackdrop} />
      <section className={styles.modal} aria-label="Trader profile setup" role="dialog" aria-modal="true">
        <div className={styles.bannerGlow} />
        <div className={styles.bannerBody}>
        <div className={styles.bannerHeader}>
          <div className={styles.bannerTitleRow}>
            <div className={styles.bannerIcon}>
              <Sparkles size={16} />
            </div>
            <div>
              <h3 className={styles.bannerTitle}>Personalize your assistant</h3>
              <p className={styles.bannerSubtitle}>
                Wallet-first defaults are active. You can refine the profile in 3 quick clicks.
              </p>
            </div>
          </div>
          <button type="button" className={styles.bannerDismiss} onClick={handleDismiss} aria-label="Dismiss profile banner">
            <X size={16} />
          </button>
        </div>

        <div className={styles.bannerGrid}>
          <div className={styles.bannerSection}>
            <span className={styles.sectionLabel}>Trader level</span>
            <div className={styles.pillRow}>
              {LEVEL_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`${styles.pill} ${selectedLevel === option.value ? styles.pillActive : ''}`}
                  onClick={() => setSelectedLevel(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.bannerSection}>
            <span className={styles.sectionLabel}>Preferred markets</span>
            <div className={styles.pillRow}>
              {MARKET_OPTIONS.map((option) => {
                const active = selectedMarkets.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`${styles.pill} ${active ? styles.pillActive : ''}`}
                    onClick={() => toggleMarket(option.value)}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.bannerSection}>
            <span className={styles.sectionLabel}>Risk tolerance</span>
            <div className={styles.pillRow}>
              {RISK_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`${styles.pill} ${selectedRisk === option.value ? styles.pillActive : ''}`}
                  onClick={() => setSelectedRisk(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={styles.bannerFooter}>
          <div className={styles.bannerHint}>
            <Check size={14} />
            <span>Signals adapt automatically even if you skip this step.</span>
          </div>
          <div className={styles.bannerActions}>
            <Link href="/trading-assistant/profile" className={styles.bannerSecondary}>
              View behavior analysis
            </Link>
            <button type="button" className={styles.bannerSecondary} onClick={handleDismiss}>
              Not now
            </button>
            <button type="button" className={styles.bannerPrimary} onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save profile'}
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {submitMessage && <p className={styles.bannerMessage}>{submitMessage}</p>}
      </div>
    </section>
    </>
  );
}