'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useHederaWeb3 } from '@/context/hedera-web3';
import {
    ChevronDown, ChevronUp, Wand2, Plus, Paperclip,
    Loader2, Download, Settings,
    X, Ban, Grid, Image as ImageIcon, Check, Edit3, Trash2, AlertTriangle,
    Sparkles, ArrowUp, PanelLeft, MessageSquare, ChevronRight, Trash, MoreHorizontal,
    Brain, Bot, User, History, MoreVertical, Send, Wand2 as MagicIcon
} from 'lucide-react';
import { toast } from 'sonner';
import { apiService } from '@/services/api';
import { GeneratedNFT } from '@/types/nft';
import TopBar from '@/app/components/TopBar';
import AnimatedBackground from '@/app/components/AnimatedBackground';
import styles from './nft-generator.module.css';


type ChatMessage = {
    id: string;
    role: 'user' | 'assistant';
    text: string;
    timestamp: string;
    imageUrl?: string | null;
    nftId?: string | null;
};

type SavedChat = {
    id: string;
    title: string;
    date: string;
    messages: ChatMessage[];
    generatedNFTs: GeneratedNFT[];
    createdAt: number;
};

const STYLE_OPTIONS = [
    { id: 'none', label: 'None', type: 'none', icon: Ban, image: null },
    { id: 'detailed', label: 'Detailed Textures', type: 'image', icon: Grid, image: '/images/styles/detailed.png' },
    { id: 'hdr', label: 'Enhance (HDR)', type: 'image', icon: Wand2, image: '/images/styles/hdr.png' },
    { id: '3d-model', label: '3D Model', type: 'image', icon: ImageIcon, image: '/images/styles/3d-model.png', bgColor: 'bg-slate-800' },
    { id: 'cinematic', label: 'Cinematic', type: 'image', icon: ImageIcon, image: '/images/styles/cinematic.png', bgColor: 'bg-indigo-900' },
    { id: 'photographic', label: 'Photographic', type: 'image', icon: ImageIcon, image: '/images/styles/photographic.png', bgColor: 'bg-slate-700' },
    { id: 'analog-film', label: 'Analog Film', type: 'image', icon: ImageIcon, image: '/images/styles/analog-film.png', bgColor: 'bg-amber-900' },
    { id: 'anime', label: 'Anime', type: 'image', icon: ImageIcon, image: '/images/styles/anime.png', bgColor: 'bg-pink-900' },
    { id: 'comic-book', label: 'Comic Book', type: 'image', icon: ImageIcon, image: '/images/styles/comic-book.png', bgColor: 'bg-blue-900' },
];

const MODEL_OPTIONS = [
    { name: 'Pollinations Flux', category: 'Free', modelId: 'flux', provider: 'free' },
    { name: 'Gemini 2.5 Flash', category: 'Premium (BYOK)', modelId: 'gemini-2.5-flash-image', provider: 'gemini' },
    { name: 'OpenAI DALL-E 3', category: 'Premium (BYOK)', modelId: 'dall-e-3', provider: 'openai' },
    { name: 'Fal.ai Flux', category: 'Premium (BYOK)', modelId: 'fal-ai/flux/schnell', provider: 'fal' },
];

