'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useDisconnect, useAccount, useBalance } from 'wagmi';
import { motion, AnimatePresence } from 'framer-motion';
import {
    LayoutGrid, ChevronDown, ChevronUp, Wallet, User, Settings,
    Type, Wand2, Plus, ChevronRight, Moon, Sun, Bot,
    Sparkles, Compass, Box, Calendar, Code, Search, Trophy, ShoppingCart, Loader2, Download, Trash2, ExternalLink, LogOut
} from 'lucide-react';
import { toast } from 'sonner';
import { apiService } from '@/services/api';
import { GeneratedNFT } from '@/types/nft';
import styles from './nft-generator.module.css';

export default function NftGenerator() {
    const router = useRouter();
    const { user, logout, setUser } = useAuthStore();
    const { disconnect } = useDisconnect();
    const { address } = useAccount();
    const { data: balance } = useBalance({
        address: user?.walletAddress as `0x${string}` || address,
    });
    const [darkMode, setDarkMode] = useState(true);
    const [supply, setSupply] = useState(8);
    const [prompt, setPrompt] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [selectedModel, setSelectedModel] = useState({ name: 'VeloGen', category: 'generation2' });
    const [generatedNFTs, setGeneratedNFTs] = useState<GeneratedNFT[]>([]);
    const [userCredits, setUserCredits] = useState(0);
    const [profileOpen, setProfileOpen] = useState(false);

    const handleLogout = async () => {
        disconnect();
        await logout();
        router.replace('/auth/login');
    };

    const shortenAddress = (address: string) => {
        if (!address) return '';
        return `${address.slice(0, 6)}...${address.slice(-4)}`;
    };

    // Load user NFTs and credits on mount
    React.useEffect(() => {
        loadUserData();
    }, []);

    const loadUserData = async () => {
        try {
            // Load data for both authenticated and unauthenticated users
            const [nfts, user] = await Promise.all([
                apiService.getUserNFTs(),
                apiService.getCurrentUser()
            ]);
            setGeneratedNFTs(nfts);
            setUser(user);
            setUserCredits(user.credits || 0);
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

    const handleGenerate = async () => {
        if (!prompt.trim()) {
            toast.error('Please enter a prompt');
            return;
        }

        setIsGenerating(true);
        try {
            // Call API
            const response = await apiService.generateNFT({
                prompt,
                modelId: selectedModel.name,
                supply,
                styles: [],
                steps: 2,
                singleImage: true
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

            // Handle different error types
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


    const toggleTheme = () => {
        setDarkMode(!darkMode);
        document.documentElement.classList.toggle('dark');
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
        <div className={`h-screen overflow-hidden transition-colors duration-300 font-sans ${darkMode ? 'dark text-slate-100' : 'text-slate-900'}`}>

            {/* Header */}
            <header className="border-b border-slate-200 dark:border-[#1f2937] sticky top-0 z-50 bg-white/80 dark:bg-[#0a0b0d]/80 backdrop-blur-md">
                <div className="max-w-[1440px] mx-auto px-4 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-8">
                        <Link href="/" className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-[#00f2ff] rounded-lg flex items-center justify-center text-black">
                                <Bot size={20} className="font-bold" />
                            </div>
                            <div className="hidden md:block leading-none">
                                <div className="text-lg font-bold tracking-tight uppercase font-['Space_Grotesk']">
                                    PROMPT <span className="text-[#00f2ff]">CHAIN</span>
                                </div>
                            </div>
                        </Link>

                        <nav className="hidden lg:flex items-center gap-1">
                            <Link href="/dashboard" className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:text-[#00f2ff] transition-colors flex items-center gap-2 font-medium">
                                <LayoutGrid size={16} />
                                DASHBOARD
                            </Link>
                            <div className="h-6 w-[1px] bg-slate-200 dark:bg-[#1f2937] mx-2"></div>

                            <a href="#" className="px-4 py-2 text-[#00f2ff] font-medium border-b-2 border-[#00f2ff] flex items-center gap-2">
                                <Sparkles size={16} />
                                Generate
                            </a>
                            <div className="h-4 w-[1px] bg-slate-200 dark:bg-[#1f2937] mx-2"></div>
                            <div className="relative group">
                                <a href="#" className="px-4 py-2 text-slate-600 dark:text-slate-400 group-hover:text-[#00f2ff] transition-colors flex items-center gap-2">
                                    <Compass size={16} />
                                    Explore <ChevronDown size={14} className="group-hover:rotate-180 transition-transform" />
                                </a>
                                <div className="absolute top-full left-0 mt-2 w-56 bg-[#1C1C1E] border border-[#2C2C2E] rounded-[14px] shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 transform origin-top translate-y-[-8px] group-hover:translate-y-0">
                                    <div className="py-2 flex flex-col">
                                        <a href="#" className="flex items-center h-14 pl-20 pr-4 text-[17px] font-medium text-white hover:bg-white/5 transition-colors text-left gap-3">
                                            <Search size={18} className="text-[#00f2ff]" />
                                            Explore All NFTs
                                        </a>
                                        <a href="#" className="flex items-center h-14 pl-20 pr-4 text-[17px] font-medium text-white hover:bg-white/5 transition-colors text-left gap-3">
                                            <Trophy size={18} className="text-[#00f2ff]" />
                                            Leaderboard
                                        </a>
                                        <a href="#" className="flex items-center h-14 pl-20 pr-4 text-[17px] font-medium text-white hover:bg-white/5 transition-colors text-left gap-3">
                                            <ShoppingCart size={18} className="text-[#00f2ff]" />
                                            Marketplace
                                        </a>
                                    </div>
                                </div>
                            </div>
                            <div className="h-4 w-[1px] bg-slate-200 dark:bg-[#1f2937] mx-2"></div>
                            <Link href="/my-nfts" className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:text-[#00f2ff] transition-colors flex items-center gap-2">
                                <Box size={16} />
                                My NFTs
                            </Link>
                            <div className="h-4 w-[1px] bg-slate-200 dark:bg-[#1f2937] mx-2"></div>
                            <a href="#" className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:text-[#00f2ff] transition-colors flex items-center gap-2">
                                <Calendar size={16} />
                                Events
                            </a>
                            <div className="h-4 w-[1px] bg-slate-200 dark:bg-[#1f2937] mx-2"></div>
                            <a href="#" className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:text-[#00f2ff] transition-colors flex items-center gap-2">
                                <Code size={16} />
                                Dev <ChevronDown size={14} />
                            </a>
                        </nav>
                    </div>

                    <div className="flex items-center gap-6">
                        <div className="hidden sm:flex items-center gap-3">
                            <span className="text-sm font-bold text-[#00f2ff]">{user?.credits || userCredits}</span>
                            <span className="text-sm text-slate-500 font-medium">Credits</span>
                        </div>

                        <div className="h-6 w-[1px] bg-slate-200 dark:bg-[#1f2937]"></div>

                        {user?.walletAddress || address ? (
                            <div className="flex items-center gap-3">
                                {balance && (
                                    <div className="hidden md:flex flex-col items-end mr-2">
                                        <span className="text-xs font-bold text-slate-400">Balance</span>
                                        <span className="text-sm font-mono text-[#00f2ff]">
                                            {parseFloat(balance.formatted).toFixed(4)} {balance.symbol}
                                        </span>
                                    </div>
                                )}
                                <div className="flex items-center gap-2">
                                    <Wallet size={20} className="text-[#00f2ff]" />
                                    <span className="text-sm font-mono text-slate-600 dark:text-slate-300">
                                        {shortenAddress(user?.walletAddress || address || '')}
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center gap-3">
                                <Wallet size={20} className="text-slate-500" />
                                <span className="text-sm font-mono text-slate-500">No Wallet</span>
                            </div>
                        )}

                        <div className="relative">
                            <button
                                className="w-10 h-10 rounded-full bg-slate-200 dark:bg-[#1f2937] flex items-center justify-center hover:bg-slate-300 dark:hover:bg-[#374151] transition-colors"
                                onClick={() => setProfileOpen(!profileOpen)}
                            >
                                <User size={20} />
                            </button>

                            <AnimatePresence>
                                {profileOpen && (
                                    <motion.div
                                        className="absolute right-0 top-full mt-2 w-64 bg-[#1C1C1E] border border-[#2C2C2E] rounded-xl shadow-2xl z-50 overflow-hidden"
                                        initial={{ opacity: 0, y: 8, scale: 0.96 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 8, scale: 0.96 }}
                                        transition={{ duration: 0.2 }}
                                    >
                                        <div className="p-4 border-b border-[#2C2C2E]">
                                            <p className="text-white font-medium">{user?.firstName} {user?.lastName}</p>
                                            <p className="text-sm text-slate-400 truncate">{user?.email}</p>
                                            <span className="inline-block mt-2 px-2 py-0.5 rounded bg-white/10 text-xs text-[#00f2ff] capitalize border border-[#00f2ff]/20">
                                                {user?.role || 'User'}
                                            </span>
                                        </div>
                                        <div className="p-2">
                                            <button className="w-full flex items-center gap-3 px-3 py-2 text-sm text-slate-300 hover:text-white hover:bg-white/5 rounded-lg transition-colors">
                                                <Settings size={16} /> Settings
                                            </button>
                                            <button
                                                className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
                                                onClick={handleLogout}
                                            >
                                                <LogOut size={16} /> Logout
                                            </button>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>
            </header>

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
                        Create and deploy NFT artwork in seconds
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

                        <div className={styles.footerControls}>
                            <div className="flex flex-wrap items-stretch gap-4">
                                <div className="relative group">
                                    <button className={styles.controlBtn}>
                                        <span className="text-slate-500">SINGLE IMAGE</span>
                                        <ChevronDown size={14} className="group-hover:rotate-180 transition-transform" />
                                    </button>
                                    <div className="absolute bottom-full left-0 mb-2 w-72 bg-[#1C1C1E] border border-[#2C2C2E] rounded-[14px] shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 transform origin-bottom translate-y-2 group-hover:translate-y-0">
                                        <div className="py-2 flex flex-col">
                                            <a href="#" className="flex flex-col h-auto pl-8 pr-4 py-3 hover:bg-white/5 transition-colors text-left">
                                                <span className="text-[17px] font-medium text-white">Single NFT Image</span>
                                                <span className="text-[13px] text-slate-400 mt-0.5">1-100 images</span>
                                            </a>
                                            <a href="#" className="flex flex-col h-auto pl-8 pr-4 py-3 hover:bg-white/5 transition-colors text-left">
                                                <span className="text-[17px] font-medium text-white">Multi-NFT Collection</span>
                                                <span className="text-[13px] text-slate-400 mt-0.5">2-10000 images</span>
                                            </a>
                                        </div>
                                    </div>
                                </div>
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
                                <div className="relative group">
                                    <button className={styles.controlBtn}>
                                        <span className="text-slate-500">MODEL</span>
                                        <span className="text-white">{selectedModel.name}</span>
                                        <ChevronDown size={14} className="group-hover:rotate-180 transition-transform" />
                                    </button>
                                    <div className="absolute bottom-full left-0 mb-2 w-72 bg-[#1C1C1E] border border-[#2C2C2E] rounded-[14px] shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 transform origin-bottom translate-y-2 group-hover:translate-y-0">
                                        <div className="py-2 flex flex-col">
                                            {[
                                                { name: 'VeloGen', category: 'generation2' },
                                                { name: 'NebulaForge XL', category: 'generation2' },
                                                { name: 'Visionary Forge', category: 'third-party-model' },
                                                { name: 'Dall-E', category: 'third-party-model' },
                                                { name: 'GPT-4o', category: 'third-party-model', hasHelp: true }
                                            ].map((model) => (
                                                <div
                                                    key={model.name}
                                                    className="cursor-pointer flex items-center justify-between h-auto pl-8 pr-4 py-3 hover:bg-white/5 transition-colors text-left"
                                                    onClick={() => setSelectedModel({ name: model.name, category: model.category })}
                                                >
                                                    <div className="flex flex-col">
                                                        <span className={`text-[17px] font-medium ${selectedModel.name === model.name ? 'text-[#00f2ff]' : 'text-white'}`}>{model.name}</span>
                                                        <span className="text-[13px] text-slate-400 mt-0.5">{model.category}</span>
                                                    </div>
                                                    {model.hasHelp && (
                                                        <div className="w-6 h-6 rounded-full border-2 border-slate-400 flex items-center justify-center">
                                                            <span className="text-slate-400 text-xs">?</span>
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <button className={styles.controlBtn}>
                                    ADD STYLES <Plus size={14} />
                                </button>
                                <button className={styles.controlBtn}>
                                    2 STEPS <Plus size={14} />
                                </button>
                            </div>
                            <button className={styles.controlBtn}>
                                <Settings size={14} />
                                ADVANCED
                            </button>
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
                                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                            <button
                                                className="p-2 bg-white/10 rounded-full hover:bg-white/20 text-white transition-colors"
                                                title="Download"
                                                onClick={() => handleDownload(nft)}
                                            >
                                                <Download size={18} />
                                            </button>
                                            <button className="p-2 bg-white/10 rounded-full hover:bg-white/20 text-white transition-colors" title="View Details">
                                                <ExternalLink size={18} />
                                            </button>
                                        </div>
                                    </div>
                                    <div className="p-4">
                                        <p className="text-sm text-slate-300 line-clamp-2 mb-2" title={nft.prompt}>{nft.prompt}</p>
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="text-slate-500">{new Date(nft.createdAt).toLocaleDateString()}</span>
                                            <span className="px-2 py-1 rounded bg-white/5 text-[#00f2ff]">{nft.modelId}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}


            </main>

            {/* Overlay Border */}
            <div className="fixed inset-0 pointer-events-none border-[1px] border-slate-100 dark:border-white/5 m-4 rounded-3xl"></div>
        </div>
    );
}
