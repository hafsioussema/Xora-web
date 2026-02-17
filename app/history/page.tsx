'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Search, Loader2, FileCode2, Clock, CheckCircle2,
  Rocket, Archive, Trash2, Copy, X, Filter, ChevronLeft, ChevronRight,
  Zap, Code2, Calendar, Hash,
} from 'lucide-react';
import { apiService } from '@/services/api';
import AnimatedBackground from '../components/AnimatedBackground';
import styles from './history.module.css';

interface Contract {
  _id: string;
  contractName: string;
  userPrompt: string;
  solidityCode: string;
  success: boolean;
  status: 'draft' | 'validated' | 'deployed' | 'archived';
  totalIterations?: number;
  createdAt: string;
  updatedAt: string;
  deploymentNetwork?: string;
  deploymentAddress?: string;
  tags?: string[];
}

interface Stats {
  total: number;
  successful: number;
  deployed: number;
  byNetwork: Record<string, number>;
}

const PAGE_SIZE = 10;

export default function HistoryPage() {
  const router = useRouter();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [copied, setCopied] = useState(false);

  const loadContracts = useCallback(async () => {
    setLoading(true);
    try {
      if (searchQuery) {
        const results = await apiService.searchContracts(searchQuery, statusFilter || undefined);
        setContracts(results);
        setTotal(results.length);
      } else {
        const data = await apiService.getContracts(PAGE_SIZE, page * PAGE_SIZE);
        // Filter by status client-side if filter active
        const filtered = statusFilter
          ? data.contracts.filter((c: Contract) => c.status === statusFilter)
          : data.contracts;
        setContracts(filtered);
        setTotal(data.total);
      }
    } catch (err) {
      console.error('Failed to load contracts:', err);
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, statusFilter]);

  const loadStats = useCallback(async () => {
    try {
      const data = await apiService.getContractStats();
      setStats(data);
    } catch (err) {
      console.error('Failed to load stats:', err);
    }
  }, []);

  useEffect(() => {
    loadContracts();
    loadStats();
  }, [loadContracts, loadStats]);

  const handleDelete = async (contractId: string) => {
    if (!confirm('Delete this contract?')) return;
    try {
      await apiService.deleteContract(contractId);
      setContracts((prev) => prev.filter((c) => c._id !== contractId));
      setTotal((prev) => prev - 1);
      if (selectedContract?._id === contractId) setSelectedContract(null);
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'validated': return styles.statusValidated;
      case 'deployed': return styles.statusDeployed;
      case 'archived': return styles.statusArchived;
      default: return styles.statusDraft;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'validated': return <CheckCircle2 size={12} />;
      case 'deployed': return <Rocket size={12} />;
      case 'archived': return <Archive size={12} />;
      default: return <FileCode2 size={12} />;
    }
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className={styles.historyPage}>
      <AnimatedBackground />

      <div className={styles.container}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.titleSection}>
            <Clock className={styles.titleIcon} size={28} />
            <h1 className={styles.title}>
              Contract <span className={styles.titleAccent}>History</span>
            </h1>
          </div>
          <button className={styles.backButton} onClick={() => router.push('/dashboard')}>
            <ArrowLeft size={16} /> Dashboard
          </button>
        </div>

        {/* Stats */}
        {stats && (
          <motion.div
            className={styles.statsBar}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className={styles.statCard}>
              <div className={styles.statValue} style={{ color: '#00f0ff' }}>{stats.total}</div>
              <div className={styles.statLabel}>Total Contracts</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statValue} style={{ color: '#00ff87' }}>{stats.successful}</div>
              <div className={styles.statLabel}>Successful</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statValue} style={{ color: '#8b5cf6' }}>{stats.deployed}</div>
              <div className={styles.statLabel}>Deployed</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statValue} style={{ color: '#ff9500' }}>
                {Object.keys(stats.byNetwork).length}
              </div>
              <div className={styles.statLabel}>Networks</div>
            </div>
          </motion.div>
        )}

        {/* Controls */}
        <div className={styles.controls}>
          <div className={styles.searchWrapper}>
            <Search className={styles.searchIcon} size={16} />
            <input
              className={styles.searchInput}
              type="text"
              placeholder="Search contracts..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(0); }}
            />
          </div>
          {['validated', 'deployed', 'draft', 'archived'].map((s) => (
            <button
              key={s}
              className={`${styles.filterButton} ${statusFilter === s ? styles.filterButtonActive : ''}`}
              onClick={() => { setStatusFilter(statusFilter === s ? null : s); setPage(0); }}
            >
              {getStatusIcon(s)} {s}
            </button>
          ))}
        </div>

        {/* Contract List */}
        {loading ? (
          <div className={styles.loadingState}>
            <Loader2 className={styles.loadingSpinner} />
            <p className={styles.loadingText}>Loading contracts...</p>
          </div>
        ) : contracts.length === 0 ? (
          <motion.div
            className={styles.emptyState}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <FileCode2 className={styles.emptyIcon} size={48} />
            <h3 className={styles.emptyTitle}>No contracts yet</h3>
            <p className={styles.emptyDesc}>
              Generate your first smart contract to see it here.
            </p>
            <button
              className={styles.emptyButton}
              onClick={() => router.push('/smart-contract')}
            >
              <Zap size={16} style={{ marginRight: 8 }} />
              Generate Contract
            </button>
          </motion.div>
        ) : (
          <>
            <div className={styles.contractList}>
              <AnimatePresence>
                {contracts.map((contract, i) => (
                  <motion.div
                    key={contract._id}
                    className={styles.contractCard}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => setSelectedContract(contract)}
                  >
                    <div className={styles.contractHeader}>
                      <span className={styles.contractName}>
                        {contract.contractName || 'Unnamed Contract'}
                      </span>
                      <div className={styles.contractActions}>
                        <span className={`${styles.contractStatus} ${getStatusStyle(contract.status)}`}>
                          {getStatusIcon(contract.status)} {contract.status}
                        </span>
                        <button
                          className={`${styles.actionButton} ${styles.deleteButton}`}
                          onClick={(e) => { e.stopPropagation(); handleDelete(contract._id); }}
                          title="Delete"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                    <p className={styles.contractPrompt}>{contract.userPrompt}</p>
                    <div className={styles.contractMeta}>
                      <span className={styles.metaItem}>
                        <Calendar size={12} /> {formatDate(contract.createdAt)}
                      </span>
                      {contract.totalIterations && (
                        <span className={styles.metaItem}>
                          <Hash size={12} /> {contract.totalIterations} iteration(s)
                        </span>
                      )}
                      {contract.success && (
                        <span className={styles.metaItem} style={{ color: '#00ff87' }}>
                          <CheckCircle2 size={12} /> Compiled
                        </span>
                      )}
                      {contract.deploymentNetwork && (
                        <span className={styles.metaItem} style={{ color: '#8b5cf6' }}>
                          <Rocket size={12} /> {contract.deploymentNetwork}
                        </span>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className={styles.pagination}>
                <button
                  className={styles.pageButton}
                  disabled={page === 0}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft size={16} /> Prev
                </button>
                <span className={styles.pageInfo}>
                  Page {page + 1} of {totalPages}
                </span>
                <button
                  className={styles.pageButton}
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedContract && (
          <motion.div
            className={styles.modalOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedContract(null)}
          >
            <motion.div
              className={styles.modalContent}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.modalHeader}>
                <h2 className={styles.modalTitle}>
                  {selectedContract.contractName || 'Unnamed Contract'}
                </h2>
                <button
                  className={styles.modalClose}
                  onClick={() => setSelectedContract(null)}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Prompt */}
              <div className={styles.modalSection}>
                <div className={styles.modalSectionTitle}>Original Prompt</div>
                <div className={styles.modalPrompt}>{selectedContract.userPrompt}</div>
              </div>

              {/* Code */}
              {selectedContract.solidityCode && (
                <div className={styles.modalSection}>
                  <div className={styles.modalSectionTitle}>Solidity Code</div>
                  <div className={styles.codeBlock}>
                    <div className={styles.codeHeader}>
                      <span className={styles.codeLabel}>
                        <Code2 size={12} /> Solidity
                      </span>
                      <button
                        className={styles.copyButton}
                        onClick={() => handleCopy(selectedContract.solidityCode)}
                      >
                        <Copy size={12} /> {copied ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                    <pre className={styles.codeContent}>
                      {selectedContract.solidityCode}
                    </pre>
                  </div>
                </div>
              )}

              {/* Meta */}
              <div className={styles.modalSection}>
                <div className={styles.modalSectionTitle}>Details</div>
                <div className={styles.modalMeta}>
                  <div className={styles.modalMetaItem}>
                    <span className={styles.modalMetaLabel}>Status</span>
                    <span className={styles.modalMetaValue}>{selectedContract.status}</span>
                  </div>
                  <div className={styles.modalMetaItem}>
                    <span className={styles.modalMetaLabel}>Created</span>
                    <span className={styles.modalMetaValue}>{formatDate(selectedContract.createdAt)}</span>
                  </div>
                  {selectedContract.totalIterations && (
                    <div className={styles.modalMetaItem}>
                      <span className={styles.modalMetaLabel}>Iterations</span>
                      <span className={styles.modalMetaValue}>{selectedContract.totalIterations}</span>
                    </div>
                  )}
                  {selectedContract.deploymentNetwork && (
                    <div className={styles.modalMetaItem}>
                      <span className={styles.modalMetaLabel}>Network</span>
                      <span className={styles.modalMetaValue}>{selectedContract.deploymentNetwork}</span>
                    </div>
                  )}
                  {selectedContract.deploymentAddress && (
                    <div className={styles.modalMetaItem}>
                      <span className={styles.modalMetaLabel}>Address</span>
                      <span className={styles.modalMetaValue} style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                        {selectedContract.deploymentAddress}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
