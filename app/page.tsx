'use client';

import { useRef, useEffect, useState } from 'react';
import { motion, useScroll, useTransform, useInView, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight, Shield, Cpu, Sparkles, Zap, Menu, X,
  Workflow, BrainCircuit, MessageSquareText, Database,
  Settings2, PenTool, ShieldCheck, TestTubeDiagonal,
  Gauge, ScrollText, Lock, BarChart3, BookOpen,
  Github, Twitter, ChevronDown,
  TrendingUp, Palette, Newspaper, MessageSquare,
  Code2, Dumbbell, GitBranch, Server, Bot,
  Rocket, Coins, CalendarClock, Tag,
  Globe, Layers, ArrowUpRight, Smartphone, Download,
} from 'lucide-react';
import styles from './page.module.css';
import XoraLogo from './components/XoraLogo';

/* ═══════ Floating Tags (Hero) ═══════ */
const floatingTags = [
  { text: 'REAL-TIME DATA INSIGHTS', x: '65%', y: '18%', delay: 0 },
  { text: 'ON-CHAIN ANALYSIS', x: '70%', y: '35%', delay: 0.3 },
  { text: 'TOKEN RESEARCH', x: '68%', y: '52%', delay: 0.6 },
  { text: 'LIVE MARKET UPDATES', x: '62%', y: '68%', delay: 0.9 },
  { text: 'SMART CONTRACT GENERATION', x: '8%', y: '72%', delay: 1.2 },
];

/* ═══════ Solutions Data ═══════ */
const solutionCategories = [
  {
    title: 'AI HUB',
    subtitle: 'Try in our Web App',
    color: '#00f0ff',
    cta: 'ENTER AI HUB',
    items: [
      { icon: <PenTool size={20} />, label: 'Smart-Contracts Generator', href: '/smart-contract' },
      { icon: <TrendingUp size={20} />, label: 'AI Trading Assistant' },
      { icon: <Palette size={20} />, label: 'AI NFT Generator', href: '/nft-generator' },
      { icon: <Newspaper size={20} />, label: 'AI Generated News' },
      { icon: <MessageSquare size={20} />, label: 'Web3 AI Chatbot' },
      { icon: <ShieldCheck size={20} />, label: 'Smart-Contracts Auditor' },
    ],
  },
  {
    title: 'DEVELOPER TOOLS',
    subtitle: 'Build with our APIs',
    color: '#8b5cf6',
    cta: 'VIEW DEVELOPER TOOLS',
    items: [
      { icon: <Code2 size={20} />, label: 'API/SDK Access' },
      { icon: <BrainCircuit size={20} />, label: 'On-Chain LLM Deployment' },
      { icon: <Dumbbell size={20} />, label: 'On-Chain LLM Training' },
      { icon: <GitBranch size={20} />, label: 'Cross-Chain Bridge' },
      { icon: <Layers size={20} />, label: 'Multi-Chain Support' },
    ],
  },
  {
    title: 'INFRASTRUCTURE',
    subtitle: 'AI Virtual Machine',
    color: '#00ff87',
    cta: 'LEARN MORE',
    items: [
      { icon: <Server size={20} />, label: 'GPU Marketplace' },
      { icon: <Database size={20} />, label: 'AI Data Marketplace' },
      { icon: <Bot size={20} />, label: 'AI Agents Infrastructure' },
      { icon: <Zap size={20} />, label: 'On/Off Chain Inference' },
      { icon: <Globe size={20} />, label: 'Decentralized Compute' },
    ],
  },
  {
    title: 'ENTERPRISE',
    subtitle: 'B2B Whitelabel Solutions',
    color: '#ff9500',
    cta: 'CONTACT US',
    items: [
      { icon: <Rocket size={20} />, label: 'Launchpad Platform' },
      { icon: <Coins size={20} />, label: 'Staking Solution' },
      { icon: <CalendarClock size={20} />, label: 'Vesting Solution' },
      { icon: <Tag size={20} />, label: 'White-label Solutions' },
    ],
  },
];

