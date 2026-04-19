'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useExchange } from '@/hooks/useExchange';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
import { toast } from 'sonner';

export default function ExchangePanel() {
  const {
    isLoading,
    error,
    quote,
    lastResult,
    getRate,
    getQuote,
    getOnChainBalance,
    checkTokenAssociation,
    ensureTokenAssociated,
    executeBuy,
    executeSell,
    getHistory,
    clearError,
    clearQuote,
    clearResult,
  } = useExchange();

  const { wallet, connectWallet } = useHederaWeb3();

  const [direction, setDirection] = useState<'buy' | 'sell'>('buy');
  const [amount, setAmount] = useState('');
  const [rate, setRate] = useState<number>(100);
  const [tokenId, setTokenId] = useState('');
  const [onChainBalance, setOnChainBalance] = useState({ pcttBalance: 0, hbarBalance: 0, isAssociated: false });
  const [history, setHistory] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // Load rate on mount
  useEffect(() => {
    getRate().then((r) => {
      if (r) {
        setRate(r.rate);
        setTokenId(r.tokenId);
      }
    });
  }, [getRate]);

  // Load balance when wallet connects
  useEffect(() => {
    if (wallet.isConnected && wallet.accountId) {
      getOnChainBalance().then((b) => {
        if (b) setOnChainBalance(b);
      });
    }
  }, [wallet.isConnected, wallet.accountId, getOnChainBalance]);

  // Computed output amount
  const numericAmount = parseFloat(amount) || 0;
  const outputAmount = direction === 'buy' 
    ? Math.floor(numericAmount * rate)
    : parseFloat((numericAmount / rate).toFixed(8));

  const handleGetQuote = async () => {
    if (numericAmount <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    await getQuote(direction, numericAmount);
  };

  const handleExecute = async () => {
    clearError();
    clearResult();

    if (direction === 'buy') {
      const result = await executeBuy(numericAmount);
      if (result.success) {
        toast.success(`✅ Purchased ${result.outputAmount} ${TOKEN_SYMBOL}!`);
        setAmount('');
        // Refresh balance
        const b = await getOnChainBalance();
        if (b) setOnChainBalance(b);
      } else {
        toast.error(`❌ ${result.error}`);
      }
    } else {
      const result = await executeSell(numericAmount);
      if (result.success) {
        toast.success(`✅ Sold for ${result.outputAmount} HBAR!`);
        setAmount('');
        const b = await getOnChainBalance();
        if (b) setOnChainBalance(b);
      } else {
        toast.error(`❌ ${result.error}`);
      }
    }
  };

  const handleLoadHistory = async () => {
    const orders = await getHistory();
    setHistory(orders);
    setShowHistory(true);
  };

  const handleAssociate = async () => {
    const ok = await ensureTokenAssociated();
    if (ok) {
      toast.success('✅ Token associated!');
      const b = await getOnChainBalance();
      if (b) setOnChainBalance(b);
    } else {
      toast.error('Token association failed');
    }
  };

  // ─── Render ────────────────────────────────────────────

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>
        💱 {TOKEN_SYMBOL} Exchange
      </h2>
      <p style={styles.subtitle}>Swap HBAR ↔ {TOKEN_SYMBOL} on Hedera Testnet</p>

      {/* Wallet Status */}
      {!wallet.isConnected ? (
        <div style={styles.walletPrompt}>
          <p>Connect your HashPack wallet to exchange tokens</p>
          <button style={styles.connectBtn} onClick={() => connectWallet('testnet')}>
            Connect HashPack
          </button>
        </div>
      ) : (
        <>
          {/* Balances */}
          <div style={styles.balanceRow}>
            <div style={styles.balanceCard}>
              <span style={styles.balanceLabel}>HBAR Balance</span>
              <span style={styles.balanceValue}>{onChainBalance.hbarBalance.toFixed(4)} ℏ</span>
            </div>
            <div style={styles.balanceCard}>
              <span style={styles.balanceLabel}>{TOKEN_SYMBOL} Balance</span>
              <span style={styles.balanceValue}>{onChainBalance.pcttBalance} {TOKEN_SYMBOL}</span>
            </div>
          </div>

          {/* Token Association Warning */}
          {!onChainBalance.isAssociated && (
            <div style={styles.warning}>
              <p>⚠️ You need to associate the {TOKEN_SYMBOL} token before trading.</p>
              <button style={styles.associateBtn} onClick={handleAssociate}>
                Associate {TOKEN_SYMBOL} Token
              </button>
            </div>
          )}

          {/* Direction Toggle */}
          <div style={styles.toggleRow}>
            <button
              style={{
                ...styles.toggleBtn,
                ...(direction === 'buy' ? styles.toggleActive : {}),
              }}
              onClick={() => { setDirection('buy'); clearQuote(); }}
            >
              Buy {TOKEN_SYMBOL}
            </button>
            <button
              style={{
                ...styles.toggleBtn,
                ...(direction === 'sell' ? styles.toggleSellActive : {}),
              }}
              onClick={() => { setDirection('sell'); clearQuote(); }}
            >
              Sell {TOKEN_SYMBOL}
            </button>
          </div>

          {/* Exchange Form */}
          <div style={styles.formCard}>
            <div style={styles.inputGroup}>
              <label style={styles.label}>
                {direction === 'buy' ? 'You pay (HBAR)' : `You sell (${TOKEN_SYMBOL})`}
              </label>
              <input
                type="number"
                style={styles.input}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={direction === 'buy' ? '0.00 HBAR' : `0 ${TOKEN_SYMBOL}`}
                min="0"
                step={direction === 'buy' ? '0.1' : '1'}
              />
            </div>

            <div style={styles.rateDisplay}>
              <span style={styles.rateIcon}>⇅</span>
              <span style={styles.rateText}>
                1 HBAR = {rate} {TOKEN_SYMBOL}
              </span>
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.label}>
                {direction === 'buy' ? `You receive (${TOKEN_SYMBOL})` : 'You receive (HBAR)'}
              </label>
              <div style={styles.outputBox}>
                {numericAmount > 0 ? (
                  <span style={styles.outputValue}>
                    ≈ {outputAmount} {direction === 'buy' ? TOKEN_SYMBOL : 'HBAR'}
                  </span>
                ) : (
                  <span style={styles.outputPlaceholder}>—</span>
                )}
              </div>
            </div>

            {/* Quote details */}
            {quote && (
              <div style={styles.quoteDetails}>
                <div style={styles.quoteRow}>
                  <span>Rate</span>
                  <span>{quote.rate} {TOKEN_SYMBOL}/HBAR</span>
                </div>
                <div style={styles.quoteRow}>
                  <span>Fee</span>
                  <span>{quote.fee > 0 ? quote.fee.toFixed(4) : 'Free'}</span>
                </div>
                <div style={styles.quoteRow}>
                  <span>Output</span>
                  <span style={{ fontWeight: 700 }}>
                    {quote.outputAmount} {quote.outputCurrency}
                  </span>
                </div>
              </div>
            )}

            {/* Error */}
            {error && <div style={styles.errorBox}>{error}</div>}

            {/* Success */}
            {lastResult?.success && (
              <div style={styles.successBox}>
                ✅ {lastResult.direction === 'buy' ? 'Purchased' : 'Sold'}{' '}
                {lastResult.outputAmount} {lastResult.direction === 'buy' ? TOKEN_SYMBOL : 'HBAR'}
                {lastResult.outboundTxId && (
                  <a
                    href={`https://hashscan.io/testnet/transaction/${lastResult.outboundTxId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={styles.txLink}
                  >
                    View on HashScan ↗
                  </a>
                )}
              </div>
            )}

            {/* Action Button */}
            <button
              style={{
                ...styles.actionBtn,
                ...(direction === 'sell' ? styles.actionBtnSell : {}),
                ...(isLoading || numericAmount <= 0 ? styles.actionBtnDisabled : {}),
              }}
              onClick={handleExecute}
              disabled={isLoading || numericAmount <= 0 || !onChainBalance.isAssociated}
            >
              {isLoading
                ? '⏳ Processing...'
                : direction === 'buy'
                  ? `Buy ${TOKEN_SYMBOL}`
                  : `Sell ${TOKEN_SYMBOL}`}
            </button>
          </div>

          {/* History */}
          <button style={styles.historyBtn} onClick={handleLoadHistory}>
            📋 Transaction History
          </button>

          {showHistory && history.length > 0 && (
            <div style={styles.historyList}>
              {history.map((order, i) => (
                <div key={order.orderId || i} style={styles.historyItem}>
                  <span style={{
                    ...styles.historyBadge,
                    backgroundColor: order.direction === 'buy' ? '#10b981' : '#f59e0b',
                  }}>
                    {order.direction === 'buy' ? '↓ BUY' : '↑ SELL'}
                  </span>
                  <span>
                    {order.direction === 'buy'
                      ? `${order.amountHbar} HBAR → ${order.amountPctt} ${TOKEN_SYMBOL}`
                      : `${order.amountPctt} ${TOKEN_SYMBOL} → ${order.amountHbar} HBAR`}
                  </span>
                  <span style={{
                    ...styles.statusBadge,
                    color: order.status === 'completed' ? '#10b981' : order.status === 'failed' ? '#ef4444' : '#f59e0b',
                  }}>
                    {order.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          {showHistory && history.length === 0 && (
            <p style={{ color: '#9ca3af', textAlign: 'center', marginTop: 8 }}>No transactions yet</p>
          )}

          {/* Token info */}
          <div style={styles.tokenInfo}>
            <p>Token: {TOKEN_SYMBOL} ({tokenId})</p>
            <p>Network: Hedera Testnet</p>
            <a
              href={`https://hashscan.io/testnet/token/${tokenId}`}
              target="_blank"
              rel="noopener noreferrer"
              style={styles.txLink}
            >
              View token on HashScan ↗
            </a>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Styles ──────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: 480,
    margin: '0 auto',
    padding: 24,
    borderRadius: 16,
    background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
    border: '1px solid rgba(255,255,255,0.08)',
    color: '#e5e7eb',
    fontFamily: "'Inter', sans-serif",
  },
  title: {
    fontSize: 22,
    fontWeight: 700,
    margin: '0 0 4px 0',
    background: 'linear-gradient(135deg, #60a5fa, #a78bfa)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  subtitle: {
    fontSize: 13,
    color: '#9ca3af',
    margin: '0 0 20px 0',
  },
  walletPrompt: {
    textAlign: 'center',
    padding: 32,
    borderRadius: 12,
    background: 'rgba(255,255,255,0.04)',
    border: '1px dashed rgba(255,255,255,0.1)',
  },
  connectBtn: {
    marginTop: 12,
    padding: '10px 24px',
    borderRadius: 8,
    border: 'none',
    background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
    color: '#fff',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: 14,
  },
  balanceRow: {
    display: 'flex',
    gap: 12,
    marginBottom: 16,
  },
  balanceCard: {
    flex: 1,
    padding: '12px 16px',
    borderRadius: 10,
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.08)',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  balanceLabel: {
    fontSize: 11,
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  balanceValue: {
    fontSize: 18,
    fontWeight: 700,
    color: '#f3f4f6',
  },
  warning: {
    padding: 12,
    borderRadius: 10,
    background: 'rgba(251,191,36,0.1)',
    border: '1px solid rgba(251,191,36,0.3)',
    marginBottom: 16,
    fontSize: 13,
  },
  associateBtn: {
    marginTop: 8,
    padding: '8px 16px',
    borderRadius: 6,
    border: '1px solid #fbbf24',
    background: 'transparent',
    color: '#fbbf24',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: 12,
  },
  toggleRow: {
    display: 'flex',
    gap: 0,
    marginBottom: 16,
    borderRadius: 10,
    overflow: 'hidden',
    border: '1px solid rgba(255,255,255,0.1)',
  },
  toggleBtn: {
    flex: 1,
    padding: '10px 16px',
    border: 'none',
    background: 'rgba(255,255,255,0.04)',
    color: '#9ca3af',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: 13,
    transition: 'all 0.2s',
  },
  toggleActive: {
    background: 'rgba(16,185,129,0.15)',
    color: '#10b981',
  },
  toggleSellActive: {
    background: 'rgba(245,158,11,0.15)',
    color: '#f59e0b',
  },
  formCard: {
    padding: 16,
    borderRadius: 12,
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.06)',
    marginBottom: 12,
  },
  inputGroup: {
    marginBottom: 12,
  },
  label: {
    display: 'block',
    fontSize: 12,
    color: '#9ca3af',
    marginBottom: 6,
  },
  input: {
    width: '100%',
    padding: '12px 14px',
    borderRadius: 8,
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'rgba(0,0,0,0.3)',
    color: '#f3f4f6',
    fontSize: 16,
    fontWeight: 600,
    outline: 'none',
    boxSizing: 'border-box',
  },
  rateDisplay: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '8px 0',
    color: '#6b7280',
    fontSize: 13,
  },
  rateIcon: {
    fontSize: 18,
    color: '#6366f1',
  },
  rateText: {
    fontWeight: 500,
  },
  outputBox: {
    padding: '12px 14px',
    borderRadius: 8,
    background: 'rgba(99,102,241,0.08)',
    border: '1px solid rgba(99,102,241,0.2)',
    minHeight: 20,
  },
  outputValue: {
    fontSize: 16,
    fontWeight: 700,
    color: '#a5b4fc',
  },
  outputPlaceholder: {
    fontSize: 16,
    color: '#4b5563',
  },
  quoteDetails: {
    margin: '12px 0',
    padding: 12,
    borderRadius: 8,
    background: 'rgba(255,255,255,0.03)',
    fontSize: 13,
  },
  quoteRow: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '4px 0',
    borderBottom: '1px solid rgba(255,255,255,0.04)',
  },
  errorBox: {
    padding: 10,
    borderRadius: 8,
    background: 'rgba(239,68,68,0.1)',
    border: '1px solid rgba(239,68,68,0.3)',
    color: '#fca5a5',
    fontSize: 13,
    marginBottom: 12,
  },
  successBox: {
    padding: 10,
    borderRadius: 8,
    background: 'rgba(16,185,129,0.1)',
    border: '1px solid rgba(16,185,129,0.3)',
    color: '#6ee7b7',
    fontSize: 13,
    marginBottom: 12,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  txLink: {
    color: '#60a5fa',
    textDecoration: 'none',
    fontSize: 12,
  },
  actionBtn: {
    width: '100%',
    padding: '14px 24px',
    borderRadius: 10,
    border: 'none',
    background: 'linear-gradient(135deg, #10b981, #059669)',
    color: '#fff',
    fontWeight: 700,
    fontSize: 15,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  actionBtnSell: {
    background: 'linear-gradient(135deg, #f59e0b, #d97706)',
  },
  actionBtnDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
  historyBtn: {
    width: '100%',
    padding: '10px',
    borderRadius: 8,
    border: '1px solid rgba(255,255,255,0.08)',
    background: 'transparent',
    color: '#9ca3af',
    cursor: 'pointer',
    fontSize: 13,
    marginBottom: 12,
  },
  historyList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    marginBottom: 12,
  },
  historyItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 12px',
    borderRadius: 8,
    background: 'rgba(255,255,255,0.03)',
    fontSize: 13,
  },
  historyBadge: {
    padding: '2px 8px',
    borderRadius: 4,
    fontSize: 11,
    fontWeight: 700,
    color: '#fff',
  },
  statusBadge: {
    marginLeft: 'auto',
    fontSize: 11,
    fontWeight: 600,
  },
  tokenInfo: {
    padding: 12,
    borderRadius: 8,
    background: 'rgba(255,255,255,0.02)',
    fontSize: 12,
    color: '#6b7280',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
};
