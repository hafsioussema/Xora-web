"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import XoraLogo from '@/app/components/XoraLogo';
import styles from './pricing.module.css';

const plans = [
  {
    name: 'Free',
    price: 'Free',
    priceSub: 'forever',
    features: [
      'Basic AI contract templates',
      '5 Smart Contracts / Month',
      '1 blockchain network',
      'Community support',
    ],
    cta: 'Get Started',
    ctaVariant: 'default',
    cardVariant: 'free',
  },
  {
    name: 'Starter',
    price: '29 TD',
    priceSub: '/month',
    popular: true,
    features: [
      '25 Smart Contracts / Month',
      'Basic NFT Features',
      'Basic AI Trading Signals',
      '10 Automated Workflows',
      'Advanced Security Audit',
    ],
    cta: 'Start Free Trial →',
    ctaVariant: 'primary',
    cardVariant: 'starter',
  },
  {
    name: 'Pro',
    price: '79 TD',
    priceSub: 'per quote',
    features: [
      'Unlimited Smart Contracts',
      'Multi-Chain Support',
      'Complete NFT Management',
      'AI Trading Assistant',
      'Unlimited Workflows',
    ],
    cta: 'Get Started',
    ctaVariant: 'default',
    cardVariant: 'pro',
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    priceSub: 'per quote',
    features: [
      'Dedicated API access',
      'White-label options',
      'All chains + testnets',
      'Guaranteed SLA',
      'Dedicated account manager',
    ],
    cta: 'Contact Sales',
    ctaVariant: 'enterprise',
    cardVariant: 'enterprise',
  },
];

export default function PricingPage() {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <XoraLogo size="md" showText={true} href="/" />
        <button
          className={styles.pricingPill}
          aria-label="Open pricing modal"
          onClick={() => setOpen(true)}
        >
          PRICING
        </button>
      </header>

      <h1 className={styles.headline}>Plans for Every Builder</h1>

      <section className={styles.grid}>
        {plans.map((plan) => (
          <div
            key={plan.name}
            className={`${styles.card} ${styles[`card_${plan.cardVariant}`]}`}
          >
            {plan.popular && (
              <div className={styles.popularBadge}>MOST POPULAR</div>
            )}
            <div className={styles.planName}>{plan.name}</div>
            <div className={styles.price}>{plan.price}</div>
            <div className={styles.priceSub}>{plan.priceSub}</div>
            <div className={styles.divider} />
            <ul className={styles.features}>
              {plan.features.map((f) => (
                <li key={f} className={styles.feature}>
                  <span className={styles.check}>✓</span>
                  {f}
                </li>
              ))}
            </ul>
            <button className={`${styles.cta} ${styles[`cta_${plan.ctaVariant}`]}`}>
              {plan.cta}
            </button>
          </div>
        ))}
      </section>

      {open && (
        <div className={styles.modalOverlay} onClick={() => setOpen(false)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <XoraLogo size="md" showText={true} href="/" />
              <button
                className={styles.modalClose}
                aria-label="Close pricing modal"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </div>

            <h2 className={styles.modalTitle}>Plans for Every Builder</h2>

            <section className={styles.gridModal}>
              {plans.map((plan) => (
                <div
                  key={plan.name}
                  className={`${styles.card} ${styles[`card_${plan.cardVariant}`]}`}
                >
                  {plan.popular && (
                    <div className={styles.popularBadge}>MOST POPULAR</div>
                  )}
                  <div className={styles.planName}>{plan.name}</div>
                  <div className={styles.price}>{plan.price}</div>
                  <div className={styles.priceSub}>{plan.priceSub}</div>
                  <div className={styles.divider} />
                  <ul className={styles.features}>
                    {plan.features.map((f) => (
                      <li key={f} className={styles.feature}>
                        <span className={styles.check}>✓</span>
                        {f}
                      </li>
                    ))}
                  </ul>
                  <button
                    className={`${styles.cta} ${styles[`cta_${plan.ctaVariant}`]}`}
                  >
                    {plan.cta}
                  </button>
                </div>
              ))}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}