'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home, ArrowRightLeft, Sparkles, Copy, Check, Loader2, Play,
  AlertTriangle, CheckCircle2, XCircle, Info, ChevronDown, ChevronRight,
  Code2, GitCompare, Zap, Shield, Settings, MessageSquare, FileCode2,
  Download, RotateCcw, ArrowRight, Eye, Flame, Bug, Lightbulb, FlaskConical,
  Rocket, ExternalLink, Terminal, BookOpen, Coins,
} from 'lucide-react';
import { toast } from 'sonner';
import { useHederaWeb3 } from '@/context/hedera-web3';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import {
  migrateContract,
  detectChain,
  getDeploymentInfo,
  deployMigratedContract,
  estimateMigrationCost,
  type EstimateMigrationCostResponse,
  type BlockchainEcosystem,
  type ChainInfo,
  type MigrationResponse,
  type CompatibilityReport,
  type ChainDetectionResult,
  type MigrationDeploymentInfo,
  type MigrationDeployResponse,
} from '@/lib/api/migration';
import styles from './migrate.module.css';
import {
  PENDING_MIGRATION_FROM_CHAT_KEY,
  PENDING_MIG_SOURCE_BACKUP_KEY,
} from '@/lib/omni-chain-migration-handoff';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';

/* ═══════════════════════════════════════════════════
   Cross-Chain Smart Contract Migration Hub
   ═══════════════════════════════════════════════════ */

// ── Chain Registry (mirrors backend) ──
const CHAINS: (ChainInfo & { id: BlockchainEcosystem })[] = [
  { id: 'ethereum', ecosystem: 'ethereum', language: 'solidity', displayName: 'Ethereum', icon: '⟠', color: '#627EEA', vmType: 'EVM', tokenStandards: {}, features: [] },
  { id: 'hedera', ecosystem: 'hedera', language: 'solidity', displayName: 'Hedera', icon: 'ℏ', color: '#00ECBD', vmType: 'EVM', tokenStandards: {}, features: [] },
  { id: 'polygon', ecosystem: 'polygon', language: 'solidity', displayName: 'Polygon', icon: '⬡', color: '#8247E5', vmType: 'EVM', tokenStandards: {}, features: [] },
  { id: 'bsc', ecosystem: 'bsc', language: 'solidity', displayName: 'BNB Chain', icon: '🔶', color: '#F0B90B', vmType: 'EVM', tokenStandards: {}, features: [] },
  { id: 'avalanche', ecosystem: 'avalanche', language: 'solidity', displayName: 'Avalanche', icon: '🔺', color: '#E84142', vmType: 'EVM', tokenStandards: {}, features: [] },
  { id: 'tron', ecosystem: 'tron', language: 'solidity', displayName: 'TRON', icon: '⚡', color: '#FF0013', vmType: 'EVM', tokenStandards: {}, features: [] },
  { id: 'solana', ecosystem: 'solana', language: 'rust', displayName: 'Solana', icon: '◎', color: '#9945FF', vmType: 'SVM', tokenStandards: {}, features: [] },
  { id: 'near', ecosystem: 'near', language: 'rust', displayName: 'NEAR', icon: 'Ⓝ', color: '#00C08B', vmType: 'WASM', tokenStandards: {}, features: [] },
  { id: 'cosmos', ecosystem: 'cosmos', language: 'rust', displayName: 'Cosmos', icon: '⚛', color: '#2E3148', vmType: 'CosmWasm', tokenStandards: {}, features: [] },
  { id: 'aptos', ecosystem: 'aptos', language: 'move', displayName: 'Aptos', icon: '🅰', color: '#2DD8A3', vmType: 'MoveVM', tokenStandards: {}, features: [] },
  { id: 'sui', ecosystem: 'sui', language: 'move', displayName: 'Sui', icon: '🌊', color: '#6FBCF0', vmType: 'MoveVM', tokenStandards: {}, features: [] },
  { id: 'starknet', ecosystem: 'starknet', language: 'cairo', displayName: 'StarkNet', icon: '⬡', color: '#FF4F00', vmType: 'CairoVM', tokenStandards: {}, features: [] },
  { id: 'algorand', ecosystem: 'algorand', language: 'teal', displayName: 'Algorand', icon: 'Ⱥ', color: '#000000', vmType: 'AVM', tokenStandards: {}, features: [] },
  { id: 'polkadot', ecosystem: 'polkadot', language: 'ink', displayName: 'Polkadot', icon: '●', color: '#E6007A', vmType: 'WASM', tokenStandards: {}, features: [] },
  { id: 'cardano', ecosystem: 'cardano', language: 'plutus', displayName: 'Cardano', icon: '₳', color: '#0033AD', vmType: 'EUTXO', tokenStandards: {}, features: [] },
  { id: 'ton', ecosystem: 'ton', language: 'func', displayName: 'TON', icon: '💎', color: '#0098EA', vmType: 'TVM', tokenStandards: {}, features: [] },
];

