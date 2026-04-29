'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  BarChart3, Brain, TrendingUp, Wallet, Zap, FlaskConical,
  ArrowRight, Clock, AlertCircle, CheckCircle2, TrendingDown, MessageCircle, Users
} from 'lucide-react';
import { Tab, useTradingStore } from '@/store/useTradingStore';
import styles from './dashboard-hub.module.css';

interface MetricCard {
  title: string;
  value: string | number;
  unit?: string;
  status?: 'bullish' | 'bearish' | 'neutral';
  icon: React.ReactNode;
  color: string;
}

interface DashboardHubProps {
  symbol: string;
  timeframe: string;
  currentPrice: number;
  prediction: string | null | undefined;
  confidence: number;
  riskLevel: string;
  riskScore: number;
  change24h: number;
  volume24h: number;
  lastUpdated: string | Date;
  alerts: any[];
  decisionHistory: any[];
  backtestStats?: {
    winRate: number;
    totalTrades: number;
    profitFactor: number;
  };
}

export default function DashboardHub({
  symbol,
  timeframe,
  currentPrice,
  prediction,
  confidence,
  riskLevel,
  riskScore,
  change24h,
  volume24h,
  lastUpdated,
  alerts,
  decisionHistory,
  backtestStats,
}: DashboardHubProps) {
  const { setActiveTab } = useTradingStore();
  const normalizedPrediction = (prediction ?? 'WAIT').toString().toUpperCase();
  const predictionStatusClass = styles[`status_${normalizedPrediction.toLowerCase()}`] || '';

  // Format lastUpdated
  const formatLastUpdated = (date: string | Date): string => {
    if (!date) return 'Just now';
    const d = typeof date === 'string' ? new Date(date) : date;
    const now = new Date();
    const diff = Math.floor((now.getTime() - d.getTime()) / 1000);
    
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return d.toLocaleDateString();
  };

  const handleNavigateTo = (tab: Tab) => {
    setActiveTab(tab);
  };

  // Format metrics
  const metrics: MetricCard[] = [
    {
      title: 'Current Price',
      value: currentPrice.toFixed(6),
      status: change24h > 0 ? 'bullish' : 'bearish',
      icon: <TrendingUp size={20} />,
      color: '#00f0ff',
    },
    {
      title: 'AI Prediction',
      value: normalizedPrediction,
      status: normalizedPrediction === 'BUY' ? 'bullish' : normalizedPrediction === 'SELL' ? 'bearish' : 'neutral',
      icon: <Brain size={20} />,
      color: '#8b5cf6',
    },
    {
      title: 'Confidence',
      value: (confidence * 100).toFixed(1),
      unit: '%',
      icon: <CheckCircle2 size={20} />,
      color: '#00ff87',
    },
    {
      title: 'Risk Level',
      value: riskLevel,
      icon: <AlertCircle size={20} />,
      color: '#ff9500',
    },
    {
      title: '24h Change',
      value: change24h.toFixed(2),
      unit: '%',
      status: change24h > 0 ? 'bullish' : 'bearish',
      icon: change24h > 0 ? <TrendingUp size={20} /> : <TrendingDown size={20} />,
      color: change24h > 0 ? '#00ff87' : '#ff006e',
    },
    {
      title: 'Volume 24h',
      value: `$${(volume24h / 1000000).toFixed(1)}M`,
      icon: <BarChart3 size={20} />,
      color: '#3b82f6',
    },
  ];

  const navigationCards = [
    {
      id: 'overview',
      label: 'Market Overview',
      description: 'Real-time price charts & technical analysis',
      icon: <BarChart3 size={24} />,
      color: '#00f0ff',
      action: () => handleNavigateTo('overview'),
    },
    {
      id: 'decision',
      label: 'Trade Decision',
      description: 'AI recommendation & execution setup',
      icon: <Brain size={24} />,
      color: '#8b5cf6',
      action: () => handleNavigateTo('decision'),
      highlight: normalizedPrediction !== 'WAIT',
    },
    {
      id: 'history',
      label: 'Decision History',
      description: `${decisionHistory.length} past decisions reviewed`,
      icon: <Clock size={24} />,
      color: '#00ff87',
      action: () => handleNavigateTo('history'),
      badge: decisionHistory.length,
    },
    {
      id: 'backtest',
      label: 'Backtest Results',
      description: `${backtestStats?.winRate.toFixed(1)}% win rate on historical data`,
      icon: <FlaskConical size={24} />,
      color: '#ff9500',
      action: () => handleNavigateTo('backtest'),
    },
    {
      id: 'sandbox',
      label: 'Sandbox Trading',
      description: 'Practice trades with simulated funds',
      icon: <Wallet size={24} />,
      color: '#3b82f6',
      action: () => handleNavigateTo('sandbox'),
    },
    {
      id: 'strategies',
      label: 'Strategy Manager',
      description: 'View & manage trading strategies',
      icon: <Zap size={24} />,
      color: '#ff006e',
      action: () => handleNavigateTo('strategies'),
    },
    {
      id: 'chat',
      label: 'AI Chat Assistant',
      description: 'Ask questions & get trading insights',
      icon: <MessageCircle size={24} />,
      color: '#6366f1',
      action: () => handleNavigateTo('chat'),
      href: undefined,
    },
    {
      id: 'social',
      label: 'Social Trading',
      description: 'Follow top traders · Copy AI-verified signals · Earn PCTT',
      icon: <Users size={24} />,
      color: '#00ff87',
      action: () => handleNavigateTo('social'),
      highlight: true,
    },
  ];

  return (
    <div className={styles.dashboardHub}>
      {/* Header Section */}
      <div className={styles.headerSection}>
        <div className={styles.headerContent}>
          <div className={styles.headerTitle}>
            <h1>Trading Hub</h1>
            <p className={styles.subtitle}>
              {symbol} • {timeframe} • Last updated {formatLastUpdated(lastUpdated)}
            </p>
          </div>
          <div className={styles.headerStats}>
            <div className={styles.headerStat}>
              <span className={styles.statLabel}>Current Price</span>
              <span className={styles.statValue}>${currentPrice.toFixed(6)}</span>
            </div>
            <div className={styles.headerStat}>
              <span className={styles.statLabel}>AI Decision</span>
              <span className={`${styles.statValue} ${predictionStatusClass}`}>
                {normalizedPrediction}
              </span>
            </div>
            <div className={styles.headerStat}>
              <span className={styles.statLabel}>Confidence</span>
              <span className={styles.statValue}>{(confidence * 100).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className={styles.metricsSection}>
        <h2 className={styles.sectionTitle}>Quick Metrics</h2>
        <div className={styles.metricsGrid}>
          {metrics.map((metric, idx) => (
            <motion.div
              key={idx}
              className={styles.metricCard}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              style={{ borderLeftColor: metric.color }}
            >
              <div className={styles.metricIcon} style={{ color: metric.color }}>
                {metric.icon}
              </div>
              <div className={styles.metricContent}>
                <span className={styles.metricTitle}>{metric.title}</span>
                <div className={styles.metricValue}>
                  <span>{metric.value}</span>
                  {metric.unit && <span className={styles.metricUnit}>{metric.unit}</span>}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Navigation Cards Grid */}
      <div className={styles.navigationSection}>
        <h2 className={styles.sectionTitle}>Navigation Hub</h2>
        <p className={styles.navigationSubtitle}>
          Explore detailed views for deeper analysis
        </p>
        <div className={styles.navigationGrid}>
          {navigationCards.map((card, idx) => {
            const inner = (
              <>
                <div className={styles.navCardHeader}>
                  <div className={styles.navCardIcon} style={{ color: card.color }}>
                    {card.icon}
                  </div>
                  {(card as any).badge && (
                    <div className={styles.navCardBadge}>
                      {(card as any).badge}
                    </div>
                  )}
                </div>
                <div className={styles.navCardContent}>
                  <h3 className={styles.navCardTitle}>{card.label}</h3>
                  <p className={styles.navCardDescription}>{card.description}</p>
                </div>
                <div className={styles.navCardArrow}>
                  <ArrowRight size={18} />
                </div>
              </>
            );

            if ((card as any).href) {
              return (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Link
                    href={(card as any).href}
                    className={`${styles.navCard} ${card.highlight ? styles.navCardHighlight : ''}`}
                    style={{ display: 'flex', textDecoration: 'none', color: 'inherit' }}
                  >
                    {inner}
                  </Link>
                </motion.div>
              );
            }

            return (
              <motion.button
                key={card.id}
                className={`${styles.navCard} ${card.highlight ? styles.navCardHighlight : ''}`}
                onClick={card.action}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {inner}
              </motion.button>
            );
          })}
        </div>
      </div>

    </div>
  );
}
