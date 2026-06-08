'use client';

import { Check, X } from 'lucide-react';
import styles from './PricingModal.module.css';

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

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

export default function PricingModal({ isOpen, onClose }: PricingModalProps) {
  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-label="Pricing plans"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className={styles.closeButton} onClick={onClose} aria-label="Close pricing">
          <X size={18} />
        </button>

        <div className={styles.header}>
          <span className={styles.tag}>Pricing</span>
          <h2 className={styles.headline}>Plans for Every Builder</h2>
          <p className={styles.subhead}>
            Simple, static plans for now. Every tier includes NeuralOS editor access and workflow orchestration.
          </p>
        </div>

        <div className={styles.grid}>
          {plans.map((plan) => (
            <div key={plan.name} className={`${styles.card} ${plan.popular ? styles.cardPrimary : ''} ${plan.cardVariant ? styles[`
              card${plan.cardVariant.charAt(0).toUpperCase() + plan.cardVariant.slice(1)}
            `] : ''}`}>
              {plan.popular && <div className={styles.popularBadge}>MOST POPULAR</div>}
              <div className={styles.cardHeader}>{plan.name}</div>
              <div className={styles.price}>{plan.price} <span>{plan.priceSub}</span></div>
              <div className={styles.divider} />
              {plan.features.map((f) => (
                <div key={f} className={styles.feature}><span className={styles.featureIcon}><Check size={12} /></span>{f}</div>
              ))}
              <button type="button" className={`${styles.cta} ${plan.ctaVariant === 'primary' ? styles.ctaPrimary : ''} ${plan.ctaVariant === 'enterprise' ? styles.ctaEnterprise : ''}`}>
                {plan.cta}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
