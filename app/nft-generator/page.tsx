'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
    LayoutGrid, ChevronDown, ChevronUp, Wallet, User, Settings,
    Type, Wand2, Plus, ChevronRight, Moon, Sun, Bot,
    Sparkles, Compass, Box, Calendar, Code, Search, Trophy, ShoppingCart
} from 'lucide-react';
import styles from './nft-generator.module.css';

export default function NftGenerator() {
    const [darkMode, setDarkMode] = useState(true);
    const [supply, setSupply] = useState(8);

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
                            <a href="#" className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:text-[#00f2ff] transition-colors flex items-center gap-2">
                                <Box size={16} />
                                My NFTs
                            </a>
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
                            <span className="text-sm font-bold text-[#00f2ff]">0</span>
                            <span className="text-sm text-slate-500 font-medium">Credits</span>
                        </div>

                        <div className="h-6 w-[1px] bg-slate-200 dark:bg-[#1f2937]"></div>

                        <div className="flex items-center gap-3">
                            <Wallet size={20} className="text-[#00f2ff]" />
                            <span className="text-sm font-mono text-slate-600 dark:text-slate-300">0x03...eC</span>
                        </div>
                        <button className="w-10 h-10 rounded-full bg-slate-200 dark:bg-[#1f2937] flex items-center justify-center hover:bg-slate-300 dark:hover:bg-[#374151] transition-colors">
                            <User size={20} />
                        </button>
                        <button className="text-slate-500 hover:text-[#00f2ff] transition-colors">
                            <Settings size={22} />
                        </button>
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
                                ></textarea>
                                <div className={styles.actionRow}>
                                    <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-600 text-white rounded">NEW</span>
                                    <button className="p-2 text-slate-400 hover:text-[#00f2ff]">
                                        <Type size={20} />
                                    </button>
                                    <button className="p-2 text-slate-400 hover:text-[#00f2ff]">
                                        <Wand2 size={20} />
                                    </button>
                                    <button className={styles.generateBtn}>
                                        Generate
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
                                            <a href="#" className="flex flex-col h-auto pl-5 pr-4 py-3 hover:bg-white/5 transition-colors text-left">
                                                <span className="text-[17px] font-medium text-white">Single NFT Image</span>
                                                <span className="text-[13px] text-slate-400 mt-0.5">1-100 images</span>
                                            </a>
                                            <a href="#" className="flex flex-col h-auto pl-5 pr-4 py-3 hover:bg-white/5 transition-colors text-left">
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
                                        <span className="text-white">VELOGEN</span>
                                        <ChevronDown size={14} className="group-hover:rotate-180 transition-transform" />
                                    </button>
                                    <div className="absolute bottom-full left-0 mb-2 w-72 bg-[#1C1C1E] border border-[#2C2C2E] rounded-[14px] shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 transform origin-bottom translate-y-2 group-hover:translate-y-0">
                                        <div className="py-2 flex flex-col">
                                            <a href="#" className="flex flex-col h-auto pl-5 pr-4 py-3 hover:bg-white/5 transition-colors text-left">
                                                <span className="text-[17px] font-medium text-white">VeloGen</span>
                                                <span className="text-[13px] text-slate-400 mt-0.5">generation2</span>
                                            </a>
                                            <a href="#" className="flex flex-col h-auto pl-5 pr-4 py-3 hover:bg-white/5 transition-colors text-left">
                                                <span className="text-[17px] font-medium text-white">NebulaForge XL</span>
                                                <span className="text-[13px] text-slate-400 mt-0.5">generation2</span>
                                            </a>
                                            <a href="#" className="flex flex-col h-auto pl-5 pr-4 py-3 hover:bg-white/5 transition-colors text-left">
                                                <span className="text-[17px] font-medium text-white">Visionary Forge</span>
                                                <span className="text-[13px] text-slate-400 mt-0.5">third-party-model</span>
                                            </a>
                                            <a href="#" className="flex flex-col h-auto pl-5 pr-4 py-3 hover:bg-white/5 transition-colors text-left">
                                                <span className="text-[17px] font-medium text-white">Dall-E</span>
                                                <span className="text-[13px] text-slate-400 mt-0.5">third-party-model</span>
                                            </a>
                                            <a href="#" className="flex items-center justify-between h-auto pl-5 pr-4 py-3 hover:bg-white/5 transition-colors text-left">
                                                <div className="flex flex-col">
                                                    <span className="text-[17px] font-medium text-white">GPT-4o</span>
                                                    <span className="text-[13px] text-slate-400 mt-0.5">third-party-model</span>
                                                </div>
                                                <div className="w-6 h-6 rounded-full border-2 border-slate-400 flex items-center justify-center">
                                                    <span className="text-slate-400 text-xs">?</span>
                                                </div>
                                            </a>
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


            </main>

            {/* Overlay Border */}
            <div className="fixed inset-0 pointer-events-none border-[1px] border-slate-100 dark:border-white/5 m-4 rounded-3xl"></div>
        </div>
    );
}