const CHAIN_CATEGORIES = [
  { label: 'EVM Chains', color: '#627EEA', chains: ['ethereum', 'hedera', 'polygon', 'bsc', 'avalanche', 'tron'] },
  { label: 'Rust Chains', color: '#9945FF', chains: ['solana', 'near', 'cosmos'] },
  { label: 'Move Chains', color: '#2DD8A3', chains: ['aptos', 'sui'] },
  { label: 'Other VMs', color: '#FF4F00', chains: ['starknet', 'algorand', 'polkadot', 'cardano', 'ton'] },
];

const getChain = (id: BlockchainEcosystem) => CHAINS.find((c) => c.id === id)!;

type PipelineStatus = 'waiting' | 'running' | 'done' | 'error';
interface PipelineStep { key: string; label: string; icon: React.ReactNode; status: PipelineStatus }

type ResultTab = 'code' | 'compatibility' | 'notes' | 'tests' | 'deploy';

export default function MigratePage() {
  // ── State ──
  const [sourceCode, setSourceCode] = useState('');
  const [targetChain, setTargetChain] = useState<BlockchainEcosystem | null>(null);
  const [sourceChainOverride, setSourceChainOverride] = useState<BlockchainEcosystem | null>(null);
  const [detection, setDetection] = useState<ChainDetectionResult | null>(null);
  const [result, setResult] = useState<MigrationResponse | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingMessage, setProcessingMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<ResultTab>('code');
  const [showSourceChains, setShowSourceChains] = useState(false);

  // PCT Integration
  const { wallet, getAccountBalance } = useHederaWeb3();
  const [pcttBalance, setPcttBalance] = useState<number>(0);
  const [showBuyCoins, setShowBuyCoins] = useState(false);
  const [insufficientBalanceInfo, setInsufficientBalanceInfo] = useState<{ required: number; available: number } | null>(null);

  const [estimation, setEstimation] = useState<EstimateMigrationCostResponse | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);

  // Fetch PCT balance
  const refreshPctBalance = useCallback(async () => {
    if (wallet.isConnected && wallet.accountId) {
      try {
        const bal = await getAccountBalance();
        setPcttBalance(Number(bal.pcttBalance) || 0);
      } catch {
        setPcttBalance(0);
      }
    }
  }, [wallet.isConnected, wallet.accountId, getAccountBalance]);

  useEffect(() => {
    refreshPctBalance();
  }, [refreshPctBalance, showBuyCoins]);

  // Options
  const [preserveComments, setPreserveComments] = useState(true);
  const [optimizeForTarget, setOptimizeForTarget] = useState(true);
  const [includeTests, setIncludeTests] = useState(false);
  const [customInstructions, setCustomInstructions] = useState('');

  // Deployment
  const [deployInfo, setDeployInfo] = useState<MigrationDeploymentInfo | null>(null);
  const [deployResult, setDeployResult] = useState<MigrationDeployResponse | null>(null);
  const [isDeploying, setIsDeploying] = useState(false);
  const [selectedNetwork, setSelectedNetwork] = useState<string>('');

  // Pipeline
  const [pipeline, setPipeline] = useState<PipelineStep[]>([
    { key: 'detect', label: 'Detect Chain', icon: <Eye size={14} />, status: 'waiting' },
    { key: 'analyze', label: 'Analyze Compatibility', icon: <GitCompare size={14} />, status: 'waiting' },
    { key: 'translate', label: 'AI Translation', icon: <Sparkles size={14} />, status: 'waiting' },
    { key: 'review', label: 'Self-Review', icon: <Shield size={14} />, status: 'waiting' },
  ]);

  const updatePipeline = useCallback((key: string, status: PipelineStatus) => {
    setPipeline((prev) => prev.map((s) => (s.key === key ? { ...s, status } : s)));
  }, []);

  // ── Auto-detect on code paste ──
  const handleCodeChange = useCallback(async (code: string) => {
    setSourceCode(code);
    setResult(null);
    if (code.trim().length > 30) {
      try {
        const det = await detectChain(code);
        setDetection(det);
      } catch {
        // Silently fail — detection is optional
      }
    } else {
      setDetection(null);
    }
  }, []);

  // ── Auto-estimate cost ──
  useEffect(() => {
    if (!sourceCode.trim() || !targetChain) {
      setEstimation(null);
      return;
    }
    
    const timer = setTimeout(async () => {
      try {
        setIsEstimating(true);
        const res = await estimateMigrationCost({
          sourceCode,
          sourceChain: sourceChainOverride || detection?.detectedChain,
          targetChain,
          optimizeForTarget,
          includeTests,
          customInstructions
        });
        setEstimation(res);
      } catch (e) {
        console.error("Failed to estimate cost", e);
      } finally {
        setIsEstimating(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [sourceCode, targetChain, sourceChainOverride, detection?.detectedChain, optimizeForTarget, includeTests, customInstructions]);

  // ── Fetch deployment info after migration ──
  const fetchDeployInfo = useCallback(async (chain: BlockchainEcosystem) => {
    try {
      const info = await getDeploymentInfo(chain);
      setDeployInfo(info);
      if (info.availableTestnets?.length > 0) {
        setSelectedNetwork(info.availableTestnets[0].id);
      }
    } catch {
      setDeployInfo(null);
    }
  }, []);

  // ── Hydrate result when coming from Omni-Chain chat (session handoff) ──
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(PENDING_MIGRATION_FROM_CHAT_KEY);
      if (!raw) return;
      sessionStorage.removeItem(PENDING_MIGRATION_FROM_CHAT_KEY);
      const srcBackup = sessionStorage.getItem(PENDING_MIG_SOURCE_BACKUP_KEY);
      sessionStorage.removeItem(PENDING_MIG_SOURCE_BACKUP_KEY);

      const parsed = JSON.parse(raw) as MigrationResponse & {
        targetChainId?: BlockchainEcosystem;
        originalSourceCode?: string;
      };
      if (!parsed?.migratedCode?.trim()) return;

      const sourceText =
        parsed.originalSourceCode?.trim() || srcBackup?.trim() || '';
      if (sourceText) {
        setSourceCode(sourceText);
      }
      setResult(parsed);
      if (parsed.sourceAnalysis) {
        setDetection(parsed.sourceAnalysis);
      }
      const tid = parsed.targetChainId || parsed.targetChain?.ecosystem;
      if (tid) {
        setTargetChain(tid);
        void fetchDeployInfo(tid);
      }
      setActiveTab('code');
      setPipeline((prev) =>
        prev.map((s) => ({ ...s, status: 'done' as PipelineStatus })),
      );
      toast.success('Omni-Chain migration loaded — migrated code is shown below.');
    } catch (e) {
      console.warn('pendingMigratedFromChat hydrate failed', e);
    }
  }, [fetchDeployInfo]);

  // ── MAIN MIGRATION HANDLER ──
  const handleMigrate = useCallback(async () => {
    if (!sourceCode.trim() || !targetChain) {
      toast.error('Please paste your source code and select a target chain');
      return;
    }

    if (estimation && pcttBalance < estimation.estimatedCost) {
      setInsufficientBalanceInfo({ required: estimation.estimatedCost, available: pcttBalance });
      setShowBuyCoins(true);
      return;
    }

    setIsProcessing(true);
    setResult(null);
    setActiveTab('code');

    // Reset pipeline
    setPipeline((prev) => prev.map((s) => ({ ...s, status: 'waiting' as PipelineStatus })));

    try {
      // Step 1: Detection
      updatePipeline('detect', 'running');
      setProcessingMessage('Analyzing source code and detecting blockchain...');
      await new Promise((r) => setTimeout(r, 400));
      updatePipeline('detect', 'done');

      // Step 2: Compatibility
      updatePipeline('analyze', 'running');
      setProcessingMessage('Evaluating cross-chain compatibility...');
      await new Promise((r) => setTimeout(r, 300));
      updatePipeline('analyze', 'done');

      // Step 3: AI Translation
      updatePipeline('translate', 'running');
      setProcessingMessage('AI is translating your contract...');

      const migrationResult = await migrateContract({
        sourceCode,
        sourceChain: sourceChainOverride || undefined,
        targetChain,
        preserveComments,
        optimizeForTarget,
        includeTests,
        customInstructions: customInstructions || undefined,
      });

      updatePipeline('translate', 'done');

      // Step 4: Review
      updatePipeline('review', 'running');
      setProcessingMessage('Self-reviewing migration quality...');
      await new Promise((r) => setTimeout(r, 300));
      updatePipeline('review', 'done');

      setResult(migrationResult);
      if (migrationResult.pcttCost !== undefined && migrationResult.pcttNewBalance !== undefined) {
        toast.success(`Migration complete! -${migrationResult.pcttCost} ${TOKEN_SYMBOL}`);
        setPcttBalance(migrationResult.pcttNewBalance);
      } else {
        toast.success(`Migration complete! ${migrationResult.stats.confidenceScore}% confidence`);
      }

      // Fetch deployment info for the target chain
      fetchDeployInfo(targetChain);
    } catch (error: any) {
      const failedStep = pipeline.find((s) => s.status === 'running')?.key;
      if (failedStep) updatePipeline(failedStep, 'error');
      toast.error(error?.response?.data?.message || error.message || 'Migration failed');
    } finally {
      setIsProcessing(false);
      setProcessingMessage('');
    }
  }, [sourceCode, targetChain, sourceChainOverride, preserveComments, optimizeForTarget, includeTests, customInstructions, pipeline, updatePipeline, fetchDeployInfo, estimation, pcttBalance]);

  // ── Copy to clipboard ──
  const handleCopy = useCallback((text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  }, []);

  // ── Deploy migrated contract ──
  const handleDeploy = useCallback(async () => {
    if (!result || !targetChain) return;
    setIsDeploying(true);
    setDeployResult(null);
    try {
      const res = await deployMigratedContract({
        migrationId: result.migrationId,
        migratedCode: result.migratedCode,
        targetChain,
        network: selectedNetwork || undefined,
      });
      setDeployResult(res);
      if (res.deployed && res.contractAddress) {
        toast.success(`Deployed! Contract: ${res.contractAddress.slice(0, 10)}...`);
      } else if (!res.deployed && res.deploymentGuide) {
        toast.info('Non-EVM chain — deployment guide generated');
      } else {
        toast.error(res.error || 'Deployment failed');
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error.message || 'Deployment failed');
    } finally {
      setIsDeploying(false);
    }
  }, [result, targetChain, selectedNetwork]);

  // ── Derived ──
  const sourceChainDisplay = useMemo(() => {
    if (sourceChainOverride) return getChain(sourceChainOverride);
    if (detection) return getChain(detection.detectedChain);
    return null;
  }, [sourceChainOverride, detection]);

  const canMigrate = sourceCode.trim().length > 20 && targetChain && !isProcessing;

  const scoreClass = (score: number) => score >= 70 ? 'high' : score >= 40 ? 'mid' : 'low';
  const confidenceClass = (c: number) => c >= 80 ? 'high' : c >= 50 ? 'mid' : 'low';

  // ═══════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════

  return (
    <div className={styles.migratePage}>
      {/* ─── Top Bar ─── */}
      <div className={styles.topBar}>
        <Link href="/dashboard" className={styles.homeBtn}>
          <Home size={14} /> Dashboard
        </Link>
        <span className={styles.title}>⚡ Cross-Chain Migration Engine</span>
        <span className={styles.badge}>16 CHAINS</span>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12 }}>
          {wallet.isConnected && (
            <div className={styles.balancePill} onClick={() => setShowBuyCoins(true)}>
              <Coins size={14} className={styles.coinIcon} />
              <span>{pcttBalance.toLocaleString()} {TOKEN_SYMBOL}</span>
            </div>
          )}
        </div>
      </div>

      {/* ─── Processing Overlay ─── */}
      <AnimatePresence>
        {isProcessing && (
          <motion.div
            className={styles.processingOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className={styles.processingCard}>
              <div className={styles.processingOrb} />
              <div className={styles.processingTitle}>Migrating Contract</div>
              <div className={styles.processingSubtitle}>{processingMessage}</div>
              {/* Mini Pipeline */}
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 24 }}>
                {pipeline.map((step) => (
                  <div
                    key={step.key}
                    className={`${styles.pipelineStep} ${step.status === 'running' ? styles.active : ''} ${step.status === 'done' ? styles.done : ''} ${step.status === 'error' ? styles.error : ''}`}
                  >
                    {step.status === 'running' ? <Loader2 size={12} className="animate-spin" /> : step.icon}
                    {step.label}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={styles.container}>
        {/* ─── Pipeline Stepper ─── */}
        <div className={styles.pipeline}>
          {pipeline.map((step, i) => (
            <div key={step.key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div className={`${styles.pipelineStep} ${step.status === 'running' ? styles.active : ''} ${step.status === 'done' ? styles.done : ''} ${step.status === 'error' ? styles.error : ''}`}>
                {step.status === 'done' ? <CheckCircle2 size={13} /> : step.status === 'error' ? <XCircle size={13} /> : step.status === 'running' ? <Loader2 size={13} className="animate-spin" /> : step.icon}
                {step.label}
              </div>
              {i < pipeline.length - 1 && (
                <div className={`${styles.pipelineConnector} ${step.status === 'done' ? styles.done : ''}`} />
              )}
            </div>
          ))}
        </div>

        {/* ─── Flow Indicator ─── */}
        {(sourceChainDisplay || targetChain) && (
          <motion.div className={styles.flowSection} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
            {sourceChainDisplay ? (
              <div className={`${styles.flowBadge} ${styles.source}`}>
                <span>{sourceChainDisplay.icon}</span>
                {sourceChainDisplay.displayName}
                <span style={{ fontSize: '0.65rem', opacity: 0.6 }}>({sourceChainDisplay.language})</span>
              </div>
            ) : (
              <div className={`${styles.flowBadge} ${styles.source}`} style={{ opacity: 0.4 }}>
                <Code2 size={14} /> Paste code to detect
              </div>
            )}
            <div className={styles.flowArrow}>
              <ArrowRight size={16} />
              <ArrowRight size={16} />
              <ArrowRight size={16} />
            </div>
            {targetChain ? (
              <div className={`${styles.flowBadge} ${styles.target}`} style={{ borderColor: getChain(targetChain).color + '50', color: getChain(targetChain).color }}>
                <span>{getChain(targetChain).icon}</span>
                {getChain(targetChain).displayName}
                <span style={{ fontSize: '0.65rem', opacity: 0.6 }}>({getChain(targetChain).language})</span>
              </div>
            ) : (
              <div className={`${styles.flowBadge} ${styles.target}`} style={{ opacity: 0.4 }}>
                <Sparkles size={14} /> Select target
              </div>
            )}
          </motion.div>
        )}

        {/* ─── Detection Info ─── */}
        {detection && !sourceChainOverride && (
          <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} style={{ textAlign: 'center', marginBottom: 16 }}>
            <span className={`${styles.detectionPill} ${confidenceClass(detection.confidence)}`}>
              <Eye size={12} />
              Auto-detected: {detection.detectedChain} ({detection.detectedLanguage}) — {detection.confidence}% confidence
              — Type: {detection.contractType}
            </span>
            <button
              onClick={() => setShowSourceChains(!showSourceChains)}
              style={{ marginLeft: 12, background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', fontSize: '0.72rem', cursor: 'pointer', textDecoration: 'underline' }}
            >
              Override?
            </button>
          </motion.div>
        )}

        {/* ─── Source Chain Override ─── */}
        <AnimatePresence>
          {(showSourceChains || (!detection && sourceCode.length > 0)) && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <div className={styles.chainSection}>
                <div className={styles.chainSectionTitle}>Source Chain (override auto-detection)</div>
                <div className={styles.chainGrid}>
                  {CHAINS.map((chain) => (
                    <div
                      key={`src-${chain.id}`}
                      className={`${styles.chainCard} ${sourceChainOverride === chain.id ? styles.selected : ''}`}
                      style={{ '--chain-color': chain.color + '60' } as React.CSSProperties}
                      onClick={() => {
                        setSourceChainOverride(sourceChainOverride === chain.id ? null : chain.id);
                        setResult(null);
                      }}
                    >
                      <span className={styles.chainIcon}>{chain.icon}</span>
                      <span className={styles.chainName}>{chain.displayName}</span>
                      <span className={styles.chainLang}>{chain.language}</span>
                      <span className={styles.chainVm}>{chain.vmType}</span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ─── Target Chain Selection ─── */}
        <div className={styles.chainSection}>
          <div className={styles.chainSectionTitle}>Target Blockchain</div>
          {CHAIN_CATEGORIES.map((cat) => (
            <div key={cat.label}>
              <div className={styles.categoryLabel}>
                <span className={styles.categoryDot} style={{ background: cat.color }} />
                {cat.label}
              </div>
              <div className={styles.chainGrid}>
                {cat.chains.map((chainId) => {
                  const chain = getChain(chainId as BlockchainEcosystem);
                  const isSourceChain = (sourceChainOverride || detection?.detectedChain) === chainId;
                  return (
                    <div
                      key={`tgt-${chainId}`}
                      className={`${styles.chainCard} ${targetChain === chainId ? styles.selected : ''}`}
                      style={{
                        '--chain-color': chain.color + '60',
                        opacity: isSourceChain ? 0.3 : 1,
                        pointerEvents: isSourceChain ? 'none' : 'auto',
                      } as React.CSSProperties}
                      onClick={() => {
                        setTargetChain(targetChain === (chainId as BlockchainEcosystem) ? null : (chainId as BlockchainEcosystem));
                        setResult(null);
                      }}
                    >
                      <span className={styles.chainIcon}>{chain.icon}</span>
                      <span className={styles.chainName}>{chain.displayName}</span>
                      <span className={styles.chainLang}>{chain.language}</span>
                      <span className={styles.chainVm}>{chain.vmType}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* ─── Options ─── */}
        <div className={styles.optionsRow}>
          <button className={`${styles.optionToggle} ${preserveComments ? styles.enabled : ''}`} onClick={() => setPreserveComments(!preserveComments)}>
            <MessageSquare size={13} /> Preserve Comments
          </button>
          <button className={`${styles.optionToggle} ${optimizeForTarget ? styles.enabled : ''}`} onClick={() => setOptimizeForTarget(!optimizeForTarget)}>
            <Zap size={13} /> Optimize for Target
          </button>
          <button className={`${styles.optionToggle} ${includeTests ? styles.enabled : ''}`} onClick={() => setIncludeTests(!includeTests)}>
            <FlaskConical size={13} /> Generate Tests
          </button>
          <input
            className={styles.customInstructionsInput}
            placeholder="Custom instructions for AI (optional)..."
            value={customInstructions}
            onChange={(e) => setCustomInstructions(e.target.value)}
          />
        </div>

        {/* ─── Dual Editor ─── */}
        <div className={styles.dualEditor}>
          {/* Source Panel */}
          <div className={styles.editorPanel}>
            <div className={styles.editorHeader}>
              <span className={styles.editorLabel}>
                <Code2 size={14} />
                Source Contract
                {sourceChainDisplay && (
                  <span className={`${styles.editorLangBadge} ${styles.source}`}>
                    {sourceChainDisplay.icon} {sourceChainDisplay.language.toUpperCase()}
                  </span>
                )}
              </span>
              {sourceCode && (
                <button className={styles.actionBtn} onClick={() => { setSourceCode(''); setDetection(null); setResult(null); }}>
                  <RotateCcw size={12} /> Clear
                </button>
              )}
            </div>
            <textarea
              className={styles.editorTextarea}
              value={sourceCode}
              onChange={(e) => handleCodeChange(e.target.value)}
              placeholder={`// Paste your smart contract here...\n// Supported: Solidity, Rust (Anchor/NEAR/CosmWasm), Move (Aptos/Sui),\n// Cairo (StarkNet), TEAL (Algorand), ink! (Polkadot),\n// FunC (TON), Plutus (Cardano), Vyper\n//\n// The source chain will be auto-detected!`}
              spellCheck={false}
            />
          </div>

          {/* Middle: Migrate Button */}
          <div className={styles.editorMiddle}>
            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <motion.button
                className={`${styles.migrateBtn} ${isProcessing ? styles.loading : ''}`}
                onClick={handleMigrate}
                disabled={!canMigrate}
                whileHover={canMigrate ? { scale: 1.1 } : {}}
                whileTap={canMigrate ? { scale: 0.95 } : {}}
                title="Migrate contract"
              >
                {isProcessing ? <Loader2 size={20} /> : <ArrowRightLeft size={20} />}
              </motion.button>
              
              <AnimatePresence>
                {canMigrate && (estimation || isEstimating) && (
                  <motion.div 
                    initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }}
                    className={styles.costBadge}
                  >
                    {isEstimating ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <>
                        <Coins size={12} /> {estimation?.estimatedCost} {TOKEN_SYMBOL}
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <span style={{ fontSize: '0.62rem', color: 'rgba(255,255,255,0.25)', fontWeight: 600, textAlign: 'center' }}>
              {isProcessing ? 'MIGRATING...' : 'MIGRATE'}
            </span>
          </div>

          {/* Target Panel */}
          <div className={styles.editorPanel}>
            <div className={styles.editorHeader}>
              <span className={styles.editorLabel}>
                <Sparkles size={14} />
                Migrated Contract
                {targetChain && (
                  <span className={`${styles.editorLangBadge} ${styles.target}`} style={{ background: getChain(targetChain).color + '20', color: getChain(targetChain).color }}>
                    {getChain(targetChain).icon} {getChain(targetChain).language.toUpperCase()}
                  </span>
                )}
              </span>
              {result?.migratedCode && (
                <div className={styles.actionBtnRow}>
                  <button className={styles.actionBtn} onClick={() => handleCopy(result.migratedCode)}>
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                  <button className={styles.actionBtn} onClick={() => {
                    const blob = new Blob([result.migratedCode], { type: 'text/plain' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    const ext = result.targetChain?.language === 'solidity' ? 'sol' : result.targetChain?.language === 'rust' ? 'rs' : result.targetChain?.language === 'move' ? 'move' : result.targetChain?.language || 'txt';
                    a.download = `migrated_contract.${ext}`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}>
                    <Download size={12} /> Download
                  </button>
                </div>
              )}
            </div>
            {result?.migratedCode ? (
              <div className={styles.editorOutput}>{result.migratedCode}</div>
            ) : (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>🔄</div>
                <div className={styles.emptyText}>
                  Migrated code will appear here
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ─── Results Section ─── */}
        <AnimatePresence>
          {result && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>

              {/* Stats Grid */}
              <div className={styles.statsGrid}>
                <div className={styles.statCard}>
                  <div className={`${styles.statValue} ${styles.purple}`}>{result.stats.confidenceScore}%</div>
                  <div className={styles.statLabel}>Confidence</div>
                </div>
                <div className={styles.statCard}>
                  <div className={`${styles.statValue} ${styles.green}`}>{result.stats.featuresPreserved}</div>
                  <div className={styles.statLabel}>Features Preserved</div>
                </div>
                <div className={styles.statCard}>
                  <div className={`${styles.statValue} ${styles.blue}`}>{result.stats.featuresAdapted}</div>
                  <div className={styles.statLabel}>Features Adapted</div>
                </div>
                <div className={styles.statCard}>
                  <div className={`${styles.statValue} ${styles.red}`}>{result.stats.featuresUnsupported}</div>
                  <div className={styles.statLabel}>Unsupported</div>
                </div>
                <div className={styles.statCard}>
                  <div className={`${styles.statValue} ${styles.orange}`}>{result.stats.aiIterations}</div>
                  <div className={styles.statLabel}>AI Iterations</div>
                </div>
                <div className={styles.statCard}>
                  <div className={`${styles.statValue} ${styles.blue}`}>{(result.stats.migrationTime / 1000).toFixed(1)}s</div>
                  <div className={styles.statLabel}>Migration Time</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statValue} style={{ color: 'rgba(255,255,255,0.7)' }}>{result.stats.sourceLinesOfCode} → {result.stats.targetLinesOfCode}</div>
                  <div className={styles.statLabel}>Lines of Code</div>
                </div>
              </div>

              {/* Tabs */}
              <div className={styles.tabs}>
                <button className={`${styles.tab} ${activeTab === 'code' ? styles.active : ''}`} onClick={() => setActiveTab('code')}>
                  <FileCode2 size={13} /> Code
                </button>
                <button className={`${styles.tab} ${activeTab === 'compatibility' ? styles.active : ''}`} onClick={() => setActiveTab('compatibility')}>
                  <GitCompare size={13} /> Compatibility
                </button>
                <button className={`${styles.tab} ${activeTab === 'notes' ? styles.active : ''}`} onClick={() => setActiveTab('notes')}>
                  <Info size={13} /> Migration Notes
                </button>
                {result.testCode && (
                  <button className={`${styles.tab} ${activeTab === 'tests' ? styles.active : ''}`} onClick={() => setActiveTab('tests')}>
                    <FlaskConical size={13} /> Tests
                  </button>
                )}
                <button className={`${styles.tab} ${activeTab === 'deploy' ? styles.active : ''}`} onClick={() => setActiveTab('deploy')}>
                  <Rocket size={13} /> Deploy
                </button>
              </div>

              {/* Tab Content */}
              {activeTab === 'compatibility' && result.compatibility && (
                <div className={styles.compatCard}>
                  <div className={styles.compatHeader}>
                    <div className={styles.compatTitle}>
                      <GitCompare size={16} /> Compatibility Analysis
                    </div>
                    <div className={styles.compatScore}>
                      <div className={`${styles.scoreCircle} ${scoreClass(result.compatibility.overallScore)}`}>
                        {result.compatibility.overallScore}
                      </div>
                      <div className={`${styles.feasibilityBadge} ${styles[result.compatibility.feasibility]}`}>
                        {result.compatibility.feasibility}
                      </div>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)', marginBottom: 16 }}>
                    {result.compatibility.estimatedEffort}
                  </p>

                  {/* Feature Mapping Table */}
                  {result.compatibility.featureMapping.length > 0 && (
                    <>
                      <div className={styles.sectionHeader}><Zap size={14} /> Feature Mapping</div>
                      <div className={styles.scrollable}>
                        <table className={styles.featureTable}>
                          <thead>
                            <tr>
                              <th>Source Feature</th>
                              <th>Target Equivalent</th>
                              <th>Status</th>
                              <th>Notes</th>
                            </tr>
                          </thead>
                          <tbody>
                            {result.compatibility.featureMapping.map((f, i) => (
                              <tr key={i}>
                                <td style={{ fontWeight: 600 }}>{f.sourceFeature}</td>
                                <td>{f.targetEquivalent || '—'}</td>
                                <td>
                                  <span className={`${styles.statusDot} ${styles[f.status]}`} />
                                  {f.status}
                                </td>
                                <td style={{ opacity: 0.7, fontSize: '0.72rem' }}>{f.notes}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}

                  {/* Breaking Changes */}
                  {result.compatibility.breakingChanges.length > 0 && (
                    <div className={styles.breakingSection} style={{ marginTop: 20 }}>
                      <div className={styles.sectionHeader}><AlertTriangle size={14} /> Breaking Changes</div>
                      {result.compatibility.breakingChanges.map((b, i) => (
                        <div key={i} className={styles.breakingCard}>
                          <div className={styles.breakingTitle}>
                            {b.feature}
                            <span className={`${styles.breakingSeverity} ${styles[b.severity]}`}>{b.severity}</span>
                          </div>
                          <div className={styles.breakingReason}>{b.reason}</div>
                          <div className={styles.breakingFix}>💡 {b.suggestedFix}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Warnings */}
                  {result.compatibility.warnings.length > 0 && (
                    <div style={{ marginTop: 16 }}>
                      <div className={styles.sectionHeader}><Shield size={14} /> Warnings</div>
                      {result.compatibility.warnings.map((w, i) => (
                        <div key={i} className={`${styles.noteItem} ${styles.warning}`}>
                          <AlertTriangle size={14} className={styles.noteIcon} />
                          <span>{w.message}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Recommendations */}
                  {result.compatibility.recommendations.length > 0 && (
                    <div className={styles.recsSection} style={{ marginTop: 16 }}>
                      <div className={styles.sectionHeader}><Lightbulb size={14} /> Recommendations</div>
                      <div className={styles.recList}>
                        {result.compatibility.recommendations.map((r, i) => (
                          <div key={i} className={styles.recItem}>
                            <CheckCircle2 size={13} style={{ color: '#22c55e', flexShrink: 0, marginTop: 2 }} />
                            {r}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'notes' && (
                <div className={styles.notesSection}>
                  <div className={styles.noteList}>
                    {result.migrationNotes.map((note, i) => (
                      <div
                        key={i}
                        className={`${styles.noteItem} ${note.type === 'info' ? styles.info : note.type === 'warning' ? styles.warning : note.type === 'change' ? styles.change : styles.manualReview}`}
                      >
                        <span className={styles.noteIcon}>
                          {note.type === 'info' && <Info size={14} />}
                          {note.type === 'warning' && <AlertTriangle size={14} />}
                          {note.type === 'change' && <GitCompare size={14} />}
                          {note.type === 'manual-review' && <Eye size={14} />}
                        </span>
                        <div>
                          <strong>[{note.section}]</strong> {note.message}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'tests' && result.testCode && (
                <div className={styles.editorPanel} style={{ marginBottom: 24 }}>
                  <div className={styles.editorHeader}>
                    <span className={styles.editorLabel}><FlaskConical size={14} /> Generated Tests</span>
                    <button className={styles.actionBtn} onClick={() => handleCopy(result.testCode!)}>
                      {copied ? <Check size={12} /> : <Copy size={12} />} Copy
                    </button>
                  </div>
                  <div className={styles.editorOutput}>{result.testCode}</div>
                </div>
              )}

              {activeTab === 'code' && (
                <div style={{ textAlign: 'center', padding: 16, color: 'rgba(255,255,255,0.3)', fontSize: '0.78rem' }}>
                  ↑ The migrated code is shown in the right panel above. Use the tabs to explore compatibility analysis and migration notes.
                </div>
              )}

              {/* ─── Deploy Tab Content ─── */}
              {activeTab === 'deploy' && (
                <div className={styles.deploySection}>
                  <div className={styles.deploySectionHeader}>
                    <Rocket size={18} /> Post-Migration Deployment
                  </div>

                  {deployInfo ? (
                    <>
                      {/* Deployment Status Badge */}
                      <div className={`${styles.deployBadge} ${deployInfo.canDeployDirectly ? styles.deployDirect : styles.deployGuided}`}>
                        {deployInfo.canDeployDirectly ? (
                          <><CheckCircle2 size={14} /> Direct Deployment Available (EVM)</>
                        ) : (
                          <><BookOpen size={14} /> Guided Deployment (Non-EVM)</>
                        )}
                      </div>

                      <p className={styles.deployReason}>{deployInfo.reason}</p>

                      {/* EVM: Direct deploy */}
                      {deployInfo.canDeployDirectly && (
                        <div className={styles.deployDirectPanel}>
                          {deployInfo.availableTestnets.length > 0 && (
                            <div className={styles.deployField}>
                              <label className={styles.deployFieldLabel}>Network</label>
                              <select
                                className={styles.deploySelect}
                                value={selectedNetwork}
                                onChange={(e) => setSelectedNetwork(e.target.value)}
                              >
                                {deployInfo.availableTestnets.map((net) => (
                                  <option key={net.id} value={net.id}>{net.name}</option>
                                ))}
                              </select>
                            </div>
                          )}

                          <motion.button
                            className={`${styles.deployBtn} ${isDeploying ? styles.loading : ''}`}
                            onClick={handleDeploy}
                            disabled={isDeploying}
                            whileHover={!isDeploying ? { scale: 1.02 } : {}}
                            whileTap={!isDeploying ? { scale: 0.98 } : {}}
                          >
                            {isDeploying ? (
                              <><Loader2 size={16} className="animate-spin" /> Deploying...</>
                            ) : (
                              <><Rocket size={16} /> Deploy to {deployInfo?.availableTestnets.find(n => n.id === selectedNetwork)?.name || selectedNetwork || 'Testnet'}</>
                            )}
                          </motion.button>
                        </div>
                      )}

                      {/* Non-EVM: Guided instructions */}
                      {!deployInfo.canDeployDirectly && (
                        <div className={styles.deployGuidedPanel}>
                          {deployInfo.requiredTools.length > 0 && (
                            <div className={styles.deployToolsSection}>
                              <div className={styles.deploySectionSubtitle}><Terminal size={14} /> Required Tools</div>
                              <div className={styles.deployToolsList}>
                                {deployInfo.requiredTools.map((tool, i) => (
                                  <span key={i} className={styles.deployToolBadge}>{tool}</span>
                                ))}
                              </div>
                            </div>
                          )}

                          {deployInfo.instructions.length > 0 && (
                            <div className={styles.deployInstructions}>
                              <div className={styles.deploySectionSubtitle}><BookOpen size={14} /> Deployment Steps</div>
                              <ol className={styles.deployStepsList}>
                                {deployInfo.instructions.map((step, i) => (
                                  <li key={i}>{step}</li>
                                ))}
                              </ol>
                            </div>
                          )}

                          {deployInfo.documentationUrl && (
                            <a
                              href={deployInfo.documentationUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.deployDocsLink}
                            >
                              <ExternalLink size={13} /> Official Documentation
                            </a>
                          )}
                        </div>
                      )}

                      {/* Deploy Result */}
                      {deployResult && (
                        <div className={`${styles.deployResult} ${deployResult.deployed ? styles.success : styles.info}`}>
                          {deployResult.deployed ? (
                            <>
                              <div className={styles.deployResultTitle}>
                                <CheckCircle2 size={16} /> Contract Deployed Successfully!
                              </div>
                              <div className={styles.deployResultGrid}>
                                <div className={styles.deployResultItem}>
                                  <span className={styles.deployResultLabel}>Address</span>
                                  <span className={styles.deployResultValue}>{deployResult.contractAddress}</span>
                                </div>
                                {deployResult.transactionHash && (
                                  <div className={styles.deployResultItem}>
                                    <span className={styles.deployResultLabel}>Tx Hash</span>
                                    <span className={styles.deployResultValue}>{deployResult.transactionHash}</span>
                                  </div>
                                )}
                                {deployResult.network && (
                                  <div className={styles.deployResultItem}>
                                    <span className={styles.deployResultLabel}>Network</span>
                                    <span className={styles.deployResultValue}>{deployResult.network}</span>
                                  </div>
                                )}
                              </div>
                              {deployResult.explorerUrl && (
                                <a href={deployResult.explorerUrl} target="_blank" rel="noopener noreferrer" className={styles.deployDocsLink} style={{ marginTop: 12 }}>
                                  <ExternalLink size={13} /> View on Explorer
                                </a>
                              )}
                            </>
                          ) : (
                            <>
                              <div className={styles.deployResultTitle}>
                                <Info size={16} /> Deployment Guide Generated
                              </div>
                              {deployResult.deploymentGuide && (
                                <div className={styles.deployGuideContent}>
                                  <pre>{deployResult.deploymentGuide}</pre>
                                  <button className={styles.actionBtn} onClick={() => handleCopy(deployResult.deploymentGuide!)}>
                                    <Copy size={12} /> Copy Guide
                                  </button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className={styles.deployLoading}>
                      <Loader2 size={20} className="animate-spin" />
                      Loading deployment information...
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ─── Buy Coins Modal ─── */}
      <BuyCoinsModal 
        isOpen={showBuyCoins} 
        onClose={() => {
          setShowBuyCoins(false);
          setInsufficientBalanceInfo(null);
        }}
        onPurchaseComplete={() => refreshPctBalance()}
      />
    </div>
  );
}