/* ═══════ Features Data ═══════ */
const features = [
  { icon: <Workflow size={24} />, title: 'Intelligent Pipeline Orchestration', description: 'Automated step-by-step process via n8n and event-driven architecture — from analysis to deployment.', color: '#00f0ff', accent: 'rgba(0, 240, 255, 0.1)', span: 'wide' },
  { icon: <BrainCircuit size={24} />, title: 'Multi-Agent AI (A2A)', description: 'Specialized AI agents collaborate asynchronously under a coordinator using the A2A protocol.', color: '#8b5cf6', accent: 'rgba(139, 92, 246, 0.1)', span: 'normal' },
  { icon: <MessageSquareText size={24} />, title: 'Intent Validation', description: 'AI analyzes your request for coherence and feasibility with smart reformulation and confidence scoring.', color: '#00ff87', accent: 'rgba(0, 255, 135, 0.1)', span: 'normal' },
  { icon: <Database size={24} />, title: 'RAG Template Selection', description: 'Intelligent selection from audited, versioned templates (ERC20, DAO, Escrow...) using Retrieval Augmented Generation on Hedera.', color: '#ff9500', accent: 'rgba(255, 149, 0, 0.1)', span: 'normal' },
  { icon: <Settings2 size={24} />, title: 'Flexible AI Configuration', description: 'Choose your AI model — cloud or self-hosted — with encrypted personal API keys or platform credits.', color: '#3b82f6', accent: 'rgba(59, 130, 246, 0.1)', span: 'normal' },
  { icon: <PenTool size={24} />, title: 'Visual AI-Assisted Editor', description: 'Modify contracts visually with real-time validation via WebAssembly and automatic AI code updates.', color: '#ff006e', accent: 'rgba(255, 0, 110, 0.1)', span: 'wide' },
  { icon: <ShieldCheck size={24} />, title: 'Role & Permission Management', description: 'Auto-defined roles (owner, admin, multisig, DAO) with DevSecOps and Solidity vulnerability detection.', color: '#00ff87', accent: 'rgba(0, 255, 135, 0.1)', span: 'normal' },
  { icon: <TestTubeDiagonal size={24} />, title: 'Automated AI Testing', description: 'Client-side simulation via WASM, full backend testing with Hardhat/Foundry and AI-generated test suites.', color: '#00f0ff', accent: 'rgba(0, 240, 255, 0.1)', span: 'normal' },
  { icon: <Gauge size={24} />, title: 'AI Code Optimization', description: 'Automated gas, performance, and readability optimization with regression testing to prevent breakage.', color: '#8b5cf6', accent: 'rgba(139, 92, 246, 0.1)', span: 'normal' },
  { icon: <ScrollText size={24} />, title: 'Event Sourcing Traceability', description: 'Every decision logged via event sourcing — structured, consultable, and exportable audit trail.', color: '#ff9500', accent: 'rgba(255, 149, 0, 0.1)', span: 'normal' },
  { icon: <Lock size={24} />, title: 'DevSecOps Security Gates', description: 'Deployment only when all AI agents approve and all DevSecOps security gates pass.', color: '#ff006e', accent: 'rgba(255, 0, 110, 0.1)', span: 'wide' },
  { icon: <BarChart3 size={24} />, title: 'Global Reliability Score', description: 'Composite score based on security, tests, complexity, and gas optimization — displayed in-app.', color: '#3b82f6', accent: 'rgba(59, 130, 246, 0.1)', span: 'normal' },
  { icon: <BookOpen size={24} />, title: 'Explain the Contract', description: 'AI-powered natural language explanations and diagrams for non-technical stakeholders.', color: '#00f0ff', accent: 'rgba(0, 240, 255, 0.1)', span: 'normal' },
];

/* ═══════ Why PromptChain Data ═══════ */
const whyCards = [
  {
    icon: <BrainCircuit size={32} />,
    title: 'Multi-Agent AI',
    description: '13 specialized AI agents collaborate in real-time, each handling a specific aspect of blockchain development — from code generation to security auditing.',
    color: '#00f0ff',
    accent: 'rgba(0, 240, 255, 0.1)',
  },
  {
    icon: <Shield size={32} />,
    title: 'Security First',
    description: 'Every output passes through DevSecOps gates, automated vulnerability scanning, and multi-agent consensus before deployment.',
    color: '#8b5cf6',
    accent: 'rgba(139, 92, 246, 0.1)',
  },
  {
    icon: <Layers size={32} />,
    title: 'One Platform',
    description: 'Smart contracts, DeFi tools, NFT generation, trading bots, auditing — all your blockchain AI needs unified in a single, powerful ecosystem.',
    color: '#00ff87',
    accent: 'rgba(0, 255, 135, 0.1)',
  },
];

