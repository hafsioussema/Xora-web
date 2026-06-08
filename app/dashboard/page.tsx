'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '@/context/auth';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LogOut, Loader2, Zap, Search, User, ChevronDown,
  PenTool, TrendingUp, Palette, Newspaper, MessageSquare, ShieldCheck,
  Code2, BrainCircuit, Dumbbell, GitBranch, Layers,
  Server, Database, Bot, Globe,
  Rocket, Coins, CalendarClock, Tag,
  Activity,
  ArrowUpRight, Sparkles, Bell, Settings, ArrowRightLeft, Wallet,
  Wand2, Smartphone, X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { apiService } from '@/services/api';
import { workflowsApi, Workflow } from '@/lib/api/workflows';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import PricingModal from '@/app/components/PricingModal';
import XoraLogo from '@/app/components/XoraLogo';
import styles from './dashboard.module.css';

/* ═══════ Solutions Data ═══════ */
const solutionCategories = [
  {
    title: 'DEFI & TRADING',
    subtitle: 'Market analysis & insights',
    color: '#00f0ff',
    items: [
      { icon: <TrendingUp size={22} />, label: 'AI Trading Assistant', desc: 'AI-powered trading signals & bots', status: 'live', href: '/trading-assistant' },
      { icon: <MessageSquare size={22} />, label: 'Web3 AI Chatbot', desc: 'Your personal crypto & blockchain expert', status: 'live', href: '/chat' },
      { icon: <Newspaper size={22} />, label: 'AI Generated News', desc: 'Real-time blockchain news summaries', status: 'live', href: '/news' },
    ],
  },
  {
    title: 'SMART CONTRACTS',
    subtitle: 'Build, audit & deploy securely',
    color: '#00ff87',
    items: [
      { icon: <PenTool size={22} />, label: 'Smart-Contracts Generator', desc: 'Generate secure contracts with AI', status: 'live', href: '/smart-contract' },
      { icon: <ShieldCheck size={22} />, label: 'Smart-Contracts Auditor', desc: 'Automated security auditing', status: 'live', href: '/audit' },
      { icon: <ArrowRightLeft size={22} />, label: 'Cross-Chain Migration', desc: 'Migrate contracts between 16 blockchains', status: 'live', href: '/migrate' },
      { icon: <CalendarClock size={22} />, label: 'Contract History', desc: 'Browse & manage generated contracts', status: 'live', href: '/history' },
    ],
  },
  {
    title: 'CREATIVE & WORKFLOWS',
    subtitle: 'Next-gen tools & autonomous agents',
    color: '#8b5cf6',
    items: [
      { icon: <Palette size={22} />, label: 'AI NFT Generator', desc: 'Create unique NFT artwork with AI', status: 'live', href: '/nft-generator' },
      { icon: <Wand2 size={22} />, label: 'Web Maker', desc: 'Generate UI with AI (v0.dev style)', status: 'live', href: '/web-maker' },
      { icon: <Bot size={22} />, label: 'AI Workflows', desc: 'Build autonomous Telegram & WhatsApp bots', status: 'live', href: '/dashboard/workflows' },
      { icon: <BrainCircuit size={22} />, label: 'Teachable AI Agent', desc: 'Train custom vision AI models in browser', status: 'live', href: '/teachable' },
    ],
  },
];

/* ═══════ Quick Stats ═══════ */
const quickStats = [
  { label: 'AI Agents Active', value: '13', color: '#00f0ff' },
  { label: 'Contracts Generated', value: '0', color: '#8b5cf6' },
  { label: 'Security Score', value: '99.7%', color: '#00ff87' },
  { label: 'API Calls Today', value: '0', color: '#ff9500' },
];

