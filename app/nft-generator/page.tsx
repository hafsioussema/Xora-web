'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useAccount } from 'wagmi';
import {
    ChevronDown, ChevronUp, Type, Wand2, Plus,
    Loader2, Download, ExternalLink, Settings, Hexagon, CheckCircle2,
    X, Ban, Grid, Image as ImageIcon, Check
} from 'lucide-react';
import { toast } from 'sonner';
import { apiService } from '@/services/api';
import { GeneratedNFT } from '@/types/nft';
import TopBar from '@/app/components/TopBar';
import styles from './nft-generator.module.css';

const STYLE_OPTIONS = [
    { id: 'none', label: 'None', type: 'none', icon: Ban },
    { id: 'detailed', label: 'Detailed Textures', type: 'icon', icon: Grid },
    { id: 'hdr', label: 'Enhance (HDR)', type: 'icon', icon: Wand2 },
    { id: '3d-model', label: '3D Model', type: 'image', icon: ImageIcon, bgColor: 'bg-slate-800' },
    { id: 'cinematic', label: 'Cinematic', type: 'image', icon: ImageIcon, bgColor: 'bg-indigo-900' },
    { id: 'photographic', label: 'Photographic', type: 'image', icon: ImageIcon, bgColor: 'bg-slate-700' },
    { id: 'analog-film', label: 'Analog Film', type: 'image', icon: ImageIcon, bgColor: 'bg-amber-900' },
    { id: 'anime', label: 'Anime', type: 'image', icon: ImageIcon, bgColor: 'bg-pink-900' },
    { id: 'comic-book', label: 'Comic Book', type: 'image', icon: ImageIcon, bgColor: 'bg-blue-900' },
];

