/**
 * Types for the NFT Marketplace
 */

export type SupportedCurrency = 'ETH' | 'HBAR' | 'MATIC' | 'SOL' | 'BNB';
export type SupportedChain = 'ethereum' | 'hedera' | 'polygon' | 'solana' | 'binance';
export type ListingStatus = 'active' | 'sold' | 'cancelled';
export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'expired';

export interface MarketplaceListing {
    id: string;
    sellerId: string;
    nftId: string | null;
    imageUrl: string;
    name: string;
    description: string | null;
    price: number;
    currency: SupportedCurrency;
    blockchain: SupportedChain;
    contractAddress: string | null;
    tokenId: string | null;
    tokenURI: string | null;
    sellerAddress: string | null;
    status: ListingStatus;
    createdAt: string;
    updatedAt: string;
    /** Only present when fetching a single listing */
    offers?: MarketplaceOffer[];
}

export interface MarketplaceOffer {
    id: string;
    listingId: string;
    buyerId: string;
    amount: number;
    currency: string;
    status: OfferStatus;
    expiresAt: string | null;
    buyerAddress: string | null;
    createdAt: string;
}

export interface CreateListingRequest {
    nftId?: string;
    imageUrl: string;
    name: string;
    description?: string;
    price: number;
    currency: SupportedCurrency;
    blockchain: SupportedChain;
    contractAddress?: string;
    tokenId?: string;
    tokenURI?: string;
    sellerAddress?: string;
}

export interface CreateOfferRequest {
    listingId: string;
    amount: number;
    currency: SupportedCurrency;
    expiresAt?: string;
    buyerAddress?: string;
}

export interface ListingsResponse {
    listings: MarketplaceListing[];
    total: number;
    page: number;
    pages: number;
}

export interface FilterListingsParams {
    blockchain?: SupportedChain;
    currency?: SupportedCurrency;
    minPrice?: number;
    maxPrice?: number;
    sort?: 'price_asc' | 'price_desc' | 'newest' | 'oldest';
    page?: number;
    limit?: number;
}

// ── Live external listings from OpenSea / Magic Eden / Hedera ─────────────────

export interface LiveNFTListing {
    id: string;
    source: 'opensea' | 'magiceden' | 'hedera' | 'platform';
    imageUrl: string;
    name: string;
    description: string | null;
    price: number;
    currency: string;
    blockchain: string;
    contractAddress: string | null;
    tokenId: string | null;
    tokenURI: string | null;
    sellerAddress: string | null;
    marketplaceUrl: string | null;
    status: 'active';
    createdAt: string | null;
}

export interface LiveListingsResponse {
    listings: LiveNFTListing[];
    total: number;
    page: number;
    source: string;
}

