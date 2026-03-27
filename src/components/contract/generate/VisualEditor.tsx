'use client';

import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileCode2, Edit3, Save, X, Copy, Download, Check,
  Wand2, ChevronRight, ChevronDown, RotateCcw,
  AlertTriangle, CheckCircle2, Loader2, Send,
  Variable, Braces, Zap, Shield, Box,
  Code2, Layers, Hash, Coins
} from 'lucide-react';
import { toast } from 'sonner';
import { useHederaWeb3 } from '@/context/hedera-web3';
import BuyCoinsModal from '@/app/dashboard/BuyCoinsModal';
import {
  parseStructure,
  aiEdit,
  compileCheck,
  ContractStructure,
  StructureFunction,
  EditResult,
  CompileCheckResult,
} from '@/lib/api/editor';
import styles from './VisualEditor.module.css';

interface VisualEditorProps {
  code: string;
  onCodeChange: (code: string) => void;
  contractName?: string;
}

type StructureNodeType = 'function' | 'variable' | 'event' | 'modifier' | 'error' | 'struct' | 'enum' | 'constructor';

interface StructureNode {
  id: string;
  type: StructureNodeType;
  name: string;
  detail?: string;
  line: number;
  endLine?: number;
}

export default function VisualEditor({ code, onCodeChange, contractName }: VisualEditorProps) {
  const { wallet, getAccountBalance } = useHederaWeb3();
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [pctBalance, setPctBalance] = useState<number>(0);

  const refreshPctBalance = useCallback(async () => {
    try {
      if (wallet?.isConnected) {
        const bal = await getAccountBalance();
        setPctBalance(Number(bal.pctBalance) || 0);
      } else {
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

  // ── State ──
  const [editableCode, setEditableCode] = useState(code);
  const [isEditing, setIsEditing] = useState(false);
  const [isModified, setIsModified] = useState(false);
  const [copied, setCopied] = useState(false);
  const [structure, setStructure] = useState<ContractStructure | null>(null);
  const [structureLoading, setStructureLoading] = useState(false);
  const [structureOpen, setStructureOpen] = useState(true);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['functions', 'variables', 'events']),
  );
  const [highlightedLine, setHighlightedLine] = useState<number | null>(null);
  const [highlightRange, setHighlightRange] = useState<{ start: number; end: number } | null>(null);

  // AI Edit
  const [aiInstruction, setAiInstruction] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [showAiBar, setShowAiBar] = useState(false);
  const [lastEditResult, setLastEditResult] = useState<EditResult | null>(null);
  const [showDiff, setShowDiff] = useState(false);
  const [previousCode, setPreviousCode] = useState<string | null>(null);

  // Compilation
  const [compileResult, setCompileResult] = useState<CompileCheckResult | null>(null);
  const [compileLoading, setCompileLoading] = useState(false);

  // Diff highlighting
  const [preEditCode, setPreEditCode] = useState<string | null>(null);
  const [savedDiffMap, setSavedDiffMap] = useState<Map<number, 'added' | 'changed' | 'removed'>>(new Map());
  const [diffStats, setDiffStats] = useState<{ added: number; changed: number; removed: number } | null>(null);
  const diffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const codeAreaRef = useRef<HTMLDivElement>(null);
  const editGutterRef = useRef<HTMLDivElement>(null);

  // ── Diff helpers ──
  const computeDiff = useCallback((oldCode: string, newCode: string): Map<number, 'added' | 'changed' | 'removed'> => {
    const oldLines = oldCode.split('\n').map(l => l.trimEnd());
    const newLines = newCode.split('\n').map(l => l.trimEnd());
    const map = new Map<number, 'added' | 'changed' | 'removed'>();
    const n = oldLines.length;
    const m = newLines.length;

    // Fallback for very large files
    if (n > 600 || m > 600) {
      const maxLen = Math.max(n, m);
      for (let i = 0; i < maxLen; i++) {
        if (i >= n) map.set(i, 'added');
        else if (i >= m) map.set(i, 'removed');
        else if (newLines[i] !== oldLines[i]) map.set(i, 'changed');
      }
      return map;
    }

    // Build LCS table
    const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        dp[i][j] = oldLines[i - 1] === newLines[j - 1]
          ? dp[i - 1][j - 1] + 1
          : Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }

    // Backtrack: reconstruct the edit sequence
    type Edit = { type: 'match' | 'delete' | 'insert'; oldIdx?: number; newIdx?: number };
    const edits: Edit[] = [];
    let i = n, j = m;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1] && dp[i][j] === dp[i - 1][j - 1] + 1) {
        edits.unshift({ type: 'match', oldIdx: i - 1, newIdx: j - 1 });
        i--; j--;
      } else if (i > 0 && (j === 0 || dp[i - 1][j] >= dp[i][j - 1])) {
        edits.unshift({ type: 'delete', oldIdx: i - 1 });
        i--;
      } else {
        edits.unshift({ type: 'insert', newIdx: j - 1 });
        j--;
      }
    }

    // Group consecutive delete+insert blocks → pair them as 'changed', leftovers as 'added'
    let k = 0;
    while (k < edits.length) {
      if (edits[k].type === 'match') { k++; continue; }
      const dels: number[] = [];
      const ins: number[] = [];
      while (k < edits.length && edits[k].type !== 'match') {
        if (edits[k].type === 'delete') dels.push(edits[k].oldIdx!);
        else ins.push(edits[k].newIdx!);
        k++;
      }
      // Pair each deletion with an insertion → 'changed'
      const pairs = Math.min(dels.length, ins.length);
      for (let p = 0; p < pairs; p++) map.set(ins[p], 'changed');
      // Extra insertions without a paired deletion → 'added'
      for (let p = pairs; p < ins.length; p++) map.set(ins[p], 'added');
    }

    return map;
  }, []);

  // Live diff while editing
  const liveEditDiff = useMemo(() => {
    if (!isEditing || !preEditCode) return new Map<number, 'added' | 'changed' | 'removed'>();
    return computeDiff(preEditCode, editableCode);
  }, [isEditing, preEditCode, editableCode, computeDiff]);

  const currentCode = isEditing ? editableCode : code;
  const lines = currentCode.split('\n');
  const fileName = contractName ? `${contractName}.sol` : 'Contract.sol';

  // ── Sync external code ──
  useEffect(() => {
    if (!isEditing) {
      setEditableCode(code);
      setIsModified(false);
    }
  }, [code, isEditing]);

  // ── Parse structure on code change ──
  useEffect(() => {
    if (!currentCode || currentCode.length < 20) return;
    const timer = setTimeout(() => {
      loadStructure(currentCode);
    }, 500);
    return () => clearTimeout(timer);
  }, [currentCode]);

  const loadStructure = async (codeText: string) => {
    setStructureLoading(true);
    try {
      const result = await parseStructure(codeText);
      setStructure(result);
    } catch {
      // Fall back to local parse
      setStructure(null);
    } finally {
      setStructureLoading(false);
    }
  };

  // ── Actions ──
  const handleCopy = () => {
    navigator.clipboard.writeText(currentCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([currentCode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleStartEdit = () => {
    setEditableCode(code);
    setPreEditCode(code);
    setIsEditing(true);
    setIsModified(false);
    setSavedDiffMap(new Map());
    setDiffStats(null);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const handleSave = () => {
    setIsEditing(false);
    setIsModified(false);
    onCodeChange(editableCode);

    // Compute & show diff
    if (preEditCode && preEditCode !== editableCode) {
      const map = computeDiff(preEditCode, editableCode);
      const stats = { added: 0, changed: 0, removed: 0 };
      map.forEach((v) => stats[v]++);
      setSavedDiffMap(map);
      setDiffStats(stats);
      if (diffTimerRef.current) clearTimeout(diffTimerRef.current);
      diffTimerRef.current = setTimeout(() => {
        setSavedDiffMap(new Map());
        setDiffStats(null);
      }, 10000);
      const parts: string[] = [];
        if (stats.changed > 0) parts.push(`~${stats.changed} modifiée${stats.changed > 1 ? 's' : ''}`);
        if (stats.added > 0) parts.push(`+${stats.added} ajoutée${stats.added > 1 ? 's' : ''}`);
        if (stats.removed > 0) parts.push(`-${stats.removed} supprimée${stats.removed > 1 ? 's' : ''}`);
        toast.success(`✅ Sauvegardé — ${parts.join(', ')}`);
      
    } else {
      toast.success('Code saved');
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditableCode(code);
    setIsModified(false);
    setPreEditCode(null);
  };

  const handleCodeInput = (value: string) => {
    setEditableCode(value);
    setIsModified(value !== code);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const ta = textareaRef.current;
      if (!ta) return;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const val = editableCode.substring(0, start) + '    ' + editableCode.substring(end);
      setEditableCode(val);
      setIsModified(val !== code);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 4;
      });
    }
    if (e.key === 's' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSave();
    }
  };

  // ── AI Edit ──
  const handleAiEdit = async () => {
    if (!aiInstruction.trim()) return;

    const lines = currentCode.split('\n').filter(l => l.trim()).length;
    const cost = Math.max(5, Math.ceil(lines * 0.05));
    if (pctBalance < cost) {
      toast.error(`Insufficient PCT balance. You need ${cost} PCT to use AI Edit.`);
      setShowBuyModal(true);
      return;
    }

    setAiLoading(true);
    setPreviousCode(currentCode);

    try {
      const result = await aiEdit(currentCode, aiInstruction);
      setLastEditResult(result);
      if (result.pctNewBalance !== undefined) {
         setPctBalance(result.pctNewBalance);
      }

      if (result.editedCode && result.editedCode.trim()) {
        setEditableCode(result.editedCode);
        onCodeChange(result.editedCode);
        setShowDiff(true);

        if (result.compilationCheck?.success) {
          toast.success(`✅ ${result.explanation}`);
        } else {
          toast.warning(`⚠️ Code edited but has compilation issues`);
        }

        setCompileResult(result.compilationCheck ? {
          success: result.compilationCheck.success,
          errors: result.compilationCheck.errors.map(e => ({ message: e, severity: 'error' })),
          warnings: [],
        } : null);
      } else {
        toast.error('AI returned empty code');
      }
    } catch (error: any) {
      if (error.message && error.message.toLowerCase().includes('balance')) {
        setShowBuyModal(true);
      }
      toast.error(`AI edit failed: ${error.message}`);
    } finally {
      setAiLoading(false);
      setAiInstruction('');
    }
  };

  const handleUndoEdit = () => {
    if (previousCode) {
      setEditableCode(previousCode);
      onCodeChange(previousCode);
      setShowDiff(false);
      setLastEditResult(null);
      setPreviousCode(null);
      toast.info('Edit undone');
    }
  };

  // ── Compile Check ──
  const handleCompileCheck = async () => {
    setCompileLoading(true);
    try {
      const result = await compileCheck(currentCode);
      setCompileResult(result);
      if (result.success) {
        toast.success('✅ Compilation successful!');
      } else {
        toast.error(`❌ ${result.errors.length} error(s) found`);
      }
    } catch (error: any) {
      toast.error(`Compile check failed: ${error.message}`);
    } finally {
      setCompileLoading(false);
    }
  };

  // ── Structure navigation ──
  const scrollToLine = (line: number, endLine?: number) => {
    setHighlightedLine(line);
    setHighlightRange(endLine ? { start: line, end: endLine } : null);
    setTimeout(() => {
      setHighlightedLine(null);
      setHighlightRange(null);
    }, 3000);

    // Scroll code area
    if (codeAreaRef.current) {
      const lineHeight = 20;
      codeAreaRef.current.scrollTop = Math.max(0, (line - 3) * lineHeight);
    }
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(section)) next.delete(section);
      else next.add(section);
      return next;
    });
  };

  const getStructureNodes = useCallback((): Record<string, StructureNode[]> => {
    if (!structure) return {};

    const nodes: Record<string, StructureNode[]> = {};

    if (structure.functions.length > 0) {
      nodes.functions = structure.functions.map((f, i) => ({
        id: `fn-${f.name}-${i}`,
        type: (f.isConstructor ? 'constructor' : 'function') as StructureNodeType,
        name: f.name,
        detail: `${f.visibility}${f.mutability ? ' ' + f.mutability : ''} (${f.params.length} params)`,
        line: f.line,
        endLine: f.endLine,
      }));
    }

    if (structure.stateVariables.length > 0) {
      nodes.variables = structure.stateVariables.map((v, i) => ({
        id: `var-${v.name}-${i}`,
        type: 'variable' as StructureNodeType,
        name: v.name,
        detail: `${v.type} ${v.visibility}${v.mutability ? ' ' + v.mutability : ''}`,
        line: v.line,
      }));
    }

    if (structure.events.length > 0) {
      nodes.events = structure.events.map((e, i) => ({
        id: `ev-${e.name}-${i}`,
        type: 'event' as StructureNodeType,
        name: e.name,
        detail: `${e.params.length} params`,
        line: e.line,
      }));
    }

    if (structure.modifiers.length > 0) {
      nodes.modifiers = structure.modifiers.map(m => ({
        id: `mod-${m.name}`,
        type: 'modifier' as StructureNodeType,
        name: m.name,
        detail: `${m.params.length} params`,
        line: m.line,
      }));
    }

    if (structure.structs.length > 0) {
      nodes.structs = structure.structs.map(s => ({
        id: `struct-${s.name}`,
        type: 'struct' as StructureNodeType,
        name: s.name,
        detail: `${s.fields.length} fields`,
        line: s.line,
      }));
    }

    if (structure.enums.length > 0) {
      nodes.enums = structure.enums.map(e => ({
        id: `enum-${e.name}`,
        type: 'enum' as StructureNodeType,
        name: e.name,
        detail: `${e.values.length} values`,
        line: e.line,
      }));
    }

    if ((structure.errors || []).length > 0) {
      nodes.errors = structure.errors.map(e => ({
        id: `err-${e.name}`,
        type: 'error' as StructureNodeType,
        name: e.name,
        detail: `${e.params.length} params`,
        line: e.line,
      }));
    }

    return nodes;
  }, [structure]);

  const nodeIcon = (type: StructureNodeType) => {
    switch (type) {
      case 'function':
      case 'constructor': return <Braces size={13} />;
      case 'variable': return <Variable size={13} />;
      case 'event': return <Zap size={13} />;
      case 'modifier': return <Shield size={13} />;
      case 'struct': return <Box size={13} />;
      case 'enum': return <Layers size={13} />;
      case 'error': return <AlertTriangle size={13} />;
    }
  };

  const sectionIcon = (key: string) => {
    switch (key) {
      case 'functions': return <Braces size={14} />;
      case 'variables': return <Variable size={14} />;
      case 'events': return <Zap size={14} />;
      case 'modifiers': return <Shield size={14} />;
      case 'structs': return <Box size={14} />;
      case 'enums': return <Layers size={14} />;
      case 'errors': return <AlertTriangle size={14} />;
      default: return <Hash size={14} />;
    }
  };

  // ── Syntax Highlighting ──
  const highlightLine = (line: string) => {
    if (line.trim().startsWith('//') || line.trim().startsWith('///') ||
      line.trim().startsWith('*') || line.trim().startsWith('/**')) {
      return <span className={styles.comment}>{line}</span>;
    }

    let highlighted = line;
    highlighted = highlighted.replace(/("(?:[^"\\]|\\.)*")/g, '<str>$1</str>');
    highlighted = highlighted.replace(/\b(\d+(?:_\d+)*)\b/g, '<num>$1</num>');
    highlighted = highlighted.replace(
      /\b(pragma|solidity|import|contract|is|function|external|public|internal|private|view|pure|payable|override|virtual|returns?|require|revert|assert|uint256|uint128|uint8|int256|address|bool|string|bytes|bytes32|mapping|event|emit|modifier|constructor|if|else|for|while|do|break|continue|struct|enum|abstract|interface|library|using|memory|storage|calldata|constant|immutable|indexed|error|unchecked|assembly|try|catch|delete|new)\b/g,
      '<kw>$1</kw>'
    );
    highlighted = highlighted.replace(
      /\b(msg\.sender|msg\.value|block\.timestamp|block\.number|true|false|this|super)\b/g,
      '<tp>$1</tp>'
    );
    highlighted = highlighted.replace(/(@\w+)/g, '<dec>$1</dec>');

    return (
      <span
        dangerouslySetInnerHTML={{
          __html: highlighted
            .replace(/<kw>/g, `<span class="${styles.keyword}">`)
            .replace(/<\/kw>/g, '</span>')
            .replace(/<str>/g, `<span class="${styles.string}">`)
            .replace(/<\/str>/g, '</span>')
            .replace(/<tp>/g, `<span class="${styles.type}">`)
            .replace(/<\/tp>/g, '</span>')
            .replace(/<num>/g, `<span class="${styles.number}">`)
            .replace(/<\/num>/g, '</span>')
            .replace(/<dec>/g, `<span class="${styles.decorator}">`)
            .replace(/<\/dec>/g, '</span>'),
        }}
      />
    );
  };

  const isLineHighlighted = (lineNum: number) => {
    if (highlightedLine === lineNum) return true;
    if (highlightRange && lineNum >= highlightRange.start && lineNum <= highlightRange.end) return true;
    return false;
  };

  const getLineDiff = (lineIdx: number): 'added' | 'changed' | 'removed' | null => {
    return savedDiffMap.get(lineIdx) ?? null;
  };

  const getEditGutterMarker = (lineIdx: number): string => {
    const state = liveEditDiff.get(lineIdx);
    if (state === 'added') return '+';
    if (state === 'changed') return '~';
    if (state === 'removed') return '-';
    return '';
  };

  const isLineError = (lineNum: number) => {
    return compileResult?.errors.some(e => e.line === lineNum) || false;
  };

  const structureNodes = getStructureNodes();

  return (
    <div className={styles.editor}>
      <BuyCoinsModal isOpen={showBuyModal} onClose={() => setShowBuyModal(false)} />
      {/* ── AI Edit Bar ── */}
      <AnimatePresence>
        {showAiBar && (
          <motion.div
            className={styles.aiBar}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className={styles.aiBarInner}>
              <Wand2 size={16} className={styles.aiBarIcon} />
              <input
                className={styles.aiInput}
                value={aiInstruction}
                onChange={(e) => setAiInstruction(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleAiEdit();
                  }
                  if (e.key === 'Escape') setShowAiBar(false);
                }}
                placeholder="Describe your edit... e.g., 'Add a pause function with onlyOwner modifier'"
                disabled={aiLoading}
                autoFocus
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', color: 'var(--text-tertiary)', paddingRight: 8 }}>
                <Coins size={12} /> {Math.max(5, Math.ceil((currentCode.split('\n').filter(l => l.trim()).length) * 0.05))} PCT
              </div>
              <motion.button
                className={styles.aiSendBtn}
                onClick={handleAiEdit}
                disabled={aiLoading || !aiInstruction.trim()}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                {aiLoading ? <Loader2 size={14} className={styles.spinner} /> : <Send size={14} />}
              </motion.button>
              <button className={styles.aiCloseBtn} onClick={() => setShowAiBar(false)}>
                <X size={14} />
              </button>
            </div>
            {lastEditResult && (
              <div className={styles.aiResult}>
                <span className={styles.aiResultText}>{lastEditResult.explanation}</span>
                {lastEditResult.changes.length > 0 && (
                  <span className={styles.aiResultChanges}>
                    {lastEditResult.changes.length} change(s)
                  </span>
                )}
                {previousCode && (
                  <motion.button
                    className={styles.undoBtn}
                    onClick={handleUndoEdit}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <RotateCcw size={12} />
                    Undo
                  </motion.button>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Header ── */}
      <div className={styles.tabBar}>
        <div className={styles.tabs}>
          <div className={styles.fileTab}>
            <FileCode2 size={14} />
            <span>{fileName}</span>
            {isModified && <span className={styles.modifiedDot} />}
          </div>
        </div>
        <div className={styles.actions}>
          {/* AI Edit Toggle */}
          <motion.button
            className={`${styles.actionBtn} ${styles.aiEditBtn} ${showAiBar ? styles.activeBtn : ''}`}
            onClick={() => setShowAiBar(!showAiBar)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            title="AI Edit (⌘I)"
          >
            <Wand2 size={14} />
            <span>AI Edit</span>
          </motion.button>

          {/* Compile Check */}
          <motion.button
            className={`${styles.actionBtn} ${styles.compileBtn}`}
            onClick={handleCompileCheck}
            disabled={compileLoading}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            title="Compile Check"
          >
            {compileLoading ? (
              <Loader2 size={14} className={styles.spinner} />
            ) : (
              <Code2 size={14} />
            )}
            <span>Compile</span>
          </motion.button>

          {/* Edit / Save / Cancel */}
          {isEditing ? (
            <>
              <motion.button
                className={`${styles.actionBtn} ${styles.saveBtn}`}
                onClick={handleSave}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                title="Save (⌘S)"
              >
                <Save size={14} />
                <span>Save</span>
              </motion.button>
              <motion.button
                className={`${styles.actionBtn} ${styles.cancelBtn}`}
                onClick={handleCancel}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <X size={14} />
              </motion.button>
            </>
          ) : (
            <motion.button
              className={`${styles.actionBtn} ${styles.editBtn}`}
              onClick={handleStartEdit}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              title="Manual Edit"
            >
              <Edit3 size={14} />
              <span>Edit</span>
            </motion.button>
          )}

          <motion.button
            className={styles.actionBtn}
            onClick={handleCopy}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </motion.button>
          <motion.button
            className={styles.actionBtn}
            onClick={handleDownload}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            title="Download .sol"
          >
            <Download size={14} />
          </motion.button>
        </div>
      </div>

      {/* ── Main Body ── */}
      <div className={styles.body}>
        {/* Structure Panel */}
        <AnimatePresence>
          {structureOpen && (
            <motion.div
              className={styles.structurePanel}
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 220, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className={styles.structureHeader}>
                <span>STRUCTURE</span>
                {structureLoading && <Loader2 size={12} className={styles.spinner} />}
              </div>
              <div className={styles.structureTree}>
                {structure && (
                  <div className={styles.contractNode}>
                    <FileCode2 size={14} className={styles.contractIcon} />
                    <span className={styles.contractNodeName}>{structure.contractName}</span>
                    {structure.inheritance.length > 0 && (
                      <span className={styles.inheritanceTag}>
                        is {structure.inheritance.join(', ')}
                      </span>
                    )}
                  </div>
                )}
                {Object.entries(structureNodes).map(([key, nodes]) => (
                  <div key={key} className={styles.sectionGroup}>
                    <button
                      className={styles.sectionHeader}
                      onClick={() => toggleSection(key)}
                    >
                      {expandedSections.has(key) ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                      {sectionIcon(key)}
                      <span className={styles.sectionLabel}>
                        {key.charAt(0).toUpperCase() + key.slice(1)}
                      </span>
                      <span className={styles.sectionCount}>{nodes.length}</span>
                    </button>
                    <AnimatePresence>
                      {expandedSections.has(key) && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.15 }}
                          className={styles.sectionNodes}
                        >
                          {nodes.map(node => (
                            <button
                              key={node.id}
                              className={`${styles.nodeItem} ${highlightedLine === node.line ? styles.nodeActive : ''}`}
                              onClick={() => scrollToLine(node.line, node.endLine)}
                            >
                              <span className={styles.nodeIcon}>{nodeIcon(node.type)}</span>
                              <span className={styles.nodeName}>{node.name}</span>
                              {node.detail && (
                                <span className={styles.nodeDetail}>{node.detail}</span>
                              )}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
                {!structure && !structureLoading && (
                  <div className={styles.structureEmpty}>No structure parsed</div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Structure Toggle */}
        <button
          className={styles.structureToggle}
          onClick={() => setStructureOpen(!structureOpen)}
          title={structureOpen ? 'Hide structure' : 'Show structure'}
        >
          {structureOpen ? <ChevronRight size={14} /> : <Layers size={14} />}
        </button>

        {/* Code Area */}
        <div className={styles.codeArea} ref={codeAreaRef}>
          {!isEditing && (
            <div className={styles.lineNumbers}>
              {lines.map((_, i) => {
                const lineNum = i + 1;
                return (
                  <span
                    key={i}
                    className={`${styles.lineNum} ${isLineHighlighted(lineNum) ? styles.lineNumHighlight : ''} ${isLineError(lineNum) ? styles.lineNumError : ''}`}
                  >
                    {lineNum}
                  </span>
                );
              })}
            </div>
          )}
          {isEditing ? (
            <div className={styles.editWrapper}>
              {/* Live diff gutter */}
              <div className={styles.editGutter} ref={editGutterRef}>
                {editableCode.split('\n').map((_, i) => {
                  const marker = getEditGutterMarker(i);
                  return (
                    <span
                      key={i}
                      className={`${styles.editGutterLine} ${
                        marker === '+' ? styles.editGutterAdded :
                        marker === '~' ? styles.editGutterChanged :
                        marker === '-' ? styles.editGutterRemoved : ''
                      }`}
                    >
                      {marker || String(i + 1)}
                    </span>
                  );
                })}
              </div>
              <textarea
                ref={textareaRef}
                className={styles.editTextarea}
                value={editableCode}
                onChange={(e) => handleCodeInput(e.target.value)}
                onKeyDown={handleKeyDown}
                spellCheck={false}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                onScroll={(e) => {
                  if (editGutterRef.current)
                    editGutterRef.current.scrollTop = (e.target as HTMLTextAreaElement).scrollTop;
                }}
              />
            </div>
          ) : (
            <pre className={styles.code}>
              {lines.map((line, i) => {
                const lineNum = i + 1;
                const highlighted = isLineHighlighted(lineNum);
                const hasError = isLineError(lineNum);
                return (
                  <div
                    key={i}
                    className={[
                      styles.codeLine,
                      highlighted ? styles.codeLineHighlight : '',
                      hasError ? styles.codeLineError : '',
                      getLineDiff(i) === 'added' ? styles.codeLineAdded : '',
                      getLineDiff(i) === 'changed' ? styles.codeLineChanged : '',
                      getLineDiff(i) === 'removed' ? styles.codeLineRemoved : '',
                    ].filter(Boolean).join(' ')}
                  >
                    {highlightLine(line)}
                    {hasError && (
                      <span className={styles.errorMarker}>
                        <AlertTriangle size={12} />
                      </span>
                    )}
                  </div>
                );
              })}
            </pre>
          )}
        </div>
      </div>

      {/* ── Diff Banner ── */}
      {diffStats && (diffStats.added > 0 || diffStats.changed > 0 || diffStats.removed > 0) && (
        <motion.div
          className={styles.diffBanner}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <span className={styles.diffBannerIcon}>⬡</span>
          <span className={styles.diffBannerText}>Modifications enregistrées :</span>
          {diffStats.added > 0 && (
            <span className={styles.diffBadgeAdded}>+{diffStats.added} ligne{diffStats.added > 1 ? 's' : ''}</span>
          )}
          {diffStats.changed > 0 && (
            <span className={styles.diffBadgeChanged}>~{diffStats.changed} modifiée{diffStats.changed > 1 ? 's' : ''}</span>
          )}
          {diffStats.removed > 0 && (
            <span className={styles.diffBadgeRemoved}>-{diffStats.removed} supprimée{diffStats.removed > 1 ? 's' : ''}</span>
          )}
          <button
            className={styles.diffBannerClose}
            onClick={() => { setSavedDiffMap(new Map()); setDiffStats(null); }}
          >
            <X size={11} />
          </button>
        </motion.div>
      )}

      {/* ── Compilation Status ── */}
      {compileResult && (
        <motion.div
          className={`${styles.compileStatus} ${compileResult.success ? styles.compileSuccess : styles.compileFail}`}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          transition={{ duration: 0.2 }}
        >
          <div className={styles.compileHeader}>
            {compileResult.success ? (
              <><CheckCircle2 size={14} /> Compilation Successful</>
            ) : (
              <><AlertTriangle size={14} /> {compileResult.errors.length} Error(s)</>
            )}
            <button className={styles.compileClose} onClick={() => setCompileResult(null)}>
              <X size={12} />
            </button>
          </div>
          {compileResult.errors.length > 0 && (
            <div className={styles.compileErrors}>
              {compileResult.errors.map((err, i) => (
                <div key={i} className={styles.compileError}>
                  {err.line && (
                    <button
                      className={styles.errorLineLink}
                      onClick={() => scrollToLine(err.line!)}
                    >
                      Ln {err.line}
                    </button>
                  )}
                  <span>{err.message}</span>
                </div>
              ))}
            </div>
          )}
          {compileResult.warnings.length > 0 && (
            <div className={styles.compileWarnings}>
              {compileResult.warnings.map((w, i) => (
                <div key={i} className={styles.compileWarning}>{w}</div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* ── Status Bar ── */}
      <div className={styles.statusBar}>
        <span className={styles.statusItem}>Solidity {structure?.pragmaVersion || '0.8.20'}</span>
        <span className={styles.statusItem}>UTF-8</span>
        <span className={styles.statusItem}>
          <span className={isEditing ? styles.statusDotEditing : compileResult?.success ? styles.statusDotSuccess : styles.statusDot} />
          {isEditing ? 'Editing' : compileResult?.success ? 'Compiled' : 'AI Generated'}
        </span>
        {isModified && <span className={styles.statusModified}>● Modified</span>}
        {structure && (
          <span className={styles.statusItem}>
            {structure.functions.length}fn · {structure.stateVariables.length}var · {structure.events.length}ev
          </span>
        )}
        <span className={styles.statusRight}>Ln {lines.length} · {currentCode.length} chars</span>
      </div>
    </div>
  );
}