export default function NftGenerator() {
    const router = useRouter();
    const { user, setUser } = useAuthStore();
    const { address } = useAccount();

    const [supply, setSupply] = useState(8);
    const [prompt, setPrompt] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [selectedModel, setSelectedModel] = useState({ name: 'Pollinations Flux', category: 'Free Provider', modelId: 'flux', provider: 'free' });
    const [apiKey, setApiKey] = useState('');
    const [generatedNFTs, setGeneratedNFTs] = useState<GeneratedNFT[]>([]);
    const [userCredits, setUserCredits] = useState(0);
    const [mintingId, setMintingId] = useState<string | null>(null);
    const [isStyleModalOpen, setIsStyleModalOpen] = useState(false);
    const [selectedStyle, setSelectedStyle] = useState('none');

    // Load user NFTs and credits on mount
    React.useEffect(() => {
        loadUserData();
    }, []);

    const loadUserData = async () => {
        try {
            const [nfts, user] = await Promise.all([
                apiService.getUserNFTs(),
                apiService.getCurrentUser()
            ]);
            setGeneratedNFTs(nfts);
            if (user) {
                setUser(user);
                setUserCredits(user.credits || 0);
            } else {
                setUserCredits(0);
            }
        } catch (error: any) {
            console.error('Failed to load user data:', error);
            setGeneratedNFTs([]);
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

    const handleMint = async (nft: GeneratedNFT) => {
        if (nft.isDeployed) {
            toast.info('This NFT is already minted on Hedera');
            return;
        }
        setMintingId(nft.id);
        try {
            const result = await apiService.mintNFT(nft.id);
            if (result.success) {
                toast.success(
                    <div>
                        <p className="font-semibold">NFT Minted on Hedera! 🎉</p>
                        <p className="text-xs mt-1 opacity-80">Serial #{result.serialNumber}</p>
                        <a
                            href={result.hashscanUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-cyan-400 underline mt-1 block"
                        >
                            View on HashScan →
                        </a>
                    </div>,
                    { duration: 8000 }
                );
                // Update the NFT in local state
                setGeneratedNFTs(prev =>
                    prev.map(n =>
                        n.id === nft.id
                            ? {
                                ...n,
                                isDeployed: true,
                                transactionHash: result.transactionHash,
                                hederaTokenId: result.hederaTokenId,
                                hederaSerialNumber: result.serialNumber,
                                hashscanUrl: result.hashscanUrl,
                            }
                            : n
                    )
                );
            }
        } catch (error: any) {
            console.error('Mint error:', error);
            const msg = error.response?.data?.message || 'Failed to mint NFT';
            toast.error(msg);
        } finally {
            setMintingId(null);
        }
    };

    const handleGenerate = async () => {
        if (!prompt.trim()) {
            toast.error('Please enter a prompt');
            return;
        }

        setIsGenerating(true);
        try {
            const response = await apiService.generateNFT({
                prompt,
                modelId: selectedModel.modelId,
                supply,
                styles: selectedStyle !== 'none' ? [STYLE_OPTIONS.find(s => s.id === selectedStyle)?.label || ''] : [],
                steps: 2,
                singleImage: true,
                provider: selectedModel.provider,
                apiKey: apiKey.trim() || undefined
            });

            if (response.success && response.nfts.length > 0) {
                setGeneratedNFTs(prev => [...response.nfts, ...prev]);
                setUserCredits(response.remainingCredits);
                if (user) {
                    setUser({ ...user, credits: response.remainingCredits });
                }
                toast.success(`Successfully generated ${response.nfts.length} NFTs! Credits used: ${response.creditsUsed}`);
            }
        } catch (error: any) {
            console.error('Generation error:', error);

            if (error.response?.status === 400) {
                if (error.response.data.message.includes('credits')) {
                    toast.error('Insufficient credits. Please upgrade your plan.');
                } else {
                    toast.error(error.response.data.message || 'Invalid request parameters');
                }
            } else if (error.response?.status === 401) {
                toast.error('Please login to generate NFTs');
            } else if (error.response?.status === 500) {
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
        <div className="h-screen overflow-hidden transition-colors duration-300 font-sans dark text-slate-100 bg-[#0a0a0a]">
            {/* Shared Top Bar */}
            <TopBar />

            <main className={styles.container}>
                {/* Background Elements */}
                <div className={styles.backgroundWrapper}>
                    <div className={styles.gridPattern}></div>
                    <div className={styles.heroGradient}></div>

                    {/* 3D Slanted Background Cards */}
                    <div className={`${styles.card3DWrapper} hidden md:flex`}>
                        {/* Left Card - Face/Abstract */}
                        <div className={`${styles.card3D} ${styles.cardLeft}`}>
                            <img
                                src="/images/art1.png"
                                alt="AI Art 1 - Robot"
                                className={styles.cardImage}
                            />
                        </div>

                        {/* Right Card - Robot */}
                        <div className={`${styles.card3D} ${styles.cardRight}`}>
                            <img
                                src="/images/art2.png"
                                alt="AI Art 2 - Face"
                                className={styles.cardImage}
                            />
                        </div>
                    </div>
                </div>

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
                                <div className={styles.actionRow}>
                                    <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-600 text-white rounded">NEW</span>
                                    <button className="p-2 text-slate-400 hover:text-[#00f2ff]">
                                        <Type size={20} />
                                    </button>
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
                                            'Generate'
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
                                        <span className="text-slate-500">SINGLE IMAGE</span>
                                        <ChevronDown size={14} className="group-hover:rotate-180 transition-transform" />
                                    </button>
                                    <div className="absolute bottom-full left-0 mb-1 w-64 bg-[#1a1a2e]/90 backdrop-blur-xl border border-white/[0.08] rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.5)] opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 origin-bottom scale-95 group-hover:scale-100">
                                        <div className="py-1.5 flex flex-col">
                                            <a href="#" className="flex flex-col px-4 py-2.5 hover:bg-white/[0.06] transition-colors text-left rounded-lg mx-1.5">
                                                <span className="text-[13px] font-semibold text-white">Single NFT Image</span>
                                                <span className="text-[11px] text-slate-500 mt-0.5">1-100 images</span>
                                            </a>
                                            <a href="#" className="flex flex-col px-4 py-2.5 hover:bg-white/[0.06] transition-colors text-left rounded-lg mx-1.5">
                                                <span className="text-[13px] font-semibold text-white">Multi-NFT Collection</span>
                                                <span className="text-[11px] text-slate-500 mt-0.5">2-10000 images</span>
                                            </a>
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
                    <div className="max-w-[1440px] mx-auto px-4 py-12 relative z-30">
                        <div className="flex items-center justify-between mb-8">
                            <h2 className="text-2xl font-bold text-white font-['Space_Grotesk']">
                                Generated <span className="text-[#00f2ff]">Results</span>
                            </h2>
                            <div className="flex gap-2">
                                <span className="text-slate-400 text-sm">{generatedNFTs.length} items</span>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {generatedNFTs.map((nft) => (
                                <div key={nft.id} className="bg-[#1C1C1E] border border-[#2C2C2E] rounded-xl overflow-hidden group hover:border-[#00f2ff]/50 transition-all duration-300">
                                    <div className="relative aspect-square">
                                        <img
                                            src={nft.imageUrl}
                                            alt={nft.prompt}
                                            className="w-full h-full object-cover"
                                        />
                                        {/* Minted badge */}
                                        {nft.isDeployed && (
                                            <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/20 border border-emerald-500/40 rounded-full backdrop-blur-md">
                                                <CheckCircle2 size={12} className="text-emerald-400" />
                                                <span className="text-[10px] font-bold text-emerald-400 tracking-wider">MINTED</span>
                                            </div>
                                        )}
                                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                            <button
                                                className="p-2 bg-white/10 rounded-full hover:bg-white/20 text-white transition-colors"
                                                title="Download"
                                                onClick={() => handleDownload(nft)}
                                            >
                                                <Download size={18} />
                                            </button>
                                            {nft.hashscanUrl && (
                                                <a
                                                    href={nft.hashscanUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="p-2 bg-white/10 rounded-full hover:bg-white/20 text-white transition-colors"
                                                    title="View on HashScan"
                                                >
                                                    <ExternalLink size={18} />
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                    <div className="p-4">
                                        <p className="text-sm text-slate-300 line-clamp-2 mb-2" title={nft.prompt}>{nft.prompt}</p>
                                        <div className="flex items-center justify-between text-xs mb-3">
                                            <span className="text-slate-500">{new Date(nft.createdAt).toLocaleDateString()}</span>
                                            <span className="text-[#00f2ff]">{nft.modelId}</span>
                                        </div>

                                        {/* Mint Button or Minted Status */}
                                        {nft.isDeployed ? (
                                            <a
                                                href={nft.hashscanUrl || '#'}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-center justify-center gap-2 w-full py-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-400 text-xs font-semibold transition-all hover:bg-emerald-500/20"
                                            >
                                                <CheckCircle2 size={14} />
                                                <span>MINTED #{nft.hederaSerialNumber}</span>
                                                <ExternalLink size={12} />
                                            </a>
                                        ) : (
                                            <button
                                                onClick={() => handleMint(nft)}
                                                disabled={mintingId === nft.id}
                                                className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#00f2ff]/10 border border-[#00f2ff]/30 rounded-lg text-[#00f2ff] text-xs font-semibold transition-all hover:bg-[#00f2ff]/20 hover:border-[#00f2ff]/50 disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                {mintingId === nft.id ? (
                                                    <>
                                                        <Loader2 size={14} className="animate-spin" />
                                                        <span>Minting on Hedera...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Hexagon size={14} />
                                                        <span>MINT ON HEDERA</span>
                                                    </>
                                                )}
                                            </button>
                                        )}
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
                                            <div className={`flex-1 flex items-center justify-center ${styleOption.type === 'image' ? styleOption.bgColor : ''}`}>
                                                {styleOption.type !== 'image' && styleOption.icon && (
                                                    <styleOption.icon size={36} strokeWidth={1.5} className="text-slate-400 group-hover:text-slate-200 transition-colors" />
                                                )}
                                                {styleOption.type === 'image' && (
                                                    <div className="w-full h-full opacity-60 group-hover:opacity-100 transition-opacity bg-gradient-to-br from-white/5 to-transparent flex items-center justify-center">
                                                        <ImageIcon size={36} strokeWidth={1.5} className="text-white/20" />
                                                    </div>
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

            {/* Overlay Border */}
            <div className="fixed inset-0 pointer-events-none border-[1px] border-slate-100 dark:border-white/5 m-4 rounded-3xl z-[1000]"></div>
        </div>
    );
}
