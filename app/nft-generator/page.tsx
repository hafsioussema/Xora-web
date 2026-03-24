'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import {
    ChevronDown, ChevronUp, Type, Wand2, Plus,
    Loader2, Download, ExternalLink, Settings, Hexagon, CheckCircle2,
    X, Ban, Grid, Image as ImageIcon, Check, Upload as UploadIcon, Wallet, Edit3, Trash2
} from 'lucide-react';
import { toast } from 'sonner';
import { apiService, resolveImageUrl } from '@/services/api';
import { GeneratedNFT } from '@/types/nft';
import { useWeb3Modal } from '@web3modal/wagmi/react';
import { useWallet } from '@solana/wallet-adapter-react';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { walletAdapterIdentity } from '@metaplex-foundation/umi-signer-wallet-adapters';
import { createNft, mplTokenMetadata } from '@metaplex-foundation/mpl-token-metadata';
import { generateSigner, percentAmount } from '@metaplex-foundation/umi';
import { parseEther } from 'viem';
import { ERC721_ABI } from '@/contracts/ERC721';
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
    const { address, isConnected } = useAccount();
    const { open: openWeb3Modal } = useWeb3Modal();

    // Wagmi Hooks
    const { data: hash, writeContractAsync } = useWriteContract();
    const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
        hash,
    });

    const [supply, setSupply] = useState(8);
    const [prompt, setPrompt] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [selectedModel, setSelectedModel] = useState({ name: 'Pollinations Flux', category: 'Free Provider', modelId: 'flux', provider: 'free' });
    const [apiKey, setApiKey] = useState('');
    const [generatedNFTs, setGeneratedNFTs] = useState<GeneratedNFT[]>([]);
    const [userCredits, setUserCredits] = useState(0);
    const [mintingId, setMintingId] = useState<string | null>(null);
    const [web3MintingId, setWeb3MintingId] = useState<string | null>(null);
    const [solanaMintingId, setSolanaMintingId] = useState<string | null>(null);
    const [isStyleModalOpen, setIsStyleModalOpen] = useState(false);
    const [selectedStyle, setSelectedStyle] = useState('none');

    // Solana Wallet
    const wallet = useWallet();

    // Hedera Wallet
    const { wallet: hederaWallet, associateToken, connectWallet: connectHedera } = useHederaWeb3();

    // Collection Mode
    const [collectionMode, setCollectionMode] = useState<'single' | 'collection'>('single');

    // Trait Editor State
    const [isTraitModalOpen, setIsTraitModalOpen] = useState(false);
    const [editingNftId, setEditingNftId] = useState<string | null>(null);
    const [nftName, setNftName] = useState('');
    const [nftDescription, setNftDescription] = useState('');
    const [nftTraits, setNftTraits] = useState<{ trait_type: string, value: string }[]>([]);

    // EVM Contract Address (configurable via env)
    const evmContractAddress = process.env.NEXT_PUBLIC_EVM_NFT_CONTRACT || '';

    // Image-to-Image State
    const [referenceImage, setReferenceImage] = useState<string | null>(null);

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
        } catch (error: unknown) {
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

        // If HashPack is connected, pass the accountId so the backend can transfer after minting
        const accountId = hederaWallet?.isConnected ? hederaWallet.accountId : null;

        setMintingId(nft.id);
        try {
            if (accountId) {
                toast.loading('Minting & transferring NFT to your wallet...', { id: `hedera-mint-${nft.id}` });
            }

            const result = await apiService.mintNFT(nft.id, accountId || undefined);
            if (result.success) {
                const wasTransferred = !!result.transferredTo;
                toast.success(
                    <div>
                        <p className="font-semibold">NFT Minted on Hedera! 🎉</p>
                        <p className="text-xs mt-1 opacity-80">Serial #{result.serialNumber}</p>
                        {wasTransferred ? (
                            <p className="text-xs mt-0.5 text-green-400">✓ Transferred to {result.transferredTo}</p>
                        ) : accountId ? (
                            <p className="text-xs mt-0.5 text-amber-400">
                                ⚠ Transfer failed — open HashPack → NFTs → Associate token {result.hederaTokenId}, then re-mint.
                            </p>
                        ) : null}
                        <a
                            href={result.hashscanUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-cyan-400 underline mt-1 block"
                        >
                            View on HashScan →
                        </a>
                    </div>,
                    { id: `hedera-mint-${nft.id}`, duration: 10000 }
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
        } catch (error: unknown) {
            console.error('Mint error:', error);
            const msg = (error as any).response?.data?.message || 'Failed to mint NFT';
            toast.error(msg, { id: `hedera-mint-${nft.id}` });
        } finally {
            setMintingId(null);
        }
    };

    const handleWeb3Mint = async (nft: GeneratedNFT) => {
        if (!isConnected || !address) {
            openWeb3Modal();
            return;
        }

        if (nft.web3Minted) {
            toast.info('This NFT is already minted on EVM');
            return;
        }

        if (!evmContractAddress) {
            toast.error('EVM contract not configured. Set NEXT_PUBLIC_EVM_NFT_CONTRACT in your .env file.');
            return;
        }

        const contractAddress = evmContractAddress;

        setWeb3MintingId(nft.id);
        try {
            // Upload to IPFS First (Simulation for UI since direct endpoint might need building)
            const metadataJson = {
                name: nft.metadata?.name || nft.prompt.substring(0, 30),
                description: nft.metadata?.description || nft.prompt,
                image: nft.imageUrl,
                attributes: nft.metadata?.attributes || []
            };
            const tokenUri = `data:application/json;base64,${btoa(JSON.stringify(metadataJson))}`;

            const txHash = await writeContractAsync({
                address: contractAddress as `0x${string}`,
                abi: ERC721_ABI,
                functionName: 'safeMint',
                args: [address as `0x${string}`, tokenUri],
            });

            toast.success('Transaction submitted! Waiting for confirmation...');

            setGeneratedNFTs(prev =>
                prev.map(n =>
                    n.id === nft.id
                        ? { ...n, web3Minted: true, web3TxHash: txHash }
                        : n
                )
            );
        } catch (error: unknown) {
            console.error('Web3 Mint error:', error);
            const web3Error = error as any;
            toast.error(web3Error.shortMessage || web3Error.message || 'Failed to mint on EVM');
        } finally {
            setWeb3MintingId(null);
        }
    };

    const handleSolanaMint = async (nft: GeneratedNFT) => {
        if (!wallet.publicKey) {
            toast.error('Please connect your Solana wallet first');
            return;
        }

        if (nft.solanaMinted) {
            toast.info('This NFT is already minted on Solana');
            return;
        }

        if (!nft.ipfsImageUrl || !nft.tokenURI) {
            toast.error('NFT metadata not found on IPFS');
            return;
        }

        setSolanaMintingId(nft.id);

        try {
            toast.loading('Initializing Solana mint...', { id: `solana-mint-${nft.id}` });

            // Initialize Umi with Devnet and use the connected wallet
            const umi = createUmi('https://api.devnet.solana.com', 'confirmed')
                .use(mplTokenMetadata())
                .use(walletAdapterIdentity(wallet));

            // Generate a new keypair for the mint address
            const mint = generateSigner(umi);

            // Using exactly the logic mapped out in our Metaplex plan (no royalties)
            toast.loading('Please approve the transaction in your wallet...', { id: `solana-mint-${nft.id}` });

            let builder = createNft(umi, {
                mint,
                name: nft.metadata?.name || 'PromptChain NFT',
                uri: resolveImageUrl(nft.tokenURI),
                sellerFeeBasisPoints: percentAmount(0),
            });

            // Fetch a fresh blockhash right before prompting the wallet to prevent expiration
            builder = await builder.setLatestBlockhash(umi);

            const tx = await builder.sendAndConfirm(umi, {
                send: { skipPreflight: true },
                confirm: { commitment: 'confirmed' }
            });

            const signature = Buffer.from(tx.signature).toString('base64');
            // But base58 is more standard for solana, so let's log both or just use the tx signature structure
            // sendAndConfirm returns an object with a signature Uint8Array.
            // A more standard way without base58 dependency is just to resolve it via umi default tools, but umi has no bs58 out of box
            // We can just rely on the fallback from the umi tx structure.
            // For now, let's just mark it as successful and use a generic hash or the stringified signature

            const numSignature = Array.from(tx.signature);
            const hexSignature = numSignature.map(b => b.toString(16).padStart(2, '0')).join('');

            toast.loading('Saving mint status...', { id: `solana-mint-${nft.id}` });

            // Ensure the state updates using the API service endpoint we built
            const result = await apiService.markSolanaMinted(nft.id, hexSignature);

            if (result.success) {
                toast.success(
                    <div>
                        <p className="font-semibold">NFT Minted on Solana Devnet! 🎉</p>
                        <a
                            href={`https://explorer.solana.com/tx/${result.solanaTxHash}?cluster=devnet`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-purple-400 underline mt-1 block"
                        >
                            View Transaction →
                        </a>
                    </div>,
                    { id: `solana-mint-${nft.id}`, duration: 8000 }
                );

                setGeneratedNFTs(prev =>
                    prev.map(n =>
                        n.id === nft.id
                            ? { ...n, solanaMinted: true, solanaTxHash: result.solanaTxHash }
                            : n
                    )
                );
            }
        } catch (error: any) {
            console.error('Solana Mint error:', error);
            const msg = error.message || 'Failed to mint on Solana';
            toast.error(msg, { id: `solana-mint-${nft.id}` });
        } finally {
            setSolanaMintingId(null);
        }
    };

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
        <div className="min-h-screen overflow-y-auto transition-colors duration-300 font-sans dark text-slate-100 bg-[#0a0a0a]">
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
                    <div id="nft-results" className="max-w-[1440px] mx-auto px-4 py-12 relative z-30">
                        <div className="flex items-center justify-between mb-8">
                            <h2 className="text-2xl font-bold text-white font-['Space_Grotesk']">
                                Generated <span className="text-[#00f2ff]">Results</span>
                            </h2>
                            <div className="flex gap-2">
                                <span className="text-slate-400 text-sm">{generatedNFTs.length} items</span>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                            {generatedNFTs.map((nft) => (
                                <div key={nft.id} className="bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.06)] rounded-[20px] overflow-hidden group hover:border-[#00f2ff]/30 hover:-translate-y-1.5 hover:shadow-[0_12px_48px_rgba(0,0,0,0.4),0_0_20px_rgba(0,240,255,0.05)] transition-all duration-400 flex flex-col">
                                    <div className="relative aspect-square overflow-hidden bg-[#060608]">
                                        <img
                                            src={nft.imageUrl}
                                            alt={nft.prompt}
                                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.08]"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[rgba(5,5,8,0.7)] pointer-events-none" />

                                        {/* Status Badge */}
                                        <div className={`absolute top-3 right-3 flex items-center gap-1.5 px-3 py-1 rounded-lg backdrop-blur-md font-mono text-[10px] font-bold tracking-wider uppercase ${nft.isDeployed ? 'bg-[rgba(0,255,135,0.1)] border border-[rgba(0,255,135,0.25)] text-[#00ff87]' : 'bg-white/5 border border-white/10 text-slate-400'}`}>
                                            <div className={`w-1.5 h-1.5 rounded-full ${nft.isDeployed ? 'bg-[#00ff87] shadow-[0_0_8px_rgba(0,255,135,0.5)]' : 'bg-slate-400'}`} />
                                            {nft.isDeployed ? 'MINTED' : 'DRAFT'}
                                        </div>

                                        {/* Hover Overlay */}
                                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-[4px] opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                            <div className="flex gap-4 mb-6">
                                                <button
                                                    className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-md transition-all hover:scale-110"
                                                    title="Download"
                                                    onClick={() => handleDownload(nft)}
                                                >
                                                    <Download size={22} />
                                                </button>
                                                <button
                                                    className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-md transition-all hover:scale-110"
                                                    title="Edit Traits & Metadata"
                                                    onClick={() => {
                                                        setEditingNftId(nft.id);
                                                        setNftName(nft.metadata?.name || '');
                                                        setNftDescription(nft.metadata?.description || '');
                                                        setNftTraits(nft.metadata?.attributes || []);
                                                        setIsTraitModalOpen(true);
                                                    }}
                                                >
                                                    <Edit3 size={22} />
                                                </button>
                                            </div>
                                            <div className="flex flex-col gap-2.5 w-full px-8">
                                                {/* EVM Mint */}
                                                {nft.web3Minted ? (
                                                    <a
                                                        href={`https://sepolia.etherscan.io/tx/${nft.web3TxHash}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="w-full h-10 rounded-full bg-blue-500/20 border border-blue-500/40 text-blue-400 font-extrabold text-[11px] tracking-wide flex items-center justify-center gap-1.5 hover:bg-blue-500/30 transition-all uppercase"
                                                    >
                                                        <Wallet size={14} /> MINTED (EVM) <ExternalLink size={12} className="opacity-70" />
                                                    </a>
                                                ) : (
                                                    <button
                                                        onClick={() => handleWeb3Mint(nft)}
                                                        disabled={web3MintingId === nft.id}
                                                        className="w-full h-10 rounded-full bg-blue-500 text-white font-extrabold text-[11px] tracking-wide flex items-center justify-center gap-1.5 hover:shadow-[0_0_20px_rgba(59,130,246,0.4)] transition-all disabled:opacity-50 uppercase"
                                                    >
                                                        {web3MintingId === nft.id ? <Loader2 size={14} className="animate-spin" /> : <Wallet size={14} />} EVM MINT
                                                    </button>
                                                )}

                                                {/* Hedera Mint */}
                                                {nft.isDeployed ? (
                                                    <a
                                                        href={nft.hashscanUrl || '#'}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="w-full h-10 rounded-full bg-[#00ff87] text-black font-extrabold text-[11px] tracking-wide flex items-center justify-center gap-1.5 hover:shadow-[0_0_20px_rgba(0,255,135,0.4)] transition-all uppercase"
                                                    >
                                                        <Hexagon size={14} /> VIEW ON CHAIN <ExternalLink size={12} className="opacity-70" />
                                                    </a>
                                                ) : (
                                                    <button
                                                        onClick={() => handleMint(nft)}
                                                        disabled={mintingId === nft.id}
                                                        className="w-full h-10 rounded-full bg-[#00f2ff] text-black font-extrabold text-[11px] tracking-wide flex items-center justify-center gap-1.5 hover:shadow-[0_0_20px_rgba(0,240,255,0.4)] transition-all disabled:opacity-50 uppercase"
                                                    >
                                                        {mintingId === nft.id ? <Loader2 size={14} className="animate-spin" /> : <Hexagon size={14} />} HEDERA MINT
                                                    </button>
                                                )}

                                                {/* Solana Mint */}
                                                {nft.solanaMinted ? (
                                                    <a
                                                        href={`https://explorer.solana.com/tx/${nft.solanaTxHash}?cluster=devnet`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="w-full h-10 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-400 font-extrabold text-[11px] tracking-wide flex items-center justify-center gap-1.5 hover:bg-purple-500/30 transition-all uppercase"
                                                    >
                                                        <Wallet size={14} /> MINTED (SOL) <ExternalLink size={12} className="opacity-70" />
                                                    </a>
                                                ) : (
                                                    <button
                                                        onClick={() => handleSolanaMint(nft)}
                                                        disabled={solanaMintingId === nft.id}
                                                        className="w-full h-10 rounded-full bg-purple-500 text-white font-extrabold text-[11px] tracking-wide flex items-center justify-center gap-1.5 hover:shadow-[0_0_20px_rgba(168,85,247,0.4)] transition-all disabled:opacity-50 uppercase"
                                                    >
                                                        {solanaMintingId === nft.id ? <Loader2 size={14} className="animate-spin" /> : <Wallet size={14} />} SOLANA MINT
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-4 flex-1 flex flex-col">
                                        <h3 className="font-['Space_Grotesk'] text-[16px] font-bold text-white whitespace-nowrap overflow-hidden text-ellipsis mb-1.5 transition-colors group-hover:text-[#00f2ff]">
                                            {nft.metadata?.name || (nft.prompt ? (nft.prompt.length > 30 ? nft.prompt.substring(0, 30) + '...' : nft.prompt) : 'Untitled NFT')}
                                        </h3>
                                        <p className="text-[13px] text-slate-300 line-clamp-2 leading-relaxed mb-4">
                                            {nft.metadata?.description || nft.prompt}
                                        </p>
                                        <div className="mt-auto pt-3.5 border-t border-[rgba(255,255,255,0.1)] flex items-center justify-between">
                                            <div className="flex items-center gap-1.5 text-[12px] text-slate-300">
                                                <span>{new Date(nft.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                                            </div>
                                            <span className="font-mono text-[10px] font-bold tracking-wider text-[#00f2ff] uppercase">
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

            {/* Overlay Border */}
            <div className="fixed inset-0 pointer-events-none border-[1px] border-slate-100 dark:border-white/5 m-4 rounded-3xl z-[1000]"></div>
        </div>
    );
}