export default function DashboardPage() {
  const router = useRouter();
  const { user, logout, token } = useAuthStore();
  const { wallet, connectWallet, disconnectWallet, getAccountBalance } = useHederaWeb3();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [buyCoinsOpen, setBuyCoinsOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [pcttBalance, setPcttBalance] = useState<string | null>(null);
  const downloadUrl = typeof window !== 'undefined' ? window.location.origin + '/download' : '';
  const [contractStats, setContractStats] = useState<{ total: number; successful: number; deployed: number } | null>(null);
  const [statsData, setStatsData] = useState<any>(null);
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    apiService.getContractStats()
      .then(setContractStats)
      .catch(() => setContractStats({ total: 0, successful: 0, deployed: 0 }));
  }, []);

  // Fetch PCT balance when wallet connects
  const refreshPctBalance = useCallback(async () => {
    try {
      const bal = await getAccountBalance();
      setPcttBalance(bal.pcttBalance);
    } catch {
      setPcttBalance('0');
    }
  }, [getAccountBalance]);

  useEffect(() => {
    const initialRefresh = window.setTimeout(() => {
      void refreshPctBalance();
    }, 0);

    const handlePctUpdate = (e: Event) => {
      const event = e as CustomEvent<number | string | undefined>;
      if (event.detail !== undefined) {
        setPcttBalance(event.detail.toString());
      } else {
        void refreshPctBalance();
      }
    };

    window.addEventListener('pctt-balance-changed', handlePctUpdate);
    return () => {
      window.clearTimeout(initialRefresh);
      window.removeEventListener('pctt-balance-changed', handlePctUpdate);
    };
  }, [wallet.isConnected, wallet.accountId, refreshPctBalance]);

  useEffect(() => {
    const fetchStats = async () => {
      if (token) {
        try {
          const data = await workflowsApi.getStatsSummary(token);
          setStatsData(data);
        } catch (error) {
          console.error('Failed to fetch dashboard stats', error);
        } finally {
          setLoadingStats(false);
        }
      }
    };
    fetchStats();
  }, [token]);

  const dynamicStats = [
    { label: 'AI Agents Active', value: statsData?.activeAgents?.toString() || '13', color: '#00f0ff' },
    { label: 'Contracts Generated', value: contractStats?.total?.toString() ?? '...', color: '#8b5cf6' },
    { label: 'Success Rate', value: contractStats?.successful && contractStats?.total ? `${Math.round((contractStats.successful / contractStats.total) * 100)}%` : '100%', color: '#00ff87' },
    { label: 'API Calls Today', value: statsData?.apiCallsToday?.toString() || '0', color: '#ff9500' },
  ];

  const handleLogout = async () => {
    await logout();
    router.replace('/auth/login');
  };

  const filteredCategories = solutionCategories.map((cat) => ({
    ...cat,
    items: cat.items.filter(
      (item) =>
        item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.desc.toLowerCase().includes(searchQuery.toLowerCase())
    ),
  })).filter((cat) => activeCategory === null || cat.title === activeCategory);

  return (
    <div className={styles.dashboard}>
      {/* ─── Ambient Background ─── */}
      <div className={styles.bgOrb1} />
      <div className={styles.bgOrb2} />
      <div className={styles.bgGrid} />

      {/* ─── Top Bar ─── */}
      <header className={styles.topBar}>
        <div className={styles.topBarInner}>
          <div className={styles.topBarLeft}>
            <XoraLogo size="md" showText={true} href="/dashboard" />
            <button
              className={styles.iconBtn}
              onClick={() => setQrOpen(true)}
              title="Download Mobile App"
              style={{ marginLeft: '12px', display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', width: 'auto', height: '36px', whiteSpace: 'nowrap' }}
            >
              <Smartphone size={16} />
              <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>Mobile App</span>
            </button>
          </div>

          <div className={styles.searchBar}>
            <Search size={16} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search solutions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
            />
          </div>

          <div className={styles.topBarCenter}>
            <button type="button" className={styles.pricingPill} onClick={() => setPricingOpen(true)}>Pricing</button>
          </div>

          <div className={styles.topBarRight}>
            {/* Wallet Connection */}
            {wallet.isConnected ? (
              <div className={styles.walletConnected}>
                <Wallet size={16} className={styles.walletIcon} />
                <span className={styles.walletAccountId}>{wallet.accountId}</span>
                <span className={styles.walletNetwork}>{wallet.network}</span>
                <button
                  className={styles.buyCoinsBtn}
                  onClick={() => setBuyCoinsOpen(true)}
                  title={`Buy ${TOKEN_SYMBOL} Tokens`}
                >
                  <Coins size={14} /> Buy
                </button>
                {pcttBalance !== null && (
                  <span className={styles.pctBalanceBadge}>
                    <Coins size={12} /> {Number(pcttBalance).toLocaleString()} {TOKEN_SYMBOL}
                  </span>
                )}
                <button
                  className={styles.walletDisconnectBtn}
                  onClick={disconnectWallet}
                  title="Disconnect wallet"
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <>
                {pcttBalance !== null && (
                  <span className={styles.pctBalanceBadge}>
                    <Coins size={12} /> {Number(pcttBalance).toLocaleString()} PCT
                  </span>
                )}
                <button
                  className={styles.walletConnectBtn}
                  onClick={() => connectWallet('testnet')}
                  disabled={wallet.isConnecting}
                >
                  {wallet.isConnecting ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Wallet size={16} />
                  )}
                  {wallet.isConnecting ? 'Connecting...' : 'Connect Wallet'}
                </button>
              </>
            )}

            <button className={styles.iconBtn} aria-label="Notifications">
              <Bell size={18} />
            </button>
            <div className={styles.profileWrapper}>
              <button
                className={styles.profileBtn}
                onClick={() => setProfileOpen(!profileOpen)}
              >
                <div className={styles.avatar}>
                  <User size={16} />
                </div>
                <span className={styles.userName}>
                  {user?.firstName || 'User'}
                </span>
                <ChevronDown size={14} />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    className={styles.profileDropdown}
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.96 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className={styles.profileInfo}>
                      <p className={styles.profileName}>{user?.firstName} {user?.lastName}</p>
                      <p className={styles.profileEmail}>{user?.email}</p>
                      <span className={styles.roleBadge}>{user?.role}</span>
                    </div>
                    <div className={styles.profileDivider} />
                    <button
                      type="button"
                      className={styles.profileMenuItem}
                      onClick={() => {
                        setProfileOpen(false);
                        router.push('/settings');
                      }}
                    >
                      <User size={16} /> Profile Settings
                    </button>
                    <button
                      type="button"
                      className={styles.profileMenuItem}
                      onClick={() => {
                        setProfileOpen(false);
                        router.push('/trading-assistant/profile');
                      }}
                    >
                      <Settings size={16} /> Behavior analysis
                    </button>
                    <button className={styles.logoutBtn} onClick={handleLogout}>
                      <LogOut size={16} /> Logout
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* ─── Main Content ─── */}
      <main className={styles.main}>
        {/* Welcome Banner */}
        <section className={styles.welcomeBanner}>
          <div className={styles.welcomeContent}>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1 className={styles.welcomeTitle}>
                Welcome back, <span className={styles.gradientText}>{user?.firstName || 'User'}</span>
              </h1>
              <p className={styles.welcomeSubtitle}>
                Access all your blockchain AI solutions from one place.
              </p>
            </motion.div>
            <motion.div
              className={styles.welcomeIcon}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <Sparkles size={32} />
            </motion.div>
          </div>
        </section>

        {/* Quick Stats */}
        <section className={styles.statsRow}>
          {dynamicStats.map((stat, i) => (
            <motion.div
              key={stat.label}
              className={styles.statCard}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              style={{ '--stat-color': stat.color } as React.CSSProperties}
            >
              <span className={styles.statCardValue}>
                {loadingStats ? <Loader2 size={16} className="animate-spin" /> : stat.value}
              </span>
              <span className={styles.statCardLabel}>{stat.label}</span>
            </motion.div>
          ))}
        </section>



        {/* Category Filters */}
        <section className={styles.filterBar}>
          <button
            className={`${styles.filterBtn} ${activeCategory === null ? styles.filterActive : ''}`}
            onClick={() => setActiveCategory(null)}
          >
            All Solutions
          </button>
          {solutionCategories.map((cat) => (
            <button
              key={cat.title}
              className={`${styles.filterBtn} ${activeCategory === cat.title ? styles.filterActive : ''}`}
              onClick={() => setActiveCategory(cat.title === activeCategory ? null : cat.title)}
              style={{ '--filter-color': cat.color } as React.CSSProperties}
            >
              {cat.title}
            </button>
          ))}
        </section>

        {/* Solutions Grid */}
        <section className={styles.solutionsArea}>
          {filteredCategories.map((cat, catIdx) => (
            cat.items.length > 0 && (
              <motion.div
                key={cat.title}
                className={styles.categoryBlock}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: catIdx * 0.1 }}
              >
                <div className={styles.categoryHeader}>
                  <h2 className={styles.categoryTitle} style={{ color: cat.color }}>
                    {cat.title}
                  </h2>
                  <span className={styles.categorySubtitle}>{cat.subtitle}</span>
                </div>

                <div className={styles.solutionCards}>
                  {cat.items.map((item, i) => (
                    <motion.a
                      key={item.label}
                      href={(item as any).href || '#'}
                      className={styles.solutionCard}
                      style={{ '--card-color': cat.color } as React.CSSProperties}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: catIdx * 0.1 + i * 0.05 }}
                      whileHover={{ y: -4, transition: { duration: 0.2 } }}
                    >
                      <div className={styles.solCardTop}>
                        <div className={styles.solCardIcon}>
                          {item.icon}
                        </div>
                        <span className={`${styles.statusBadge} ${styles[`status_${item.status}`]}`}>
                          {item.status === 'live' ? '● Live' : item.status === 'beta' ? '◐ Beta' : '○ Soon'}
                        </span>
                      </div>
                      <h3 className={styles.solCardTitle}>{item.label}</h3>
                      <p className={styles.solCardDesc}>{item.desc}</p>
                      <div className={styles.solCardCta}>
                        {item.status === 'soon' ? 'Coming Soon' : 'Launch'}
                        <ArrowUpRight size={14} />
                      </div>
                    </motion.a>
                  ))}
                </div>
              </motion.div>
            )
          ))}
        </section>
      </main>

      {/* QR Code Modal */}
      <AnimatePresence>
        {qrOpen && (
          <motion.div
            className={styles.modalOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setQrOpen(false)}
          >
            <motion.div
              className={styles.modalCard}
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ duration: 0.3 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.modalHeader}>
                <h3 className={styles.modalTitle}>
                  <Smartphone size={20} /> Download Xora Mobile
                </h3>
                <button className={styles.modalClose} onClick={() => setQrOpen(false)}>
                  <X size={18} />
                </button>
              </div>
              <div className={styles.modalBody} style={{ textAlign: 'center' }}>
                <p style={{ marginBottom: '20px', color: 'var(--text-secondary)' }}>
                  Scan the QR code with your phone to download the app.
                </p>
                <div style={{ background: 'white', padding: '16px', borderRadius: '16px', display: 'inline-block' }}>
                  <QRCodeSVG
                    value={downloadUrl || 'https://github.com/ChkiliSaif741/Xora-app-release/releases/download/1/app-release.apk'}
                    size={200}
                    bgColor="#ffffff"
                    fgColor="#0F172A"
                    level="M"
                    includeMargin={false}
                  />
                </div>
                <a
                  href="https://github.com/ChkiliSaif741/Xora-app-release/releases/download/1/app-release.apk"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.ctaPrimary}
                  style={{ marginTop: '20px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  <Smartphone size={16} /> Download APK
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Buy Coins Modal */}
      <BuyCoinsModal isOpen={buyCoinsOpen} onClose={() => setBuyCoinsOpen(false)} onPurchaseComplete={refreshPctBalance} />
      <PricingModal isOpen={pricingOpen} onClose={() => setPricingOpen(false)} />
    </div>
  );
}
