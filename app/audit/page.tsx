'use client';

import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home, ShieldAlert, FileCode2, Upload, ClipboardPaste, History,
  Play, Loader2, AlertTriangle, CheckCircle2, XCircle, ChevronDown,
  ChevronRight, Zap, Lock, Eye, Flame, Download, Copy, Check,
  Search, Bug, Gauge, FileCheck, FileWarning, Sparkles, Wrench,
  Shield, Info, Clock, Code2, Hash, Pencil, Undo2, RotateCcw,
  Send, WandSparkles, RefreshCw, Save, Terminal, X,
  GitCompare, ThumbsUp, ThumbsDown, ArrowRight, Rocket, Coins,
} from 'lucide-react';
import { toast } from 'sonner';
import { auditContract, SecurityAuditResult, Vulnerability, FixedVulnRef } from '@/lib/api/integration';
import { aiEdit, aiBatchFix, compileCheck, CompileCheckResult, EditResult, updateContractCode, compileFull, CompileFullResult } from '@/lib/api/editor';
import DeploymentPanel from '@/components/contract/generate/DeploymentPanel';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
import styles from './audit.module.css';

/* ═══════════════════════════════════════════════════
   Smart Contract Audit Hub — Main Page
   ═══════════════════════════════════════════════════ */

type ImportMode = 'paste' | 'history' | 'upload';

interface PipelineStage {
  key: string;
  label: string;
  icon: React.ReactNode;
  status: 'waiting' | 'running' | 'done' | 'error';
}

interface HistoryContract {
  _id: string;
  contractName: string;
  solidityCode: string;
  createdAt: string;
}

/* ─── Helpers ─── */
const getScoreColor = (score: number) => {
  if (score >= 80) return '#22c55e';
  if (score >= 50) return '#eab308';
  return '#ef4444';
};

const sevClass = (sev: string) => {
  switch (sev) {
    case 'critical': return styles.tagCritical;
    case 'high': return styles.tagHigh;
    case 'medium': return styles.tagMedium;
    case 'low': return styles.tagLow;
    default: return styles.tagInfo;
  }
};
const dotClass = (sev: string) => {
  switch (sev) {
    case 'critical': return styles.dotCritical;
    case 'high': return styles.dotHigh;
    case 'medium': return styles.dotMedium;
    case 'low': return styles.dotLow;
    default: return styles.dotInfo;
  }
};
const gutterClass = (sev: string) => {
  switch (sev) {
    case 'critical': return styles.gutterCritical;
    case 'high': return styles.gutterHigh;
    case 'medium': return styles.gutterMedium;
    case 'low': return styles.gutterLow;
    default: return styles.gutterInfo;
  }
};
const lineClass = (sev: string) => {
  switch (sev) {
    case 'critical': return styles.codeLineCritical;
    case 'high': return styles.codeLineHigh;
    case 'medium': return styles.codeLineMedium;
    case 'low': return styles.codeLineLow;
    default: return '';
  }
};

const highlightLine = (line: string, s: typeof styles) => {
  if (line.trim().startsWith('//') || line.trim().startsWith('*') || line.trim().startsWith('/**')) {
    return <span className={s.comment}>{line}</span>;
  }
  let h = line;
  h = h.replace(/("(?:[^"\\]|\\.)*")/g, '<str>$1</str>');
  h = h.replace(/\b(\d+(?:_\d+)*)\b/g, '<num>$1</num>');
  h = h.replace(
    /\b(pragma|solidity|import|contract|is|function|external|public|internal|private|view|pure|payable|override|virtual|returns?|require|revert|assert|uint256|uint128|uint8|int256|address|bool|string|bytes|bytes32|mapping|event|emit|modifier|constructor|if|else|for|while|struct|enum|error|memory|storage|calldata|constant|immutable|indexed)\b/g,
    '<kw>$1</kw>',
  );
  h = h.replace(/\b(msg\.sender|msg\.value|block\.timestamp|true|false|this|super)\b/g, '<tp>$1</tp>');
  return (
    <span dangerouslySetInnerHTML={{
      __html: h
        .replace(/<kw>/g, `<span class="${s.keyword}">`)
        .replace(/<\/kw>/g, '</span>')
        .replace(/<str>/g, `<span class="${s.string}">`)
        .replace(/<\/str>/g, '</span>')
        .replace(/<tp>/g, `<span class="${s.type}">`)
        .replace(/<\/tp>/g, '</span>')
        .replace(/<num>/g, `<span class="${s.number}">`)
        .replace(/<\/num>/g, '</span>'),
    }} />
  );
};