export default function NftGenerator() {
    const router = useRouter();
    const { user, setUser } = useAuthStore();

    const [supply, setSupply] = useState(1);
    const [prompt, setPrompt] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [selectedModel, setSelectedModel] = useState({ name: 'Pollinations Flux', category: 'Free Provider', modelId: 'flux', provider: 'free' });
    const [apiKey, setApiKey] = useState('');
    const [generatedNFTs, setGeneratedNFTs] = useState<GeneratedNFT[]>([]);
    const [userCredits, setUserCredits] = useState(0);
    const [messageHistory, setMessageHistory] = useState<ChatMessage[]>([]);
    const chatFeedRef = useRef<HTMLDivElement | null>(null);

    const [isStyleModalOpen, setIsStyleModalOpen] = useState(false);
    const [selectedStyle, setSelectedStyle] = useState('none');

    // Hedera Wallet
    const { wallet: hederaWallet, associateToken, connectWallet: connectHedera, deductCoins } = useHederaWeb3();

    // Sidebar & History
    const [showHistory, setShowHistory] = useState(false);
    const [chatHistory, setChatHistory] = useState<SavedChat[]>([]);
    const [currentChatId, setCurrentChatId] = useState<string>(() => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem('nftGeneratorCurrentChatId') || '';
        }
        return '';
    });
    const [hoveredChatId, setHoveredChatId] = useState<string | null>(null);

    // Collection Mode
    const [collectionMode, setCollectionMode] = useState<'single' | 'collection'>('single');

    // Trait Editor State
    const [isTraitModalOpen, setIsTraitModalOpen] = useState(false);
    const [editingNftId, setEditingNftId] = useState<string | null>(null);
    const [nftName, setNftName] = useState('');
    const [nftDescription, setNftDescription] = useState('');
    const [nftTraits, setNftTraits] = useState<{ trait_type: string, value: string }[]>([]);

    // Image-to-Image State
    const [referenceImage, setReferenceImage] = useState<string | null>(null);

    // Navigation warning modal state
    const [showLeaveModal, setShowLeaveModal] = useState(false);
    const [pendingUrl, setPendingUrl] = useState<string | null>(null);

    // Transfer confirmation modal state
    const [showTransferModal, setShowTransferModal] = useState(false);
    const [transferringNft, setTransferringNft] = useState<GeneratedNFT | null>(null);

    // Delete confirmation modal state
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [deletingNft, setDeletingNft] = useState<GeneratedNFT | null>(null);

    // Track dismissed NFTs in localStorage so they stay hidden on page return
    const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => {
        if (typeof window !== 'undefined') {
            const stored = localStorage.getItem('generatorDismissedNfts');
            return new Set(stored ? JSON.parse(stored) : []);
        }
        return new Set<string>();
    });

    // Load chat history from localStorage
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const stored = localStorage.getItem('nftGeneratorChatHistory');
            if (stored) {
                try {
                    const parsed = JSON.parse(stored);
                    setChatHistory(parsed);
                } catch (e) {
                    console.error('Failed to parse chat history:', e);
                }
            }
        }
    }, []);

    // Save chat history to localStorage whenever it changes
    // Strip base64 data URIs to avoid exceeding the ~5MB localStorage quota
    useEffect(() => {
        if (typeof window !== 'undefined' && chatHistory.length > 0) {
            try {
                // Keep only the 20 most recent chats
                const trimmed = chatHistory.slice(0, 20);
                // Strip base64 image data from messages and NFTs before persisting
                const lightweight = trimmed.map(chat => ({
                    ...chat,
                    messages: chat.messages.map((m: any) => ({
                        ...m,
                        imageUrl: m.imageUrl?.startsWith('data:') ? '' : m.imageUrl,
                    })),
                    generatedNFTs: chat.generatedNFTs.map((n: any) => ({
                        ...n,
                        imageUrl: n.imageUrl?.startsWith('data:') ? '' : n.imageUrl,
                    })),
                }));
                localStorage.setItem('nftGeneratorChatHistory', JSON.stringify(lightweight));
            } catch (e) {
                console.warn('localStorage quota exceeded, pruning old chats...');
                // Emergency prune: keep only 5 most recent chats
                try {
                    const pruned = chatHistory.slice(0, 5).map(chat => ({
                        ...chat,
                        messages: chat.messages.map((m: any) => ({
                            ...m,
                            imageUrl: m.imageUrl?.startsWith('data:') ? '' : m.imageUrl,
                        })),
                        generatedNFTs: chat.generatedNFTs.map((n: any) => ({
                            ...n,
                            imageUrl: n.imageUrl?.startsWith('data:') ? '' : n.imageUrl,
                        })),
                    }));
                    localStorage.setItem('nftGeneratorChatHistory', JSON.stringify(pruned));
                } catch {
                    // Last resort: clear chat history entirely
                    localStorage.removeItem('nftGeneratorChatHistory');
                }
            }
        }
    }, [chatHistory]);

    // Save current chat ID
    useEffect(() => {
        if (typeof window !== 'undefined' && currentChatId) {
            localStorage.setItem('nftGeneratorCurrentChatId', currentChatId);
        }
    }, [currentChatId]);

    // Load current chat on mount
    useEffect(() => {
        if (typeof window !== 'undefined' && currentChatId) {
            const chat = chatHistory.find(c => c.id === currentChatId);
            if (chat) {
                setMessageHistory(chat.messages);
                setGeneratedNFTs(chat.generatedNFTs);
            }
        }
    }, []);

    // Auto-save current chat when messages or NFTs change
    const currentChatIdRef = React.useRef(currentChatId);
    currentChatIdRef.current = currentChatId;

    useEffect(() => {
        if (messageHistory.length === 0) {
            // Don't save empty chats
            if (currentChatIdRef.current) {
                setCurrentChatId('');
                localStorage.removeItem('nftGeneratorCurrentChatId');
            }
            return;
        }

        const dateStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        
        // Generate title from first user message
        const firstUserMessage = messageHistory.find(m => m.role === 'user');
        let title = 'New Chat';
        if (firstUserMessage) {
            title = firstUserMessage.text.slice(0, 30) + (firstUserMessage.text.length > 30 ? '...' : '');
        }

        // Count actual NFTs in the message stream (messages with imageUrl)
        const nftCount = messageHistory.filter(m => m.imageUrl || m.nftId).length;

        setChatHistory(prev => {
            const chatId = currentChatIdRef.current || `chat_${Date.now()}`;
            const existingIndex = prev.findIndex(c => c.id === chatId);
            const chatData: SavedChat = {
                id: chatId,
                title: `${title}`,
                date: dateStr,
                messages: messageHistory,
                generatedNFTs,
                createdAt: existingIndex >= 0 ? prev[existingIndex].createdAt : Date.now(),
            };

            if (existingIndex >= 0) {
                // Update existing
                const updated = [...prev];
                updated[existingIndex] = chatData;
                return updated;
            } else {
                // New chat — set the ID synchronously via ref to prevent duplicates
                currentChatIdRef.current = chatId;
                setCurrentChatId(chatId);
                return [chatData, ...prev];
            }
        });
    }, [messageHistory, generatedNFTs]);

    const dismissNft = (id: string) => {
        setDismissedIds(prev => {
            const next = new Set(prev);
            next.add(id);
            localStorage.setItem('generatorDismissedNfts', JSON.stringify([...next]));
            return next;
        });
    };

    // Load user credits only (not NFTs) - generator shows only newly created NFTs in current session
    React.useEffect(() => {
        loadUserCredits();
    }, []);

    React.useEffect(() => {
        if (chatFeedRef.current) {
            chatFeedRef.current.scrollTop = chatFeedRef.current.scrollHeight;
        }
    }, [messageHistory, generatedNFTs, isGenerating]);

    // Block Next.js navigation when NFTs are untransferred
    React.useEffect(() => {
        if (generatedNFTs.length > 0) {
            const handleClick = (e: MouseEvent) => {
                const target = e.target as HTMLElement;
                const anchor = target.closest('a');
                if (anchor && anchor.href && !anchor.href.includes(window.location.pathname)) {
                    e.preventDefault();
                    e.stopPropagation();
                    setPendingUrl(anchor.href);
                    setShowLeaveModal(true);
                }
            };
            document.addEventListener('click', handleClick, true);
            return () => document.removeEventListener('click', handleClick, true);
        }
    }, [generatedNFTs]);

    const loadUserCredits = async () => {
        try {
            const user = await apiService.getCurrentUser();
            if (user) {
                setUser(user);
                setUserCredits(user.credits || 0);
            } else {
                setUserCredits(0);
            }
        } catch (error: unknown) {
            console.error('Failed to load user data:', error);
            setUserCredits(0);
        }
    };

    const addAssistantMessage = (text: string, imageUrl?: string | null, nftId?: string | null) => {
        setMessageHistory(prev => [
            ...prev,
            {
                id: `assistant-${Date.now()}-${prev.length}`,
                role: 'assistant',
                text,
                timestamp: new Date().toISOString(),
                imageUrl: imageUrl || null,
                nftId: nftId || null,
            },
        ]);
    };

    const handleDownload = async (nft: GeneratedNFT) => {
        try {
            const response = await fetch(nft.imageUrl);
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = `nft-${nft.id}.png`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            toast.success('NFT downloaded successfully!');
        } catch (error) {
            toast.error('Failed to download NFT');
        }
    };

    // Base API Calls (Mint functions moved to my-nfts dashboard)

    const pollJobs = async (jobIds: string[]) => {
        let pending = [...jobIds];
        while (pending.length > 0) {
            await new Promise(r => setTimeout(r, 2500)); // Poll every 2.5s
            
            for (let i = pending.length - 1; i >= 0; i--) {
                try {
                    const status = await apiService.getJobStatus(pending[i]);
                    if (status.isCompleted) {
                        const newNft = status.result;
                        if (newNft) {
                            setGeneratedNFTs(prev => [newNft, ...prev]);
                            // Add an assistant message that includes the generated image to make the UI conversational
                            addAssistantMessage(
                                `Here is an NFT I generated from "${newNft.prompt || 'your prompt'}".`,
                                newNft.imageUrl,
                                newNft.id
                            );
                        }
                        pending.splice(i, 1);
                    } else if (status.isFailed) {
                        toast.error(`NFT generation failed: ${status.failedReason}`);
                        pending.splice(i, 1);
                    }
                } catch (e) {
                    console.error('Polling error', e);
                }
            }
        }
    };

    const handleGenerate = async () => {
        if (!prompt.trim()) {
            toast.error('Please enter a prompt');
            return;
        }

        const trimmedPrompt = prompt.trim();
        setMessageHistory(prev => [
            ...prev,
            {
                id: `user-${Date.now()}-${prev.length}`,
                role: 'user',
                text: trimmedPrompt,
                timestamp: new Date().toISOString(),
            },
        ]);
        setPrompt('');
        setIsGenerating(true);
        try {
            // Cost logic is now fully handled by the backend
            // The request will fail with a 400 error if there isn't enough PCT balance.

            // Auto-chain context: If no manual reference image is provided, grab the last generated NFT
            // and pass its database ID so the backend can look up the image directly (no IPFS needed)
            let chainReferenceImage = referenceImage;
            if (!chainReferenceImage && generatedNFTs.length > 0) {
                // Always use nft:// protocol — backend looks up the image from MongoDB directly
                // This avoids unreliable IPFS gateway fetches
                chainReferenceImage = `nft://${generatedNFTs[0].id}`;
                console.log('[Generator] Auto-chained via DB lookup:', chainReferenceImage);
            }

            const response = await apiService.generateNFT({
                prompt: trimmedPrompt,
                modelId: selectedModel.modelId,
                supply,
                styles: selectedStyle !== 'none' ? [STYLE_OPTIONS.find(s => s.id === selectedStyle)?.label || ''] : [],
                steps: 2,
                singleImage: collectionMode === 'single',
                provider: selectedModel.provider,
                apiKey: apiKey.trim() || undefined,
                referenceImage: chainReferenceImage || undefined
            });

            if (response.success && response.jobIds) {
                setUserCredits(response.remainingCredits);
                if (user) {
                    setUser({ ...user, credits: response.remainingCredits, pctBalance: response.remainingCredits });
                }
                if (response.remainingCredits !== undefined) {
                    window.dispatchEvent(new CustomEvent('pct-balance-changed', { detail: response.remainingCredits }));
                }
                toast.success(`Queued ${response.jobIds.length} NFTs for generation! (Check back in a few seconds)`);
                // Start tracking the jobs in background
                pollJobs(response.jobIds);
            }
        } catch (error: unknown) {
            console.error('Generation error:', error);
            const genError = error as any;

            if (genError.response?.status === 400) {
                if (genError.response?.data?.message?.includes('credits')) {
                    toast.error('Insufficient credits. Please upgrade your plan.');
                } else {
                    toast.error(genError.response?.data?.message || 'Invalid request parameters');
                }
            } else if (genError.response?.status === 401) {
                toast.error('Please login to generate NFTs');
            } else if (genError.response?.status === 500) {
                toast.error('Server error. Please try again later.');
            } else {
                toast.error('Failed to generate NFT. Please try again.');
            }
        } finally {
            setIsGenerating(false);
        }
    };

    const incrementSupply = () => {
        setSupply(prev => Math.min(prev + 1, 10000));
    };

    const decrementSupply = () => {
        setSupply(prev => Math.max(prev - 1, 1));
    };

    const handleSupplyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseInt(e.target.value) || 1;
        setSupply(Math.min(Math.max(value, 1), 10000));
    };

    return (
        <div className="h-screen bg-[#050510] text-[#f0f0f0] font-sans flex flex-col overflow-hidden selection:bg-[#00f0ff]/30">
            {/* Animated Background */}
            <AnimatedBackground />

            <TopBar />

            {/* Main Layout with Fixed Left Sidebar */}
            <div className="flex flex-1 min-h-0 relative z-10 pt-20">
                {/* ─── LEFT SIDEBAR: History ─── */}
                <aside className={`${showHistory ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 lg:sticky lg:top-20 transition-transform duration-300 ease-in-out fixed left-0 top-20 bottom-0 w-72 h-[calc(100vh-64px)] bg-[#050510]/95 backdrop-blur-xl border-r border-[#25d1f4]/15 flex flex-col overflow-hidden shrink-0 z-40`}>
                    <div style={{ padding: '24px 24px 0 24px', marginBottom: '24px' }}>
                        <h2 className="font-display text-[#00f0ff] font-bold text-xl flex items-center gap-2 uppercase tracking-tighter">
                            <History size={20} />
                            History
                        </h2>
                        <p className="text-[10px] text-[#94a3b8] uppercase tracking-widest mt-1">Previous Generations</p>
                    </div>
                    <div style={{ padding: '0 16px' }} className="flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-2">
                        {/* New Chat Button */}
                        <button
                            onClick={() => {
                                setMessageHistory([]);
                                setGeneratedNFTs([]);
                                setCurrentChatId('');
                                setPrompt('');
                                localStorage.removeItem('nftGeneratorCurrentChatId');
                                if (window.innerWidth < 1024) setShowHistory(false);
                            }}
                            style={{ padding: '12px 16px' }}
                            className={`w-full flex items-center gap-3 rounded-xl transition-all ${
                                !currentChatId && messageHistory.length === 0
                                    ? 'bg-gradient-to-r from-[#00f0ff]/10 to-transparent border-l-2 border-[#00f0ff] text-[#00f0ff]'
                                    : 'text-[#94a3b8] hover:bg-[#111f22] hover:text-[#f0f0f0] border border-transparent hover:border-[#25d1f4]/10'
                            }`}
                        >
                            <Plus size={16} />
                            <span className="text-sm font-medium">New Chat</span>
                        </button>

                        {/* Chat History */}
                        {chatHistory.map((chat) => {
                            const firstImage = chat.messages.find(m => m.imageUrl)?.imageUrl;
                            const nftCount = chat.messages.filter(m => m.role === 'assistant' && m.imageUrl).length;
                            return (
                                <div
                                    key={chat.id}
                                    className={`group relative p-3 rounded-xl cursor-pointer transition-all ${
                                        currentChatId === chat.id
                                            ? 'bg-gradient-to-r from-[#00f0ff]/10 to-transparent border-l-2 border-[#00f0ff]'
                                            : 'hover:bg-[#111f22] border border-transparent hover:border-[#25d1f4]/10'
                                    }`}
                                    onClick={() => {
                                        setCurrentChatId(chat.id);
                                        setMessageHistory(chat.messages);
                                        setGeneratedNFTs(chat.generatedNFTs);
                                        if (window.innerWidth < 1024) setShowHistory(false);
                                    }}
                                    onMouseEnter={() => setHoveredChatId(chat.id)}
                                    onMouseLeave={() => setHoveredChatId(null)}
                                >
                                    <div className="flex gap-3">
                                        {firstImage ? (
                                            <img src={firstImage} alt="" className={`w-12 h-12 rounded-lg object-cover border ${currentChatId === chat.id ? 'border-[#00f0ff]/30' : 'border-[#25d1f4]/20 opacity-60 group-hover:opacity-100'} transition-all`} />
                                        ) : (
                                            <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${currentChatId === chat.id ? 'bg-[#00f0ff]/10' : 'bg-[#0f0f2e]'} border border-[#25d1f4]/20`}>
                                                <ImageIcon size={18} className="text-[#94a3b8]/50" />
                                            </div>
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-xs font-medium truncate ${currentChatId === chat.id ? 'text-[#f0f0f0]' : 'text-[#94a3b8] group-hover:text-[#f0f0f0]'}`}>{chat.title}</p>
                                            <p className="text-[10px] text-[#00f0ff]/70 mt-1 uppercase tracking-tighter">{chat.date} · {nftCount} NFT{nftCount !== 1 ? 's' : ''}</p>
                                        </div>
                                    </div>
                                    {(hoveredChatId === chat.id || currentChatId === chat.id) && (
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setChatHistory(prev => prev.filter(c => c.id !== chat.id));
                                                if (currentChatId === chat.id) {
                                                    setMessageHistory([]);
                                                    setGeneratedNFTs([]);
                                                    setCurrentChatId('');
                                                    localStorage.removeItem('nftGeneratorCurrentChatId');
                                                }
                                                toast.success('Chat deleted');
                                            }}
                                            className="absolute top-2 right-2 p-1.5 text-[#94a3b8] hover:text-red-400 rounded-lg hover:bg-black/40 transition-colors opacity-0 group-hover:opacity-100"
                                            title="Delete chat"
                                        >
                                            <Trash size={12} />
                                        </button>
                                    )}
                                </div>
                            );
                        })}

                        {chatHistory.length === 0 && (
                            <div style={{ padding: '32px 16px' }} className="text-center">
                                <p className="text-xs text-[#94a3b8]/60">No chat history yet</p>
                                <p className="text-[11px] text-[#25d1f4] mt-1">Start generating NFTs to save conversations</p>
                            </div>
                        )}
                    </div>

                    {/* Clear History Button */}
                    {chatHistory.length > 0 && (
                        <div style={{ padding: '16px', marginTop: '16px' }} className="border-t border-[#25d1f4]/15">
                            <button
                                onClick={() => {
                                    setChatHistory([]);
                                    setMessageHistory([]);
                                    setGeneratedNFTs([]);
                                    setCurrentChatId('');
                                    localStorage.removeItem('nftGeneratorChatHistory');
                                    localStorage.removeItem('nftGeneratorCurrentChatId');
                                    toast.success('History cleared');
                                }}
                                className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#25d1f4]/10 text-[#94a3b8] hover:text-[#00f0ff] hover:border-[#00f0ff]/30 transition-all text-xs font-bold uppercase tracking-widest"
                                style={{ padding: '10px 0' }}
                            >
                                <Trash size={14} />
                                Clear History
                            </button>
                        </div>
                    )}

                    {/* Mobile close button */}
                    <button
                        onClick={() => setShowHistory(false)}
                        className="lg:hidden absolute top-4 right-4 p-2 text-[#94a3b8] hover:text-white"
                    >
                        <X size={20} />
                    </button>
                </aside>

                {/* Mobile sidebar overlay */}
                {showHistory && (
                    <div
                        className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-30"
                        onClick={() => setShowHistory(false)}
                    />
                )}

                {/* ─── MAIN CONTENT AREA ─── */}
                <main className="flex-1 flex flex-col min-w-0">
                    {/* Hero Section */}
                    <section style={{ padding: '32px 32px 16px 32px' }} className="relative overflow-hidden shrink-0">
                        <div className="absolute top-0 right-0 -z-10 w-full h-full pointer-events-none">
                            <div className="absolute top-[-20%] right-[-10%] w-[400px] h-[400px] bg-[#00f0ff]/5 rounded-full blur-[100px]"></div>
                        </div>
                        <div className="max-w-5xl mx-auto">
                            <h1 className="font-display text-3xl md:text-4xl font-black tracking-tighter text-[#f0f0f0] mb-2 uppercase">
                                Neural <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#00f0ff] to-[#8b5cf6]">Architect</span> Interface
                            </h1>
                            <p className="text-[#94a3b8] text-sm font-light tracking-wide flex items-center gap-2">
                                <span className="w-2 h-2 bg-[#00f0ff] rounded-full animate-pulse"></span>
                                ACTIVE SESSION: PROMPT-TO-NFT PIPELINE
                            </p>
                        </div>
                    </section>

                    {/* Conversational Interface & Parameters Grid */}
                    <section style={{ padding: '16px 32px' }} className="flex-1 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 min-h-0">
                        {/* Chat Interface */}
                        <div className="lg:col-span-8 flex flex-col bg-[#0a0a1a] rounded-3xl border border-[#25d1f4]/10 overflow-hidden relative shadow-2xl min-h-0">
                            {/* Chat Header */}
                            <div style={{ padding: '16px 24px' }} className="bg-[#111f22]/80 backdrop-blur-md border-b border-[#25d1f4]/10 flex items-center justify-between shrink-0">
                                <div className="flex items-center gap-3">
                                    {/* Mobile menu toggle */}
                                    <button
                                        onClick={() => setShowHistory(true)}
                                        className="lg:hidden p-2 text-[#94a3b8] hover:text-[#00f0ff] rounded-lg hover:bg-[#0f0f2e] transition-colors"
                                    >
                                        <PanelLeft size={18} />
                                    </button>
                                    <div className="w-8 h-8 bg-[#00f0ff]/20 rounded-full flex items-center justify-center">
                                        <Brain size={14} className="text-[#00f0ff]" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-[#f0f0f0]">Neural Assistant</p>
                                        <p className="text-[10px] text-[#94a3b8] uppercase tracking-widest">v2.4 Core</p>
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <button className="p-2 text-[#94a3b8] hover:text-[#00f0ff] transition-colors rounded-lg hover:bg-[#0f0f2e]">
                                        <History size={18} />
                                    </button>
                                    <button className="p-2 text-[#94a3b8] hover:text-[#00f0ff] transition-colors rounded-lg hover:bg-[#0f0f2e]">
                                        <MoreVertical size={18} />
                                    </button>
                                </div>
                            </div>

                            {/* Chat Stream - Scrollable */}
                            <div style={{ padding: '24px' }} className="flex-1 overflow-y-auto flex flex-col gap-6 custom-scrollbar min-h-0" ref={chatFeedRef}>
                                {/* Empty State */}
                                {messageHistory.length === 0 && !isGenerating && (
                                    <div className="flex flex-col items-center justify-center min-h-[300px] gap-5">
                                        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#00f0ff]/20 to-[#8b5cf6]/20 border border-[#00f0ff]/20 flex items-center justify-center">
                                            <Sparkles size={28} className="text-[#00f0ff]" />
                                        </div>
                                        <h2 className="font-display text-2xl font-bold text-[#f0f0f0]">
                                            Ready when you are.
                                        </h2>
                                        <p className="text-[#94a3b8] text-sm">Describe any image and I&apos;ll generate it as an NFT.</p>
                                        <div className="flex flex-wrap items-center justify-center gap-2">
                                            {['Cyberpunk character', 'Abstract art', 'Pixel art dragon', 'Neon landscape'].map((s) => (
                                                <button
                                                    key={s}
                                                    onClick={() => setPrompt(s)}
                                                    className="bg-[#0f0f2e] hover:bg-[#00f0ff]/10 hover:text-[#00f0ff] border border-[#25d1f4]/20 hover:border-[#00f0ff]/30 rounded-full transition-all text-xs text-[#94a3b8]"
                                                    style={{ padding: '8px 16px' }}
                                                >
                                                    {s}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Messages */}
                                {messageHistory.map((message, index) => {
                                    const prev = messageHistory[index - 1];
                                    const showMeta = !prev || prev.role !== message.role;
                                    const isUser = message.role === 'user';

                                    return (
                                        <div key={message.id} className={`flex gap-4 max-w-[90%] ${isUser ? 'flex-row-reverse ml-auto' : ''}`}>
                                            {showMeta && (
                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                                    isUser ? 'bg-[rgba(255,255,255,0.05)]' : 'bg-[#00f0ff]/10'
                                                }`}>
                                                    {isUser ? <User size={14} className="text-[#94a3b8]" /> : <Bot size={14} className="text-[#00f0ff]" />}
                                                </div>
                                            )}
                                            {!showMeta && <div className="w-8 shrink-0" />}

                                            <div className={`flex-1 ${isUser ? 'text-right' : 'text-left'}`}>
                                                {showMeta && (
                                                    <span className="text-[10px] text-[#94a3b8] uppercase tracking-wider mb-1 block">
                                                        {isUser ? 'You' : 'Neural Assistant'} · {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                )}
                                                <div className={`inline-block text-left ${
                                                    isUser
                                                        ? 'bg-[#00f0ff]/10 rounded-2xl rounded-tr-none border border-[#00f0ff]/20'
                                                        : ''
                                                }`}
                                                style={isUser ? { padding: '16px' } : undefined}
                                                >
                                                    {message.imageUrl && !isUser ? (
                                                        <div className="flex flex-col gap-3">
                                                            <div className="group/img relative max-w-sm rounded-2xl overflow-hidden border border-[#25d1f4]/20 shadow-xl" style={{ boxShadow: '0 0 20px rgba(129, 236, 255, 0.15)' }}>
                                                                <img
                                                                    src={message.imageUrl}
                                                                    alt={message.text || 'Generated NFT'}
                                                                    className="w-full h-auto object-cover transition-transform duration-700 group-hover/img:scale-105"
                                                                />
                                                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover/img:opacity-100 transition-opacity p-4 flex flex-col justify-end">
                                                                    <div className="flex justify-between items-center">
                                                                        <span className="text-white text-xs font-bold drop-shadow-md">Generated NFT</span>
                                                                        <div className="flex items-center" style={{ gap: '8px' }}>
                                                                            <button onClick={() => {
                                                                                const targetId = message.nftId || message.id;
                                                                                const existingNft = generatedNFTs.find(n => n.id === targetId);
                                                                                const originalPrompt = existingNft?.prompt || message.text || '';
                                                                                setEditingNftId(targetId);
                                                                                setNftName(existingNft?.metadata?.name || 'Generated NFT');
                                                                                setNftDescription(existingNft?.metadata?.description || originalPrompt);
                                                                                setNftTraits(existingNft?.metadata?.attributes || []);
                                                                                setIsTraitModalOpen(true);
                                                                            }} className="bg-white/20 hover:bg-[#00f0ff] rounded-lg text-white transition-colors backdrop-blur-md" style={{ padding: '6px' }} title="Edit Metadata">
                                                                                <Edit3 size={14} />
                                                                            </button>
                                                                            <button onClick={() => {
                                                                                const targetId = message.nftId || message.id;
                                                                                const existingNft = generatedNFTs.find(n => n.id === targetId);
                                                                                setTransferringNft({
                                                                                    id: targetId,
                                                                                    imageUrl: message.imageUrl!,
                                                                                    prompt: existingNft?.prompt || message.text,
                                                                                    metadata: existingNft?.metadata || {
                                                                                        name: 'Generated NFT',
                                                                                        description: existingNft?.prompt || message.text
                                                                                    }
                                                                                } as GeneratedNFT);
                                                                                setShowTransferModal(true);
                                                                            }} className="bg-white/20 hover:bg-[#00f0ff] rounded-lg text-white transition-colors backdrop-blur-md" style={{ padding: '6px' }} title="Transfer NFT">
                                                                                <Send size={14} />
                                                                            </button>
                                                                            <button onClick={() => {
                                                                                const a = document.createElement('a');
                                                                                a.href = message.imageUrl!;
                                                                                a.download = `nft-${Date.now()}.png`;
                                                                                a.click();
                                                                            }} className="bg-white/20 hover:bg-[#00f0ff] rounded-lg text-white transition-colors backdrop-blur-md" style={{ padding: '6px' }} title="Download">
                                                                                <Download size={14} />
                                                                            </button>
                                                                            <button onClick={() => {
                                                                                setDeletingNft({
                                                                                    id: message.nftId || message.id,
                                                                                    imageUrl: message.imageUrl!,
                                                                                    prompt: message.text,
                                                                                } as GeneratedNFT);
                                                                                setShowDeleteModal(true);
                                                                            }} className="bg-white/20 hover:bg-red-500 rounded-lg text-white transition-colors backdrop-blur-md" style={{ padding: '6px' }} title="Delete">
                                                                                <Trash2 size={14} />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            {message.text && (
                                                                <p className="text-sm text-[#94a3b8]">{message.text}</p>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <p className="text-sm leading-relaxed text-[#f0f0f0] bg-[#0f0f2e]/50 rounded-2xl rounded-tl-none border border-[#25d1f4]/10" style={{ padding: '16px' }}>{message.text}</p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}

                                {/* Typing Indicator */}
                                {isGenerating && (
                                    <div className="flex gap-4 max-w-[90%]">
                                        <div className="w-8 h-8 rounded-lg bg-[#00f0ff]/10 flex items-center justify-center shrink-0">
                                            <Bot size={14} className="text-[#00f0ff]" />
                                        </div>
                                        <div className="flex-1">
                                            <span className="text-[10px] text-[#94a3b8] uppercase tracking-wider mb-1 block">Neural Assistant · Now</span>
                                            <div className="bg-[#0f0f2e]/50 border border-[#25d1f4]/10 rounded-2xl rounded-tl-none" style={{ padding: '16px' }}>
                                                <p className="text-sm text-[#94a3b8] mb-3">Crafting your NFT...</p>
                                                <div className="flex items-center gap-2">
                                                    <div className="w-2 h-2 rounded-full bg-[#00f0ff] animate-bounce" style={{ animationDelay: '0ms' }} />
                                                    <div className="w-2 h-2 rounded-full bg-[#00f0ff] animate-bounce" style={{ animationDelay: '150ms' }} />
                                                    <div className="w-2 h-2 rounded-full bg-[#00f0ff] animate-bounce" style={{ animationDelay: '300ms' }} />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Chat Input Area */}
                            <div style={{ padding: '16px' }} className="bg-[#111f22]/60 backdrop-blur-xl border-t border-[#25d1f4]/10 shrink-0">
                                <div className="max-w-4xl mx-auto flex flex-col gap-3">
                                    {/* Quick Actions */}
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            onClick={() => setIsStyleModalOpen(true)}
                                            className="bg-[rgba(255,255,255,0.05)] hover:bg-[#00f0ff]/20 hover:text-[#00f0ff] text-[#94a3b8] text-[10px] font-medium rounded-full border border-[#25d1f4]/10 transition-all flex items-center gap-1"
                                            style={{ padding: '6px 12px' }}
                                        >
                                            <Sparkles size={12} />
                                            {selectedStyle !== 'none' ? STYLE_OPTIONS.find(s => s.id === selectedStyle)?.label : 'Style'}
                                        </button>
                                        {referenceImage && (
                                            <div className="flex items-center gap-2 bg-[rgba(255,255,255,0.05)] px-3 py-1.5 rounded-full border border-[#25d1f4]/10">
                                                <img src={referenceImage} alt="Ref" className="w-5 h-5 rounded object-cover" />
                                                <span className="text-[10px] text-[#94a3b8]">Reference</span>
                                                <button onClick={() => setReferenceImage(null)} className="text-[#94a3b8] hover:text-red-400">
                                                    <X size={12} />
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {/* Input */}
                                    <div className="relative flex items-center">
                                        <textarea
                                            style={{ padding: '14px 80px 14px 16px' }}
                                            className="w-full bg-[#0f0f2e]/50 border border-[#25d1f4]/20 focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]/20 rounded-2xl text-sm text-[#f0f0f0] placeholder:text-[#94a3b8]/40 resize-none max-h-32 transition-all custom-scrollbar"
                                            placeholder="Describe the NFT you want to generate..."
                                            value={prompt}
                                            onChange={(e) => {
                                                setPrompt(e.target.value);
                                                e.target.style.height = 'auto';
                                                e.target.style.height = e.target.scrollHeight + 'px';
                                            }}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' && !e.shiftKey) {
                                                    e.preventDefault();
                                                    handleGenerate();
                                                }
                                            }}
                                            disabled={isGenerating}
                                            rows={1}
                                        />
                                        <div className="absolute right-2 flex items-center gap-1">
                                            <label style={{ padding: '8px' }} className="text-[#94a3b8] hover:text-[#00f0ff] transition-colors cursor-pointer rounded-lg hover:bg-[#00f0ff]/10">
                                                <Paperclip size={18} />
                                                <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                                                    const file = e.target.files?.[0];
                                                    if (file) {
                                                        const reader = new FileReader();
                                                        reader.onloadend = () => setReferenceImage(reader.result as string);
                                                        reader.readAsDataURL(file);
                                                    }
                                                }} />
                                            </label>
                                            <button
                                                onClick={handleGenerate}
                                                style={{ padding: '12px 16px' }}
                                                className={`rounded-xl flex items-center justify-center transition-all ${
                                                    prompt.trim() && !isGenerating
                                                        ? 'bg-gradient-to-br from-[#00f0ff] to-[#06b6d4] text-[#001217] shadow-lg shadow-[#00f0ff]/20 hover:scale-105 active:scale-95'
                                                        : 'bg-[#0f0f2e] text-[#94a3b8] cursor-not-allowed'
                                                }`}
                                            >
                                                {isGenerating ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Parameters Sidebar */}
                        <div className="lg:col-span-4 flex flex-col gap-6 flex flex-col h-full overflow-y-auto custom-scrollbar">
                            {/* Cost Summary */}
                            <div className={`${styles.sidebarCard} shrink-0`}>
                                <div className="flex items-center justify-between text-sm mb-3">
                                    <span className="text-[#94a3b8]">Generation Cost</span>
                                    <span className={selectedModel.provider === 'free' ? 'text-green-400 font-bold' : 'text-amber-400 font-bold'}>
                                        {selectedModel.provider === 'free' ? 'FREE' : `${collectionMode === 'single' ? 10 : 10 * supply} PCT`}
                                    </span>
                                </div>
                                {generatedNFTs.length > 0 && (
                                    <div className="flex items-center justify-between text-sm pt-3 border-t border-[#25d1f4]/10">
                                        <span className="text-[#94a3b8]">Generated</span>
                                        <span className="text-[#f0f0f0] font-medium">{generatedNFTs.length} NFT{generatedNFTs.length !== 1 ? 's' : ''}</span>
                                    </div>
                                )}
                            </div>

                            {/* Parameters Panel */}
                            <div className={`${styles.sidebarCard} shrink-0`}>
                                <h3 className="font-display text-sm font-bold text-[#00f0ff] mb-6 flex items-center gap-2 uppercase tracking-wider">
                                    <Settings size={14} />
                                    Parameters
                                </h3>
                                <div className="flex flex-col gap-6">
                                    {/* Model */}
                                    <div className="flex flex-col gap-2">
                                        <label className="text-[10px] text-[#94a3b8] uppercase tracking-widest font-medium">Model Version</label>
                                        <div className="flex flex-col gap-1.5">
                                            {MODEL_OPTIONS.map((model) => (
                                                <button
                                                    key={model.modelId} style={{ padding: '12px 16px' }}
                                                    onClick={() => setSelectedModel(model)}
                                                    className={`w-full rounded-lg text-xs flex items-center justify-between gap-2 transition-all ${
                                                        selectedModel.modelId === model.modelId
                                                            ? 'bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30'
                                                            : 'bg-[#0f0f2e] text-[#94a3b8] border border-transparent hover:border-[#25d1f4]/30'
                                                    }`}
                                                >
                                                    <span className="truncate">{model.name}</span>
                                                    <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded shrink-0 ${model.provider === 'free' ? 'bg-green-500/20 text-green-400' : 'bg-amber-500/20 text-amber-400'}`}>
                                                        {model.provider === 'free' ? 'FREE' : 'PRO'}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* API Key */}
                                    {selectedModel.provider !== 'free' && (
                                        <div className="flex flex-col gap-2">
                                            <label className="text-[10px] text-[#94a3b8] uppercase tracking-widest font-medium">API Key</label>
                                            <div style={{ padding: '8px 12px' }} className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/25 rounded-lg text-[#f0f0f0]">
                                                <Settings size={14} className="text-amber-400 shrink-0" />
                                                <input
                                                    type="password"
                                                    placeholder={`${selectedModel.provider.toUpperCase()} Key`}
                                                    value={apiKey}
                                                    onChange={(e) => setApiKey(e.target.value)}
                                                    className="flex-1 bg-transparent text-xs text-[#f0f0f0] outline-none placeholder:text-[#94a3b8]/50"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* Mode */}
                                    <div className="flex flex-col gap-2">
                                        <label className="text-[10px] text-[#94a3b8] uppercase tracking-widest font-medium">Collection Mode</label>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                onClick={() => setCollectionMode('single')} style={{ padding: '10px 0' }}
                                                className={`rounded-lg text-xs font-medium transition-all ${
                                                    collectionMode === 'single'
                                                        ? 'bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30'
                                                        : 'bg-[#0f0f2e] text-[#94a3b8] border border-transparent hover:border-[#25d1f4]/30'
                                                }`}
                                            >
                                                Single
                                            </button>
                                            <button
                                                onClick={() => setCollectionMode('collection')} style={{ padding: '10px 0' }}
                                                className={`rounded-lg text-xs font-medium transition-all ${
                                                    collectionMode === 'collection'
                                                        ? 'bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30'
                                                        : 'bg-[#0f0f2e] text-[#94a3b8] border border-transparent hover:border-[#25d1f4]/30'
                                                }`}
                                            >
                                                Collection
                                            </button>
                                        </div>
                                    </div>

                                    {/* Supply */}
                                    {collectionMode === 'collection' && (
                                        <div className="flex flex-col gap-2">
                                            <label className="text-[10px] text-[#94a3b8] uppercase tracking-widest font-medium">Supply</label>
                                            <div className="flex items-center gap-2">
                                                <button onClick={decrementSupply} style={{ padding: '8px' }} className="text-[#94a3b8] hover:text-white hover:bg-[#0f0f2e] rounded-lg transition-colors">
                                                    <ChevronDown size={14} />
                                                </button>
                                                <input
                                                    type="number"
                                                    value={supply}
                                                    onChange={handleSupplyChange}
                                                    style={{ padding: '8px 12px' }}
                                                    className="flex-1 bg-[#0f0f2e] border border-[#25d1f4]/20 rounded-lg text-center text-sm text-[#f0f0f0] outline-none focus:border-[#00f0ff]/50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                    min="1"
                                                    max="10000"
                                                />
                                                <button onClick={incrementSupply} style={{ padding: '8px' }} className="text-[#94a3b8] hover:text-white hover:bg-[#0f0f2e] rounded-lg transition-colors">
                                                    <ChevronUp size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Style */}
                                    <div className="flex flex-col gap-2">
                                        <label className="text-[10px] text-[#94a3b8] uppercase tracking-widest font-medium">Style Preset</label>
                                        <button
                                            onClick={() => setIsStyleModalOpen(true)} style={{ padding: '12px 16px' }}
                                            className={`w-full flex items-center justify-between rounded-lg text-xs transition-all border ${
                                                selectedStyle !== 'none'
                                                    ? 'bg-[#00f0ff]/10 text-[#00f0ff] border-[#00f0ff]/30'
                                                    : 'bg-[#0f0f2e] text-[#94a3b8] border-transparent hover:border-[#25d1f4]/30'
                                            }`}
                                        >
                                            <span className="flex items-center gap-2">
                                                <Sparkles size={12} />
                                                {selectedStyle !== 'none' ? STYLE_OPTIONS.find(s => s.id === selectedStyle)?.label : 'Select style'}
                                            </span>
                                            <ChevronRight size={12} />
                                        </button>
                                    </div>

                                    {/* Reference Image */}
                                    <div className="flex flex-col gap-2">
                                        <label className="text-[10px] text-[#94a3b8] uppercase tracking-widest font-medium">Reference Image</label>
                                        {referenceImage ? (
                                            <div className="relative rounded-xl overflow-hidden border border-[#25d1f4]/20">
                                                <img src={referenceImage} alt="Reference" className="w-full h-24 object-cover" />
                                                <button
                                                    onClick={() => setReferenceImage(null)}
                                                    className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-full text-[#94a3b8] hover:text-red-400 transition-colors"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </div>
                                        ) : (
                                            <label style={{ padding: '24px 16px' }} className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#25d1f4]/30 text-[#94a3b8] hover:border-[#00f0ff]/30 hover:text-[#00f0ff] cursor-pointer transition-all">
                                                <Paperclip size={20} />
                                                <span className="text-[11px]">Upload reference image</span>
                                                <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                                                    const file = e.target.files?.[0];
                                                    if (file) {
                                                        const reader = new FileReader();
                                                        reader.onloadend = () => setReferenceImage(reader.result as string);
                                                        reader.readAsDataURL(file);
                                                    }
                                                }} />
                                            </label>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                </main>
            </div>

            {/* Style Selection Modal */}
            {isStyleModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-[#111116] border border-white/10 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
                        {/* Header */}
                        <div className="flex items-center justify-between p-6 border-b border-white/5 bg-[#15151a]">
                            <div className="flex items-center gap-4">
                                <span className="flex items-center justify-center w-12 h-8 rounded-lg border border-white/10 text-slate-400 font-mono text-sm bg-white/5">
                                    17
                                </span>
                                <h3 className="text-[15px] font-medium tracking-widest text-slate-300 uppercase">
                                    Select A Style
                                </h3>
                            </div>
                            <button
                                onClick={() => setIsStyleModalOpen(false)}
                                className="flex items-center gap-2 text-[13px] font-medium tracking-wide text-slate-400 hover:text-white transition-colors uppercase group"
                            >
                                Close
                                <div className="p-1.5 rounded-md bg-white/5 group-hover:bg-white/10 transition-colors border border-white/5 group-hover:border-white/20">
                                    <X size={14} />
                                </div>
                            </button>
                        </div>

                        {/* Grid */}
                        <div className="p-6 overflow-y-auto custom-scrollbar flex-1 bg-[#111116]">
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                                {STYLE_OPTIONS.map((styleOption) => {
                                    const isSelected = selectedStyle === styleOption.id;
                                    return (
                                        <div
                                            key={styleOption.id}
                                            onClick={() => {
                                                setSelectedStyle(styleOption.id);
                                            }}
                                            className={`relative group cursor-pointer rounded-[20px] overflow-hidden border ${isSelected ? 'border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'border-white/5 hover:border-white/20'} transition-all bg-[#1a1a24] aspect-[4/5] flex flex-col`}
                                        >
                                            {/* Selection Indicator */}
                                            {isSelected && (
                                                <div className="absolute top-4 left-4 z-10 w-7 h-7 rounded-full bg-blue-500 text-white flex items-center justify-center shadow-lg">
                                                    <Check size={14} strokeWidth={3} />
                                                </div>
                                            )}

                                            {/* Top visual area */}
                                            <div className={`flex-1 flex items-center justify-center overflow-hidden ${styleOption.bgColor || ''}`}>
                                                {styleOption.type === 'none' && styleOption.icon && (
                                                    <styleOption.icon size={36} strokeWidth={1.5} className="text-slate-400 group-hover:text-slate-200 transition-colors" />
                                                )}
                                                {styleOption.image && (
                                                    <img
                                                        src={styleOption.image}
                                                        alt={styleOption.label}
                                                        className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                                                        onError={(e) => {
                                                            // Fallback to icon if image fails to load
                                                            const target = e.target as HTMLImageElement;
                                                            target.style.display = 'none';
                                                            const parent = target.parentElement;
                                                            if (parent) {
                                                                const iconDiv = document.createElement('div');
                                                                iconDiv.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="text-slate-400"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>';
                                                                parent.appendChild(iconDiv);
                                                            }
                                                        }}
                                                    />
                                                )}
                                            </div>

                                            {/* Label area */}
                                            <div className="h-[72px] flex items-center justify-center bg-[#15151a] border-t border-white/5 text-center p-4">
                                                <span className={`text-[15px] font-medium leading-tight ${isSelected ? 'text-white' : 'text-slate-300 group-hover:text-white'} transition-colors`}>
                                                    {styleOption.label}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Trait Editor Modal */}
            {isTraitModalOpen && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}>
                    <div style={{ background: '#111116', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, width: '100%', maxWidth: 520, overflow: 'hidden', boxShadow: '0 25px 80px rgba(0,0,0,0.6), 0 0 40px rgba(0,242,255,0.05)', display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
                        {/* Header */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'linear-gradient(135deg, #15151a 0%, #1a1a2e 100%)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(0,242,255,0.1)', border: '1px solid rgba(0,242,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Edit3 style={{ color: '#00f2ff' }} size={18} />
                                </div>
                                <h3 style={{ fontSize: 17, fontWeight: 600, color: '#fff', letterSpacing: '0.3px', margin: 0 }}>
                                    Edit Metadata &amp; Traits
                                </h3>
                            </div>
                            <button
                                onClick={() => setIsTraitModalOpen(false)}
                                style={{ padding: 8, borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: 'none', cursor: 'pointer', color: '#94a3b8', display: 'flex' }}
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {/* Form */}
                        <div style={{ padding: 24, overflowY: 'auto', flex: 1, background: '#111116', display: 'flex', flexDirection: 'column', gap: 20 }}>
                            <div>
                                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>NFT Name</label>
                                <input
                                    type="text"
                                    value={nftName}
                                    onChange={(e) => setNftName(e.target.value)}
                                    style={{ width: '100%', background: '#1a1a24', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '12px 16px', color: '#fff', fontSize: 15, outline: 'none', boxSizing: 'border-box' }}
                                    placeholder="Enter NFT Name"
                                />
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Description</label>
                                <textarea
                                    value={nftDescription}
                                    onChange={(e) => setNftDescription(e.target.value)}
                                    style={{ width: '100%', background: '#1a1a24', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '12px 16px', color: '#fff', fontSize: 15, outline: 'none', resize: 'none', height: 100, boxSizing: 'border-box' }}
                                    placeholder="Enter NFT Description"
                                />
                            </div>

                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                                    <label style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Custom Traits</label>
                                    <button
                                        onClick={() => setNftTraits([...nftTraits, { trait_type: '', value: '' }])}
                                        style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4, fontWeight: 600, color: '#00f2ff', background: 'rgba(0,242,255,0.08)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: 8, padding: '6px 12px', cursor: 'pointer' }}
                                    >
                                        <Plus size={12} /> ADD TRAIT
                                    </button>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                    {nftTraits.map((trait, index) => (
                                        <div key={index} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                                            <input
                                                type="text"
                                                value={trait.trait_type}
                                                onChange={(e) => {
                                                    const newTraits = [...nftTraits];
                                                    newTraits[index].trait_type = e.target.value;
                                                    setNftTraits(newTraits);
                                                }}
                                                style={{ flex: 1, background: '#1a1a24', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: '10px 14px', color: '#fff', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
                                                placeholder="e.g. Background"
                                            />
                                            <input
                                                type="text"
                                                value={trait.value}
                                                onChange={(e) => {
                                                    const newTraits = [...nftTraits];
                                                    newTraits[index].value = e.target.value;
                                                    setNftTraits(newTraits);
                                                }}
                                                style={{ flex: 1, background: '#1a1a24', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: '10px 14px', color: '#fff', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
                                                placeholder="e.g. Neon Purple"
                                            />
                                            <button
                                                onClick={() => {
                                                    const newTraits = [...nftTraits];
                                                    newTraits.splice(index, 1);
                                                    setNftTraits(newTraits);
                                                }}
                                                style={{ padding: 10, color: '#64748b', background: '#1a1a24', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, cursor: 'pointer', display: 'flex' }}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    ))}
                                    {nftTraits.length === 0 && (
                                        <div style={{ textAlign: 'center', padding: '20px 0', border: '1px dashed rgba(255,255,255,0.1)', borderRadius: 12, background: 'rgba(255,255,255,0.02)' }}>
                                            <span style={{ fontSize: 13, color: '#475569' }}>No custom traits yet. Click &apos;Add Trait&apos; to create one.</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div style={{ padding: '16px 24px', borderTop: '1px solid rgba(255,255,255,0.06)', background: '#15151a', display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                            <button
                                onClick={() => setIsTraitModalOpen(false)}
                                style={{ padding: '10px 20px', borderRadius: 12, fontWeight: 500, fontSize: 14, color: '#94a3b8', background: 'transparent', border: '1px solid rgba(255,255,255,0.08)', cursor: 'pointer' }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={async () => {
                                    // Update local state immediately
                                    setGeneratedNFTs(prev => prev.map(n =>
                                        n.id === editingNftId
                                            ? { ...n, metadata: { ...n.metadata, name: nftName, description: nftDescription, attributes: nftTraits, supply: n.metadata?.supply || 1, styles: n.metadata?.styles || [] } }
                                            : n
                                    ));
                                    setIsTraitModalOpen(false);
                                    // Persist to backend
                                    if (editingNftId) {
                                        try {
                                            await apiService.updateNFTMetadata(editingNftId, {
                                                name: nftName,
                                                description: nftDescription,
                                                attributes: nftTraits,
                                            });
                                            toast.success('Metadata saved successfully!');
                                        } catch (error) {
                                            console.error('Failed to save metadata:', error);
                                            toast.error('Metadata updated locally but failed to save to server.');
                                        }
                                    }
                                }}
                                style={{ padding: '10px 24px', background: 'linear-gradient(135deg, #00c8ff 0%, #00f2ff 100%)', borderRadius: 12, fontWeight: 600, fontSize: 14, color: '#000', border: 'none', cursor: 'pointer', letterSpacing: '0.3px' }}
                            >
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Leave Page Warning Modal */}
            {showLeaveModal && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}>
                    <div style={{
                        background: 'linear-gradient(145deg, #0f0f1e, #14142a)',
                        border: '1px solid rgba(139,92,246,0.25)',
                        borderRadius: '24px',
                        padding: '36px',
                        width: '100%',
                        maxWidth: '480px',
                        boxShadow: '0 32px 96px rgba(0,0,0,0.6)',
                        position: 'relative',
                    }}>
                        {/* Header */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div style={{
                                    width: 40, height: 40, borderRadius: '10px',
                                    background: 'rgba(239,68,68,0.15)',
                                    border: '1px solid rgba(239,68,68,0.3)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}>
                                    <AlertTriangle size={18} style={{ color: '#f87171' }} />
                                </div>
                                <div>
                                    <div style={{ fontFamily: 'Space Grotesk, sans-serif', fontWeight: 800, fontSize: '1.1rem', color: '#fff' }}>
                                        Unsaved NFTs
                                    </div>
                                    <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.35)' }}>Transfer to save them to your collection</div>
                                </div>
                            </div>
                            <button onClick={() => { setShowLeaveModal(false); setPendingUrl(null); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.4)', padding: 4 }}>
                                <X size={20} />
                            </button>
                        </div>

                        {/* Warning Box */}
                        <div style={{
                            display: 'flex', gap: '14px', alignItems: 'center',
                            padding: '14px 16px',
                            background: 'rgba(239,68,68,0.05)',
                            border: '1px solid rgba(239,68,68,0.15)',
                            borderRadius: '14px',
                            marginBottom: '28px',
                        }}>
                            <div style={{ fontSize: '0.9rem', color: '#fff', lineHeight: 1.5 }}>
                                You have <span style={{ fontWeight: 700 }}>{generatedNFTs.length} untransferred NFT{generatedNFTs.length > 1 ? 's' : ''}</span> in the generator.
                                <br />
                                <span style={{ color: '#f87171', fontWeight: 700 }}>If you leave now, they will be lost forever.</span>
                            </div>
                        </div>

                        {/* Submit */}
                        <button
                            onClick={() => {
                                setShowLeaveModal(false);
                                setPendingUrl(null);
                            }}
                            style={{
                                width: '100%',
                                padding: '15px',
                                borderRadius: '12px',
                                background: 'linear-gradient(135deg, #8b5cf6, #00f0ff)',
                                border: 'none',
                                color: '#fff',
                                fontWeight: 800,
                                fontSize: '0.95rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '10px',
                                marginBottom: '12px',
                            }}
                        >
                            Stay & Transfer
                        </button>
                        <button
                            onClick={() => {
                                setShowLeaveModal(false);
                                if (pendingUrl) window.location.href = pendingUrl;
                            }}
                            style={{
                                width: '100%',
                                padding: '12px',
                                borderRadius: '12px',
                                background: 'transparent',
                                border: 'none',
                                color: 'rgba(255,255,255,0.35)',
                                fontWeight: 600,
                                fontSize: '0.9rem',
                                cursor: 'pointer',
                            }}
                        >
                            Leave Without Saving
                        </button>
                    </div>
                </div>
            )}

            {/* Transfer Confirmation Modal */}
            {showTransferModal && transferringNft && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}>
                    <div style={{
                        background: 'linear-gradient(145deg, #0f0f1e, #14142a)',
                        border: '1px solid rgba(139,92,246,0.25)',
                        borderRadius: '24px',
                        padding: '36px',
                        width: '100%',
                        maxWidth: '480px',
                        boxShadow: '0 32px 96px rgba(0,0,0,0.6)',
                        position: 'relative',
                    }}>
                        {/* Header */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div style={{
                                    width: 40, height: 40, borderRadius: '10px',
                                    background: 'rgba(34,197,94,0.15)',
                                    border: '1px solid rgba(34,197,94,0.3)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}>
                                    <Check size={18} style={{ color: '#4ade80' }} />
                                </div>
                                <div>
                                    <div style={{ fontFamily: 'Space Grotesk, sans-serif', fontWeight: 800, fontSize: '1.1rem', color: '#fff' }}>
                                        Transfer NFT
                                    </div>
                                    <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.35)' }}>Move to your collection</div>
                                </div>
                            </div>
                            <button onClick={() => { setShowTransferModal(false); setTransferringNft(null); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.4)', padding: 4 }}>
                                <X size={20} />
                            </button>
                        </div>

                        {/* NFT Preview */}
                        <div style={{
                            display: 'flex', gap: '14px', alignItems: 'center',
                            padding: '14px 16px',
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid rgba(255,255,255,0.06)',
                            borderRadius: '14px',
                            marginBottom: '28px',
                        }}>
                            <img
                                src={transferringNft.imageUrl}
                                alt=""
                                style={{ width: 60, height: 60, borderRadius: '10px', objectFit: 'cover' }}
                                onError={e => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=NFT&background=141428&color=8b5cf6`; }}
                            />
                            <div>
                                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fff', marginBottom: 3 }}>
                                    {transferringNft.metadata?.name || (transferringNft.prompt?.slice(0, 40) + (transferringNft.prompt && transferringNft.prompt.length > 40 ? '...' : ''))}
                                </div>
                                <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.35)' }}>
                                    {transferringNft.modelId} · AI Generated
                                </div>
                            </div>
                        </div>

                        {/* Info Box */}
                        <div style={{
                            padding: '14px 16px',
                            background: 'rgba(34,197,94,0.05)',
                            border: '1px solid rgba(34,197,94,0.15)',
                            borderRadius: '14px',
                            marginBottom: '28px',
                        }}>
                            <div style={{ fontSize: '0.9rem', color: '#fff', lineHeight: 1.5 }}>
                                This NFT will be moved to <span style={{ color: '#4ade80', fontWeight: 700 }}>My NFTs</span> and saved permanently in your collection.
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <button
                            onClick={async () => {
                                try {
                                    await apiService.transferNFTToCollection(transferringNft.id);
                                    setGeneratedNFTs(prev => prev.filter(n => n.id !== transferringNft.id));
                                    toast.success('Transferred to My NFTs.', { duration: 4000 });
                                    setShowTransferModal(false);
                                    setTransferringNft(null);
                                } catch (err) {
                                    toast.error('Failed to transfer');
                                }
                            }}
                            style={{
                                width: '100%',
                                padding: '15px',
                                borderRadius: '12px',
                                background: 'linear-gradient(135deg, #22c55e, #16a34a)',
                                border: 'none',
                                color: '#fff',
                                fontWeight: 800,
                                fontSize: '0.95rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '10px',
                                marginBottom: '12px',
                            }}
                        >
                            <Check size={18} /> Confirm Transfer
                        </button>
                        <button
                            onClick={() => {
                                setShowTransferModal(false);
                                setTransferringNft(null);
                            }}
                            style={{
                                width: '100%',
                                padding: '12px',
                                borderRadius: '12px',
                                background: 'transparent',
                                border: 'none',
                                color: 'rgba(255,255,255,0.35)',
                                fontWeight: 600,
                                fontSize: '0.9rem',
                                cursor: 'pointer',
                            }}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {showDeleteModal && deletingNft && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}>
                    <div style={{
                        background: 'linear-gradient(145deg, #0f0f1e, #14142a)',
                        border: '1px solid rgba(139,92,246,0.25)',
                        borderRadius: '24px',
                        padding: '36px',
                        width: '100%',
                        maxWidth: '480px',
                        boxShadow: '0 32px 96px rgba(0,0,0,0.6)',
                        position: 'relative',
                    }}>
                        {/* Header */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div style={{
                                    width: 40, height: 40, borderRadius: '10px',
                                    background: 'rgba(239,68,68,0.15)',
                                    border: '1px solid rgba(239,68,68,0.3)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}>
                                    <Trash2 size={18} style={{ color: '#f87171' }} />
                                </div>
                                <div>
                                    <div style={{ fontFamily: 'Space Grotesk, sans-serif', fontWeight: 800, fontSize: '1.1rem', color: '#fff' }}>
                                        Delete NFT
                                    </div>
                                    <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.35)' }}>This action cannot be undone</div>
                                </div>
                            </div>
                            <button onClick={() => { setShowDeleteModal(false); setDeletingNft(null); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.4)', padding: 4 }}>
                                <X size={20} />
                            </button>
                        </div>

                        {/* NFT Preview */}
                        <div style={{
                            display: 'flex', gap: '14px', alignItems: 'center',
                            padding: '14px 16px',
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid rgba(255,255,255,0.06)',
                            borderRadius: '14px',
                            marginBottom: '28px',
                        }}>
                            <img
                                src={deletingNft.imageUrl}
                                alt=""
                                style={{ width: 60, height: 60, borderRadius: '10px', objectFit: 'cover' }}
                                onError={e => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=NFT&background=141428&color=8b5cf6`; }}
                            />
                            <div>
                                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fff', marginBottom: 3 }}>
                                    {deletingNft.metadata?.name || (deletingNft.prompt?.slice(0, 40) + (deletingNft.prompt && deletingNft.prompt.length > 40 ? '...' : ''))}
                                </div>
                                <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.35)' }}>
                                    {deletingNft.modelId} · AI Generated
                                </div>
                            </div>
                        </div>

                        {/* Warning Box */}
                        <div style={{
                            padding: '14px 16px',
                            background: 'rgba(239,68,68,0.05)',
                            border: '1px solid rgba(239,68,68,0.15)',
                            borderRadius: '14px',
                            marginBottom: '28px',
                        }}>
                            <div style={{ fontSize: '0.9rem', color: '#fff', lineHeight: 1.5 }}>
                                This NFT will be <span style={{ color: '#f87171', fontWeight: 700 }}>permanently deleted</span>. This action cannot be reversed.
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <button
                            onClick={async () => {
                                try {
                                    await apiService.deleteNFT(deletingNft.id);
                                    setGeneratedNFTs(prev => prev.filter(n => n.id !== deletingNft.id));
                                    toast.success('NFT deleted');
                                    setShowDeleteModal(false);
                                    setDeletingNft(null);
                                } catch (err) {
                                    toast.error('Failed to delete');
                                }
                            }}
                            style={{
                                width: '100%',
                                padding: '15px',
                                borderRadius: '12px',
                                background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                                border: 'none',
                                color: '#fff',
                                fontWeight: 800,
                                fontSize: '0.95rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '10px',
                                marginBottom: '12px',
                            }}
                        >
                            <Trash2 size={18} /> Confirm Delete
                        </button>
                        <button
                            onClick={() => {
                                setShowDeleteModal(false);
                                setDeletingNft(null);
                            }}
                            style={{
                                width: '100%',
                                padding: '12px',
                                borderRadius: '12px',
                                background: 'transparent',
                                border: 'none',
                                color: 'rgba(255,255,255,0.35)',
                                fontWeight: 600,
                                fontSize: '0.9rem',
                                cursor: 'pointer',
                            }}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* Overlay Border */}
            <div className="fixed inset-0 pointer-events-none border-[1px] border-slate-100 dark:border-white/5 m-4 rounded-3xl z-[1000]"></div>
        </div>
    );
}

