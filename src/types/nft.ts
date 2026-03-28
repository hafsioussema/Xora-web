/**
 * Types pour la génération de NFT
 */

export interface NFTModel {
    id: string;
    name: string;
    category: 'generation2' | 'third-party-model';
    description: string;
}

export interface NFTStyle {
    id: string;
    name: string;
    previewUrl?: string;
}

export interface NFTGenerationRequest {
    prompt: string;
    modelId: string;
    supply: number;
    styles: string[];
    steps?: number; // 2 steps option from UI
    singleImage?: boolean; // Single Image vs Multi-NFT Collection
    provider?: string;
    apiKey?: string;
    referenceImage?: string; // Base64 image for Image-to-Image
}

export interface GeneratedNFT {
    id: string;
    imageUrl: string;
    modelId: string;
    prompt: string;
    createdAt: string;
    transactionHash?: string;
    ipfsImageUrl?: string;
    tokenURI?: string;
    hederaTokenId?: string;
    hederaSerialNumber?: number;
    isDeployed?: boolean;
    hashscanUrl?: string;
    metadata?: {
        name?: string;
        description?: string;
        supply: number;
        styles: string[];
        attributes?: { trait_type: string, value: string }[];
    };
    web3Minted?: boolean;
    web3TxHash?: string;
    solanaMinted?: boolean;
    solanaTxHash?: string;
}

export interface NFTGenerationResponse {
    success: boolean;
    nfts: GeneratedNFT[];
    creditsUsed: number;
    remainingCredits: number;
}
