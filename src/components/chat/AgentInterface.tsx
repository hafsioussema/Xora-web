'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, Cpu, Network, Loader2, Sparkles, Shield, Code, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
// Force Next.js Fast Refresh
import AgentMessage from './AgentMessage';
import styles from './AgentInterface.module.css';
import { apiService } from '@/services/api';

import { ChatMessage } from './types';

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
    icon: Sparkles,
    title: 'Web3 Concepts',
    description: 'Learn about blockchain and smart contracts',
    prompt: 'Explain the differences between ERC-20, ERC-721, and ERC-1155 tokens'
  },
  {
    icon: Zap,
    title: 'Deploy & Configure',
    description: 'Get help deploying to blockchain networks',
    prompt: 'How do I deploy my contract to the Hedera testnet and configure it properly?'
  }
];

export default function AgentInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>([{
    id: '1',
    role: 'model',
    content: "Greetings terminal user. I am the Omni-Chain Agent. I can generate Smart Contracts, run Security Audits, and answer Web3 technical questions. How may I assist your infrastructure today?",
    type: 'text'
  }]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Slash Command State
  const [contracts, setContracts] = useState<any[]>([]);
  const [showCommands, setShowCommands] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [contextCode, setContextCode] = useState<string | null>(null);
  const [attachedContractName, setAttachedContractName] = useState<string | null>(null);

  useEffect(() => {
    // Load user's contracts for the autocomplete
    apiService.getContracts(50, 0).then(res => {
      setContracts(res.contracts || []);
    }).catch(console.error);
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSend = async () => {
    if (!input.trim()) return;
    
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      type: 'text'
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      // We pass the history to the backend context
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      
      const payload: any = { message: userMsg.content, history };
      if (contextCode) {
        payload.contextCode = contextCode;
      }

      const response = await fetch('http://localhost:3001/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      // Clear the context chip once the message is sent
      setContextCode(null);
      setAttachedContractName(null);

      const data = await response.json();

      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'model',
        content: data.content,
        type: data.type || 'text',
        tool: data.tool,
        data: data.data
      }]);
    } catch (error) {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'model',
        content: "Error communicating with the neural network backbone.",
        type: 'error'
      }]);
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
    
    // Detect slash command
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

  // Deduplicate by name, filter out garbage names, limit to 6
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
    <div className={styles.container}>
      <div className={styles.messagesArea}>
        <AnimatePresence>
          {messages.map((msg, index) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <AgentMessage message={msg} />
            </motion.div>
          ))}
          
          {messages.length === 1 && !isTyping && (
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
            <div className={styles.commandHeader}>Select Contract to Audit</div>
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
  );
}
