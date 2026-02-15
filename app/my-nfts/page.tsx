'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useDisconnect, useAccount, useBalance } from 'wagmi';
import { motion, AnimatePresence } from 'framer-motion';
import {
    LayoutGrid, ChevronDown, Wallet, User, Settings,
    Sparkles, Compass, Box, Calendar, Code, Search, Trophy, ShoppingCart, Loader2, Download, LogOut
} from 'lucide-react';
import { toast } from 'sonner';
import { apiService } from '@/services/api';
import { GeneratedNFT } from '@/types/nft';

export default function MyNFTsPage() {
    const router = useRouter();
    const { user, logout, setUser } = useAuthStore();
    const { disconnect } = useDisconnect();
    const { address } = useAccount();
    const { data: balance } = useBalance({
        address: user?.walletAddress as `0x${string}` || address,
    });
    const [activeTab, setActiveTab] = useState('all');
    const [nfts, setNfts] = useState<GeneratedNFT[]>([]);
    const [userCredits, setUserCredits] = useState(0);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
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

    // Load user data on mount
    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const [userNfts, user] = await Promise.all([
                apiService.getUserNFTs(),
                apiService.getCurrentUser()
            ]);
            setNfts(userNfts);
            setUser(user);
            setUserCredits(user.credits || 0);
        } catch (error) {
            console.error('Failed to load data:', error);
            toast.error('Failed to load your collection');
        } finally {
            setLoading(false);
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

    // Filter NFTs based on active tab and search query
    const filteredNfts = nfts.filter(nft => {
        const matchesSearch = nft.prompt.toLowerCase().includes(searchQuery.toLowerCase()) ||
            nft.modelId.toLowerCase().includes(searchQuery.toLowerCase());

        if (activeTab === 'all') return matchesSearch;
        if (activeTab === 'drafts') return matchesSearch && !nft.transactionHash;
        if (activeTab === 'minted') return matchesSearch && !!nft.transactionHash;
        return matchesSearch;
    });

    const stats = {
        totalAssets: nfts.length,
        minted: nfts.filter(nft => !!nft.transactionHash).length,
        estimatedValue: '0 ETH'
    };

    return (
        <div className="min-h-screen bg-[#0a0b0d] text-slate-100 font-sans">
            {/* Header */}
            <header className="border-b border-[#1f2937] sticky top-0 z-50 bg-[#0a0b0d]/80 backdrop-blur-md">
                <div className="max-w-[1440px] mx-auto px-4 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-8">
                        <Link href="/" className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-[#00f2ff] rounded-lg flex items-center justify-center text-black">
                                <span className="material-symbols-outlined font-bold">link</span>
                            </div>
                            <div className="hidden md:block leading-none">
                                <div className="text-lg font-bold tracking-tight uppercase" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                                    PROMPT <span className="text-[#00f2ff]">CHAIN</span>
                                </div>
                            </div>
                        </Link>
                        <nav className="hidden lg:flex items-center gap-1">
                            <Link href="/dashboard" className="px-4 py-2 text-slate-400 hover:text-[#00f2ff] transition-colors flex items-center gap-2 font-medium">
                                <LayoutGrid size={16} />
                                DASHBOARD
                            </Link>
                            <div className="h-6 w-[1px] bg-[#1f2937] mx-2"></div>

                            <Link href="/nft-generator" className="px-4 py-2 text-slate-400 hover:text-[#00f2ff] transition-colors flex items-center gap-2">
                                <Sparkles size={16} />
                                Generate
                            </Link>
                            <div className="h-4 w-[1px] bg-[#1f2937] mx-2"></div>
                            <div className="relative group">
                                <a href="#" className="px-4 py-2 text-slate-400 group-hover:text-[#00f2ff] transition-colors flex items-center gap-2">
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
                            <div className="h-4 w-[1px] bg-[#1f2937] mx-2"></div>
                            <a className="px-4 py-2 text-[#00f2ff] font-medium border-b-2 border-[#00f2ff] flex items-center gap-2">
                                <Box size={16} />
                                My NFTs
                            </a>
                            <div className="h-4 w-[1px] bg-[#1f2937] mx-2"></div>
                            <a href="#" className="px-4 py-2 text-slate-400 hover:text-[#00f2ff] transition-colors flex items-center gap-2">
                                <Calendar size={16} />
                                Events
                            </a>
                            <div className="h-4 w-[1px] bg-[#1f2937] mx-2"></div>
                            <a href="#" className="px-4 py-2 text-slate-400 hover:text-[#00f2ff] transition-colors flex items-center gap-2">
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

                        <div className="h-6 w-[1px] bg-[#1f2937]"></div>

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
                                    <span className="text-sm font-mono text-slate-300">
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
                                className="w-10 h-10 rounded-full bg-[#1f2937] flex items-center justify-center hover:bg-[#374151] transition-colors"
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

            {/* Main Content */}
            <main className="relative min-h-[calc(100vh-64px)]" style={{
                backgroundImage: 'linear-gradient(to right, rgba(0, 242, 255, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 242, 255, 0.05) 1px, transparent 1px)',
                backgroundSize: '32px 32px'
            }}>
                <div className="max-w-[1440px] mx-auto px-6 py-8 flex flex-col lg:flex-row gap-8">
                    <div className="flex-1 space-y-8">
                        {/* Filters and Search */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="flex items-center gap-2">
                                <div className="flex bg-[#12141a] border border-[#1f2937] rounded-lg p-1">
                                    <button
                                        onClick={() => setActiveTab('all')}
                                        className={`px-6 py-1.5 text-sm font-bold rounded-md transition-colors ${activeTab === 'all' ? 'bg-[#00f2ff] text-black' : 'text-slate-400 hover:text-white'
                                            }`}
                                    >
                                        All
                                    </button>
                                    <button
                                        onClick={() => setActiveTab('minted')}
                                        className={`px-6 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'minted' ? 'bg-[#00f2ff] text-black' : 'text-slate-400 hover:text-white'
                                            }`}
                                    >
                                        Minted
                                    </button>
                                    <button
                                        onClick={() => setActiveTab('drafts')}
                                        className={`px-6 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'drafts' ? 'bg-[#00f2ff] text-black' : 'text-slate-400 hover:text-white'
                                            }`}
                                    >
                                        Drafts
                                    </button>
                                </div>
                            </div>
                            <div className="relative flex-1 max-w-md">
                                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xl">search</span>
                                <input
                                    className="w-full bg-[#12141a] border-[#1f2937] rounded-lg pl-10 pr-4 py-2 text-sm focus:ring-[#00f2ff] focus:border-[#00f2ff] text-white placeholder-slate-500 outline-none"
                                    placeholder="Search your collection..."
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* NFT Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                            {loading ? (
                                <div className="col-span-full flex justify-center py-20">
                                    <Loader2 className="animate-spin text-[#00f2ff]" size={40} />
                                </div>
                            ) : filteredNfts.length === 0 ? (
                                <div className="col-span-full text-center py-20 text-slate-500">
                                    No NFTs found in this category.
                                </div>
                            ) : (
                                filteredNfts.map((nft) => (
                                    <div key={nft.id} className="group relative bg-[#12141a] border border-[#1f2937] rounded-xl overflow-hidden hover:border-[#00f2ff]/50 transition-all duration-300">
                                        <div className="aspect-square relative">
                                            <img
                                                alt={nft.prompt}
                                                className="w-full h-full object-cover"
                                                src={nft.imageUrl}
                                            />
                                            <div className="absolute inset-0 bg-black/80 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center gap-3 rounded-xl">
                                                {!nft.transactionHash && (
                                                    <button className="w-40 bg-[#00f2ff] hover:bg-cyan-400 text-black font-bold py-2 rounded-lg text-sm flex items-center justify-center gap-2 transition-all">
                                                        <span className="material-symbols-outlined text-sm">token</span> MINT NFT
                                                    </button>
                                                )}
                                                {nft.transactionHash ? (
                                                    <button className="w-40 bg-white/10 hover:bg-white/20 text-white font-bold py-2 rounded-lg text-sm flex items-center justify-center gap-2 transition-all backdrop-blur-md">
                                                        <span className="material-symbols-outlined text-sm">visibility</span> VIEW ON CHAIN
                                                    </button>
                                                ) : (
                                                    <button className="w-40 bg-white/10 hover:bg-white/20 text-white font-bold py-2 rounded-lg text-sm flex items-center justify-center gap-2 transition-all backdrop-blur-md">
                                                        <span className="material-symbols-outlined text-sm">edit</span> EDIT PROMPT
                                                    </button>
                                                )}
                                                <button
                                                    className="w-40 bg-white/10 hover:bg-white/20 text-white font-bold py-2 rounded-lg text-sm flex items-center justify-center gap-2 transition-all backdrop-blur-md"
                                                    onClick={() => handleDownload(nft)}
                                                >
                                                    <Download size={16} /> DOWNLOAD
                                                </button>
                                            </div>
                                        </div>
                                        <div className="p-4 space-y-2">
                                            <div className="flex justify-between items-start">
                                                <h3 className="font-bold text-lg line-clamp-1" style={{ fontFamily: 'Space Grotesk, sans-serif' }} title={nft.prompt}>
                                                    {nft.prompt.substring(0, 20)}{nft.prompt.length > 20 ? '...' : ''}
                                                </h3>
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${nft.transactionHash
                                                    ? 'bg-[#39ff14]/10 text-[#39ff14] border border-[#39ff14]/20'
                                                    : 'bg-[#ffbf00]/10 text-[#ffbf00] border border-[#ffbf00]/20'
                                                    }`}>
                                                    {nft.transactionHash ? 'Minted' : 'Draft'}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-500">Generated on {new Date(nft.createdAt).toLocaleDateString()}</p>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Sidebar */}
                    <aside className="w-full lg:w-80 space-y-6">
                        {/* Collection Stats */}
                        <div className="bg-[#0a0b0f] border border-[#1a1d29] rounded-2xl p-6 space-y-5">
                            <h2 className="text-xs font-bold uppercase tracking-widest text-[#00f2ff] flex items-center gap-2">
                                <span className="material-symbols-outlined text-base">bar_chart</span>
                                Collection Stats
                            </h2>
                            <div className="space-y-5">
                                <div className="grid grid-cols-2 gap-8">
                                    <div className="space-y-2">
                                        <div className="text-xs text-slate-500">Total Assets</div>
                                        <div className="text-[40px] leading-none font-bold text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{stats.totalAssets}</div>
                                    </div>
                                    <div className="space-y-2">
                                        <div className="text-xs text-slate-500">Minted</div>
                                        <div className="text-[40px] leading-none font-bold text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{stats.minted}</div>
                                    </div>
                                </div>
                                <div className="space-y-2 pt-3 border-t border-[#1a1d29]">
                                    <div className="text-xs text-slate-500">Estimated Value</div>
                                    <div className="text-[40px] leading-none font-bold text-[#00f2ff]" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{stats.estimatedValue}</div>
                                </div>
                            </div>
                        </div>

                        {/* Recent Activity */}
                        <div className="bg-[#0d0e12] border border-[#1f2937] rounded-2xl p-6 space-y-4">
                            <h2 className="text-sm font-bold uppercase tracking-widest text-slate-400">Recent Activity</h2>
                            <div className="space-y-4">
                                {nfts.slice(0, 3).map((nft, i) => {
                                    const activityType = nft.transactionHash ? 'minted' : 'generated';
                                    const iconBg = activityType === 'minted' ? 'bg-[#39ff14]/20' : 'bg-[#00f2ff]/20';
                                    const iconColor = activityType === 'minted' ? 'text-[#39ff14]' : 'text-[#00f2ff]';
                                    const icon = activityType === 'minted' ? 'verified' : 'add_photo_alternate';
                                    const actionText = activityType === 'minted' ? 'Minted' : 'Generated';

                                    return (
                                        <div key={i} className="flex gap-3">
                                            <div className={`w-10 h-10 rounded-lg ${iconBg} flex items-center justify-center shrink-0`}>
                                                <span className={`material-symbols-outlined text-base ${iconColor}`}>{icon}</span>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-white line-clamp-1">{actionText} "{nft.prompt.substring(0, 20)}..."</p>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    {(() => {
                                                        const date = new Date(nft.createdAt);
                                                        const now = new Date();
                                                        const diffMs = now.getTime() - date.getTime();
                                                        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
                                                        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

                                                        if (diffHours < 24) return `${diffHours} hours ago`;
                                                        if (diffDays === 1) return 'Yesterday';
                                                        if (diffDays < 7) return `${diffDays} days ago`;
                                                        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                                                    })()}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })}
                                {nfts.length === 0 && <p className="text-xs text-slate-500 text-center py-4">No recent activity.</p>}
                            </div>
                            <button className="w-full py-2.5 text-xs font-bold text-slate-400 hover:text-white rounded-lg transition-all uppercase tracking-widest">
                                View All Log
                            </button>
                        </div>
                    </aside>
                </div>
            </main>

            {/* Floating Help Button */}
            <div className="fixed bottom-6 left-6 flex items-center gap-2 z-50">
                <button className="w-12 h-12 bg-[#12141a] border border-[#1f2937] rounded-full shadow-2xl flex items-center justify-center hover:border-[#00f2ff] transition-all group">
                    <span className="material-symbols-outlined text-slate-400 group-hover:text-[#00f2ff]">help</span>
                </button>
                <div className="hidden md:block bg-[#12141a] border border-[#1f2937] rounded-lg px-4 py-2 text-[10px] font-bold tracking-widest uppercase text-slate-500">
                    System Online <span className="inline-block w-1.5 h-1.5 bg-[#39ff14] rounded-full ml-1 animate-pulse"></span>
                </div>
            </div>

            {/* Border Frame */}
            <div className="fixed inset-0 pointer-events-none border-[1px] border-white/5 m-4 rounded-3xl"></div>
        </div>
    );
}