'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useHederaWeb3 } from '@/context/hedera-web3';
import {
    ChevronDown, ChevronUp, Type, Wand2, Plus,
    Loader2, Download, ExternalLink, Settings, Hexagon, CheckCircle2,
    X, Ban, Grid, Image as ImageIcon, Check, Upload as UploadIcon, Wallet, Edit3, Trash2, AlertTriangle
} from 'lucide-react';
import { toast } from 'sonner';
import { apiService, resolveImageUrl } from '@/services/api';
import { GeneratedNFT } from '@/types/nft';
import TopBar from '@/app/components/TopBar';
import styles from './nft-generator.module.css';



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

    const [isStyleModalOpen, setIsStyleModalOpen] = useState(false);
    const [selectedStyle, setSelectedStyle] = useState('none');

    // Hedera Wallet
    const { wallet: hederaWallet, associateToken, connectWallet: connectHedera, deductCoins } = useHederaWeb3();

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

        setIsGenerating(true);
        try {
            // Calculate cost: free model = 0 PCT, premium models = 10 PCT per item
            const isFreeModel = selectedModel.provider === 'free';
            const cost = isFreeModel ? 0 : (collectionMode === 'single' ? 10 : 10 * supply);

            // Deduct PCT cost first (only for premium models)
            if (cost > 0) {
                try {
                    const result = await deductCoins(cost, `NFT Generation x${collectionMode === 'single' ? 1 : supply}`);
                    if (!result.success) {
                        toast.error(result.error || 'Insufficient PCT to generate. Please buy more.');
                        setIsGenerating(false);
                        return;
                    }
                } catch (err: any) {
                    toast.error('Payment failed: ' + (err.message || 'Could not deduct PCT.'));
                    setIsGenerating(false);
                    return;
                }
            }

            const response = await apiService.generateNFT({
                prompt,
                modelId: selectedModel.modelId,
                supply,
                styles: selectedStyle !== 'none' ? [STYLE_OPTIONS.find(s => s.id === selectedStyle)?.label || ''] : [],
                steps: 2,
                singleImage: collectionMode === 'single',
                provider: selectedModel.provider,
                apiKey: apiKey.trim() || undefined,
                referenceImage: referenceImage || undefined
            });

            if (response.success && response.jobIds) {
                setUserCredits(response.remainingCredits);
                if (user) {
                    setUser({ ...user, credits: response.remainingCredits });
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
        <div className="min-h-screen font-sans dark text-slate-100 bg-transparent">
            {/* Shared Top Bar */}
            <TopBar />

            <main className={styles.container}>
                {/* Ambient Background Orbs - matching my-nfts theme */}
                <div className={styles.bgOrb1} />
                <div className={styles.bgOrb2} />

                {/* Content Container */}
                <div className={styles.contentWrapper}>
                    <h1 className={styles.pageTitle}>
                        Generate <br />
                        <span className={styles.nftBadgeWrapper}>
                            <span className={styles.nftBadgeText}>NFT</span>
                        </span>
                        with AI.
                    </h1>
                    <p className={styles.subtitle}>
                        Create and mint NFT artwork on Hedera in seconds
                    </p>

                    <div className={styles.controlsContainer}>
                        <div className={`relative group ${styles.inputGroup}`}>
                            <div className={styles.glowBorder}></div>
                            <div className={styles.inputBox}>
                                <textarea
                                    className={styles.textarea}
                                    placeholder="A collection of cute cyberpunk robots..."
                                    value={prompt}
                                    onChange={(e) => setPrompt(e.target.value)}
                                    disabled={isGenerating}
                                ></textarea>

                                {/* Reference Image Preview */}
                                {referenceImage && (
                                    <div className="absolute top-3 right-3 w-16 h-16 rounded-lg border border-white/20 overflow-hidden group/ref z-10">
                                        <img src={referenceImage} alt="Reference" className="w-full h-full object-cover" />
                                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/ref:opacity-100 transition-opacity flex items-center justify-center">
                                            <button
                                                onClick={() => setReferenceImage(null)}
                                                className="p-1 hover:text-red-400 text-white transition-colors"
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <div className={styles.actionRow}>
                                    <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-600 text-white rounded">NEW</span>

                                    {/* Image Upload Button */}
                                    <label className="p-2 text-slate-400 hover:text-[#00f2ff] cursor-pointer transition-colors" title="Upload Reference Image">
                                        <ImageIcon size={20} />
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                                const file = e.target.files?.[0];
                                                if (file) {
                                                    const reader = new FileReader();
                                                    reader.onloadend = () => setReferenceImage(reader.result as string);
                                                    reader.readAsDataURL(file);
                                                }
                                            }}
                                        />
                                    </label>

                                    <button className="p-2 text-slate-400 hover:text-[#00f2ff]">
                                        <Wand2 size={20} />
                                    </button>
                                    <button
                                        className={styles.generateBtn}
                                        onClick={handleGenerate}
                                        disabled={isGenerating}
                                    >
                                        {isGenerating ? (
                                            <>
                                                <Loader2 size={16} className="animate-spin mr-2" />
                                                Generating...
                                            </>
                                        ) : (
                                            selectedModel.provider === 'free'
                                                ? 'Generate (Free)'
                                                : `Generate (${collectionMode === 'single' ? 10 : 10 * supply} PCT)`
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {selectedModel.provider !== 'free' && (
                            <div className="mt-4 animate-in fade-in slide-in-from-top-2 duration-300">
                                <div className="flex items-center gap-3 bg-[#111116] border border-amber-500/50 hover:border-amber-400 transition-colors px-4 py-3 rounded-xl w-full max-w-2xl shadow-[0_0_15px_rgba(245,158,11,0.1)]">
                                    <div className="text-amber-500">
                                        <Settings size={20} />
                                    </div>
                                    <input
                                        type="password"
                                        placeholder={`Enter your ${selectedModel.provider.toUpperCase()} API Key`}
                                        value={apiKey}
                                        onChange={(e) => setApiKey(e.target.value)}
                                        className="bg-transparent flex-1 text-[15px] font-medium text-slate-300 border-none outline-none placeholder:text-slate-500 placeholder:font-normal"
                                    />
                                </div>
                            </div>
                        )}

                        <div className={styles.footerControls}>
                            <div className="flex flex-wrap items-stretch gap-4">
                                <div className="relative group">
                                    <button className={styles.controlBtn}>
                                        <span className="text-slate-500">{collectionMode === 'single' ? 'SINGLE IMAGE' : 'COLLECTION'}</span>
                                        <ChevronDown size={14} className="group-hover:rotate-180 transition-transform" />
                                    </button>
                                    <div className="absolute bottom-full left-0 mb-1 w-64 bg-[#1a1a2e]/90 backdrop-blur-xl border border-white/[0.08] rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.5)] opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 origin-bottom scale-95 group-hover:scale-100">
                                        <div className="py-1.5 flex flex-col">
                                            <button onClick={() => setCollectionMode('single')} className={`flex flex-col px-4 py-2.5 hover:bg-white/[0.06] transition-colors text-left rounded-lg mx-1.5 ${collectionMode === 'single' ? 'bg-white/[0.04]' : ''}`}>
                                                <span className={`text-[13px] font-semibold ${collectionMode === 'single' ? 'text-[#00f2ff]' : 'text-white'}`}>Single NFT Image</span>
                                                <span className="text-[11px] text-slate-500 mt-0.5">Generates 1 image</span>
                                            </button>
                                            <button onClick={() => setCollectionMode('collection')} className={`flex flex-col px-4 py-2.5 hover:bg-white/[0.06] transition-colors text-left rounded-lg mx-1.5 ${collectionMode === 'collection' ? 'bg-white/[0.04]' : ''}`}>
                                                <span className={`text-[13px] font-semibold ${collectionMode === 'collection' ? 'text-[#00f2ff]' : 'text-white'}`}>Multi-NFT Collection</span>
                                                <span className="text-[11px] text-slate-500 mt-0.5">Generates {supply} unique variations</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                <div className="relative group">
                                    <div className={styles.controlBtn}>
                                        <span className="text-slate-500">SUPPLY</span>
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="number"
                                                value={supply}
                                                onChange={handleSupplyChange}
                                                className="w-12 text-center bg-transparent text-white border-none outline-none appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                                min="1"
                                                max="10000"
                                            />
                                            <div className="flex flex-col gap-0.5">
                                                <button
                                                    onClick={incrementSupply}
                                                    className="p-1 hover:text-[#00f2ff] transition-colors hover:bg-white/5 rounded"
                                                >
                                                    <ChevronUp size={14} />
                                                </button>
                                                <button
                                                    onClick={decrementSupply}
                                                    className="p-1 hover:text-[#00f2ff] transition-colors hover:bg-white/5 rounded"
                                                >
                                                    <ChevronDown size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="absolute top-full left-1/2 -translate-x-1/2 mt-3 w-[280px] bg-[#32323a] text-slate-100 text-[15px] font-medium leading-snug px-4 py-3 rounded-lg shadow-[0_10px_40px_rgba(0,0,0,0.5)] opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 pointer-events-none text-left">
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-[8px] border-transparent border-b-[#32323a]"></div>
                                        Defines how many NFT copies will be generated in a single batch.
                                    </div>
                                </div>
                                <div className="relative group">
                                    <button className={styles.controlBtn}>
                                        <span className="text-slate-500">MODEL</span>
                                        <span className="text-white">{selectedModel.name}</span>
                                        <ChevronDown size={14} className="group-hover:rotate-180 transition-transform" />
                                    </button>
                                    <div className="absolute bottom-full left-0 mb-1 w-64 bg-[#1a1a2e]/90 backdrop-blur-xl border border-white/[0.08] rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.5)] opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 origin-bottom scale-95 group-hover:scale-100">
                                        <div className="py-2 flex flex-col gap-1">
                                            {[
                                                { name: 'Pollinations Flux', category: 'Free', modelId: 'flux', provider: 'free' },
                                                { name: 'Gemini 2.5 Flash', category: 'Premium (BYOK)', modelId: 'gemini-2.5-flash-image', provider: 'gemini' },
                                                { name: 'OpenAI DALL-E 3', category: 'Premium (BYOK)', modelId: 'dall-e-3', provider: 'openai' },
                                                { name: 'Fal.ai Flux', category: 'Premium (BYOK)', modelId: 'fal-ai/flux/schnell', provider: 'fal' },
                                            ].map((model) => (
                                                <div
                                                    key={model.name}
                                                    className={`cursor-pointer flex flex-col px-4 py-2 hover:bg-white/[0.06] transition-colors text-left ${selectedModel.name === model.name ? 'bg-white/[0.04]' : ''}`}
                                                    onClick={() => setSelectedModel(model)}
                                                >
                                                    <span className={`text-[15px] font-semibold ${selectedModel.name === model.name ? 'text-[#00f2ff]' : 'text-white'}`}>{model.name}</span>
                                                    <span className={`text-[13px] mt-0.5 font-medium ${model.provider === 'free' ? 'text-green-500' : 'text-amber-500'}`}>{model.category}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <div className="relative group/style">
                                    <button
                                        className={styles.controlBtn}
                                        onClick={() => setIsStyleModalOpen(true)}
                                    >
                                        ADD STYLES <Plus size={14} />
                                    </button>
                                    <div className="absolute top-full left-1/2 -translate-x-1/2 mt-3 w-[260px] bg-[#32323a] text-slate-100 text-[15px] font-medium leading-snug px-4 py-3 rounded-lg shadow-[0_10px_40px_rgba(0,0,0,0.5)] opacity-0 invisible group-hover/style:opacity-100 group-hover/style:visible transition-all duration-200 z-50 pointer-events-none text-left">
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-[8px] border-transparent border-b-[#32323a]"></div>
                                        Enhances the artwork by applying a predefined artistic style.
                                    </div>
                                </div>
                                <div className="relative group/steps">
                                    <button className={styles.controlBtn}>
                                        2 STEPS <Plus size={14} />
                                    </button>
                                    <div className="absolute top-full left-1/2 -translate-x-1/2 mt-3 w-[220px] bg-[#32323a] text-slate-100 text-[15px] font-medium leading-snug px-4 py-3 rounded-lg shadow-[0_10px_40px_rgba(0,0,0,0.5)] opacity-0 invisible group-hover/steps:opacity-100 group-hover/steps:visible transition-all duration-200 z-50 pointer-events-none text-left">
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-[8px] border-transparent border-b-[#32323a]"></div>
                                        Controls processing steps to enhance detail and quality.
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Results Section */}
                {generatedNFTs.length > 0 && (
                    <div id="nft-results" style={{ paddingLeft: '5vw', paddingRight: '5vw', maxWidth: '1600px', margin: '0 auto' }} className="w-full py-16 relative z-30">
                        <div className="flex items-center justify-between mb-8 pl-2">
                            <h2 className="text-3xl font-bold text-white font-['Space_Grotesk']">
                                Generated <span className="text-[#00f2ff]">Results</span>
                            </h2>
                            <div className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-full px-4 py-1.5">
                                <span className="w-2 h-2 rounded-full bg-[#00f2ff] animate-pulse"></span>
                                <span className="font-mono text-sm tracking-wide text-slate-300">{generatedNFTs.length} ITEMS</span>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-8">
                            {generatedNFTs.map((nft) => (
                                <div key={nft.id} className={styles.nftCard}>
                                    <div className={styles.nftImageWrap}>
                                        <img
                                            src={nft.imageUrl}
                                            alt={nft.prompt}
                                            className={styles.nftImage}
                                        />
                                        <div className={styles.nftImageGradient} />

                                        {/* Status Badges */}
                                        <div className="absolute top-3 right-3 flex flex-wrap justify-end max-w-[80%] gap-2 z-10">
                                            {/* Hedera Badge */}
                                            {nft.isDeployed && (
                                                <div className={styles.statusHedera}>
                                                    <div className={styles.statusDot} style={{ background: 'var(--neon-green)', boxShadow: '0 0 8px rgba(0,255,135,0.8)' }} />
                                                    HEDERA
                                                </div>
                                            )}
                                            {/* EVM Badge */}
                                            {nft.web3Minted && (
                                                <div className={styles.statusEvm}>
                                                    <div className={styles.statusDot} style={{ background: '#3b82f6', boxShadow: '0 0 8px rgba(59,130,246,0.8)' }} />
                                                    EVM
                                                </div>
                                            )}
                                            {/* Solana Badge */}
                                            {nft.solanaMinted && (
                                                <div className={styles.statusSolana}>
                                                    <div className={styles.statusDot} style={{ background: 'var(--neon-purple)', boxShadow: '0 0 8px rgba(168,85,247,0.8)' }} />
                                                    SOLANA
                                                </div>
                                            )}
                                            {/* Draft Badge */}
                                            {!nft.isDeployed && !nft.web3Minted && !nft.solanaMinted && (
                                                <div className={styles.statusDraft}>
                                                    <div className={styles.statusDot} />
                                                    DRAFT
                                                </div>
                                            )}
                                        </div>

                                        {/* Hover Overlay */}
                                        <div className={styles.nftOverlay}>
                                            <div className="flex gap-4 mb-8">
                                                <button
                                                    className={`${styles.overlayBtn} ${styles.overlayBtnBlue}`}
                                                    title="Download"
                                                    onClick={(e) => { e.stopPropagation(); handleDownload(nft); }}
                                                >
                                                    <Download size={20} />
                                                </button>
                                                <button
                                                    className={`${styles.overlayBtn} ${styles.overlayBtnCyan}`}
                                                    title="Edit Traits & Metadata"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setEditingNftId(nft.id);
                                                        setNftName(nft.metadata?.name || '');
                                                        setNftDescription(nft.metadata?.description || '');
                                                        setNftTraits(nft.metadata?.attributes || []);
                                                        setIsTraitModalOpen(true);
                                                    }}
                                                >
                                                    <Edit3 size={20} />
                                                </button>
                                                <button
                                                    className={`${styles.overlayBtn}`}
                                                    style={{ background: 'rgba(239,68,68,0.15)', borderColor: 'rgba(239,68,68,0.3)', color: '#ef4444' }}
                                                    title="Delete NFT"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setDeletingNft(nft);
                                                        setShowDeleteModal(true);
                                                    }}
                                                >
                                                    <Trash2 size={20} />
                                                </button>
                                            </div>
                                            <div className={styles.overlayActions}>
                                                <button
                                                    onClick={async (e) => {
                                                        e.stopPropagation();
                                                        setTransferringNft(nft);
                                                        setShowTransferModal(true);
                                                    }}
                                                    className={styles.actionBtnPrimary}
                                                    title="Move this NFT to your collection dashboard"
                                                >
                                                    <Check size={14} /> TRANSFER TO MY NFTs
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className={styles.nftContent}>
                                        <h3 className={styles.nftTitle}>
                                            {nft.metadata?.name || (nft.prompt ? (nft.prompt.length > 30 ? nft.prompt.substring(0, 30) + '...' : nft.prompt) : 'Untitled NFT')}
                                        </h3>
                                        <p className={styles.nftPrompt}>
                                            {nft.metadata?.description || nft.prompt}
                                        </p>
                                        <div className={styles.nftMeta}>
                                            <div className={styles.nftDate}>
                                                <span>{new Date(nft.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                                            </div>
                                            <span className={styles.nftLabel}>
                                                AI GENERATED
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </main>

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

