'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Settings2, Sparkles } from 'lucide-react';
import { useAuthStore } from '@/context/auth';
import { NotificationSettings } from '@/types/auth';
import {
  CURRENCY_OPTIONS,
  DEFAULT_NOTIFICATION_SETTINGS,
  LEVEL_OPTIONS,
  MARKET_OPTIONS,
  NOTIFICATION_CHANNELS,
  RISK_OPTIONS,
  type NotificationChannel,
  type RiskTolerance,
  type TraderLevel,
  type UserCurrency,
  normalizeMarkets,
} from '../profile-shared';
import styles from '../profile.module.css';

function formatConfidence(confidence?: number | null) {
  if (typeof confidence !== 'number') return 'n/a';
  return `${Math.round(confidence * 100)}%`;
}

export default function TraderProfileParametersPage() {
  const user = useAuthStore((state) => state.user);
  const updateProfile = useAuthStore((state) => state.updateProfile);

  const [traderLevel, setTraderLevel] = useState<TraderLevel>('beginner');
  const [riskTolerance, setRiskTolerance] = useState<RiskTolerance>('medium');
  const [preferredMarkets, setPreferredMarkets] = useState<string[]>(['crypto']);
  const [currency, setCurrency] = useState<UserCurrency>('USD');
  const [timezone, setTimezone] = useState('UTC');
  const [locale, setLocale] = useState('en-US');
  const [timezoneOptions, setTimezoneOptions] = useState<string[]>(['UTC']);
  const [localeOptions, setLocaleOptions] = useState<string[]>(['en-US', 'fr-FR']);
  const [notificationChannels, setNotificationChannels] = useState<NotificationChannel[]>(['in_app']);
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const initializedRef = useRef(false);
  const lastPayloadRef = useRef('');
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const hasSupportedValuesOf = typeof Intl !== 'undefined' && typeof (Intl as any).supportedValuesOf === 'function';
    const zones = hasSupportedValuesOf
      ? ((Intl as any).supportedValuesOf('timeZone') as string[])
      : ['UTC', 'Europe/Paris', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo'];

    const browserLocales = typeof navigator !== 'undefined' && Array.isArray(navigator.languages)
      ? navigator.languages
      : ['en-US'];
    const candidates = Array.from(new Set([...browserLocales, 'en-US', 'fr-FR', 'es-ES', 'de-DE', 'ja-JP', 'pt-BR', 'it-IT']));
    const supportedLocales = typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat?.supportedLocalesOf === 'function'
      ? Intl.DateTimeFormat.supportedLocalesOf(candidates)
      : candidates;

    setTimezoneOptions(zones.length ? zones : ['UTC']);
    setLocaleOptions(supportedLocales.length ? supportedLocales : ['en-US']);
  }, []);

  useEffect(() => {
    if (!user) return;
    setTraderLevel((user.traderLevel as TraderLevel) || user.walletAnalysis?.inferredLevel || 'beginner');
    setRiskTolerance((user.riskTolerance as RiskTolerance) || user.walletAnalysis?.inferredRiskTolerance || 'medium');
    setPreferredMarkets(normalizeMarkets(user.preferredMarkets || user.walletAnalysis?.inferredPreferredMarkets));
    setCurrency((user.currency as UserCurrency) || 'USD');
    setTimezone(user.timezone || 'UTC');
    setLocale(user.locale || 'en-US');
    setNotificationChannels((user.notificationChannels as NotificationChannel[])?.length ? user.notificationChannels as NotificationChannel[] : ['in_app']);
    setNotificationSettings({
      ...DEFAULT_NOTIFICATION_SETTINGS,
      ...(user.notificationSettings || {}),
    });
    initializedRef.current = true;
  }, [user]);

  useEffect(() => {
    setNotificationChannels(
      NOTIFICATION_CHANNELS.filter((channel) => Boolean(notificationSettings[channel]?.enabled))
    );
  }, [notificationSettings]);

  const inferredSummary = useMemo(() => ({
    level: user?.walletAnalysis?.inferredLevel || user?.traderLevel || 'not available',
    risk: user?.walletAnalysis?.inferredRiskTolerance || user?.riskTolerance || 'not available',
    markets: normalizeMarkets(user?.walletAnalysis?.inferredPreferredMarkets || user?.preferredMarkets || []),
    confidence: formatConfidence(user?.walletAnalysis?.confidence),
  }), [user]);

  const payload = useMemo(() => ({
    traderLevel,
    riskTolerance,
    preferredMarkets,
    currency,
    timezone,
    locale,
    notificationChannels,
    notificationSettings,
    onboardingComplete: Boolean(user?.onboardingComplete ?? true),
  }), [traderLevel, riskTolerance, preferredMarkets, currency, timezone, locale, notificationChannels, notificationSettings, user?.onboardingComplete]);

  useEffect(() => {
    if (!initializedRef.current || !user) return;

    const serialized = JSON.stringify(payload);
    if (serialized === lastPayloadRef.current) return;

    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);

    autosaveTimerRef.current = setTimeout(async () => {
      try {
        setStatus('saving');
        setMessage('Saving your preferences...');
        await updateProfile(payload);
        lastPayloadRef.current = serialized;
        setStatus('saved');
        setMessage('Parameters saved');
      } catch (error) {
        setStatus('error');
        setMessage(error instanceof Error ? error.message : 'Autosave failed');
      }
    }, 650);

    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [payload, updateProfile, user]);

  const toggleMarket = (market: string) => {
    setPreferredMarkets((prev) => {
      if (prev.includes(market)) {
        const next = prev.filter((item) => item !== market);
        return next.length > 0 ? next : ['crypto'];
      }
      return [...prev, market];
    });
  };

  const toggleNotificationChannel = (channel: NotificationChannel) => {
    setNotificationSettings((prev) => {
      const nextEnabled = !prev[channel]?.enabled;
      const next = {
        ...prev,
        [channel]: {
          ...(prev[channel] || {}),
          enabled: nextEnabled,
        },
      };

      if (!NOTIFICATION_CHANNELS.some((value) => next[value]?.enabled)) {
        next.in_app = { ...(next.in_app || {}), enabled: true };
      }

      return next;
    });
  };

  const updateEmailDigest = (value: 'realtime' | 'hourly' | 'daily' | 'weekly') => {
    setNotificationSettings((prev) => ({
      ...prev,
      email: {
        ...(prev.email || {}),
        enabled: prev.email?.enabled ?? true,
        digestFrequency: value,
      },
    }));
  };

  const updatePushGranularity = (value: 'all' | 'important' | 'critical') => {
    setNotificationSettings((prev) => ({
      ...prev,
      push: {
        ...(prev.push || {}),
        enabled: prev.push?.enabled ?? true,
        granularity: value,
      },
    }));
  };

  const updateInAppGranularity = (value: 'all' | 'important' | 'critical') => {
    setNotificationSettings((prev) => ({
      ...prev,
      in_app: {
        ...(prev.in_app || {}),
        enabled: prev.in_app?.enabled ?? true,
        granularity: value,
      },
    }));
  };

  const updateTelegramHandle = (value: string) => {
    setNotificationSettings((prev) => ({
      ...prev,
      telegram: {
        ...(prev.telegram || {}),
        enabled: prev.telegram?.enabled ?? true,
        handle: value,
      },
    }));
  };

  const updateWebhookUrl = (value: string) => {
    setNotificationSettings((prev) => ({
      ...prev,
      webhook: {
        ...(prev.webhook || {}),
        enabled: prev.webhook?.enabled ?? true,
        url: value,
      },
    }));
  };

  const updateWebhookSecret = (value: string) => {
    setNotificationSettings((prev) => ({
      ...prev,
      webhook: {
        ...(prev.webhook || {}),
        enabled: prev.webhook?.enabled ?? true,
        secret: value,
      },
    }));
  };

  return (
    <main className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <p className={styles.eyebrow}>Trading Assistant</p>
          <h1 className={styles.title}>Parameters</h1>
          <p className={styles.subtitle}>
            Fine-tune the assistant here. The analysis page stays read-first, while this page controls how the assistant behaves.
          </p>
        </div>
        <div className={styles.headerActions}>
          <Link href="/trading-assistant/profile" className={styles.backLink}>
            <ArrowLeft size={16} />
            Back to analysis
          </Link>
        </div>
      </div>

      <section className={`${styles.card} ${styles.heroCard}`}>
        <div className={styles.heroTopRow}>
          <div className={styles.heroIcon}>
            <Settings2 size={18} />
          </div>
          <div>
            <p className={styles.heroEyebrow}>Autosave is active</p>
            <h2 className={styles.heroTitle}>Make the assistant more conservative, more active, or easier to read.</h2>
            <p className={styles.heroText}>
              These settings affect trading guidance, backtest interpretation, and notification delivery.
            </p>
          </div>
        </div>
        <div className={styles.heroSteps}>
          <div className={styles.heroStep}>
            <CheckCircle2 size={16} />
            <span>Choose the trading style that matches your level.</span>
          </div>
          <div className={styles.heroStep}>
            <CheckCircle2 size={16} />
            <span>Set the markets and notification channels you actually use.</span>
          </div>
          <div className={styles.heroStep}>
            <CheckCircle2 size={16} />
            <span>Everything saves automatically after a short pause.</span>
          </div>
        </div>
      </section>

      <section className={styles.twoColumnGrid}>
        <div className={styles.formStack}>
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Trading style</h2>
            <p className={styles.cardSubtitle}>Controls the assistant tone and how it frames decisions.</p>

            <div className={styles.fieldBlock}>
              <span className={styles.label}>Trader level</span>
              <div className={styles.pillRow}>
                {LEVEL_OPTIONS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`${styles.pill} ${traderLevel === value ? styles.pillActive : ''}`}
                    onClick={() => setTraderLevel(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.fieldBlock}>
              <span className={styles.label}>Risk tolerance</span>
              <div className={styles.pillRow}>
                {RISK_OPTIONS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`${styles.pill} ${riskTolerance === value ? styles.pillActive : ''}`}
                    onClick={() => setRiskTolerance(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.fieldBlock}>
              <span className={styles.label}>Preferred markets</span>
              <div className={styles.pillRow}>
                {MARKET_OPTIONS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`${styles.pill} ${preferredMarkets.includes(value) ? styles.pillActive : ''}`}
                    onClick={() => toggleMarket(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.fieldBlock}>
              <span className={styles.label}>Currency</span>
              <select className={styles.selectInput} value={currency} onChange={(e) => setCurrency(e.target.value as UserCurrency)}>
                {CURRENCY_OPTIONS.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </div>
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Delivery preferences</h2>
            <p className={styles.cardSubtitle}>Time and locale help the assistant speak in your format.</p>

            <div className={styles.fieldGrid}>
              <div className={styles.fieldBlock}>
                <span className={styles.label}>Timezone</span>
                <select className={styles.selectInput} value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                  {timezoneOptions.map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              </div>

              <div className={styles.fieldBlock}>
                <span className={styles.label}>Locale</span>
                <select className={styles.selectInput} value={locale} onChange={(e) => setLocale(e.target.value)}>
                  {localeOptions.map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Notification channels</h2>
            <p className={styles.cardSubtitle}>Turn channels on only when you need them.</p>

            <div className={styles.fieldBlock}>
              <span className={styles.label}>Channels</span>
              <div className={styles.pillRow}>
                {NOTIFICATION_CHANNELS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`${styles.pill} ${notificationSettings[value]?.enabled ? styles.pillActive : ''}`}
                    onClick={() => toggleNotificationChannel(value)}
                  >
                    {value.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.fieldGrid}>
              <div className={styles.fieldBlock}>
                <span className={styles.label}>Email digest frequency</span>
                <select
                  className={styles.selectInput}
                  value={notificationSettings.email?.digestFrequency || 'daily'}
                  disabled={!notificationSettings.email?.enabled}
                  onChange={(e) => updateEmailDigest(e.target.value as 'realtime' | 'hourly' | 'daily' | 'weekly')}
                >
                  <option value="realtime">Realtime</option>
                  <option value="hourly">Hourly</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>

              <div className={styles.fieldBlock}>
                <span className={styles.label}>Push granularity</span>
                <select
                  className={styles.selectInput}
                  value={notificationSettings.push?.granularity || 'important'}
                  disabled={!notificationSettings.push?.enabled}
                  onChange={(e) => updatePushGranularity(e.target.value as 'all' | 'important' | 'critical')}
                >
                  <option value="all">All alerts</option>
                  <option value="important">Important only</option>
                  <option value="critical">Critical only</option>
                </select>
              </div>
            </div>

            <div className={styles.fieldBlock}>
              <span className={styles.label}>In-app granularity</span>
              <select
                className={styles.selectInput}
                value={notificationSettings.in_app?.granularity || 'important'}
                disabled={!notificationSettings.in_app?.enabled}
                onChange={(e) => updateInAppGranularity(e.target.value as 'all' | 'important' | 'critical')}
              >
                <option value="all">All alerts</option>
                <option value="important">Important only</option>
                <option value="critical">Critical only</option>
              </select>
            </div>

            <div className={styles.fieldGrid}>
              <div className={styles.fieldBlock}>
                <span className={styles.label}>Telegram handle</span>
                <input
                  className={styles.selectInput}
                  type="text"
                  placeholder="@your_handle"
                  value={notificationSettings.telegram?.handle || ''}
                  disabled={!notificationSettings.telegram?.enabled}
                  onChange={(e) => updateTelegramHandle(e.target.value)}
                />
              </div>

              <div className={styles.fieldBlock}>
                <span className={styles.label}>Webhook URL</span>
                <input
                  className={styles.selectInput}
                  type="url"
                  placeholder="https://your-endpoint.example.com/alerts"
                  value={notificationSettings.webhook?.url || ''}
                  disabled={!notificationSettings.webhook?.enabled}
                  onChange={(e) => updateWebhookUrl(e.target.value)}
                />
              </div>
            </div>

            <div className={styles.fieldBlock}>
              <span className={styles.label}>Webhook secret (optional)</span>
              <input
                className={styles.selectInput}
                type="password"
                placeholder="shared secret"
                value={notificationSettings.webhook?.secret || ''}
                disabled={!notificationSettings.webhook?.enabled}
                onChange={(e) => updateWebhookSecret(e.target.value)}
              />
            </div>

            <p className={`${styles.status} ${status === 'error' ? styles.statusError : ''}`}>
              {message || 'Idle'}
            </p>
          </section>
        </div>

        <aside className={styles.sidePanel}>
          <section className={styles.card}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionIcon}><Sparkles size={18} /></div>
              <div>
                <h2 className={styles.cardTitle}>Current analysis</h2>
                <p className={styles.cardSubtitle}>This is what the assistant sees right now.</p>
              </div>
            </div>

            <div className={styles.summaryList}>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Inferred level</span>
                <strong className={styles.summaryValue}>{inferredSummary.level}</strong>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Inferred risk</span>
                <strong className={styles.summaryValue}>{inferredSummary.risk}</strong>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Inferred markets</span>
                <strong className={styles.summaryValue}>{inferredSummary.markets.join(', ') || 'n/a'}</strong>
              </div>
              <div className={styles.summaryItem}>
                <span className={styles.summaryLabel}>Confidence</span>
                <strong className={styles.summaryValue}>{inferredSummary.confidence}</strong>
              </div>
            </div>
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Behavior summary</h2>
            <div className={styles.calloutStack}>
              <div className={styles.callout}>
                <CheckCircle2 size={16} />
                <span>Settings are saved automatically after a short pause.</span>
              </div>
              <div className={styles.callout}>
                <CheckCircle2 size={16} />
                <span>Use the analysis page when you want to review behavior first.</span>
              </div>
              <div className={styles.callout}>
                <CheckCircle2 size={16} />
                <span>Switching back to the assistant keeps these preferences active.</span>
              </div>
            </div>
          </section>
        </aside>
      </section>
    </main>
  );
}