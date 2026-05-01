'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Coins, Wallet, ArrowRight, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { useExchange } from '@/hooks/useExchange';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
import styles from './BuyCoinsModal.module.css';

const PCT_PER_HBAR = 100;

const QUICK_AMOUNTS = [1, 5, 10, 50, 100];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onPurchaseComplete?: () => void;
}

export default function BuyCoinsModal({ isOpen, onClose, onPurchaseComplete }: Props) {
  const { wallet, getAccountBalance } = useHederaWeb3();
  const { executeBuy, getRate } = useExchange();
  const [exchangeRate, setExchangeRate] = useState(PCT_PER_HBAR);
  const [amountHbar, setAmountHbar] = useState('');
  const [hbarBalance, setHbarBalance] = useState('0');
  const [pcttBalance, setPcttBalance] = useState('0');
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [result, setResult] = useState<{ success: boolean; pctAmount?: number; transactionHash?: string; error?: string } | null>(null);
  const [loadingBalance, setLoadingBalance] = useState(false);

  // Fetch exchange rate
  useEffect(() => {
    getRate().then((r) => {
      if (r) setExchangeRate(r.rate);
    });
  }, [getRate]);

  // Fetch balance when modal opens
  useEffect(() => {
    if (isOpen && wallet.isConnected) {
      setLoadingBalance(true);
      getAccountBalance()
        .then((bal) => {
          setHbarBalance(bal.hbarBalance);
          setPcttBalance(bal.pcttBalance);
        })
        .finally(() => setLoadingBalance(false));
    }
    if (isOpen) {
      setResult(null);
      setAmountHbar('');
    }
  }, [isOpen, wallet.isConnected, getAccountBalance]);

  const pctAmount = Number(amountHbar || 0) * exchangeRate;
  const numericBalance = Number(hbarBalance);
  const numericAmount = Number(amountHbar);
  const isValidAmount = numericAmount > 0;
  const exceedsBalance = numericAmount > numericBalance && numericBalance > 0;

  const handlePurchase = async () => {
    const amount = Number(amountHbar);
    if (amount <= 0) return;

    setIsPurchasing(true);
    setResult(null);

    try {
      const res = await executeBuy(amount);
      if (res.success) {
        setResult({
          success: true,
          pctAmount: res.outputAmount,
          transactionHash: res.outboundTxId || undefined,
        });
        
        onPurchaseComplete?.();
        // Refresh balance
        await new Promise(resolve => setTimeout(resolve, 4000));
        const bal = await getAccountBalance();
        setHbarBalance(bal.hbarBalance);
        setPcttBalance(bal.pcttBalance);
      } else {
        setResult({ success: false, error: res.error });
      }
    } catch (err: any) {
      setResult({ success: false, error: err.message || 'Purchase failed' });
    } finally {
      setIsPurchasing(false);
    }
  };

  const handleClose = () => {
    if (!isPurchasing) {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className={styles.overlay}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
        >
          <motion.div
            className={styles.modal}
            initial={{ opacity: 0, scale: 0.92, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 30 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className={styles.header}>
              <div className={styles.headerLeft}>
                <Coins size={22} className={styles.headerIcon} />
                <h2>Buy {TOKEN_SYMBOL} Tokens</h2>
              </div>
              <button className={styles.closeBtn} onClick={handleClose} disabled={isPurchasing}>
                <X size={18} />
              </button>
            </div>

            {/* Wallet Info */}
            <div className={styles.walletInfo}>
              <div className={styles.balanceCard}>
                <span className={styles.balanceLabel}>HBAR Balance</span>
                <span className={styles.balanceValue}>
                  {loadingBalance ? <Loader2 size={14} className={styles.spin} /> : `${hbarBalance} ℏ`}
                </span>
              </div>
              <div className={styles.balanceCard}>
                <span className={styles.balanceLabel}>{TOKEN_SYMBOL} Balance</span>
                <span className={styles.balanceValuePct}>
                  {loadingBalance ? <Loader2 size={14} className={styles.spin} /> : `${pcttBalance} ${TOKEN_SYMBOL}`}
                </span>
              </div>
            </div>

            {/* Rate Info */}
            <div className={styles.rateInfo}>
              <span>Exchange Rate:</span>
              <span className={styles.rateValue}>1 HBAR = {exchangeRate} {TOKEN_SYMBOL}</span>
            </div>

            {/* Amount Input */}
            <div className={styles.inputSection}>
              <label className={styles.inputLabel}>Amount to spend (HBAR)</label>
              <div className={styles.inputWrapper}>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={amountHbar}
                  onChange={(e) => setAmountHbar(e.target.value)}
                  placeholder="0.00"
                  className={styles.amountInput}
                  disabled={isPurchasing}
                />
                <span className={styles.inputSuffix}>ℏ</span>
              </div>

              {/* Quick amount buttons */}
              <div className={styles.quickAmounts}>
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    className={`${styles.quickBtn} ${amountHbar === String(amt) ? styles.quickBtnActive : ''}`}
                    onClick={() => setAmountHbar(String(amt))}
                    disabled={isPurchasing}
                  >
                    {amt} ℏ
                  </button>
                ))}
              </div>
            </div>

            {/* Preview */}
            {Number(amountHbar) > 0 && (
              <motion.div
                className={styles.preview}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
              >
                <div className={styles.previewRow}>
                  <span>You pay</span>
                  <span className={styles.previewValue}>{amountHbar} HBAR</span>
                </div>
                <ArrowRight size={16} className={styles.previewArrow} />
                <div className={styles.previewRow}>
                  <span>You receive</span>
                  <span className={styles.previewValuePct}>{pctAmount.toLocaleString()} {TOKEN_SYMBOL}</span>
                </div>
              </motion.div>
            )}

            {/* Result */}
            {result && (
              <motion.div
                className={`${styles.resultBanner} ${result.success ? styles.resultSuccess : styles.resultError}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {result.success ? (
                  <>
                    <CheckCircle size={18} />
                    <div>
                      <strong>Purchase successful!</strong>
                      <p>{result.pctAmount?.toLocaleString()} {TOKEN_SYMBOL} tokens added to your account</p>
                    </div>
                  </>
                ) : (
                  <>
                    <AlertCircle size={18} />
                    <div>
                      <strong>Purchase failed</strong>
                      <p>{result.error}</p>
                    </div>
                  </>
                )}
              </motion.div>
            )}

            {/* Balance Warning */}
            {exceedsBalance && (
              <motion.div
                className={`${styles.resultBanner} ${styles.resultError}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <AlertCircle size={18} />
                <div>
                  <strong>Insufficient balance</strong>
                  <p>You have {hbarBalance} HBAR but trying to spend {amountHbar} HBAR</p>
                </div>
              </motion.div>
            )}

            {/* Buy Button */}
            <button
              className={styles.buyBtn}
              onClick={handlePurchase}
              disabled={!isValidAmount || exceedsBalance || isPurchasing || !wallet.isConnected}
            >
              {isPurchasing ? (
                <>
                  <Loader2 size={18} className={styles.spin} />
                  Approve in HashPack...
                </>
              ) : !wallet.isConnected ? (
                <>
                  <Wallet size={18} />
                  Connect wallet first
                </>
              ) : exceedsBalance ? (
                <>
                  <AlertCircle size={18} />
                  Insufficient HBAR balance
                </>
              ) : (
                <>
                  <Coins size={18} />
                  Buy {pctAmount > 0 ? `${pctAmount.toLocaleString()} ${TOKEN_SYMBOL}` : 'Tokens'}
                </>
              )}
            </button>

            <p className={styles.disclaimer}>
              Tokens are purchased on Hedera {wallet.network}. Transactions are irreversible.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
