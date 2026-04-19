'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import Link from 'next/link';
import { Bot, User, Code, ShieldAlert, Zap, Wallet, Newspaper, ExternalLink, ChevronRight } from 'lucide-react';
import ReactDOM from 'react-dom';
import styles from './AgentMessage.module.css';
import type { ChatMessage } from './types';
import AuditWidget from './widgets/AuditWidget';
import MigrationWidget from './widgets/MigrationWidget';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';

interface Props {
  message: ChatMessage;
  onConfirmCost?: (pendingConfirmationId: string) => void;
  isConfirmingCost?: boolean;
}

export default function AgentMessage({ message, onConfirmCost, isConfirmingCost }: Props) {
  const isUser = message.role === 'user';
  const router = useRouter();
  const [isWarping, setIsWarping] = useState(false);

  const handleOpenIDE = () => {
    if (message.data?.codeGeneration?.code) {
      sessionStorage.setItem('pendingContractCode', message.data.codeGeneration.code);
      sessionStorage.setItem('pendingContractName', message.data.codeGeneration?.blueprint?.contractName || 'Agent Generated');
      
      setIsWarping(true);
      // Wait for animation to finish before routing
      setTimeout(() => {
        router.push('/smart-contract');
      }, 1500);
    }
  };

  const handleOpenAudit = () => {
    if (message.data) {
      sessionStorage.setItem('pendingAuditResult', JSON.stringify(message.data));
      setIsWarping(true);
      setTimeout(() => {
        router.push('/audit');
      }, 1500);
    }
  };

  const handleOpenNews = () => {
    setIsWarping(true);
    setTimeout(() => {
      router.push('/news');
    }, 1500);
  };

  // Cyberpunk Warp Redirection Animation Overlay (portail)
  const warpOverlayPortal = isWarping ? ReactDOM.createPortal(
    <AnimatePresence>
      <motion.div
        className={styles.warpOverlay}
        initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
        animate={{ opacity: 1, backdropFilter: 'blur(20px)' }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      >
        <motion.div 
          className={styles.warpCore}
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.2, type: 'spring' }}
        >
          <div className={styles.warpSpinner}></div>
          <h2>INITIALIZING WORKSPACE...</h2>
          <p>Transferring Omni-Chain parameters to visual editor</p>
        </motion.div>
        <div className={styles.warpLines}></div>
      </motion.div>
    </AnimatePresence>,
    typeof window !== 'undefined' ? document.body! : document.createDocumentFragment()
  ) : null;

  return (
    <div className={`${styles.messageWrapper} ${isUser ? styles.userRow : styles.modelRow}`}>
      {!isUser && (
        <div className={styles.avatar}>
          <Bot size={20} className={styles.botIcon} />
        </div>
      )}

      <div className={`${styles.bubble} ${isUser ? styles.userBubble : styles.modelBubble}`}>
        {/* If the message generated an error */}
        {message.type === 'error' && (
          <div className={styles.errorBanner}>
            <ShieldAlert size={16} /> SYSTEM ERROR DETECTED
          </div>
        )}

        {/* The Text Content parsed as Markdown */}
        <div className={styles.content}>
          <ReactMarkdown
            components={{
              code: ({ node, inline, className, children, ...props }: any) => {
                const match = /language-(\w+)/.exec(className || '');
                return !inline ? (
                  <div className={styles.codeBlock}>
                    <div className={styles.codeHeader}>
                      <Code size={14} /> {match ? match[1] : 'code'}
                    </div>
                    <pre className={styles.pre}>
                      <code className={className} {...props}>
                        {children}
                      </code>
                    </pre>
                  </div>
                ) : (
                  <code className={styles.inlineCode} {...props}>
                    {children}
                  </code>
                );
              }
            }}
          >
            {message.content}
          </ReactMarkdown>
        </div>

        {/* If the message contains a Rich Web3 Widget (Tool Call) */}
        {message.type === 'cost_confirm' && message.pendingConfirmationId && (
          <div className={styles.costConfirmBox}>
            <div className={styles.costConfirmMeta}>
              {typeof message.costs?.total === 'number'
                ? `Estimated cost: ${message.costs.total} ${TOKEN_SYMBOL}`
                : `Estimated cost: 2 ${TOKEN_SYMBOL}`}
            </div>
            <div className={styles.costConfirmActions}>
              <button
                type="button"
                className={styles.costConfirmBtn}
                disabled={!onConfirmCost || isConfirmingCost}
                onClick={() => onConfirmCost?.(message.pendingConfirmationId!)}
              >
                {isConfirmingCost
                  ? 'Running…'
                  : typeof message.costs?.total === 'number'
                    ? `Confirm and pay ${message.costs.total} ${TOKEN_SYMBOL}`
                    : `Confirm and pay 2 ${TOKEN_SYMBOL}`}
              </button>
              <Link
                href={message.buyPctPath || '/smart-contract'}
                className={styles.costConfirmLink}
              >
                <Wallet size={16} /> Buy {TOKEN_SYMBOL}
              </Link>
            </div>
          </div>
        )}

        {message.type === 'tool_call' && message.tool && message.data && (
          <div className={styles.widgetArea}>
            {message.tool === 'auditContract' && (
               <div style={{display: 'flex', flexDirection: 'column'}}>
                 <AuditWidget data={message.data} />
                 <button className={styles.ideButton} onClick={handleOpenAudit} style={{marginTop: '0.8rem'}}>
                    <ShieldAlert size={16} /> Open Code in Audit IDE
                 </button>
               </div>
            )}
            {message.tool === 'generateContract' && (
               <div className={styles.toolResultContainer}>
                  <div className={styles.toolResultHeader}>
                     <Code size={16}/> Smart Contract Generated
                  </div>
                  <p className={styles.toolResultText}>The Omni-Chain engine has forged your contract. It was saved to history.</p>
                  {message.data?.codeGeneration?.code && (
                    <>
                      <pre className={styles.toolCodePreview}>
                        {message.data.codeGeneration.code.substring(0, 300)}...
                      </pre>
                      <button className={styles.ideButton} onClick={handleOpenIDE}>
                        <Zap size={16} /> Open Code in Workspace
                      </button>
                    </>
                  )}
               </div>
            )}
            {message.tool === 'migrateContract' && (
              <MigrationWidget data={message.data} />
            )}
          </div>
        )}

        {/* News Cards Display */}
        {message.type === 'news' && message.newsData && (
          <div className={styles.newsContainer}>
            <div className={styles.newsGrid}>
              {message.newsData.articles.map((article, idx) => (
                <motion.a
                  key={article.id}
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.newsCard}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  whileHover={{ y: -4, scale: 1.02 }}
                >
                  {article.imageUrl && (
                    <div className={styles.newsCardImage}>
                      <img src={article.imageUrl} alt={article.title} />
                    </div>
                  )}
                  <div className={styles.newsCardContent}>
                    <span className={styles.newsCardSource}>{article.source}</span>
                    <h4 className={styles.newsCardTitle}>{article.title}</h4>
                    <p className={styles.newsCardSummary}>{article.summary}</p>
                    <div className={styles.newsCardMeta}>
                      <span>{article.publishedAt}</span>
                      <ChevronRight size={14} />
                    </div>
                  </div>
                </motion.a>
              ))}
            </div>
            <button className={styles.newsButton} onClick={handleOpenNews}>
              <Newspaper size={16} />
              <span>View All News in AI News Hub</span>
              <ExternalLink size={14} />
            </button>
          </div>
        )}
      </div>

      {isUser && (
        <div className={styles.avatar}>
          <User size={20} className={styles.userIcon} />
        </div>
      )}

      {warpOverlayPortal}
    </div>
  );
}
