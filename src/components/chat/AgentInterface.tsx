'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Send, Cpu, Network, Loader2, Sparkles, Shield, Code, ArrowRightLeft,
  Plus, MessageSquare, Trash2, Edit3, Pin, MoreVertical,
  ChevronLeft, ChevronRight, Newspaper
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import AgentMessage from './AgentMessage';
import styles from './AgentInterface.module.css';
import { apiService } from '@/services/api';
import { ChatMessage, ChatSession } from './types';
import { toast } from 'sonner';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'model',
  content:
    "Greetings terminal user. I am the Omni-Chain Agent. I can generate Smart Contracts, run Security Audits, and migrate contract code between chains. Before any generation, audit, or migration runs, you will see a quote — confirm only when you agree. General questions still use the normal chat fee. Attach a contract with '/' or paste code where needed. How may I assist your infrastructure today?",
  type: 'text',
};

function normalizeHistoryMessage(m: ChatMessage): ChatMessage {
  const types: ChatMessage['type'][] = ['text', 'tool_call', 'error', 'cost_confirm'];
  return {
    ...m,
    id: m.id || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    role: m.role === 'user' ? 'user' : 'model',
    type: types.includes(m.type) ? m.type : 'text',
  };
}

function mapResponseToModelMessage(data: Record<string, unknown>): ChatMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    role: 'model',
    content: typeof data.content === 'string' ? data.content : '',
    type: (typeof data.type === 'string' ? data.type : 'text') as ChatMessage['type'],
    tool: data.tool as string | undefined,
    data: data.data,
    newsData: data.newsData as ChatMessage['newsData'],
    pendingConfirmationId: data.pendingConfirmationId as string | undefined,
    costs: data.costs as ChatMessage['costs'],
    buyPctPath: data.buyPctPath as string | undefined,
  };
}

const EXAMPLE_PROMPTS = [
  {
    icon: Code,
    title: 'Generate Smart Contract',
    description: 'Create a new Solidity contract for your use case',
    prompt: 'Generate a staking contract with the following features: users can stake tokens and earn rewards'
  },
  {
    icon: Shield,
    title: 'Audit Contract Code',
    description: 'Analyze and find vulnerabilities in your code',
    prompt: 'Please audit my contract and identify any security vulnerabilities or optimization opportunities'
  },
  {
    icon: Newspaper,
    title: 'Crypto News',
    description: 'Get the latest blockchain and crypto news',
    prompt: 'What are the latest crypto news today?'
  },
  {
    icon: Sparkles,
    title: 'Web3 Concepts',
    description: 'Learn about blockchain and smart contracts',
    prompt: 'Explain the differences between ERC-20, ERC-721, and ERC-1155 tokens'
  },
  {
    icon: ArrowRightLeft,
    title: 'Cross-Chain Migration',
    description: 'Port contract code to another chain',
    prompt: 'Migrate this contract to Hedera: adapt the Solidity logic for the Hedera Smart Contract Service'
  }
];

