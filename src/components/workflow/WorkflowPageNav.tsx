'use client';

import { useState } from 'react';
import { ArrowLeft, Coins } from 'lucide-react';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import { usePctBalance } from '@/hooks/usePctBalance';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
import XoraLogo from '@/app/components/XoraLogo';
import styles from './WorkflowPageNav.module.css';

interface WorkflowPageNavProps {
  onBack: () => void;
  backLabel?: string;
  currentLabel?: string;
  className?: string;
}

export default function WorkflowPageNav({
  onBack,
  backLabel = 'Back',
  currentLabel,
  className,
}: WorkflowPageNavProps) {
  const { pcttBalance, refreshPctBalance } = usePctBalance();
  const [buyCoinsOpen, setBuyCoinsOpen] = useState(false);

  const wrapperClassName = className ? `${styles.nav} ${className}` : styles.nav;

  return (
    <div className={wrapperClassName}>
      <div className={styles.left}>
        <div style={{ marginRight: '16px' }}>
          <XoraLogo size="sm" showText={true} href="/dashboard/workflows" />
        </div>
        <button className={styles.backBtn} onClick={onBack}>
          <ArrowLeft size={15} />
          {backLabel}
        </button>
        {currentLabel && (
          <div className={styles.crumbs}>
            <span>/</span>
            <span className={styles.crumbCurrent}>{currentLabel}</span>
          </div>
        )}
      </div>

      {pcttBalance !== null && (
        <button className={styles.pctPill} onClick={() => setBuyCoinsOpen(true)} title={`Buy ${TOKEN_SYMBOL}`}>
          <Coins size={13} />
          {Number.isFinite(Number(pcttBalance)) ? Number(pcttBalance).toLocaleString() : '0'} {TOKEN_SYMBOL}
        </button>
      )}

      <BuyCoinsModal
        isOpen={buyCoinsOpen}
        onClose={() => setBuyCoinsOpen(false)}
        onPurchaseComplete={async () => {
          await refreshPctBalance();
        }}
      />
    </div>
  );
}
