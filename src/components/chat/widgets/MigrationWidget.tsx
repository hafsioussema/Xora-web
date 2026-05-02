'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRightLeft, Copy, Check, ExternalLink } from 'lucide-react';
import styles from './MigrationWidget.module.css';
import {
  PENDING_MIGRATION_FROM_CHAT_KEY,
  PENDING_MIG_SOURCE_BACKUP_KEY,
} from '@/lib/omni-chain-migration-handoff';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';

interface Props {
  data: any;
}

export default function MigrationWidget({ data }: Props) {
  const [copied, setCopied] = useState(false);
  const router = useRouter();

  if (!data?.migratedCode) {
    return <div className={styles.container}>No migration output available.</div>;
  }

  const source = data.resolvedSourceChain || data.sourceAnalysis?.detectedChain || 'auto';
  const target = data.targetChainId || data.targetChain?.ecosystem || '?';
  const confidence = data.stats?.confidenceScore ?? '—';
  const displayTarget = data.targetChain?.displayName || target;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(data.migratedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenMigrationHub = () => {
    try {
      const src =
        typeof data?.originalSourceCode === 'string'
          ? data.originalSourceCode
          : typeof (data as { sourceCode?: string })?.sourceCode === 'string'
            ? (data as { sourceCode: string }).sourceCode
            : '';
      if (src.trim()) {
        sessionStorage.setItem(PENDING_MIG_SOURCE_BACKUP_KEY, src);
      }
      sessionStorage.setItem(PENDING_MIGRATION_FROM_CHAT_KEY, JSON.stringify(data));
    } catch {
      /* quota */
    }
    router.push('/migrate');
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <ArrowRightLeft size={18} className={styles.headerIcon} />
        <div>
          <h4 className={styles.title}>Cross-Chain Migration</h4>
          <div className={styles.route}>
            <span className={styles.chain}>{source}</span>
            <span className={styles.arrow}>→</span>
            <span className={styles.chain}>{displayTarget}</span>
            <span className={styles.confidence}>{confidence}% confidence</span>
          </div>
        </div>
      </div>

      {(data.pcttCost !== undefined || data.pcttNewBalance !== undefined) && (
        <div className={styles.costRow}>
          {data.pcttCost !== undefined && <span>−{data.pcttCost} {TOKEN_SYMBOL}</span>}
          {data.pcttNewBalance !== undefined && (
            <span className={styles.balance}>Balance: {data.pcttNewBalance} {TOKEN_SYMBOL}</span>
          )}
        </div>
      )}

      <div className={styles.codeWrap}>
        <pre className={styles.code}>{data.migratedCode}</pre>
      </div>

      <div className={styles.actions}>
        <button type="button" className={styles.btn} onClick={handleCopy}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? 'Copied' : 'Copy migrated code'}
        </button>
        <button type="button" className={styles.linkBtn} onClick={handleOpenMigrationHub}>
          <ExternalLink size={16} />
          Full migration hub
        </button>
      </div>
    </div>
  );
}