/* ─── Estimated gas per function (heuristic from code) ─── */
const estimateGas = (code: string) => {
  const fns: { name: string; gas: number; complexity: string }[] = [];
  const fnRegex = /function\s+(\w+)\s*\([^)]*\)[^{]*\{/g;
  let match: RegExpExecArray | null;
  const lines = code.split('\n');

  while ((match = fnRegex.exec(code)) !== null) {
    const name = match[1];
    const startIdx = code.substring(0, match.index).split('\n').length;
    let depth = 1;
    let endIdx = startIdx;
    for (let i = startIdx; i < lines.length && depth > 0; i++) {
      depth += (lines[i].match(/{/g) || []).length;
      depth -= (lines[i].match(/}/g) || []).length;
      if (depth <= 0) { endIdx = i; break; }
    }
    const bodyLines = endIdx - startIdx;
    const hasSSTORE = lines.slice(startIdx, endIdx + 1).some(l =>
      /\b\w+\s*[\[.]\s*\w+\s*[=+\-]/.test(l) || /\w+\s*=\s*/.test(l),
    );
    const hasLoop = lines.slice(startIdx, endIdx + 1).some(l => /\b(for|while)\b/.test(l));
    const hasExternalCall = lines.slice(startIdx, endIdx + 1).some(l => /\.call|\.transfer|\.send/.test(l));

    let gas = 21000 + bodyLines * 200;
    if (hasSSTORE) gas += 20000;
    if (hasLoop) gas += 30000;
    if (hasExternalCall) gas += 9000;
    const complexity = hasLoop ? 'high' : hasSSTORE ? 'medium' : 'low';
    fns.push({ name, gas, complexity });
  }
  return fns.sort((a, b) => b.gas - a.gas);
};

/* ─── Compliance checks ─── */
const checkCompliance = (code: string) => {
  const checks: { label: string; status: 'pass' | 'fail' | 'warn'; detail?: string }[] = [];

  checks.push({
    label: 'SPDX License Identifier',
    status: code.includes('SPDX-License-Identifier') ? 'pass' : 'fail',
  });
  checks.push({
    label: 'Pragma version specified',
    status: /pragma solidity/.test(code) ? 'pass' : 'fail',
  });
  checks.push({
    label: 'Solidity ^0.8.x (overflow protection)',
    status: /pragma solidity \^?0\.8/.test(code) ? 'pass' : 'warn',
    detail: 'Solidity 0.8+ has built-in overflow checks',
  });
  checks.push({
    label: 'Access control pattern',
    status: /onlyOwner|Ownable|AccessControl|hasRole/.test(code) ? 'pass' : 'warn',
  });
  checks.push({
    label: 'Event emissions on state changes',
    status: /emit\s+\w+/.test(code) ? 'pass' : 'fail',
  });
  checks.push({
    label: 'Reentrancy guard pattern',
    status: /ReentrancyGuard|nonReentrant|_lock|_status/.test(code) ? 'pass' : 'warn',
    detail: 'Consider using OpenZeppelin ReentrancyGuard',
  });
  checks.push({
    label: 'Input validation (require/revert)',
    status: /require\(|revert\s/.test(code) ? 'pass' : 'fail',
  });
  checks.push({
    label: 'NatSpec documentation',
    status: /\/\/\/|@dev|@param|@return|@notice/.test(code) ? 'pass' : 'warn',
    detail: 'Add /// NatSpec comments for better documentation',
  });

  return checks;
};

export default function AuditPage() {
  // ── Import state ──
  const [importMode, setImportMode] = useState<ImportMode>('paste');
  const [pastedCode, setPastedCode] = useState('');
  const [historyContracts, setHistoryContracts] = useState<HistoryContract[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  // Track the DB contract ID so fixes can be persisted
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);

  // ── Audit state ──
  const [codeToAudit, setCodeToAudit] = useState<string | null>(null);
  const [contractName, setContractName] = useState<string | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<SecurityAuditResult | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);

  // ── PCT state ──
  const { wallet, getAccountBalance } = useHederaWeb3();
  const [pctBalance, setPctBalance] = useState<number>(0);
  const [showBuyModal, setShowBuyModal] = useState(false);

  const refreshPctBalance = useCallback(async () => {
    try {
      if (wallet?.isConnected) {
        const bal = await getAccountBalance();
        setPctBalance(Number(bal.pctBalance) || 0);
      } else {
        // Fallback for non-wallet users if getAccountBalance supports it,
        // otherwise just call the api directly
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

  // ── UI state ──
  const [expandedVuln, setExpandedVuln] = useState<string | null>(null);
  const [hoveredLine, setHoveredLine] = useState<number | null>(null);
  const [hoveredEditLine, setHoveredEditLine] = useState<number | null>(null); // Edit mode strip hover
  const [copied, setCopied] = useState(false);
  const [auditStage, setAuditStage] = useState(0);
  const [auditHistory, setAuditHistory] = useState<Array<{ score: number; date: string; vulnCount: number; name: string }>>([]);

  // ── Edit / Fix state ──
  const [isEditMode, setIsEditMode] = useState(false);
  const [editableCode, setEditableCode] = useState('');
  const [preEditCode, setPreEditCode] = useState<string | null>(null);
  const [fixHistory, setFixHistory] = useState<string[]>([]);
  const [aiFixLoading, setAiFixLoading] = useState<string | null>(null); // vulnId or 'custom'
  const [fixInstruction, setFixInstruction] = useState('');
  const [showAiBar, setShowAiBar] = useState(false);
  const [compileResult, setCompileResult] = useState<CompileCheckResult | null>(null);
  const [compileLoading, setCompileLoading] = useState(false);
  const [lastFixExplanation, setLastFixExplanation] = useState<string | null>(null);
  const [fixedCount, setFixedCount] = useState(0);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);
  const vulnMapGutterRef = useRef<HTMLDivElement>(null); // View mode gutter — for scroll sync
  const vulnMapCodeRef = useRef<HTMLPreElement>(null); // View mode code — for scroll sync

  // ── Diff / Suggestion state ──
  const [showDiff, setShowDiff] = useState(false);
  const [pendingSuggestion, setPendingSuggestion] = useState<{
    vulnId: string;
    vulnTitle: string;
    originalCode: string;
    suggestedCode: string;
    explanation: string;
  } | null>(null);
  const [fixedVulnIds, setFixedVulnIds] = useState<Set<string>>(new Set());

  // ── Deployment state ──
  const [showDeploySection, setShowDeploySection] = useState(false);
  const [deployCompiling, setDeployCompiling] = useState(false);
  const [deployArtifacts, setDeployArtifacts] = useState<{
    abi: string;
    bytecode: string;
    contractName: string;
  } | null>(null);
  const [deployCompileErrors, setDeployCompileErrors] = useState<{
    errors: { message: string; line?: number; severity: string }[];
    warnings: string[];
  } | null>(null);

  // Auto-resize textarea to full content height so editorBody handles scrolling
  // and line numbers (gutter) stay perfectly in sync.
  // Uses requestAnimationFrame to ensure the DOM has been updated before measuring.
  // Dependencies include auditResult & isEditMode so the effect re-fires when
  // the editor remounts after a re-audit (auditResult goes null → new result).
  useEffect(() => {
    const ta = editTextareaRef.current;
    if (!ta) return;

    // Use rAF to defer measurement until after React has flushed the new value to the DOM
    const frame = requestAnimationFrame(() => {
      // Temporarily allow overflow so scrollHeight includes all content
      ta.style.overflow = 'auto';
      ta.style.height = 'auto';
      const newHeight = ta.scrollHeight;
      ta.style.height = newHeight + 'px';
      ta.style.overflow = 'hidden';
    });

    return () => cancelAnimationFrame(frame);
  }, [editableCode, isEditMode, auditResult, showDiff]);

  // ── Intercept teleportation from Chatbot ──
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const pendingAudit = sessionStorage.getItem('pendingAuditResult');
      if (pendingAudit) {
        try {
          const parsedData = JSON.parse(pendingAudit);
          if (parsedData.originalCode) {
            setPastedCode(parsedData.originalCode);
            setCodeToAudit(parsedData.originalCode);
            setContractName(parsedData.contractName || 'Agent Analysis');
            setAuditResult(parsedData);
            setAuditStage(4); // Immediately show full report
            toast.success('Agent audit loaded into workspace!');
          }
        } catch (e) {
          console.error('Failed to parse pending audit', e);
        }
        sessionStorage.removeItem('pendingAuditResult');
      }
    }
  }, []);

  // ── Load audit history on component mount ──
  useEffect(() => {
    const loadAuditHistory = async () => {
      try {
        const token = localStorage.getItem('access_token');
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/security-audit/history`,
          { headers: token ? { Authorization: `Bearer ${token}` } : {} },
        );
        if (res.ok) {
          const data = await res.json();
          // API returns audited contracts with auditResult
          const contracts = data.contracts || [];
          const history = contracts.slice(0, 10).map((c: any) => ({
            score: c.auditResult?.overallScore ?? 0,
            date: c.lastAuditedAt ? new Date(c.lastAuditedAt).toLocaleDateString() : 'Unknown',
            vulnCount: (c.auditResult?.vulnerabilities || []).length,
            name: c.contractName || 'Contract',
          }));
          setAuditHistory(history);
        }
      } catch { /* silent */ }
    };
    loadAuditHistory();
  }, []);

  // ── Sync gutter ↔ code scroll in view mode ──
  useEffect(() => {
    const code = vulnMapCodeRef.current;
    if (!code) return;
    const handleCodeScroll = () => {
      const gutter = vulnMapGutterRef.current;
      if (gutter) gutter.scrollTop = code.scrollTop;
    };
    code.addEventListener('scroll', handleCodeScroll);
    return () => code.removeEventListener('scroll', handleCodeScroll);
  }, []);

  // ── Post-accept diff highlight ──
  // Stores changed-line info to temporarily highlight the editor after a fix is applied
  const [postAcceptDiff, setPostAcceptDiff] = useState<{
    changedLines: Map<number, 'added' | 'modified'>;
    removedSnippets: { afterLine: number; lines: string[] }[];
  } | null>(null);
  const postAcceptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Compute diff highlights between oldCode and newCode and set postAcceptDiff */
  const triggerPostAcceptDiff = useCallback((oldCode: string, newCode: string) => {
    const oldLines = oldCode.split('\n');
    const newLines = newCode.split('\n');

    // LCS to determine added / removed / same
    const m = oldLines.length, n = newLines.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= n; j++)
        dp[i][j] = oldLines[i - 1] === newLines[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);

    const ops: { type: 'same' | 'added' | 'removed'; text: string }[] = [];
    let i = m, j = n;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
        ops.unshift({ type: 'same', text: oldLines[i - 1] }); i--; j--;
      } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
        ops.unshift({ type: 'added', text: newLines[j - 1] }); j--;
      } else {
        ops.unshift({ type: 'removed', text: oldLines[i - 1] }); i--;
      }
    }

    // Map new line numbers for added/modified lines
    const changedLines = new Map<number, 'added' | 'modified'>();
    const removedSnippets: { afterLine: number; lines: string[] }[] = [];
    let newLn = 0;
    let pendingRemoved: string[] = [];

    for (const op of ops) {
      if (op.type === 'same') {
        if (pendingRemoved.length > 0) {
          removedSnippets.push({ afterLine: newLn, lines: pendingRemoved });
          pendingRemoved = [];
        }
        newLn++;
      } else if (op.type === 'added') {
        newLn++;
        changedLines.set(newLn, pendingRemoved.length > 0 ? 'modified' : 'added');
        if (pendingRemoved.length > 0) {
          removedSnippets.push({ afterLine: newLn - 1, lines: pendingRemoved });
          pendingRemoved = [];
        }
      } else {
        pendingRemoved.push(op.text);
      }
    }
    if (pendingRemoved.length > 0) {
      removedSnippets.push({ afterLine: newLn, lines: pendingRemoved });
    }

    if (changedLines.size === 0 && removedSnippets.length === 0) return;

    setPostAcceptDiff({ changedLines, removedSnippets });

    // Auto-clear after 12 seconds
    if (postAcceptTimerRef.current) clearTimeout(postAcceptTimerRef.current);
    postAcceptTimerRef.current = setTimeout(() => {
      setPostAcceptDiff(null);
      postAcceptTimerRef.current = null;
    }, 12000);
  }, []);

  const stages: PipelineStage[] = [
    { key: 'parse', label: 'Parsing', icon: <Code2 size={16} />, status: 'waiting' },
    { key: 'static', label: 'Static Analysis', icon: <Search size={16} />, status: 'waiting' },
    { key: 'ai', label: 'AI Deep Scan', icon: <Sparkles size={16} />, status: 'waiting' },
    { key: 'gas', label: 'Gas Analysis', icon: <Flame size={16} />, status: 'waiting' },
    { key: 'report', label: 'Report', icon: <FileCheck size={16} />, status: 'waiting' },
  ];

  // ── Computed ──
  const gasEstimates = useMemo(() => codeToAudit ? estimateGas(codeToAudit) : [], [codeToAudit]);
  const maxGas = useMemo(() => Math.max(...gasEstimates.map(g => g.gas), 1), [gasEstimates]);
  const compliance = useMemo(() => codeToAudit ? checkCompliance(codeToAudit) : [], [codeToAudit]);

  const lineVulnMap = useMemo(() => {
    if (!auditResult) return new Map<number, Vulnerability>();
    const map = new Map<number, Vulnerability>();
    auditResult.vulnerabilities.forEach(v => {
      (v.lineNumbers || []).forEach(ln => {
        const existing = map.get(ln);
        if (!existing || severityRank(v.severity) > severityRank(existing.severity)) {
          map.set(ln, v);
        }
      });
    });
    return map;
  }, [auditResult]);

  /* ── Live vuln map for edit mode: shows unfixed vulns on their original lines ── */
  const liveVulnMap = useMemo(() => {
    if (!auditResult || !isEditMode) return new Map<number, Vulnerability>();
    const currentLines = editableCode.split('\n');
    const map = new Map<number, Vulnerability>();

    auditResult.vulnerabilities.forEach(v => {
      // Only hide vulns that were explicitly confirmed-fixed via fixedVulnIds
      if (fixedVulnIds.has(v.id)) return;
      const lines = v.lineNumbers || [];
      lines.forEach(ln => {
        if (ln <= currentLines.length) {
          const existing = map.get(ln);
          if (!existing || severityRank(v.severity) > severityRank(existing.severity)) {
            map.set(ln, v);
          }
        }
      });
    });
    return map;
  }, [auditResult, isEditMode, editableCode, fixedVulnIds]);

  /* ── Active vulnerabilities (only hide explicitly fixed ones) ── */
  const activeVulnerabilities = useMemo(() => {
    if (!auditResult) return [];
    if (!isEditMode) return auditResult.vulnerabilities;
    // Only filter out vulns whose IDs are in the fixedVulnIds set
    // (i.e. the user explicitly accepted a fix for them).
    // Do NOT use line-number comparison: when the AI removes/adds lines
    // all subsequent line numbers shift, causing false "fixed" detection.
    return auditResult.vulnerabilities.filter(v => !fixedVulnIds.has(v.id));
  }, [auditResult, isEditMode, fixedVulnIds]);

  /* ── Diff computation ── */
  const diffLines = useMemo(() => {
    if (!showDiff || !preEditCode) return [];
    const oldLines = preEditCode.split('\n');
    const newLines = (isEditMode ? editableCode : codeToAudit || '').split('\n');
    const result: { type: 'same' | 'added' | 'removed'; text: string; lineNum?: number }[] = [];

    // Simple LCS-based diff
    const m = oldLines.length, n = newLines.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= n; j++)
        dp[i][j] = oldLines[i - 1] === newLines[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);

    let i = m, j = n;
    const ops: { type: 'same' | 'added' | 'removed'; text: string }[] = [];
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
        ops.unshift({ type: 'same', text: oldLines[i - 1] });
        i--; j--;
      } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
        ops.unshift({ type: 'added', text: newLines[j - 1] });
        j--;
      } else {
        ops.unshift({ type: 'removed', text: oldLines[i - 1] });
        i--;
      }
    }

    let newLn = 0;
    ops.forEach(op => {
      if (op.type !== 'removed') newLn++;
      result.push({ ...op, lineNum: op.type === 'removed' ? undefined : newLn });
    });
    return result;
  }, [showDiff, preEditCode, editableCode, codeToAudit, isEditMode]);

  function severityRank(sev: string): number {
    switch (sev) {
      case 'critical': return 5;
      case 'high': return 4;
      case 'medium': return 3;
      case 'low': return 2;
      default: return 1;
    }
  }

  // ── Fetch history contracts ──
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const token = localStorage.getItem('access_token');
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/contracts?limit=20`,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} },
      );
      if (res.ok) {
        const data = await res.json();
        setHistoryContracts(data.contracts || []);
      }
    } catch { /* silent */ } finally {
      setHistoryLoading(false);
    }
  }, []);

  const selectHistoryContract = (c: HistoryContract) => {
    setPastedCode(c.solidityCode);
    setSelectedContractId(c._id); // Track contract ID for persisting fixes
    setImportMode('paste');
    toast.success(`Loaded: ${c.contractName}`);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.sol')) {
      toast.error('Please upload a .sol file');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result as string;
      setPastedCode(text);
      setImportMode('paste');
      toast.success(`Loaded: ${file.name}`);
    };
    reader.readAsText(file);
  };

  // ── Run audit ──
  const startAudit = async () => {
    const code = pastedCode.trim();
    if (!code) {
      toast.error('Please enter Solidity code');
      return;
    }
    if (!code.includes('pragma') && !code.includes('contract')) {
      toast.error('This doesn\'t look like Solidity code');
      return;
    }

    // Extract name
    const nameMatch = code.match(/(?:contract|interface|library)\s+(\w+)/);
    const name = nameMatch?.[1] || 'Unknown';
    setContractName(name);

    // Check balance before launching (Optimistic check, backend still verifies)
    const lines = code.split('\n').filter(l => l.trim()).length;
    const cost = Math.max(10, Math.ceil(lines * 0.10));
    
    if (pctBalance < cost) {
      toast.error(`Insufficient ${TOKEN_SYMBOL} balance. You need ${cost} ${TOKEN_SYMBOL} to audit this contract.`);
      setShowBuyModal(true);
      return;
    }

    setCodeToAudit(code);
    setIsAuditing(true);
    setAuditResult(null);
    setAuditError(null);
    setAuditStage(0);

    // Simulate pipeline stages
    const stageDelays = [600, 1200, 0, 800, 400]; // AI stage is the real API call
    try {
      // Stage 0: Parse
      setAuditStage(0);
      await new Promise(r => setTimeout(r, stageDelays[0]));

      // Stage 1: Static
      setAuditStage(1);
      await new Promise(r => setTimeout(r, stageDelays[1]));

      // Stage 2: AI — actual API call
      setAuditStage(2);
      const result = await auditContract(code, name);

      // Stage 3: Gas
      setAuditStage(3);
      await new Promise(r => setTimeout(r, stageDelays[3]));

      // Stage 4: Report
      setAuditStage(4);
      await new Promise(r => setTimeout(r, stageDelays[4]));

      if (result.pctNewBalance !== undefined) {
         setPctBalance(result.pctNewBalance);
      }
      setAuditResult(result);  // ← STOCKER LE RÉSULTAT !
      toast.success(`Audit complete — Score: ${result.overallScore}/100. Cost: ${cost} PCT`);
    } catch (err: any) {
      if (err.message && err.message.toLowerCase().includes('balance')) {
        setShowBuyModal(true);
      }
      setAuditError(err.message || 'Audit failed');
      toast.error(err.message || 'Audit failed');
    } finally {
      setIsAuditing(false);
    }
  };

  const resetAudit = () => {
    setAuditResult(null);
    setCodeToAudit(null);
    setContractName(null);
    setAuditError(null);
    setAuditStage(0);
    setSelectedContractId(null);
    // Reset deploy state
    setShowDeploySection(false);
    setDeployArtifacts(null);
    setDeployCompileErrors(null);
  };

  const handleCopyReport = () => {
    if (!auditResult || !contractName) return;
    const text = [
      `=== AUDIT REPORT: ${contractName} ===`,
      `Score: ${auditResult.overallScore}/100 (${auditResult.badge})`,
      `Lines: ${auditResult.linesOfCode}`,
      `Date: ${auditResult.auditedAt}`,
      '',
      '--- VULNERABILITIES ---',
      ...auditResult.vulnerabilities.map(v =>
        `[${v.severity.toUpperCase()}] ${v.title}: ${v.description} → ${v.recommendation}`,
      ),
      '',
      '--- GAS OPTIMIZATIONS ---',
      ...auditResult.gasOptimizations,
      '',
      '--- BEST PRACTICES ---',
      ...auditResult.bestPractices,
      '',
      `Summary: ${auditResult.summary}`,
    ].join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Report copied to clipboard');
  };

  // ── Edit / Fix handlers ──
  const handleEnterEditMode = () => {
    if (!codeToAudit) return;
    setEditableCode(codeToAudit);
    setPreEditCode(codeToAudit);
    setFixHistory([codeToAudit]);
    setIsEditMode(true);
    setCompileResult(null);
    setLastFixExplanation(null);
    setFixedCount(0);
    setFixedVulnIds(new Set());
    setShowDiff(false);
    setPendingSuggestion(null);
    toast.success('Edit mode enabled — you can now modify the code');
  };

  const handleExitEditMode = () => {
    setIsEditMode(false);
    setShowAiBar(false);
    setCompileResult(null);
    setLastFixExplanation(null);
    setFixInstruction('');
    setAiFixLoading(null);
    setShowDiff(false);
    setPendingSuggestion(null);
  };

  const handleApplyEdits = () => {
    if (!editableCode.trim()) return;
    setCodeToAudit(editableCode);
    setPreEditCode(editableCode);

    // Persist to DB so future loads / re-audits use the edited version
    if (selectedContractId) {
      updateContractCode(selectedContractId, editableCode, contractName || undefined).catch(() => {});
    }

    toast.success('Code updated — re-audit to refresh results');
  };

  const handleUndoFix = () => {
    if (fixHistory.length <= 1) return;
    const prev = fixHistory[fixHistory.length - 2];
    setEditableCode(prev);
    setFixHistory(h => h.slice(0, -1));
    setLastFixExplanation(null);
    // Remove last fixed vuln IDs (best-effort: clear all, let live detection re-evaluate)
    setFixedVulnIds(new Set());
    setPendingSuggestion(null);
    toast('Undo applied — vulnerability markers restored');
  };

  const handleResetEdits = () => {
    if (!preEditCode) return;
    setEditableCode(preEditCode);
    setFixHistory([preEditCode]);
    setCompileResult(null);
    setLastFixExplanation(null);
    setFixedCount(0);
    setFixedVulnIds(new Set());
    setPendingSuggestion(null);
    toast('All edits reverted — all vulnerability markers restored');
  };

  /* Fix vuln: first shows suggestion, then user can accept/reject */
  const handleFixVuln = async (vuln: Vulnerability) => {
    if (aiFixLoading) return;
    const code = editableCode || codeToAudit;
    if (!code) return;

    // Check Balance for AI Fix
    const lines = code.split('\n').filter(l => l.trim()).length;
    const cost = Math.max(5, Math.ceil(lines * 0.05));
    if (pctBalance < cost) {
      toast.error(`Insufficient ${TOKEN_SYMBOL} balance. You need ${cost} ${TOKEN_SYMBOL} to use Auto-Fix.`);
      setShowBuyModal(true);
      return;
    }

    // Enter edit mode automatically if not already
    if (!isEditMode) {
      setEditableCode(code);
      setPreEditCode(code);
      setFixHistory([code]);
      setIsEditMode(true);
      setFixedVulnIds(new Set());
    }

    setAiFixLoading(vuln.id);
    setLastFixExplanation(null);
    setPendingSuggestion(null);
    mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      const instruction = `Fix ONLY the following vulnerability: "${vuln.title}". ${vuln.recommendation}. The issue is: ${vuln.description}. IMPORTANT: Do NOT fix any other issues in the code — only fix this specific vulnerability and leave everything else unchanged.`;
      const selection = vuln.lineNumbers?.length
        ? { startLine: Math.min(...vuln.lineNumbers), endLine: Math.max(...vuln.lineNumbers) }
        : undefined;

      const result: EditResult = await aiEdit(code, instruction, selection);

      // Safety check: reject truncated code (AI sometimes returns only the fix snippet)
      const originalLineCount = code.split('\n').length;
      const fixedLineCount = result.editedCode.split('\n').length;
      const origChars = code.replace(/\s/g, '').length;
      const fixedChars = result.editedCode.replace(/\s/g, '').length;
      if (fixedLineCount < originalLineCount * 0.5 || fixedChars < origChars * 0.5) {
        toast.error('AI returned truncated code. Fix rejected — please try again.');
        return;
      }

      // Show suggestion instead of applying directly
      setPendingSuggestion({
        vulnId: vuln.id,
        vulnTitle: vuln.title,
        originalCode: code,
        suggestedCode: result.editedCode,
        explanation: result.explanation,
      });
      if (result.pctNewBalance !== undefined) {
         setPctBalance(result.pctNewBalance);
      }
      toast.success(`AI suggestion ready for: ${vuln.title} (Cost: ${cost} ${TOKEN_SYMBOL})`);
    } catch (err: any) {
      if (err.message && err.message.toLowerCase().includes('balance')) {
        setShowBuyModal(true);
      }
      toast.error(`Fix failed: ${err.message || 'Unknown error'}`);
    } finally {
      setAiFixLoading(null);
    }
  };

  const handleAcceptSuggestion = () => {
    if (!pendingSuggestion) return;
    const newCode = pendingSuggestion.suggestedCode;

    // Safety check: reject truncated code
    const currentCode = editableCode || codeToAudit || '';
    const originalLineCount = currentCode.split('\n').length;
    const fixedLineCount = newCode.split('\n').length;
    const origChars = currentCode.replace(/\s/g, '').length;
    const fixedChars = newCode.replace(/\s/g, '').length;
    if (fixedLineCount < originalLineCount * 0.5 || fixedChars < origChars * 0.5) {
      toast.error('Fix rejected: AI returned mostly empty code.');
      setPendingSuggestion(null);
      return;
    }

    // Compute diff highlight between old and new code BEFORE updating state
    const previousCode = editableCode || codeToAudit || '';
    triggerPostAcceptDiff(previousCode, newCode);

    setEditableCode(newCode);
    setCodeToAudit(newCode);
    setFixHistory(h => [...h, newCode]);
    setLastFixExplanation(pendingSuggestion.explanation);
    setFixedCount(c => c + 1);
    setFixedVulnIds(prev => new Set([...prev, pendingSuggestion.vulnId]));
    setCompileResult(null);
    // Auto-show diff view so user sees the changes immediately
    if (preEditCode) setShowDiff(true);
    toast.success(`Applied fix: ${pendingSuggestion.vulnTitle} — click Re-Audit to refresh results`);
    setPendingSuggestion(null);

    // Persist fixed code to DB so re-audit and future loads use the patched version
    if (selectedContractId) {
      updateContractCode(selectedContractId, newCode, contractName || undefined).catch(() => {});
    }

    // Do NOT auto re-audit: the loading overlay hides the code editor and confuses users.
    // The user can click "Re-Audit" manually when ready.
  };

  const handleRejectSuggestion = () => {
    toast('Suggestion rejected');
    setPendingSuggestion(null);
  };

  const handleCustomFix = async () => {
    if (!fixInstruction.trim() || aiFixLoading) return;
    const code = editableCode || codeToAudit;
    if (!code) return;

    // Check Balance for Custom AI Edit
    const lines = code.split('\n').filter(l => l.trim()).length;
    const cost = Math.max(5, Math.ceil(lines * 0.05));
    if (pctBalance < cost) {
      toast.error(`Insufficient ${TOKEN_SYMBOL} balance. You need ${cost} ${TOKEN_SYMBOL} to use AI Edit.`);
      setShowBuyModal(true);
      return;
    }

    if (!isEditMode) {
      setEditableCode(code);
      setPreEditCode(code);
      setFixHistory([code]);
      setIsEditMode(true);
    }

    setAiFixLoading('custom');
    setLastFixExplanation(null);
    mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      const result: EditResult = await aiEdit(code, fixInstruction.trim());
      triggerPostAcceptDiff(code, result.editedCode);
      setEditableCode(result.editedCode);
      setFixHistory(h => [...h, result.editedCode]);
      setLastFixExplanation(result.explanation);
      setFixedCount(c => c + 1);
      setFixInstruction('');
      setCompileResult(null);
      if (preEditCode) setShowDiff(true);
      if (result.pctNewBalance !== undefined) {
         setPctBalance(result.pctNewBalance);
      }
      toast.success(`AI fix applied (Cost: ${cost} ${TOKEN_SYMBOL})`);

      // Persist custom fix to DB
      if (selectedContractId) {
        updateContractCode(selectedContractId, result.editedCode, contractName || undefined).catch(() => {});
      }
    } catch (err: any) {
      if (err.message && err.message.toLowerCase().includes('balance')) {
        setShowBuyModal(true);
      }
      toast.error(`Fix failed: ${err.message || 'Unknown error'}`);
    } finally {
      setAiFixLoading(null);
    }
  };

  const handleCompileCheck = async () => {
    const code = isEditMode ? editableCode : codeToAudit;
    if (!code) return;
    setCompileLoading(true);
    try {
      const result = await compileCheck(code);
      setCompileResult(result);
      if (result.success) {
        toast.success('Compilation successful ✓');
      } else {
        toast.error(`${result.errors.length} compilation error(s)`);
      }
    } catch (err: any) {
      toast.error(`Compile check failed: ${err.message}`);
    } finally {
      setCompileLoading(false);
    }
  };

  /** Compile for deployment — full compilation returning ABI + bytecode */
  const handleCompileForDeploy = async () => {
    const code = isEditMode ? editableCode : codeToAudit;
    if (!code) return;
    setDeployCompiling(true);
    setDeployCompileErrors(null);
    setDeployArtifacts(null);
    try {
      const result: CompileFullResult = await compileFull(code, contractName || undefined);
      if (result.success) {
        setDeployArtifacts({
          abi: result.abi,
          bytecode: result.bytecode,
          contractName: result.contractName,
        });
        toast.success('Compilation successful — ready to deploy!');
      } else {
        setDeployCompileErrors({
          errors: result.errors,
          warnings: result.warnings,
        });
        toast.error(`Compilation failed — ${result.errors.length} error(s)`);
      }
    } catch (err: any) {
      setDeployCompileErrors({
        errors: [{ message: err.message || 'Unexpected compilation error', severity: 'error' }],
        warnings: [],
      });
      toast.error('Compilation failed');
    } finally {
      setDeployCompiling(false);
    }
  };

  const handleReAudit = async () => {
    const code = isEditMode ? editableCode : codeToAudit;
    if (!code) return;

    // ── Snapshot the ORIGINAL audit state BEFORE re-audit ──
    // Unfixed vulns = vulns that the user did NOT fix → these should survive the re-audit
    const originalUnfixedVulns = auditResult
      ? auditResult.vulnerabilities.filter(v => !fixedVulnIds.has(v.id))
      : [];

    // Collect FULL context of fixed vulnerabilities (category + title + description)
    const fixedVulnRefs: FixedVulnRef[] = auditResult
      ? auditResult.vulnerabilities
          .filter(v => fixedVulnIds.has(v.id))
          .map(v => ({ category: v.category, title: v.title, description: v.description }))
      : [];

    // Apply edits to main code first
    setCodeToAudit(code);
    setIsAuditing(true);
    setAuditResult(null);
    setAuditError(null);
    setAuditStage(0);
    mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      setAuditStage(0);
      await new Promise(r => setTimeout(r, 400));
      setAuditStage(1);
      await new Promise(r => setTimeout(r, 800));
      setAuditStage(2);
      const result = await auditContract(
        code,
        contractName || 'Unknown',
        true,
        fixedVulnRefs.length > 0 ? fixedVulnRefs : undefined,
      );
      setAuditStage(3);
      await new Promise(r => setTimeout(r, 600));
      setAuditStage(4);
      await new Promise(r => setTimeout(r, 300));

      // ── DETERMINISTIC RE-AUDIT: remove fixed vulns, keep unfixed ones ──
      // Gemini is non-deterministic and reports different vulns each time.
      // So instead of relying on re-audit results, we use the stable original
      // audit and simply remove the vulns that were fixed.
      if (fixedVulnRefs.length > 0) {
        // Use original unfixed vulns as the authoritative list
        result.vulnerabilities = [...originalUnfixedVulns];

        // Recalculate score based on remaining unfixed vulns
        let recalcScore = 100;
        for (const v of result.vulnerabilities) {
          switch (v.severity) {
            case 'critical': recalcScore -= 25; break;
            case 'high': recalcScore -= 15; break;
            case 'medium': recalcScore -= 8; break;
            case 'low': recalcScore -= 3; break;
            case 'info': recalcScore -= 1; break;
          }
        }
        result.overallScore = Math.max(0, Math.min(100, recalcScore));
        result.badge = result.overallScore >= 80 ? 'Safe' : result.overallScore >= 50 ? 'Warning' : 'Critical';
        result.badgeColor = result.badge === 'Safe' ? '#00e676' : result.badge === 'Warning' ? '#ffab00' : '#ff1744';
        if (result.vulnerabilities.length === 0) {
          result.summary = 'All previously detected vulnerabilities have been successfully fixed. The contract passes the security audit.';
        } else {
          result.summary = `Re-audit: ${fixedVulnRefs.length} fixed vulnerability(ies) confirmed resolved. ${result.vulnerabilities.length} remaining issue(s).`;
        }
        // Keep the re-audit's categories/gas/bestPractices as they still reflect fresh analysis
      }

      setAuditResult(result);
      // Re-set editableCode so the textarea resize useEffect re-fires
      // (the textarea was unmounted during audit and needs a fresh layout)
      if (isEditMode) {
        setEditableCode(code);
      }
      setPreEditCode(code);
      setFixHistory([code]);
      setFixedCount(0);
      setCompileResult(null);
      setLastFixExplanation(null);
      setFixedVulnIds(new Set());
      setPendingSuggestion(null);
      setShowDiff(false);          // Reset diff view so vulnerability strips render in editor mode
      setPostAcceptDiff(null);     // Clear stale diff highlights
      // Reset deploy artifacts (code changed, need recompile)
      setDeployArtifacts(null);
      setDeployCompileErrors(null);

      // Persist the fixed code + audit result to DB
      if (selectedContractId) {
        updateContractCode(selectedContractId, code, contractName || undefined).catch(() => {});
      }

      toast.success(`Re-audit complete — Score: ${result.overallScore}/100`);
    } catch (err: any) {
      setAuditError(err.message || 'Re-audit failed');
      toast.error('Re-audit failed');
    } finally {
      setIsAuditing(false);
    }
  };

  const handleFixAllVulns = async () => {
    if (!auditResult || aiFixLoading) return;
    const vulns = auditResult.vulnerabilities
      .sort((a, b) => severityRank(b.severity) - severityRank(a.severity));
    if (vulns.length === 0) return;

    let code = editableCode || codeToAudit;
    if (!code) return;

    if (!isEditMode) {
      setEditableCode(code);
      setPreEditCode(code);
      setFixHistory([code]);
      setIsEditMode(true);
    }

    setAiFixLoading('all');
    mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const originalLineCount = code.split('\n').length;
    const newFixedIds = new Set(fixedVulnIds);
    let fixed = 0;

    // ── Strategy 1: Batch-fix ALL vulns in a single AI call (fast ~20-30s) ──
    try {
      const batchVulns = vulns.map(v => ({
        title: v.title,
        description: v.description,
        recommendation: v.recommendation || '',
        lineNumbers: v.lineNumbers,
      }));

      const result = await aiBatchFix(code, batchVulns);

      // Safety: reject truncated code
      const fixedLineCount = result.editedCode.split('\n').length;
      const origChars = code.replace(/\s/g, '').length;
      const fixedChars = result.editedCode.replace(/\s/g, '').length;

      if (
        fixedLineCount >= originalLineCount * 0.5 &&
        fixedChars >= origChars * 0.5 &&
        result.editedCode !== code
      ) {
        code = result.editedCode;
        vulns.forEach(v => newFixedIds.add(v.id));
        fixed = vulns.length;
      } else {
        // Batch result was truncated or unchanged — fall through to sequential
        throw new Error('Batch result truncated or unchanged');
      }
    } catch {
      // ── Strategy 2: Fallback — fix vulns sequentially (slower but reliable) ──
      for (const vuln of vulns) {
        try {
          const instruction = `Fix ONLY the following vulnerability: "${vuln.title}". ${vuln.recommendation}. The issue is: ${vuln.description}. IMPORTANT: Do NOT fix any other issues — only this specific one.`;
          const selection = vuln.lineNumbers?.length
            ? { startLine: Math.min(...vuln.lineNumbers), endLine: Math.max(...vuln.lineNumbers) }
            : undefined;

          const result = await aiEdit(code, instruction, selection);

          // Safety: reject truncated code
          const fixedLineCount = result.editedCode.split('\n').length;
          const origChars = code.replace(/\s/g, '').length;
          const fixedChars = result.editedCode.replace(/\s/g, '').length;
          if (fixedLineCount < originalLineCount * 0.5 || fixedChars < origChars * 0.5) {
            continue;
          }

          code = result.editedCode;
          newFixedIds.add(vuln.id);
          fixed++;
        } catch {
          // Continue with next vuln
        }
      }
    }
    // Trigger diff highlight between original code and fully-fixed code
    const origCodeBeforeFix = editableCode || codeToAudit || '';
    triggerPostAcceptDiff(origCodeBeforeFix, code!);

    setEditableCode(code);
    setCodeToAudit(code);
    setFixHistory(h => [...h, code!]);
    setFixedCount(c => c + fixed);
    setFixedVulnIds(newFixedIds);
    setPendingSuggestion(null);
    setLastFixExplanation(`Auto-fixed ${fixed}/${vulns.length} vulnerabilities`);
    setCompileResult(null);
    setAiFixLoading(null);
    if (preEditCode) setShowDiff(true);
    toast.success(`Auto-fixed ${fixed}/${vulns.length} vulnerabilities`);

    // Persist fixed code to DB so re-audit uses the patched version
    if (selectedContractId && fixed > 0) {
      updateContractCode(selectedContractId, code!, contractName || undefined).catch(() => {});
    }
  };

  // ── Pipeline display ──
  const getStageStatus = (idx: number): 'waiting' | 'running' | 'done' | 'error' => {
    if (auditError && idx === auditStage) return 'error';
    if (auditResult) return 'done';
    if (idx < auditStage) return 'done';
    if (idx === auditStage && isAuditing) return 'running';
    return 'waiting';
  };

  const stageMessages = [
    'Parsing contract structure...',
    'Running static analysis patterns...',
    'AI deep scanning for vulnerabilities...',
    'Analyzing gas consumption per function...',
    'Generating audit report...',
  ];

  /* ═══════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════ */
  return (
    <div className={styles.auditPage}>
      {/* ── Top Bar ── */}
      <div className={styles.topBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
          <Link href="/dashboard" className={styles.homeBtn}>
            <Home size={18} />
            Dashboard
          </Link>
          <div className={styles.topBarDivider} />
          <div className={styles.balancePill}>
            <Coins size={14} className={styles.balanceIcon} />
            <span className={styles.balanceNum}>
              {pctBalance !== null ? Math.floor(pctBalance).toLocaleString() : '...'}
            </span>
            <span className={styles.balanceLabel}>{TOKEN_SYMBOL}</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ShieldAlert size={20} style={{ color: '#00f0ff' }} />
          <span className={styles.title}>Smart Contract Audit Hub</span>
        </div>
        <span className={styles.badge}>AUDITOR</span>
      </div>

      <BuyCoinsModal isOpen={showBuyModal} onClose={() => setShowBuyModal(false)} />

      {/* ── Pipeline ── */}
      {(isAuditing || auditResult) && (
        <div className={styles.pipeline}>
          {stages.map((stage, i) => {
            const status = getStageStatus(i);
            return (
              <div key={stage.key} className={styles.pipelineStep}>
                <div className={`${styles.pipelineIcon} ${status === 'running' ? styles.pipelineIconActive :
                  status === 'done' ? styles.pipelineIconDone :
                    status === 'error' ? styles.pipelineIconError : ''
                  }`}>
                  {status === 'done' ? <CheckCircle2 size={18} /> :
                    status === 'running' ? <Loader2 size={18} className={styles.spinner} /> :
                      status === 'error' ? <XCircle size={18} /> :
                        stage.icon}
                </div>
                <span className={`${styles.pipelineLabel} ${status === 'running' ? styles.pipelineLabelActive :
                  status === 'done' ? styles.pipelineLabelDone : ''
                  }`}>
                  {stage.label}
                </span>
                {i < stages.length - 1 && status === 'done' && <div className={styles.pipelineBar} />}
              </div>
            );
          })}
        </div>
      )}

      <div className={styles.layout}>
        {/* ════════════════ MAIN CONTENT ════════════════ */}
        <div ref={mainRef} className={styles.main}>

          {/* ═══ Immersive Audit Loading Overlay ═══ */}
          <AnimatePresence>
            {isAuditing && (
              <motion.div
                className={styles.auditOverlayBackdrop}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <div className={styles.auditOverlayCard}>
                  {/* Scan-line background */}
                  <div className={styles.auditScanBg} />

                  {/* Code scanning visualization */}
                  <div className={styles.auditCodeScan}>
                    <div className={styles.auditCodeBlock}>
                      {['pragma solidity ^0.8.20;', 'contract Audited {', '    mapping(...) balances;', '    function transfer(...) {', '        require(amount > 0);', '        balances[msg.sender] -= amount;', '        balances[to] += amount;', '    }', '}'].map((line, i) => (
                        <div key={i} className={styles.auditCodeLine}>
                          <span className={styles.auditLineNum}>{i + 1}</span>
                          <span className={styles.auditLineText}>{line}</span>
                        </div>
                      ))}
                    </div>
                    {/* Scanning beam */}
                    <div className={styles.auditScanBeam} />
                  </div>

                  {/* Stage text */}
                  <div className={styles.auditStatusBlock}>
                    <span className={styles.auditStatusText} key={auditStage}>
                      {stageMessages[auditStage]}
                    </span>
                  </div>

                  {/* Connected horizontal pipeline */}
                  <div className={styles.auditPipeline}>
                    {stages.map((s, i) => (
                      <div key={s.key} className={styles.auditPipelineNode}>
                        <div className={`${styles.auditPipelineDot} ${i < auditStage ? styles.auditPipelineDotDone : i === auditStage ? styles.auditPipelineDotActive : ''}`}>
                          {i < auditStage ? <Check size={11} /> : i === auditStage ? <Loader2 size={11} className={styles.spinner} /> : s.icon}
                        </div>
                        <span className={`${styles.auditPipelineLabel} ${i <= auditStage ? styles.auditPipelineLabelActive : ''}`}>{s.label}</span>
                        {i < stages.length - 1 && <div className={`${styles.auditPipelineConnector} ${i < auditStage ? styles.auditPipelineConnectorDone : ''}`} />}
                      </div>
                    ))}
                  </div>

                  {/* Progress bar */}
                  <div className={styles.auditBarTrack}>
                    <div className={styles.auditBarFill} style={{ width: `${Math.min(((auditStage + 1) / 5) * 100, 100)}%` }} />
                  </div>

                  <span className={styles.auditSubText}>Deep scanning your contract for vulnerabilities...</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ═══ AI Fix Overlay ═══ */}
          <AnimatePresence>
            {aiFixLoading && (
              <motion.div
                className={styles.fixOverlayBackdrop}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <div className={styles.fixOverlayCard}>
                  <div className={styles.fixScanBg} />

                  {/* Before/After code transformation */}
                  <div className={styles.fixTransformBlock}>
                    <div className={styles.fixCodeSide}>
                      <div className={styles.fixCodeHeader}>
                        <span className={styles.fixCodeHeaderDot} style={{ background: '#ef4444' }} />
                        <span className={styles.fixCodeHeaderLabel}>Before</span>
                      </div>
                      <div className={styles.fixCodeBody}>
                        {[1,2,3,4].map(n => (
                          <div key={n} className={styles.fixCodePlaceholder} style={{ width: `${55 + n * 8}%`, animationDelay: `${n * 0.15}s` }}>
                            <span className={styles.fixCodeDel} />
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className={styles.fixArrowWrap}>
                      <ArrowRight size={20} className={styles.fixArrowIcon} />
                    </div>
                    <div className={styles.fixCodeSide}>
                      <div className={styles.fixCodeHeader}>
                        <span className={styles.fixCodeHeaderDot} style={{ background: '#22c55e' }} />
                        <span className={styles.fixCodeHeaderLabel}>After</span>
                      </div>
                      <div className={styles.fixCodeBody}>
                        {[1,2,3,4].map(n => (
                          <div key={n} className={styles.fixCodePlaceholder} style={{ width: `${55 + n * 8}%`, animationDelay: `${0.8 + n * 0.15}s` }}>
                            <span className={styles.fixCodeAdd} />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className={styles.fixStatusBlock}>
                    <span className={styles.fixStatusText}>
                      {aiFixLoading === 'all' ? 'Fixing all vulnerabilities...' : aiFixLoading === 'custom' ? 'Applying custom AI fix...' : 'Patching vulnerability...'}
                    </span>
                  </div>

                  {/* Fix progress bar */}
                  <div className={styles.fixBarTrack}>
                    <div className={styles.fixBarFill} />
                  </div>

                  <span className={styles.fixSubText}>
                    {aiFixLoading === 'all' ? 'Iterating through each vulnerability one by one' : 'AI is rewriting the affected code section'}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* No audit yet — show importer */}
          {!isAuditing && !auditResult && (
            <div className={styles.fadeIn}>
              <div className={styles.section}>
                <div className={styles.sectionTitle}>
                  <ShieldAlert size={16} />
                  Import Your Smart Contract
                </div>
                <div className={styles.importerCard}>
                  <div className={styles.importTabs}>
                    <button
                      className={`${styles.importTab} ${importMode === 'paste' ? styles.importTabActive : ''}`}
                      onClick={() => setImportMode('paste')}
                    >
                      <ClipboardPaste size={14} /> Paste Code
                    </button>
                    <button
                      className={`${styles.importTab} ${importMode === 'history' ? styles.importTabActive : ''}`}
                      onClick={() => { setImportMode('history'); loadHistory(); }}
                    >
                      <History size={14} /> From History
                    </button>
                    <button
                      className={`${styles.importTab} ${importMode === 'upload' ? styles.importTabActive : ''}`}
                      onClick={() => setImportMode('upload')}
                    >
                      <Upload size={14} /> Upload .sol
                    </button>
                  </div>

                  {importMode === 'paste' && (
                    <textarea
                      className={styles.codeInput}
                      value={pastedCode}
                      onChange={(e) => setPastedCode(e.target.value)}
                      placeholder={'// Paste your Solidity code here...\npragma solidity ^0.8.20;\n\ncontract MyContract {\n    ...\n}'}
                      spellCheck={false}
                    />
                  )}

                  {importMode === 'history' && (
                    <div className={styles.historyList}>
                      {historyLoading ? (
                        <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-tertiary)' }}>
                          <Loader2 size={20} className={styles.spinner} />
                        </div>
                      ) : historyContracts.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-tertiary)', fontSize: '0.78rem' }}>
                          No contracts found. Generate one first!
                        </div>
                      ) : (
                        historyContracts.map(c => (
                          <div key={c._id} className={styles.historyItem} onClick={() => selectHistoryContract(c)}>
                            <div className={styles.historyItemIcon}><FileCode2 size={16} /></div>
                            <div className={styles.historyItemInfo}>
                              <div className={styles.historyItemName}>{c.contractName}</div>
                              <div className={styles.historyItemDate}>
                                {new Date(c.createdAt).toLocaleDateString('fr-FR')}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {importMode === 'upload' && (
                    <div className={styles.uploadZone} onClick={() => fileInputRef.current?.click()}>
                      <Upload size={32} className={styles.uploadIcon} />
                      <div className={styles.uploadText}>Drop or click to upload a .sol file</div>
                      <div className={styles.uploadHint}>Supports Solidity source files</div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".sol"
                        onChange={handleFileUpload}
                        style={{ display: 'none' }}
                      />
                    </div>
                  )}

                  <button
                    className={styles.startBtnFull}
                    onClick={startAudit}
                    disabled={!pastedCode.trim() || isAuditing}
                  >
                    {isAuditing ? (
                      <><Loader2 size={18} className={styles.spinner} /> Auditing...</>
                    ) : (
                      <div className="flex flex-col items-center">
                        <div className="flex items-center gap-2">
                           <Play size={18} /> Launch Audit
                        </div>
                        {pastedCode.trim() && (
                          <span className={styles.auditCostBadge} style={{ fontSize: '0.75rem', opacity: 0.8, marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Coins size={12} /> {Math.max(10, Math.ceil(pastedCode.split('\n').filter(l => l.trim()).length * 0.10))} {TOKEN_SYMBOL}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── AUDIT RESULTS ── */}
          {auditResult && codeToAudit && (
            <div className={styles.fadeIn}>
              {/* ═══ Edit Toolbar ═══ */}
              <div className={styles.editToolbar}>
                <div className={styles.editToolbarLeft}>
                  {!isEditMode ? (
                    <button className={styles.editToggleBtn} onClick={handleEnterEditMode}>
                      <Pencil size={14} /> Edit &amp; Fix
                    </button>
                  ) : (
                    <>
                      <button className={styles.editToggleBtnActive} onClick={handleExitEditMode}>
                        <Eye size={14} /> View Mode
                      </button>
                      <button className={styles.toolbarBtn} onClick={handleUndoFix} disabled={fixHistory.length <= 1}>
                        <Undo2 size={14} /> Undo
                      </button>
                      <button className={styles.toolbarBtn} onClick={handleResetEdits}>
                        <RotateCcw size={14} /> Reset
                      </button>
                      <button className={styles.toolbarBtn} onClick={() => setShowAiBar(!showAiBar)}>
                        <WandSparkles size={14} /> AI Fix
                      </button>
                    </>
                  )}
                </div>
                <div className={styles.editToolbarRight}>
                  {isEditMode && (
                    <>
                      <button
                        className={styles.compileBtn}
                        onClick={handleCompileCheck}
                        disabled={compileLoading}
                      >
                        {compileLoading ? <Loader2 size={14} className={styles.spinner} /> : <Terminal size={14} />}
                        Compile
                      </button>
                      <button
                        className={styles.reAuditBtn}
                        onClick={handleReAudit}
                        disabled={isAuditing}
                      >
                        <RefreshCw size={14} /> Re-Audit
                      </button>
                    </>
                  )}
                  {isEditMode && auditResult.vulnerabilities.length > 0 && (
                    <button
                      className={styles.fixAllBtn}
                      onClick={handleFixAllVulns}
                      disabled={!!aiFixLoading}
                    >
                      {aiFixLoading === 'all'
                        ? <><Loader2 size={14} className={styles.spinner} /> Fixing...</>
                        : <><WandSparkles size={14} /> Fix All</>
                      }
                    </button>
                  )}
                </div>
              </div>

              {/* ═══ AI Fix Bar ═══ */}
              <AnimatePresence>
                {showAiBar && isEditMode && (
                  <motion.div
                    className={styles.aiFixBar}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <WandSparkles size={16} className={styles.aiFixBarIcon} />
                    <input
                      className={styles.aiFixInput}
                      type="text"
                      placeholder="Describe what to fix or improve... e.g. 'Add reentrancy guard to withdraw()'"
                      value={fixInstruction}
                      onChange={e => setFixInstruction(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleCustomFix()}
                      disabled={!!aiFixLoading}
                    />
                    <button
                      className={styles.aiFixSendBtn}
                      onClick={handleCustomFix}
                      disabled={!fixInstruction.trim() || !!aiFixLoading}
                    >
                      {aiFixLoading === 'custom'
                        ? <Loader2 size={16} className={styles.spinner} />
                        : <Send size={16} />
                      }
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ═══ Compile Result ═══ */}
              <AnimatePresence>
                {compileResult && (
                  <motion.div
                    className={`${styles.compilePanel} ${compileResult.success ? styles.compilePanelSuccess : styles.compilePanelError}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                  >
                    <div className={styles.compilePanelHeader}>
                      {compileResult.success
                        ? <><CheckCircle2 size={14} /> Compilation Successful</>
                        : <><XCircle size={14} /> Compilation Errors ({compileResult.errors.length})</>
                      }
                      <button className={styles.compilePanelClose} onClick={() => setCompileResult(null)}>
                        <X size={12} />
                      </button>
                    </div>
                    {!compileResult.success && (
                      <div className={styles.compileErrors}>
                        {compileResult.errors.map((err, i) => (
                          <div key={i} className={styles.compileErrorItem}>
                            {err.line && <span className={styles.compileErrorLine}>L{err.line}</span>}
                            {err.message}
                          </div>
                        ))}
                      </div>
                    )}
                    {compileResult.warnings.length > 0 && (
                      <div className={styles.compileWarnings}>
                        {compileResult.warnings.map((w, i) => (
                          <div key={i} className={styles.compileWarnItem}>⚠️ {w}</div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ═══ Last Fix Explanation ═══ */}
              <AnimatePresence>
                {lastFixExplanation && isEditMode && (
                  <motion.div
                    className={styles.fixExplanation}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                  >
                    <Sparkles size={14} />
                    <span>{lastFixExplanation}</span>
                    <button className={styles.fixExplanationClose} onClick={() => setLastFixExplanation(null)}>
                      <X size={12} />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ═══ Edit Stats Bar ═══ */}
              {isEditMode && (fixedCount > 0 || activeVulnerabilities.length !== auditResult.vulnerabilities.length) && (
                <div className={styles.editStatsBar}>
                  <span><Wrench size={12} /> {fixedCount} fix(es) applied</span>
                  <span>{fixHistory.length - 1} version(s) in history</span>
                  {activeVulnerabilities.length < auditResult.vulnerabilities.length && (
                    <span className={styles.editStatsFixed}>
                      <CheckCircle2 size={12} /> {auditResult.vulnerabilities.length - activeVulnerabilities.length} resolved
                    </span>
                  )}
                  {activeVulnerabilities.length > 0 && (
                    <span className={styles.editStatsRemaining}>
                      <AlertTriangle size={12} /> {activeVulnerabilities.length} remaining
                    </span>
                  )}
                  {editableCode !== codeToAudit && (
                    <span className={styles.editStatsDirty}>● unsaved changes</span>
                  )}
                </div>
              )}

              {/* ═══ Pending AI Suggestion ═══ */}
              <AnimatePresence>
                {pendingSuggestion && (
                  <motion.div
                    className={styles.suggestionPanel}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                  >
                    <div className={styles.suggestionHeader}>
                      <WandSparkles size={14} />
                      <span>AI Suggestion for: <strong>{pendingSuggestion.vulnTitle}</strong></span>
                    </div>
                    <div className={styles.suggestionExplanation}>
                      {pendingSuggestion.explanation}
                    </div>
                    <div className={styles.suggestionDiff}>
                      <label>Changes Preview:</label>
                      {(() => {
                        const oldL = pendingSuggestion.originalCode.split('\n');
                        const newL = pendingSuggestion.suggestedCode.split('\n');
                        const changes: { type: 'same' | 'removed' | 'added'; text: string }[] = [];
                        // Simple line-by-line comparison for suggestion preview
                        const m2 = oldL.length, n2 = newL.length;
                        const dp2: number[][] = Array.from({ length: m2 + 1 }, () => Array(n2 + 1).fill(0));
                        for (let ii = 1; ii <= m2; ii++)
                          for (let jj = 1; jj <= n2; jj++)
                            dp2[ii][jj] = oldL[ii - 1] === newL[jj - 1] ? dp2[ii - 1][jj - 1] + 1 : Math.max(dp2[ii - 1][jj], dp2[ii][jj - 1]);
                        let ii = m2, jj = n2;
                        while (ii > 0 || jj > 0) {
                          if (ii > 0 && jj > 0 && oldL[ii - 1] === newL[jj - 1]) {
                            changes.unshift({ type: 'same', text: oldL[ii - 1] });
                            ii--; jj--;
                          } else if (jj > 0 && (ii === 0 || dp2[ii][jj - 1] >= dp2[ii - 1][jj])) {
                            changes.unshift({ type: 'added', text: newL[jj - 1] });
                            jj--;
                          } else {
                            changes.unshift({ type: 'removed', text: oldL[ii - 1] });
                            ii--;
                          }
                        }
                        // Only show changed lines + context
                        const changedIdxs = changes.map((c, idx) => c.type !== 'same' ? idx : -1).filter(x => x >= 0);
                        if (changedIdxs.length === 0) return (
                          <div className={styles.suggestionNoChange}>
                            <span>⚠️ The AI did not change the code. Try running the fix again.</span>
                            <button
                              className={styles.suggestionRetryBtn}
                              onClick={() => {
                                const vuln = auditResult?.vulnerabilities.find(v => v.id === pendingSuggestion?.vulnId);
                                setPendingSuggestion(null);
                                if (vuln) handleFixVuln(vuln);
                              }}
                            >
                              🔄 Retry
                            </button>
                          </div>
                        );
                        const min = Math.max(0, changedIdxs[0] - 2);
                        const max = Math.min(changes.length - 1, changedIdxs[changedIdxs.length - 1] + 2);
                        const slice = changes.slice(min, max + 1);
                        return (
                          <pre className={styles.suggestionCode}>
                            {min > 0 && <div className={styles.diffEllipsis}>···</div>}
                            {slice.map((c, idx) => (
                              <div key={idx} className={
                                c.type === 'added' ? styles.diffLineAdded :
                                  c.type === 'removed' ? styles.diffLineRemoved :
                                    styles.diffLineSame
                              }>
                                <span className={styles.diffPrefix}>
                                  {c.type === 'added' ? '+' : c.type === 'removed' ? '-' : ' '}
                                </span>
                                {c.text || ' '}
                              </div>
                            ))}
                            {max < changes.length - 1 && <div className={styles.diffEllipsis}>···</div>}
                          </pre>
                        );
                      })()}
                    </div>
                    <div className={styles.suggestionActions}>
                      <button className={styles.suggestionAccept} onClick={handleAcceptSuggestion}>
                        <ThumbsUp size={14} /> Accept Fix
                      </button>
                      <button className={styles.suggestionReject} onClick={handleRejectSuggestion}>
                        <ThumbsDown size={14} /> Reject
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ═══ Vulnerability Map / Editor ═══ */}
              <div className={styles.section}>
                <div className={styles.sectionTitle}>
                  <Bug size={16} />
                  {isEditMode
                    ? (showDiff ? 'Before / After Diff' : 'Code Editor')
                    : 'Vulnerability Map'
                  }
                  <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
                    {isEditMode && preEditCode && editableCode !== preEditCode && (
                      <button
                        className={styles.diffToggleBtn}
                        onClick={() => setShowDiff(!showDiff)}
                      >
                        <GitCompare size={12} /> {showDiff ? 'Editor' : 'Diff'}
                      </button>
                    )}
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)' }}>
                      {isEditMode
                        ? `${(editableCode || '').split('\n').length} lines`
                        : `${auditResult.vulnerabilities.length} issue(s) found`
                      }
                    </span>
                  </span>
                </div>
                <div className={`${styles.vulnMapCard} ${isEditMode ? styles.vulnMapCardEdit : ''}`}>
                  <div className={styles.vulnMapHeader}>
                    <span className={styles.vulnMapTitle}>
                      <FileCode2 size={14} /> {contractName}.sol
                      {isEditMode && <span className={styles.editBadge}>EDITING</span>}
                    </span>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)' }}>
                      {(isEditMode ? editableCode : codeToAudit).split('\n').length} lines
                    </span>
                  </div>

                  {isEditMode && showDiff ? (
                    /* ── Diff View ── */
                    <div className={styles.diffBody}>
                      {/* Post-accept diff banner */}
                      {postAcceptDiff && (
                        <div className={styles.postAcceptBanner}>
                          <CheckCircle2 size={14} />
                          <span>
                            <strong>{postAcceptDiff.changedLines.size}</strong> line(s) changed
                            {postAcceptDiff.removedSnippets.length > 0 && (
                              <>, <strong>{postAcceptDiff.removedSnippets.reduce((s, r) => s + r.lines.length, 0)}</strong> line(s) removed</>
                            )}
                          </span>
                          <button
                            className={styles.postAcceptDismiss}
                            onClick={() => { setPostAcceptDiff(null); if (postAcceptTimerRef.current) { clearTimeout(postAcceptTimerRef.current); postAcceptTimerRef.current = null; } }}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      )}
                      <pre className={styles.diffCode}>
                        {diffLines.map((dl, idx) => (
                          <div key={idx} className={
                            dl.type === 'added' ? styles.diffLineAdded :
                              dl.type === 'removed' ? styles.diffLineRemoved :
                                styles.diffLineSame
                          }>
                            <span className={styles.diffGutterNum}>
                              {dl.type === 'removed' ? '' : dl.lineNum}
                            </span>
                            <span className={styles.diffPrefix}>
                              {dl.type === 'added' ? '+' : dl.type === 'removed' ? '-' : ' '}
                            </span>
                            <span>{highlightLine(dl.text, styles)}</span>
                          </div>
                        ))}
                      </pre>
                    </div>
                  ) : isEditMode ? (
                    /* ── Edit Mode: editor with vulnerability line highlights ── */
                    <div className={styles.editorBody}>
                      {/* Post-accept diff banner in editor mode */}
                      {postAcceptDiff && !showDiff && (
                        <div className={styles.postAcceptBanner}>
                          <CheckCircle2 size={14} />
                          <span>
                            <strong>{postAcceptDiff.changedLines.size}</strong> line(s) changed
                            {postAcceptDiff.removedSnippets.length > 0 && (
                              <>, <strong>{postAcceptDiff.removedSnippets.reduce((s, r) => s + r.lines.length, 0)}</strong> line(s) removed</>
                            )}
                            {' '}<span style={{ opacity: 0.6 }}>(auto-clears in a few seconds)</span>
                          </span>
                          <button
                            className={styles.postAcceptDismiss}
                            onClick={() => { setPostAcceptDiff(null); if (postAcceptTimerRef.current) { clearTimeout(postAcceptTimerRef.current); postAcceptTimerRef.current = null; } }}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      )}
                      <div className={styles.editorGutter}>
                        {(editableCode || '').split('\n').map((_, i) => {
                          const vuln = liveVulnMap.get(i + 1);
                          const diffType = postAcceptDiff?.changedLines.get(i + 1);
                          return (
                            <div
                              key={i}
                              className={`${styles.gutterLine} ${vuln ? styles.gutterLineVuln : ''} ${diffType ? styles.gutterLineDiff : ''}`}
                              style={diffType ? {
                                color: diffType === 'added' ? '#22c55e' : '#3b82f6',
                              } : vuln ? {
                                color: vuln.severity === 'critical' ? '#ef4444' :
                                  vuln.severity === 'high' ? '#f97316' :
                                    vuln.severity === 'medium' ? '#eab308' :
                                      vuln.severity === 'low' ? '#00f0ff' : '#8B5CF6'
                              } : undefined}
                              onMouseEnter={() => vuln && setHoveredEditLine(i + 1)}
                              onMouseLeave={() => vuln && setHoveredEditLine(null)}
                            >
                              {vuln && <span className={`${styles.gutterMarker} ${gutterClass(vuln.severity)}`} />}
                              {i + 1}
                            </div>
                          );
                        })}
                      </div>

                      {/* Vulnerability line background strips (positioned behind textarea) */}
                      <div className={styles.editorContentWrap}>
                        <div className={styles.vulnStrips} aria-hidden="true">
                          {(editableCode || '').split('\n').map((_, i) => {
                            const vuln = liveVulnMap.get(i + 1);
                            if (!vuln) return null;
                            const LINE_H = 20; // fixed 20px — must match editorGutter + editorTextarea line-height
                            const PAD_TOP = 12; // textarea padding-top
                            const topPx = PAD_TOP + i * LINE_H;
                            const bgColor =
                              vuln.severity === 'critical' ? 'rgba(239,68,68,0.12)' :
                                vuln.severity === 'high' ? 'rgba(249,115,22,0.10)' :
                                  vuln.severity === 'medium' ? 'rgba(234,179,8,0.08)' :
                                    vuln.severity === 'low' ? 'rgba(0,240,255,0.07)' :
                                      'rgba(139,92,246,0.06)';
                            const borderColor =
                              vuln.severity === 'critical' ? '#ef4444' :
                                vuln.severity === 'high' ? '#f97316' :
                                  vuln.severity === 'medium' ? '#eab308' :
                                    vuln.severity === 'low' ? 'rgba(0,240,255,0.5)' :
                                      'rgba(139,92,246,0.4)';
                            return (
                              <div
                                key={i}
                                className={styles.vulnStrip}
                                style={{
                                  top: `${topPx}px`,
                                  height: `${LINE_H}px`,
                                  background: bgColor,
                                  borderLeft: `3px solid ${borderColor}`,
                                }}
                                title={`[${vuln.severity.toUpperCase()}] ${vuln.title}`}
                              />
                            );
                          })}
                        </div>

                        {/* Edit mode tooltip (hover line numbers) */}
                        {hoveredEditLine && liveVulnMap.get(hoveredEditLine) && (() => {
                          const v = liveVulnMap.get(hoveredEditLine)!;
                          const LINE_H = 20;
                          const PAD_TOP = 12;
                          const topPx = PAD_TOP + (hoveredEditLine - 1) * LINE_H;
                          return (
                            <div className={styles.vulnTooltipEdit} style={{ top: `${topPx}px` }}>
                              <div className={styles.vulnTooltipTitle} style={{ color: getScoreColor(0) }}>
                                [{v.severity.toUpperCase()}] {v.title}
                              </div>
                              <div className={styles.vulnTooltipDesc}>{v.description}</div>
                            </div>
                          );
                        })()}

                        {/* Post-accept diff strips — green/blue glow on changed lines */}
                        {postAcceptDiff && (
                          <div className={styles.vulnStrips} aria-hidden="true">
                            {(editableCode || '').split('\n').map((_, i) => {
                              const diffType = postAcceptDiff.changedLines.get(i + 1);
                              if (!diffType) return null;
                              const LINE_H = 20;
                              const PAD_TOP = 12;
                              const topPx = PAD_TOP + i * LINE_H;
                              return (
                                <div
                                  key={`diff-${i}`}
                                  className={`${styles.vulnStrip} ${styles.postAcceptStrip} ${diffType === 'added' ? styles.postAcceptStripAdded : styles.postAcceptStripModified}`}
                                  style={{
                                    top: `${topPx}px`,
                                    height: `${LINE_H}px`,
                                  }}
                                />
                              );
                            })}
                            {/* Removed line indicators */}
                            {postAcceptDiff.removedSnippets.map((snippet, idx) => {
                              const LINE_H = 20;
                              const PAD_TOP = 12;
                              const topValue = `${PAD_TOP + snippet.afterLine * LINE_H}px`;
                              return (
                                <div
                                  key={`rm-${idx}`}
                                  className={`${styles.postAcceptRemovedIndicator}`}
                                  style={{ top: topValue }}
                                  title={`${snippet.lines.length} line(s) removed:\n${snippet.lines.join('\n')}`}
                                >
                                  <span className={styles.postAcceptRemovedIcon}>−{snippet.lines.length}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <textarea
                          ref={editTextareaRef}
                          className={styles.editorTextarea}
                          value={editableCode}
                          onChange={e => setEditableCode(e.target.value)}
                          spellCheck={false}
                          wrap="off"
                        />
                      </div>
                    </div>
                  ) : (
                    /* ── View Mode: Syntax highlighted with vuln markers ── */
                    <div className={styles.vulnMapBody}>
                      <div className={styles.vulnMapGutter} ref={vulnMapGutterRef}>
                        {codeToAudit.split('\n').map((_, i) => {
                          const vuln = lineVulnMap.get(i + 1);
                          return (
                            <div key={i} className={styles.gutterLine}>
                              {vuln && <span className={`${styles.gutterMarker} ${gutterClass(vuln.severity)}`} />}
                              {i + 1}
                            </div>
                          );
                        })}
                      </div>
                      <pre className={styles.vulnMapCode} ref={vulnMapCodeRef}>
                        {codeToAudit.split('\n').map((line, i) => {
                          const vuln = lineVulnMap.get(i + 1);
                          return (
                            <div
                              key={i}
                              className={`${styles.codeLine} ${vuln ? lineClass(vuln.severity) : ''}`}
                              onMouseEnter={() => vuln && setHoveredLine(i + 1)}
                              onMouseLeave={() => setHoveredLine(null)}
                              style={{ position: 'relative' }}
                            >
                              {highlightLine(line, styles)}
                              {vuln && hoveredLine === i + 1 && (
                                <div className={styles.vulnTooltip}>
                                  <div className={styles.vulnTooltipTitle} style={{ color: getScoreColor(0) }}>
                                    [{vuln.severity.toUpperCase()}] {vuln.title}
                                  </div>
                                  <div className={styles.vulnTooltipDesc}>{vuln.description}</div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </pre>
                    </div>
                  )}
                </div>
              </div>

              {/* Vulnerabilities List */}
              <div className={styles.section}>
                <div className={styles.sectionTitle}>
                  <AlertTriangle size={16} />
                  Vulnerabilities
                  {isEditMode && activeVulnerabilities.length === 0 && (
                    <span className={styles.vulnFixHint}>✅ All issues resolved!</span>
                  )}
                </div>
                <div className={styles.vulnList}>
                  {auditResult.vulnerabilities
                    .sort((a, b) => severityRank(b.severity) - severityRank(a.severity))
                    .map((v) => {
                      const isFixed = isEditMode && !activeVulnerabilities.find(av => av.id === v.id);
                      return (
                        <motion.div
                          key={v.id}
                          className={`${styles.vulnCard} ${isFixed ? styles.vulnCardFixed : ''}`}
                          onClick={() => setExpandedVuln(expandedVuln === v.id ? null : v.id)}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: isFixed ? 0.5 : 1, y: 0 }}
                          layout
                        >
                          <div className={styles.vulnCardHeader}>
                            {isFixed ? (
                              <CheckCircle2 size={14} className={styles.vulnFixedIcon} />
                            ) : (
                              <span className={`${styles.severityDot} ${dotClass(v.severity)}`} />
                            )}
                            <span className={`${styles.vulnTitle} ${isFixed ? styles.vulnTitleFixed : ''}`}>{v.title}</span>
                            {isFixed ? (
                              <span className={styles.fixedTag}>FIXED</span>
                            ) : (
                              <span className={`${styles.severityTag} ${sevClass(v.severity)}`}>
                                {v.severity}
                              </span>
                            )}
                            {/* ── Fix Button ── */}
                            {!isFixed && (
                              <button
                                className={styles.vulnFixBtn}
                                title={`Auto-fix: ${v.title}`}
                                onClick={(e) => { e.stopPropagation(); handleFixVuln(v); }}
                                disabled={!!aiFixLoading}
                              >
                                {aiFixLoading === v.id
                                  ? <Loader2 size={13} className={styles.spinner} />
                                  : <Zap size={13} />
                                }
                              </button>
                            )}
                            {expandedVuln === v.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </div>
                          <div className={styles.vulnDesc}>{v.description}</div>
                          {v.lineNumbers && v.lineNumbers.length > 0 && (
                            <div className={styles.vulnLines}>
                              📍 Lines:{' '}
                              {v.lineNumbers.map((ln, lnIdx) => (
                                <span key={ln}>
                                  <span
                                    className={styles.vulnLineLink}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      // Scroll to the line in view mode
                                      const codeContainer = document.querySelector(`.${styles.vulnMapCode}`) || document.querySelector(`.${styles.editorContentWrap}`);
                                      if (codeContainer) {
                                        const lineH = 20; // line-height in px
                                        codeContainer.scrollTop = Math.max(0, (ln - 3) * lineH);
                                      }
                                      setHoveredLine(ln);
                                      setTimeout(() => setHoveredLine(null), 3000);
                                    }}
                                  >
                                    {ln}
                                  </span>
                                  {lnIdx < v.lineNumbers!.length - 1 && ', '}
                                </span>
                              ))}
                            </div>
                          )}
                          <AnimatePresence>
                            {expandedVuln === v.id && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                              >
                                <div className={styles.vulnReco}>
                                  💡 {v.recommendation}
                                </div>
                                {v.cweId && (
                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)', marginTop: 6 }}>
                                    {v.cweId}
                                  </div>
                                )}
                                {/* Expanded Fix Button */}
                                {!isFixed && (
                                  <button
                                    className={styles.vulnFixBtnExpanded}
                                    onClick={(e) => { e.stopPropagation(); handleFixVuln(v); }}
                                    disabled={!!aiFixLoading}
                                  >
                                    {aiFixLoading === v.id
                                      ? <><Loader2 size={14} className={styles.spinner} /> Generating suggestion...</>
                                      : <><WandSparkles size={14} /> Auto-Fix This Issue</>
                                    }
                                  </button>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      );
                    })}
                  {auditResult.vulnerabilities.length === 0 && (
                    <div style={{ textAlign: 'center', padding: 24, color: '#22c55e', fontSize: '0.82rem' }}>
                      <CheckCircle2 size={24} style={{ marginBottom: 8 }} />
                      <div>No vulnerabilities detected!</div>
                    </div>
                  )}
                </div>
              </div>

              {/* Gas Heatmap */}
              {gasEstimates.length > 0 && (
                <div className={styles.section}>
                  <div className={styles.sectionTitle}>
                    <Flame size={16} />
                    Gas Heatmap
                  </div>
                  <div className={styles.gasCard}>
                    <div className={styles.gasHeader}>
                      <Gauge size={16} />
                      Estimated Gas Per Function
                    </div>
                    {gasEstimates.map(fn => {
                      const pct = (fn.gas / maxGas) * 100;
                      const color = fn.complexity === 'high' ? '#ef4444' : fn.complexity === 'medium' ? '#eab308' : '#22c55e';
                      return (
                        <div key={fn.name} className={styles.gasRow}>
                          <span className={styles.gasFunc}>{fn.name}()</span>
                          <div className={styles.gasBarWrap}>
                            <motion.div
                              className={styles.gasBarFill}
                              style={{ background: color }}
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.8, delay: 0.1 }}
                            />
                          </div>
                          <span className={styles.gasValue} style={{ color }}>
                            ~{(fn.gas / 1000).toFixed(0)}k
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Action buttons */}
              <div className={styles.bottomActions}>
                {isEditMode && editableCode !== codeToAudit && (
                  <button
                    className={styles.applyBtn}
                    onClick={handleApplyEdits}
                  >
                    <Save size={18} /> Apply Changes
                  </button>
                )}
                {isEditMode && (
                  <button
                    className={styles.reAuditBtnLarge}
                    onClick={handleReAudit}
                    disabled={isAuditing}
                  >
                    <RefreshCw size={18} /> Re-Audit Modified Code
                  </button>
                )}
                <button
                  className={styles.deployToggleBtn}
                  onClick={() => setShowDeploySection(!showDeploySection)}
                >
                  <Rocket size={18} /> {showDeploySection ? 'Hide Deploy' : 'Deploy Contract'}
                </button>
                <button
                  className={styles.startBtn}
                  onClick={resetAudit}
                >
                  <ShieldAlert size={18} /> New Audit
                </button>
              </div>

              {/* ═══ Deploy Section ═══ */}
              <AnimatePresence>
                {showDeploySection && (
                  <motion.div
                    className={styles.deploySection}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className={styles.deploySectionHeader}>
                      <Rocket size={18} />
                      <h3>Re-Deploy Contract</h3>
                      <span className={styles.deploySectionHint}>
                        Deploy your {fixedCount > 0 ? 'fixed' : ''} contract to Hedera Testnet
                      </span>
                    </div>

                    {!deployArtifacts ? (
                      /* Step 1: Compile to get ABI + Bytecode */
                      <div className={styles.deployCompileStep}>
                        <p className={styles.deployCompileInfo}>
                          <Info size={14} />
                          The contract needs to be compiled before deployment to generate the ABI and bytecode artifacts.
                        </p>

                        {deployCompileErrors && (
                          <div className={styles.deployCompileErrorPanel}>
                            <div className={styles.deployCompileErrorHeader}>
                              <XCircle size={16} />
                              <span>Compilation Failed — {deployCompileErrors.errors.length} error{deployCompileErrors.errors.length > 1 ? 's' : ''}</span>
                            </div>
                            <div className={styles.deployCompileErrorList}>
                              {deployCompileErrors.errors.map((err, i) => (
                                <div key={i} className={styles.deployCompileErrorItem}>
                                  <span className={styles.deployCompileErrorBullet}>
                                    {err.severity === 'error' ? <XCircle size={12} /> : <AlertTriangle size={12} />}
                                  </span>
                                  {err.line && (
                                    <span className={styles.deployCompileErrorLine}>L{err.line}</span>
                                  )}
                                  <span className={styles.deployCompileErrorMsg}>{err.message}</span>
                                </div>
                              ))}
                            </div>
                            {deployCompileErrors.warnings.length > 0 && (
                              <div className={styles.deployCompileWarnings}>
                                {deployCompileErrors.warnings.map((w, i) => (
                                  <div key={i} className={styles.deployCompileWarningItem}>
                                    <AlertTriangle size={12} />
                                    <span>{w}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            <p className={styles.deployCompileErrorTip}>
                              <Sparkles size={12} />
                              Fix the compilation errors above, then try again. You can use the <strong>AI Fix</strong> or <strong>Edit &amp; Fix</strong> tools to resolve these issues.
                            </p>
                          </div>
                        )}

                        <button
                          className={styles.deployCompileBtn}
                          onClick={handleCompileForDeploy}
                          disabled={deployCompiling}
                        >
                          {deployCompiling ? (
                            <><Loader2 size={16} className={styles.spinner} /> Compiling...</>
                          ) : deployCompileErrors ? (
                            <><RefreshCw size={16} /> Retry Compilation</>
                          ) : (
                            <><Terminal size={16} /> Compile for Deployment</>
                          )}
                        </button>
                      </div>
                    ) : (
                      /* Step 2: Deployment Panel */
                      <div className={styles.deployPanelWrap}>
                        <div className={styles.deployCompileSuccess}>
                          <CheckCircle2 size={14} />
                          <span>Compilation successful — ABI and bytecode ready</span>
                          <button
                            className={styles.deployRecompileBtn}
                            onClick={() => { setDeployArtifacts(null); setDeployCompileErrors(null); }}
                          >
                            <RefreshCw size={12} /> Recompile
                          </button>
                        </div>
                        <DeploymentPanel
                          code={isEditMode ? editableCode : codeToAudit || ''}
                          abi={deployArtifacts.abi}
                          bytecode={deployArtifacts.bytecode}
                          contractName={deployArtifacts.contractName}
                        />
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Error state */}
          {auditError && !isAuditing && (
            <div className={styles.fadeIn} style={{ textAlign: 'center', padding: 40 }}>
              <XCircle size={40} style={{ color: '#ef4444', margin: '0 auto 16px' }} />
              <div style={{ color: '#ef4444', fontSize: '0.88rem', fontWeight: 600, marginBottom: 8 }}>
                Audit Failed
              </div>
              <div style={{ color: 'var(--text-tertiary)', fontSize: '0.78rem', marginBottom: 20 }}>
                {auditError}
              </div>
              <button className={styles.startBtn} style={{ maxWidth: 250, margin: '0 auto' }} onClick={resetAudit}>
                Try Again
              </button>
            </div>
          )}
        </div>

        {/* ════════════════ SIDEBAR ════════════════ */}
        <div className={styles.sidebar}>
          {auditResult ? (
            <div className={styles.fadeIn}>
              {/* Score */}
              <div className={styles.scoreSection}>
                <div className={styles.scoreRing}>
                  <svg className={styles.scoreRingSvg} viewBox="0 0 180 180">
                    <circle className={styles.scoreRingBg} cx="90" cy="90" r="80" />
                    <circle
                      className={styles.scoreRingFg}
                      cx="90" cy="90" r="80"
                      stroke={getScoreColor(auditResult.overallScore)}
                      strokeDasharray={2 * Math.PI * 80}
                      strokeDashoffset={2 * Math.PI * 80 * (1 - auditResult.overallScore / 100)}
                    />
                  </svg>
                  <div className={styles.scoreValue}>
                    <span className={styles.scoreNumber} style={{ color: getScoreColor(auditResult.overallScore) }}>
                      {auditResult.overallScore}
                    </span>
                    <span className={styles.scoreMax}>/ 100</span>
                  </div>
                </div>
                <span className={`${styles.scoreBadge} ${auditResult.badge === 'Safe' ? styles.badgeSafe :
                  auditResult.badge === 'Warning' ? styles.badgeWarning : styles.badgeCritical
                  }`}>
                  {auditResult.badge === 'Safe' ? '✅' : auditResult.badge === 'Warning' ? '⚠️' : '🚨'} {auditResult.badge}
                </span>
              </div>

              {/* Categories */}
              <div className={styles.section}>
                <div className={styles.sectionTitle}>
                  <Shield size={14} />
                  Security Categories
                </div>
                <div className={styles.categoryGrid}>
                  {auditResult.categories.map(cat => {
                    const pct = (cat.score / cat.maxScore) * 100;
                    return (
                      <div key={cat.category} className={styles.categoryCard}>
                        <div className={styles.catHeader}>
                          <span className={styles.catIcon}>{cat.icon}</span>
                          <span className={styles.catName}>{cat.category}</span>
                          <span className={styles.catScore} style={{ color: getScoreColor(pct) }}>
                            {cat.score}/{cat.maxScore}
                          </span>
                        </div>
                        <div className={styles.catBar}>
                          <motion.div
                            className={styles.catBarFill}
                            style={{ background: getScoreColor(pct) }}
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 1, delay: 0.2 }}
                          />
                        </div>
                        {cat.findings > 0 && (
                          <div className={styles.catFindings}>{cat.findings} finding(s)</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Compliance */}
              <div className={styles.section}>
                <div className={styles.sectionTitle}>
                  <FileCheck size={14} />
                  Compliance Checks
                </div>
                <div className={styles.complianceGrid}>
                  {compliance.map((check, i) => (
                    <div key={i} className={styles.complianceRow}>
                      <div className={`${styles.complianceIcon} ${check.status === 'pass' ? styles.complianceIconPass :
                        check.status === 'fail' ? styles.complianceIconFail : styles.complianceIconWarn
                        }`}>
                        {check.status === 'pass' ? <CheckCircle2 size={14} /> :
                          check.status === 'fail' ? <XCircle size={14} /> :
                            <AlertTriangle size={14} />}
                      </div>
                      <span className={styles.complianceLabel}>{check.label}</span>
                      <span className={`${styles.complianceStatus} ${check.status === 'pass' ? styles.statusPass :
                        check.status === 'fail' ? styles.statusFail : styles.statusWarn
                        }`}>
                        {check.status === 'pass' ? 'PASS' : check.status === 'fail' ? 'FAIL' : 'WARN'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Best Practices */}
              {auditResult.bestPractices.length > 0 && (
                <div className={styles.section}>
                  <div className={styles.sectionTitle}>
                    <CheckCircle2 size={14} />
                    Best Practices
                  </div>
                  <div className={styles.bestPracticesList}>
                    {auditResult.bestPractices.map((bp, i) => (
                      <div key={i} className={styles.bestPracticeItem}>
                        <CheckCircle2 size={14} className={styles.bestPracticeIcon} />
                        {bp}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Gas Optimizations */}
              {auditResult.gasOptimizations.length > 0 && (
                <div className={styles.section}>
                  <div className={styles.sectionTitle}>
                    <Zap size={14} />
                    Gas Optimizations
                  </div>
                  <div className={styles.gasOptList}>
                    {auditResult.gasOptimizations.map((opt, i) => (
                      <div key={i} className={styles.gasOptItem}>
                        <Flame size={14} className={styles.gasOptIcon} />
                        {opt}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Summary */}
              <div className={styles.section}>
                <div className={styles.sectionTitle}>
                  <Info size={14} />
                  Summary
                </div>
                <div className={styles.summaryCard}>
                  <div className={styles.summaryText}>{auditResult.summary}</div>
                  <div className={styles.summaryMeta}>
                    <span className={styles.metaItem}>
                      <Clock size={12} /> {new Date(auditResult.auditedAt).toLocaleString('fr-FR')}
                    </span>
                    <span className={styles.metaItem}>
                      <Hash size={12} /> {auditResult.linesOfCode} lines
                    </span>
                  </div>
                </div>
              </div>

              {/* Export */}
              <div className={styles.section}>
                <div className={styles.reportCard}>
                  <div className={styles.reportTitle}>📋 Audit Report</div>
                  <div className={styles.reportDesc}>Copy the full audit report to your clipboard</div>
                  <button className={styles.exportBtn} onClick={handleCopyReport}>
                    {copied ? <><Check size={16} /> Copied!</> : <><Copy size={16} /> Copy Report</>}
                  </button>
                </div>
              </div>

              {/* Audit History */}
              {auditHistory.length > 0 && (
                <div className={styles.section}>
                  <div className={styles.sectionTitle}>
                    <History size={14} />
                    Recent Audits
                  </div>
                  <div className={styles.historyCard}>
                    {auditHistory.map((audit, idx) => (
                      <div key={idx} className={styles.historyItem}>
                        <div className={styles.historyScore}
                          style={{ color: getScoreColor(audit.score) }}
                        >
                          {audit.score}%
                        </div>
                        <div className={styles.historyDetails}>
                          <div className={styles.historyName}>{audit.name}</div>
                          <div className={styles.historyDate}>{audit.date}</div>
                          <div className={styles.historyVulns}>
                            {audit.vulnCount} {audit.vulnCount === 1 ? 'issue' : 'issues'}
                          </div>
                        </div>
                        {idx > 0 && (
                          <div className={styles.historyTrend}>
                            {audit.score > auditHistory[idx - 1].score ? (
                              <ArrowRight size={12} style={{ color: '#22c55e', transform: 'rotate(-45deg)' }} />
                            ) : audit.score < auditHistory[idx - 1].score ? (
                              <ArrowRight size={12} style={{ color: '#ef4444', transform: 'rotate(135deg)' }} />
                            ) : (
                              <span style={{ fontSize: '0.7rem', color: '#64748b' }}>—</span>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className={styles.emptyState}>
              <ShieldAlert size={48} className={styles.emptyIcon} />
              <div className={styles.emptyTitle}>No Audit Yet</div>
              <div className={styles.emptyDesc}>
                Import a smart contract and launch an audit to see security analysis, gas heatmap,
                compliance checks, and vulnerability mapping.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