// ChatSidebar Component
function ChatSidebar({
  sessions,
  currentSessionId,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  onRenameSession,
  onPinSession,
  isCollapsed,
  onToggleCollapse,
  isLoading,
}: {
  sessions: ChatSession[];
  currentSessionId: string | null;
  onSelectSession: (id: string) => void;
  onCreateSession: () => void;
  onDeleteSession: (id: string) => void;
  onRenameSession: (id: string, title: string) => void;
  onPinSession: (id: string, pinned: boolean) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isLoading: boolean;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  const handleStartEdit = (session: ChatSession) => {
    setEditingId(session.session_id);
    setEditTitle(session.title);
    setMenuOpenId(null);
  };

  const handleSaveEdit = () => {
    if (editingId && editTitle.trim()) {
      onRenameSession(editingId, editTitle.trim());
    }
    setEditingId(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSaveEdit();
    if (e.key === 'Escape') setEditingId(null);
  };

  const pinnedSessions = sessions.filter(s => s.pinned);
  const unpinnedSessions = sessions.filter(s => !s.pinned);

  const renderSessionItem = (session: ChatSession) => {
    const isActive = session.session_id === currentSessionId;
    const isEditing = editingId === session.session_id;

    return (
      <div
        key={session.session_id}
        className={`${styles.sessionItem} ${isActive ? styles.active : ''} ${session.pinned ? styles.pinned : ''}`}
        onClick={() => !isEditing && onSelectSession(session.session_id)}
      >
        {session.pinned && <Pin size={12} className={styles.pinIcon} />}
        
        {isEditing ? (
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onBlur={handleSaveEdit}
            onKeyDown={handleKeyDown}
            onClick={(e) => e.stopPropagation()}
            className={styles.editInput}
            autoFocus
          />
        ) : (
          <>
            <MessageSquare size={16} className={styles.sessionIcon} />
            <span className={styles.sessionTitle}>{session.title}</span>
          </>
        )}

        {!isEditing && (
          <div className={styles.sessionActions}>
            <button
              className={styles.menuButton}
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpenId(menuOpenId === session.session_id ? null : session.session_id);
              }}
            >
              <MoreVertical size={14} />
            </button>

            {menuOpenId === session.session_id && (
              <div className={styles.dropdownMenu}>
                <button onClick={(e) => { e.stopPropagation(); onPinSession(session.session_id, !session.pinned); setMenuOpenId(null); }}>
                  <Pin size={14} /> {session.pinned ? 'Unpin' : 'Pin'}
                </button>
                <button onClick={(e) => { e.stopPropagation(); handleStartEdit(session); }}>
                  <Edit3 size={14} /> Rename
                </button>
                <button onClick={(e) => { e.stopPropagation(); onDeleteSession(session.session_id); setMenuOpenId(null); }} className={styles.delete}>
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`${styles.sidebarWrapper} ${isCollapsed ? styles.collapsed : ''}`}>
      <button 
        className={styles.toggleButton} 
        onClick={onToggleCollapse}
        title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
      </button>

      <div className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <button className={styles.newChatButton} onClick={onCreateSession}>
            <Plus size={16} />
            <span>New Chat</span>
          </button>
        </div>

        <div className={styles.sessionList}>
          {isLoading ? (
            <div className={styles.loading}>Loading...</div>
          ) : (
            <>
              {pinnedSessions.length > 0 && (
                <div className={styles.section}>
                  <span className={styles.sectionTitle}>Pinned</span>
                  {pinnedSessions.map(renderSessionItem)}
                </div>
              )}

              {unpinnedSessions.length > 0 && (
                <div className={styles.section}>
                  <span className={styles.sectionTitle}>Recent</span>
                  {unpinnedSessions.map(renderSessionItem)}
                </div>
              )}

              {sessions.length === 0 && (
                <div className={styles.empty}>
                  <MessageSquare size={24} />
                  <p>No conversations yet</p>
                  <span>Start a new chat to begin</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Main Component
export default function AgentInterface() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [contracts, setContracts] = useState<any[]>([]);
  const [showCommands, setShowCommands] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [contextCode, setContextCode] = useState<string | null>(null);
  const [attachedContractName, setAttachedContractName] = useState<string | null>(null);
  const lastPendingConfirmationIdRef = useRef<string | null>(null);
  const [isConfirmingCost, setIsConfirmingCost] = useState(false);

  useEffect(() => {
    loadSessions();
    apiService.getContracts(50, 0).then(res => {
      setContracts(res.contracts || []);
    }).catch(console.error);
    // Pas de session auto - on attend que l'utilisateur envoie un message
  }, []);

  useEffect(() => {
    if (currentSessionId) {
      loadSessionMessages(currentSessionId);
    } else {
      setMessages([WELCOME_MESSAGE]);
      setHistoryLoaded(true);
    }
  }, [currentSessionId]);

  const loadSessions = async () => {
    setSessionsLoading(true);
    try {
      const data = await apiService.listChatSessions();
      setSessions(data.items || []);
      // Ne plus auto-sélectionner la première session
      // L'utilisateur verra le welcome message ou pourra créer un nouveau chat
    } catch (error) {
      toast.error('Failed to load chat sessions');
    } finally {
      setSessionsLoading(false);
    }
  };

  const loadSessionMessages = async (sessionId: string) => {
    setHistoryLoaded(false);
    try {
      const data = await apiService.getChatSession(sessionId);
      if (data.messages?.length) {
        const normalized = data.messages.map(normalizeHistoryMessage);
        setMessages(normalized);
        const last = normalized[normalized.length - 1];
        if (last?.type === 'cost_confirm' && last.pendingConfirmationId) {
          lastPendingConfirmationIdRef.current = last.pendingConfirmationId;
        }
      } else {
        setMessages([WELCOME_MESSAGE]);
      }
    } catch (error) {
      toast.error('Failed to load messages');
      setMessages([WELCOME_MESSAGE]);
    } finally {
      setHistoryLoaded(true);
    }
  };

  const handleCreateSession = async () => {
    try {
      const data = await apiService.createChatSession();
      const newSession: ChatSession = {
        session_id: data.session_id,
        title: data.title || 'New Chat',
        pinned: false,
        message_count: 0,
        updated_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
      setSessions(prev => [newSession, ...prev]);
      setCurrentSessionId(data.session_id);
      setMessages([WELCOME_MESSAGE]);
      toast.success('New chat created');
    } catch (error) {
      toast.error('Failed to create chat');
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!confirm('Are you sure you want to delete this chat?')) return;
    
    try {
      await apiService.deleteChatSession(sessionId);
      setSessions(prev => prev.filter(s => s.session_id !== sessionId));
      
      if (currentSessionId === sessionId) {
        const remaining = sessions.filter(s => s.session_id !== sessionId);
        setCurrentSessionId(remaining.length > 0 ? remaining[0].session_id : null);
      }
      
      toast.success('Chat deleted');
    } catch (error) {
      toast.error('Failed to delete chat');
    }
  };

  const handleRenameSession = async (sessionId: string, title: string) => {
    try {
      await apiService.renameChatSession(sessionId, title);
      setSessions(prev => prev.map(s => 
        s.session_id === sessionId ? { ...s, title } : s
      ));
      toast.success('Chat renamed');
    } catch (error) {
      toast.error('Failed to rename chat');
    }
  };

  const handlePinSession = async (sessionId: string, pinned: boolean) => {
    try {
      await apiService.pinChatSession(sessionId, pinned);
      setSessions(prev => prev.map(s => 
        s.session_id === sessionId ? { ...s, pinned } : s
      ));
    } catch (error) {
      toast.error('Failed to pin chat');
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleConfirmCost = async (pendingConfirmationId: string) => {
    setIsConfirmingCost(true);
    try {
      const history = messages.map((m) => ({ role: m.role, content: m.content }));
      const data = await apiService.confirmChatAction(pendingConfirmationId, currentSessionId || undefined, history);
      
      lastPendingConfirmationIdRef.current = null;
      const modelMsg = mapResponseToModelMessage(data as Record<string, unknown>);
      setMessages((prev) => [...prev, modelMsg]);
      loadSessions();
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `${Date.now()}-e`, role: 'model', content: 'Network error while confirming.', type: 'error' },
      ]);
    } finally {
      setIsConfirmingCost(false);
    }
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    const trimmed = input.trim();
    const quickConfirm = /^(oui|ok|yes|confirm|confirmer)\.?$/i.test(trimmed);
    
    // Variable pour stocker le session ID actif
    let activeSessionId = currentSessionId;

    // Si pas de session active, en créer une nouvelle seulement si l'utilisateur envoie un message
    if (!activeSessionId) {
      try {
        const data = await apiService.createChatSession();
        const newSession: ChatSession = {
          session_id: data.session_id,
          title: trimmed.slice(0, 30) + (trimmed.length > 30 ? '...' : ''),
          pinned: false,
          message_count: 0,
          updated_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
        };
        setSessions(prev => [newSession, ...prev]);
        setCurrentSessionId(data.session_id);
        activeSessionId = data.session_id; // Utiliser ce sessionId pour la suite
      } catch (error) {
        toast.error('Failed to create chat');
        return;
      }
    }

    if (quickConfirm && lastPendingConfirmationIdRef.current) {
      const pid = lastPendingConfirmationIdRef.current;
      const userMsg: ChatMessage = {
        id: Date.now().toString(),
        role: 'user',
        content: trimmed,
        type: 'text',
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setIsTyping(true);
      
      try {
        const history = [...messages, userMsg].map((m) => ({ role: m.role, content: m.content }));
        const data = await apiService.confirmChatAction(pid, activeSessionId!, history);
        
        lastPendingConfirmationIdRef.current = null;
        setMessages((prev) => [...prev, mapResponseToModelMessage(data as Record<string, unknown>)]);
        loadSessions();
      } catch {
        setMessages((prev) => [
          ...prev,
          { id: `${Date.now()}-e`, role: 'model', content: 'Network error.', type: 'error' },
        ]);
      } finally {
        setIsTyping(false);
      }
      return;
    }

    if (!quickConfirm) {
      lastPendingConfirmationIdRef.current = null;
    }

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      type: 'text',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const history = messages.map((m) => ({ role: m.role, content: m.content }));
      const data = await apiService.sendChatMessage(userMsg.content, activeSessionId!, history, contextCode || undefined);

      setContextCode(null);
      setAttachedContractName(null);

      if ((data as any).insufficientBalance) {
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-402`,
            role: 'model',
            content: `**Insufficient ${TOKEN_SYMBOL} balance**\n\nYou need **${(data as any).requiredPct} ${TOKEN_SYMBOL}** but only have **${(data as any).availablePct} ${TOKEN_SYMBOL}**.\n\n→ [Buy ${TOKEN_SYMBOL}](/smart-contract)`,
            type: 'text',
          },
        ]);
        return;
      }

      const modelMsg = mapResponseToModelMessage(data as Record<string, unknown>);
      if (modelMsg.type === 'cost_confirm' && modelMsg.pendingConfirmationId) {
        lastPendingConfirmationIdRef.current = modelMsg.pendingConfirmationId;
      }
      setMessages((prev) => [...prev, modelMsg]);
      
      const session = sessions.find(s => s.session_id === activeSessionId);
      if (session && session.message_count === 0 && messages.length <= 1) {
        const title = userMsg.content.slice(0, 30) + (userMsg.content.length > 30 ? '...' : '');
        handleRenameSession(activeSessionId!, title);
      }
      
      loadSessions();
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `${Date.now() + 1}-e`, role: 'model', content: 'Error communicating with the neural network backbone.', type: 'error' },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInput(val);
    
    const slashIndex = val.lastIndexOf('/');
    if (slashIndex !== -1 && (slashIndex === 0 || val[slashIndex - 1] === ' ') && val.length - slashIndex < 20) {
      setShowCommands(true);
      setCommandQuery(val.slice(slashIndex + 1).toLowerCase());
    } else {
      setShowCommands(false);
    }
  };

  const handleSelectContract = (contract: any) => {
    const slashIndex = input.lastIndexOf('/');
    const beforeSlash = input.slice(0, slashIndex);
    setInput(beforeSlash + contract.contractName + ' ');
    setContextCode(contract.solidityCode);
    setAttachedContractName(contract.contractName);
    setShowCommands(false);
  };

  const handleSelectExample = (prompt: string) => {
    setInput(prompt);
  };

  const filteredContracts = (() => {
    const GARBAGE = new Set(['is', 'for', 'to', 'a', 'the', 'and', 'or', 'in', 'on', 'at', 'of', 'owner', 'adheres', 'facilitates']);
    const seen = new Set<string>();
    return contracts
      .filter(c => {
        if (!c.contractName || c.contractName.length < 3) return false;
        if (GARBAGE.has(c.contractName.toLowerCase())) return false;
        if (!c.solidityCode || c.solidityCode.length < 20) return false;
        const key = c.contractName.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return key.includes(commandQuery);
      })
      .slice(0, 6);
  })();

  return (
    <div className={styles.containerWithSidebar}>
      <ChatSidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={setCurrentSessionId}
        onCreateSession={handleCreateSession}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
        onPinSession={handlePinSession}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        isLoading={sessionsLoading}
      />

      <div className={`${styles.chatContainer} ${sidebarCollapsed ? styles.expanded : ''}`}>
        <div className={styles.messagesArea}>
          {!historyLoaded && (
            <div className={styles.typingIndicator}>
              <Cpu className={styles.typingIcon} size={20} />
              <span>Loading conversation...</span>
              <Loader2 className={styles.spinner} size={16} />
            </div>
          )}
          <AnimatePresence>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.3 }}
              >
                <AgentMessage
                  message={msg}
                  onConfirmCost={handleConfirmCost}
                  isConfirmingCost={isConfirmingCost}
                />
              </motion.div>
            ))}
            
            {historyLoaded && messages.length === 1 && messages[0]?.id === 'welcome' && !isTyping && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className={styles.suggestionsGrid}
              >
                <div className={styles.suggestionsHeader}>
                  <Sparkles size={20} className={styles.suggestionsIcon} />
                  <span>Quick Examples</span>
                </div>
                <div className={styles.suggestionsList}>
                  {EXAMPLE_PROMPTS.map((example, idx) => {
                    const IconComponent = example.icon;
                    return (
                      <motion.button
                        key={idx}
                        className={styles.suggestionCard}
                        onClick={() => handleSelectExample(example.prompt)}
                        whileHover={{ scale: 1.02, y: -2 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        <div className={styles.suggestionCardIcon}>
                          <IconComponent size={24} />
                        </div>
                        <div className={styles.suggestionCardContent}>
                          <div className={styles.suggestionCardTitle}>{example.title}</div>
                          <div className={styles.suggestionCardDescription}>{example.description}</div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {isTyping && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className={styles.typingIndicator}
              >
                <Cpu className={styles.typingIcon} size={20} />
                <span>Agent is compiling response...</span>
                <Loader2 className={styles.spinner} size={16} />
              </motion.div>
            )}
          </AnimatePresence>
          <div ref={messagesEndRef} />
        </div>

        <div className={styles.inputArea}>
          {attachedContractName && (
            <div className={styles.contextChip}>
              <span>📎 Embedded Context: <strong>{attachedContractName}</strong></span>
              <button className={styles.removeContextBtn} onClick={() => { setContextCode(null); setAttachedContractName(null); }}>×</button>
            </div>
          )}

          {showCommands && filteredContracts.length > 0 && (
            <div className={styles.commandPopup}>
              <div className={styles.commandHeader}>Select contract (audit / migration)</div>
              {filteredContracts.map(c => (
                <div key={c._id} className={styles.commandItem} onClick={() => handleSelectContract(c)}>
                  {c.contractName}
                </div>
              ))}
            </div>
          )}

          <div className={styles.inputWrapper}>
            <Network className={styles.inputIconPrefix} size={20} />
            <textarea
              className={styles.textarea}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Initialize command sequence... (Type '/' to select a contract)"
              rows={1}
            />
            <button 
              className={styles.sendButton} 
              onClick={handleSend}
              disabled={!input.trim() || isTyping}
            >
              <Send size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