/* ═══════ Footer Links ═══════ */
const footerLinks: Record<string, string[]> = {
  Product: ['Features', 'Solutions', 'Pipeline', 'Security', 'Pricing'],
  Developers: ['Documentation', 'API Reference', 'Templates', 'SDK', 'Changelog'],
  Company: ['About', 'Blog', 'Careers', 'Contact'],
  Legal: ['Privacy', 'Terms', 'Cookie Policy'],
};

/* ═══════════════════════════════════════════════════════ */
/* ─── Main Home Component ─── */
/* ═══════════════════════════════════════════════════════ */
export default function Home() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [solutionsOpen, setSolutionsOpen] = useState(false);
  const downloadUrl = typeof window !== 'undefined' ? window.location.origin + '/download' : '';

  const heroRef = useRef<HTMLDivElement>(null);
  const featuresRef = useRef(null);
  const solutionsRef = useRef(null);
  const whyRef = useRef(null);
  const ctaRef = useRef(null);

  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const yBg = useTransform(scrollYProgress, [0, 1], [0, 200]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const heroScale = useTransform(scrollYProgress, [0, 0.8], [1, 0.9]);

  const featuresInView = useInView(featuresRef, { once: true, margin: '-100px' });
  const solutionsInView = useInView(solutionsRef, { once: true, margin: '-100px' });
  const whyInView = useInView(whyRef, { once: true, margin: '-100px' });
  const ctaInView = useInView(ctaRef, { once: true, margin: '-100px' });

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: 'Solutions', href: '#solutions', hasDropdown: true },
    { label: 'Features', href: '#features' },
    { label: 'Why Us', href: '#why' },
  ];

  return (
    <>
      {/* ─── NavBar ─── */}
      <motion.nav
        className={`${styles.nav} ${scrolled ? styles.navScrolled : ''}`}
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className={styles.navContainer}>
          <XoraLogo size="md" showText={true} href="#" />

          <div className={styles.navLinks}>
            {navLinks.map((link, i) => (
              <div key={link.label} className={styles.navLinkWrapper}>
                <motion.a
                  href={link.href}
                  className={styles.navLink}
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 * i + 0.3, duration: 0.5 }}
                  whileHover={{ y: -2 }}
                  onMouseEnter={() => link.hasDropdown && setSolutionsOpen(true)}
                  onMouseLeave={() => link.hasDropdown && setSolutionsOpen(false)}
                >
                  {link.label}
                  {link.hasDropdown && <ChevronDown size={14} className={styles.dropdownArrow} />}
                  <span className={styles.linkUnderline} />
                </motion.a>

                {/* Solutions Mega-Dropdown */}
                {link.hasDropdown && (
                  <AnimatePresence>
                    {solutionsOpen && (
                      <motion.div
                        className={styles.megaDropdown}
                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.98 }}
                        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                        onMouseEnter={() => setSolutionsOpen(true)}
                        onMouseLeave={() => setSolutionsOpen(false)}
                      >
                        <div className={styles.megaGrid}>
                          {solutionCategories.map((cat) => (
                            <div key={cat.title} className={styles.megaColumn}>
                              <h4 className={styles.megaTitle} style={{ color: cat.color }}>{cat.title}</h4>
                              <p className={styles.megaSubtitle}>{cat.subtitle}</p>
                              <div className={styles.megaItems}>
                                {cat.items.map((item) => (
                                  <a key={item.label} href="#" className={styles.megaItem}>
                                    <span className={styles.megaItemIcon} style={{ color: cat.color }}>{item.icon}</span>
                                    <span>{item.label}</span>
                                  </a>
                                ))}
                              </div>
                              <a href="#" className={styles.megaCta} style={{ color: cat.color }}>
                                {cat.cta} <ArrowUpRight size={14} />
                              </a>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}
              </div>
            ))}
          </div>

          <div className={styles.ctaGroup}>
            <Link href="/auth/login" className={styles.btnGhost}>Login</Link>
            <motion.div whileHover={{ scale: 1.05, boxShadow: '0 0 30px rgba(0, 240, 255, 0.4)' }} whileTap={{ scale: 0.95 }}>
              <Link href="/auth/register" className={styles.btnPrimary}>
                <span>Launch App</span>
                <div className={styles.btnShimmer} />
              </Link>
            </motion.div>
          </div>

          <button className={styles.mobileToggle} onClick={() => setMobileOpen(!mobileOpen)} aria-label="Toggle menu">
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </motion.nav>

      <main style={{ position: 'relative', zIndex: 1 }}>
        {/* ─── Hero Section ─── */}
        <motion.section ref={heroRef} className={styles.hero} style={{ opacity: heroOpacity, scale: heroScale }}>
          <motion.div className={styles.orbCyan} style={{ y: yBg }} />
          <motion.div className={styles.orbPurple} style={{ y: yBg }} />
          <motion.div className={styles.orbMagenta} style={{ y: yBg }} />
          <div className={styles.gridOverlay} />
          <div className={styles.scanLine} />

          {/* Floating Tags */}
          {floatingTags.map((tag, i) => (
            <Link key={i} href={tag.text.includes('SMART CONTRACT') ? '/smart-contract' : '#'}>
              <motion.div
                className={styles.floatingTag}
                style={{ left: tag.x, top: tag.y }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 1.5 + tag.delay, duration: 0.6 }}
                whileHover={{ scale: 1.1, color: '#00f0ff', borderColor: '#00f0ff' }}
              >
                <span className={styles.floatingTagDot} />
                {tag.text}
              </motion.div>
            </Link>
          ))}

          <div className={styles.heroContainer}>
            <div className={styles.heroContent}>
              {/* Badges */}
              <motion.div className={styles.badges}
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
              >
                {[
                  { icon: <Cpu size={14} />, label: 'Blockchain AI', color: '#00f0ff' },
                  { icon: <BrainCircuit size={14} />, label: 'Multi-Agent', color: '#8b5cf6' },
                  { icon: <Shield size={14} />, label: 'Smart Contracts', color: '#00ff87' },
                  { icon: <TrendingUp size={14} />, label: 'DeFi Tools', color: '#ff9500' },
                ].map((badge, i) => (
                  <motion.div key={badge.label} className={styles.badge}
                    initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3 + i * 0.1 }}
                    style={{ color: badge.color } as React.CSSProperties}
                  >
                    {badge.icon}
                    <span>{badge.label}</span>
                  </motion.div>
                ))}
              </motion.div>

              {/* Title */}
              <motion.h1 className={styles.heroTitle}
                initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
              >
                Unleash the Power of<br />
                <span className={styles.titleGradient}>Blockchain AI</span>
              </motion.h1>

              {/* Subtitle */}
              <motion.p className={styles.heroSubtitle}
                initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.6 }}
              >
                Your personal expert in all crypto & blockchain topics.
                Generate smart contracts, audit code, trade with AI, create NFTs,
                and access real-time on-chain data — all powered by multi-agent AI.
              </motion.p>

              {/* CTA */}
              <motion.div className={styles.ctaRow}
                initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.8 }}
              >
                <motion.div whileHover={{ scale: 1.05, boxShadow: '0 0 50px rgba(0, 240, 255, 0.3)' }} whileTap={{ scale: 0.95 }}>
                  <Link href="/auth/register" className={styles.ctaPrimary}>
                    <span>Launch App</span>
                    <ArrowRight size={18} />
                    <div className={styles.ctaShimmer} />
                  </Link>
                </motion.div>
                <motion.a href="#solutions" className={styles.ctaSecondary} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  Explore Solutions
                </motion.a>
              </motion.div>

              {/* Stats */}
              <motion.div className={styles.stats}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={{ duration: 1, delay: 1.2 }}
              >
                {[
                  { value: '20+', label: 'AI Solutions' },
                  { value: '13', label: 'AI Agents' },
                  { value: '99.7%', label: 'Security Score' },
                  { value: '5+', label: 'Chains' },
                ].map((stat) => (
                  <div key={stat.label} className={styles.stat}>
                    <span className={styles.statValue}>{stat.value}</span>
                    <span className={styles.statLabel}>{stat.label}</span>
                  </div>
                ))}
              </motion.div>
            </div>

            {/* Hero Visual — Abstract Graphic */}
            <motion.div className={styles.heroVisual}
              initial={{ opacity: 0, x: 60 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 1, delay: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className={styles.visualOrb}>
                <div className={styles.visualOrbInner}>
                  <div className={styles.visualOrbRing1} />
                  <div className={styles.visualOrbRing2} />
                  <div className={styles.visualOrbRing3} />
                  <div className={styles.visualOrbCore}>
                    <Zap size={48} />
                  </div>
                </div>
                <div className={styles.visualGlow} />
              </div>

              {/* Floating solution badges */}
              <Link href="/smart-contract">
                <motion.div className={styles.solutionBadge} style={{ top: '15%', right: '-10px' }}
                  animate={{ y: [0, -10, 0] }} transition={{ duration: 3, repeat: Infinity }}
                  whileHover={{ scale: 1.1, backgroundColor: 'rgba(0, 240, 255, 0.2)' }}
                >
                  <PenTool size={16} /> Smart Contracts
                </motion.div>
              </Link>
              <motion.div className={styles.solutionBadge} style={{ top: '45%', left: '-20px' }}
                animate={{ y: [0, 10, 0] }} transition={{ duration: 3.5, repeat: Infinity, delay: 0.5 }}
              >
                <ShieldCheck size={16} /> AI Auditor
              </motion.div>
              <motion.div className={styles.solutionBadge} style={{ bottom: '20%', right: '-15px' }}
                animate={{ y: [0, -8, 0] }} transition={{ duration: 4, repeat: Infinity, delay: 1 }}
              >
                <TrendingUp size={16} /> Trading Bot
              </motion.div>
              <Link href="/nft-generator">
                <motion.div className={styles.solutionBadge} style={{ bottom: '5%', left: '10px' }}
                  animate={{ y: [0, 8, 0] }} transition={{ duration: 3.2, repeat: Infinity, delay: 1.5 }}
                >
                  <Palette size={16} /> NFT Generator
                </motion.div>
              </Link>
            </motion.div>
          </div>

          <motion.div className={styles.scrollIndicator}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ delay: 2 }}
          >
            <motion.div className={styles.scrollDot}
              animate={{ y: [0, 12, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
          </motion.div>
        </motion.section>

        <div className="section-divider" />

        {/* ─── Solutions Section ─── */}
        <section id="solutions" className={styles.solutionsSection}>
          <div className={styles.solutionsContainer} ref={solutionsRef}>
            <motion.div className={styles.featuresHeader}
              initial={{ opacity: 0, y: 40 }}
              animate={solutionsInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8 }}
            >
              <span className={styles.tag}>✦ Our Ecosystem</span>
              <h2 className={styles.sectionTitle}>
                Comprehensive<br />
                <span className={styles.titleGradient}>Blockchain AI Solutions</span>
              </h2>
              <p className={styles.sectionSubtitle}>
                From smart contract generation to AI trading — explore our full suite
                of tools built for the decentralized future.
              </p>
            </motion.div>

            <div className={styles.solutionsGrid}>
              {solutionCategories.map((cat, catIdx) => (
                <motion.div
                  key={cat.title}
                  className={styles.solutionColumn}
                  initial={{ opacity: 0, y: 40 }}
                  animate={solutionsInView ? { opacity: 1, y: 0 } : {}}
                  transition={{ duration: 0.6, delay: catIdx * 0.1 }}
                  style={{ '--sol-color': cat.color } as React.CSSProperties}
                >
                  <div className={styles.solHeader}>
                    <h3 className={styles.solTitle}>{cat.title}</h3>
                    <p className={styles.solSubtitle}>{cat.subtitle}</p>
                  </div>
                  <div className={styles.solItems}>
                    {cat.items.map((item) => (
                      <motion.a
                        key={item.label}
                        href={item.href || "#"}
                        className={styles.solItem}
                        whileHover={{ x: 6, transition: { duration: 0.2 } }}
                      >
                        <span className={styles.solItemIcon}>{item.icon}</span>
                        <span className={styles.solItemLabel}>{item.label}</span>
                      </motion.a>
                    ))}
                  </div>
                  <a href="#" className={styles.solCta}>
                    {cat.cta} <ArrowUpRight size={16} />
                  </a>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <div className="section-divider" />

        {/* ─── Why PromptChain Section ─── */}
        <section id="why" className={styles.whySection}>
          <div className={styles.whyContainer} ref={whyRef}>
            <motion.div className={styles.featuresHeader}
              initial={{ opacity: 0, y: 40 }}
              animate={whyInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8 }}
            >
              <span className={styles.tag}>✦ Why PromptChain</span>
              <h2 className={styles.sectionTitle}>
                The AI-Powered<br />
                <span className={styles.titleGradient}>Blockchain Ecosystem</span>
              </h2>
              <p className={styles.sectionSubtitle}>
                Built from the ground up to revolutionize how you interact
                with blockchain technology using artificial intelligence.
              </p>
            </motion.div>

            <div className={styles.whyGrid}>
              {whyCards.map((card, i) => (
                <motion.div
                  key={card.title}
                  className={styles.whyCard}
                  initial={{ opacity: 0, y: 40 }}
                  animate={whyInView ? { opacity: 1, y: 0 } : {}}
                  transition={{ duration: 0.6, delay: i * 0.15 }}
                  whileHover={{ y: -8, transition: { duration: 0.3 } }}
                  style={{ '--why-color': card.color, '--why-accent': card.accent } as React.CSSProperties}
                >
                  <div className={styles.whyCardIcon}>
                    {card.icon}
                  </div>
                  <h3 className={styles.whyCardTitle}>{card.title}</h3>
                  <p className={styles.whyCardDesc}>{card.description}</p>
                  <div className={styles.whyCardLine} />
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <div className="section-divider" />

        {/* ─── Features Grid ─── */}
        <section id="features" className={styles.featuresSection}>
          <div className={styles.featuresContainer} ref={featuresRef}>
            <motion.div className={styles.featuresHeader}
              initial={{ opacity: 0, y: 40 }}
              animate={featuresInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8 }}
            >
              <span className={styles.tag}>✦ 13 AI-Powered Features</span>
              <h2 className={styles.sectionTitle}>
                Everything You Need for<br />
                <span className={styles.titleGradient}>Blockchain AI Development</span>
              </h2>
              <p className={styles.sectionSubtitle}>
                From intent validation to deployment — each step is automated, secured, and
                optimized by specialized AI agents.
              </p>
            </motion.div>

            <div className={styles.featuresGrid}>
              {features.map((feature, i) => (
                <motion.div
                  key={feature.title}
                  className={`${styles.featureCard} ${feature.span === 'wide' ? styles.cardWide : ''}`}
                  initial={{ opacity: 0, y: 40 }}
                  animate={featuresInView ? { opacity: 1, y: 0 } : {}}
                  transition={{ duration: 0.6, delay: i * 0.06 }}
                  whileHover={{ y: -6, transition: { duration: 0.3 } }}
                  style={{ '--feature-color': feature.color, '--feature-accent': feature.accent } as React.CSSProperties}
                >
                  <div className={styles.cardInner}>
                    <div className={styles.iconWrapper}>
                      {feature.icon}
                      <div className={styles.iconGlow} />
                    </div>
                    <h3 className={styles.cardTitle}>{feature.title}</h3>
                    <p className={styles.cardDesc}>{feature.description}</p>
                    <div className={styles.cardLine} />
                  </div>
                  <div className={styles.cardHoverGlow} />
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <div className="section-divider" />

        {/* ─── CTA Section ─── */}
        <section className={styles.ctaSection} ref={ctaRef}>
          <div className={styles.ctaContainer}>
            <motion.div className={styles.ctaCard}
              initial={{ opacity: 0, y: 50 }}
              animate={ctaInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8 }}
            >
              <div className={styles.ctaOrb1} />
              <div className={styles.ctaOrb2} />
              <div className={styles.ctaGrid} />

              <div className={styles.ctaContent}>
                <motion.div className={styles.iconBadge}
                  animate={{ rotate: [0, 10, -10, 0] }}
                  transition={{ duration: 4, repeat: Infinity }}
                >
                  <Sparkles size={28} />
                </motion.div>

                <h2 className={styles.ctaTitle}>
                  Ready to Experience the Future of<br />
                  <span className={styles.titleGradient}>Blockchain AI?</span>
                </h2>

                <p className={styles.ctaDesc}>
                  Join thousands of developers and traders using PromptChain.
                  From smart contracts to AI trading — start building today.
                </p>

                <div className={styles.ctaRow} style={{ justifyContent: 'center', marginBottom: '20px' }}>
                  <motion.div whileHover={{ scale: 1.05, boxShadow: '0 0 60px rgba(0, 240, 255, 0.3)' }} whileTap={{ scale: 0.95 }}>
                    <Link href="/auth/register" className={styles.ctaPrimary}>
                      Get Started Free
                      <ArrowRight size={18} />
                      <div className={styles.ctaShimmer} />
                    </Link>
                  </motion.div>
                  <motion.a href="#" className={styles.ctaSecondary} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    View Documentation
                  </motion.a>
                </div>

                <p className={styles.ctaNote}>
                  No credit card required · Free tier available · Deploy in minutes
                </p>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      {/* ─── Mobile App Download ─── */}
      <section className={styles.footer} style={{ paddingTop: '80px', paddingBottom: '60px' }}>
        <div className={styles.footerContainer}>
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className={styles.ctaCard}
            style={{ maxWidth: '800px', margin: '0 auto', textAlign: 'center' }}
          >
            <div className={styles.ctaContent}>
              <motion.div className={styles.iconBadge}
                animate={{ rotate: [0, 10, -10, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
              >
                <Smartphone size={28} />
              </motion.div>

              <h2 className={styles.ctaTitle}>
                Download the <span className={styles.titleGradient}>Xora Mobile App</span>
              </h2>

              <p className={styles.ctaDesc}>
                Take blockchain AI with you everywhere. Trade, generate smart contracts,
                and manage your portfolio on the go.
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '40px', justifyContent: 'center', alignItems: 'center', marginTop: '32px' }}>
                <div style={{ background: 'white', padding: '16px', borderRadius: '16px' }}>
                  <QRCodeSVG
                    value={downloadUrl || 'https://github.com/ChkiliSaif741/Xora-app-release/releases/download/1/app-release.apk'}
                    size={180}
                    bgColor="#ffffff"
                    fgColor="#0F172A"
                    level="M"
                    includeMargin={false}
                  />
                  <p style={{ marginTop: '12px', fontSize: '12px', color: '#64748B', fontFamily: 'monospace' }}>
                    Scan to download
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'flex-start' }}>
                  <motion.a
                    href="https://github.com/ChkiliSaif741/Xora-app-release/releases/download/1/app-release.apk"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.ctaPrimary}
                    whileHover={{ scale: 1.05, boxShadow: '0 0 60px rgba(0, 240, 255, 0.3)' }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <Download size={18} />
                    Download APK
                    <div className={styles.ctaShimmer} />
                  </motion.a>
                  <p className={styles.ctaNote} style={{ textAlign: 'left' }}>
                    Android 6.0+ required · Free download
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── Footer ─── */}
      <footer className={styles.footer}>
        <div className={styles.footerContainer}>
          <div className={styles.footerTop}>
            <div className={styles.brand}>
              <XoraLogo size="md" showText={true} href="#" />
              <p className={styles.brandDesc}>
                AI-powered blockchain ecosystem. Generate contracts,
                trade, audit, and build — all in one platform.
              </p>
              <div className={styles.socials}>
                <a href="#" className={styles.socialLink} aria-label="GitHub"><Github size={18} /></a>
                <a href="#" className={styles.socialLink} aria-label="Twitter"><Twitter size={18} /></a>
              </div>
            </div>

            {Object.entries(footerLinks).map(([category, links]) => (
              <div key={category} className={styles.linkGroup}>
                <h4 className={styles.linkGroupTitle}>{category}</h4>
                {links.map((link) => (
                  <a key={link} href="#" className={styles.footerLink}>{link}</a>
                ))}
              </div>
            ))}
          </div>

          <div className={styles.footerDivider} />

          <div className={styles.footerBottom}>
            <p className={styles.copyright}>© 2026 PromptChain. All rights reserved.</p>
            <p className={styles.built}>
              Built with <span className={styles.heart}>♥</span> for the blockchain community
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
