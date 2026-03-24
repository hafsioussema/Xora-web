import axios from 'axios';
import { OpenSeaNftModel, OpenSeaFetchResult, TopCollectionModel, CollectionDetailModel, TOP_COLLECTIONS } from '@/types/opensea';

class OpenSeaService {
    private readonly endpoint = 'https://api.opensea.io/api/v2/chain/ethereum';
    private readonly apiKey = process.env.NEXT_PUBLIC_OPENSEA_API_KEY || ''; // Needs to be added to .env.local

    private getMockNFTs(): OpenSeaNftModel[] {
        return [
            {
                name: 'Azuki #3452',
                description: 'Azuki starts with a collection of 10,000 avatars that give you membership access to The Garden.',
                imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&q=80',
                collectionName: 'Azuki',
                permalink: 'https://opensea.io/collection/azuki',
            },
            {
                name: 'Bored Ape #8817',
                description: 'The Bored Ape Yacht Club is a collection of 10,000 unique Bored Ape NFTs.',
                imageUrl: 'https://images.unsplash.com/photo-1614850523296-d8c1af93d400?w=800&q=80',
                collectionName: 'Bored Ape Yacht Club',
                permalink: 'https://opensea.io/collection/boredapeyachtclub',
            },
            {
                name: 'CloneX #1234',
                description: '20,000 next-gen Avatars, by RTFKT and Takashi Murakami.',
                imageUrl: 'https://images.unsplash.com/photo-1634542918820-2c7000aaab2c?w=800&q=80',
                collectionName: 'Clone X',
                permalink: 'https://opensea.io/collection/clonex',
            },
            {
                name: 'Doodles #5632',
                description: 'A community-driven collectibles project.',
                imageUrl: 'https://images.unsplash.com/photo-1549887552-93f8efb876a4?w=800&q=80',
                collectionName: 'Doodles',
                permalink: 'https://opensea.io/collection/doodles-official',
            },
            {
                name: 'Moonbird #7789',
                description: 'A collection of 10,000 utility-enabled PFPs.',
                imageUrl: 'https://images.unsplash.com/photo-1579783902614-a3fb392796a5?w=800&q=80',
                collectionName: 'Moonbirds',
                permalink: 'https://opensea.io/collection/proof-moonbirds',
            },
            {
                name: 'CryptoPunk #3100',
                description: 'One of the earliest examples of a "Non-Fungible Token" on Ethereum.',
                imageUrl: 'https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=800&q=80',
                collectionName: 'CryptoPunks',
                permalink: 'https://opensea.io/collection/cryptopunks',
            },
            {
                name: 'Cool Cat #1450',
                description: 'Cool Cats is a collection of 9,999 randomly generated and stylistically curated NFTs.',
                imageUrl: 'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=800&q=80',
                collectionName: 'Cool Cats',
                permalink: 'https://opensea.io/collection/cool-cats-nft',
            },
            {
                name: 'Pudgy Penguin #5678',
                description: 'A collection of 8,888 cute chubby penguins.',
                imageUrl: 'https://images.unsplash.com/photo-1621574539882-628d6d6e7929?w=800&q=80',
                collectionName: 'Pudgy Penguins',
                permalink: 'https://opensea.io/collection/pudgypenguins',
            },
            {
                name: 'Mutant Ape #4521',
                description: 'A collection of up to 20,000 Mutant Apes created by exposing an existing Bored Ape to a vial of MUTANT SERUM.',
                imageUrl: 'https://images.unsplash.com/photo-1618172193622-ae2d025f4032?w=800&q=80',
                collectionName: 'Mutant Ape Yacht Club',
                permalink: 'https://opensea.io/collection/mutant-ape-yacht-club',
            },
            {
                name: 'Azuki #9876',
                description: 'Azuki starts with a collection of 10,000 avatars that give you membership access to The Garden.',
                imageUrl: 'https://images.unsplash.com/photo-1635322966219-b75ed372eb01?w=800&q=80',
                collectionName: 'Azuki',
                permalink: 'https://opensea.io/collection/azuki',
            },
            {
                name: 'Bored Ape #2345',
                description: 'The Bored Ape Yacht Club is a collection of 10,000 unique Bored Ape NFTs.',
                imageUrl: 'https://images.unsplash.com/photo-1618005198919-d3d4b5a92ead?w=800&q=80',
                collectionName: 'Bored Ape Yacht Club',
                permalink: 'https://opensea.io/collection/boredapeyachtclub',
            },
            {
                name: 'Moonbird #3421',
                description: 'A collection of 10,000 utility-enabled PFPs.',
                imageUrl: 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=800&q=80',
                collectionName: 'Moonbirds',
                permalink: 'https://opensea.io/collection/proof-moonbirds',
            },
        ];
    }

    async fetchNFTs(
        walletAddress?: string,
        contractAddress?: string,
        nextCursor?: string
    ): Promise<OpenSeaFetchResult> {
        // If no criteria, return mock data for "All" view (simulation)
        if (!walletAddress && !contractAddress) {
            // Simulate API delay
            await new Promise(resolve => setTimeout(resolve, 800));
            return { nfts: this.getMockNFTs() };
        }

        try {
            let url = '';
            if (contractAddress) {
                // Use contract-based endpoint for API v2
                url = `${this.endpoint}/contract/${contractAddress}/nfts`;
            } else if (walletAddress) {
                url = `${this.endpoint}/account/${walletAddress}/nfts`;
            }

            const params: any = { limit: 20 };
            if (nextCursor) {
                params.next = nextCursor;
            }

            const response = await axios.get(url, {
                headers: {
                    'X-API-KEY': this.apiKey,
                    'accept': 'application/json',
                },
                params,
            });

            const data = response.data;

            const nfts: OpenSeaNftModel[] = (data.nfts || []).map((nft: any) => ({
                name: nft.name || `${nft.collection || 'NFT'} #${nft.identifier}`,
                description: nft.description || '',
                imageUrl: nft.display_image_url || '',
                collectionName: nft.collection || '',
                permalink: nft.opensea_url || '',
            })).filter((nft: OpenSeaNftModel) => nft.imageUrl && nft.imageUrl.startsWith('http'));

            return {
                nfts,
                nextCursor: data.next,
            };

        } catch (error: any) {
            console.warn('OpenSea API Error - Falling back to mock data:', {
                message: error?.message,
                status: error?.response?.status,
                endpoint: error?.config?.url,
                hasApiKey: !!this.apiKey,
            });
            // Fallback to mock data on error (e.g. rate limit, auth error, 404)
            await new Promise(resolve => setTimeout(resolve, 500)); // Simulate delay
            return { nfts: this.getMockNFTs() };
        }
    }

    async fetchCollectionInfo(slug: string): Promise<{ name: string; image_url: string }> {
        try {
            const response = await axios.get(
                `https://api.opensea.io/api/v2/collections/${slug}`,
                {
                    headers: {
                        'X-API-KEY': this.apiKey,
                        'accept': 'application/json',
                    },
                }
            );
            return {
                name: response.data.name || slug,
                image_url: response.data.image_url || '',
            };
        } catch (error) {
            console.warn(`Failed to fetch collection info for ${slug}:`, error);
            return { name: slug, image_url: '' };
        }
    }

    async fetchCollectionDetails(slug: string): Promise<CollectionDetailModel> {
        try {
            // Fetch collection details AND stats in parallel
            const [detailRes, statsRes] = await Promise.all([
                axios.get(
                    `https://api.opensea.io/api/v2/collections/${slug}`,
                    {
                        headers: {
                            'X-API-KEY': this.apiKey,
                            'accept': 'application/json',
                        },
                    }
                ),
                // Stats endpoint returns floor_price, volume, num_owners, etc.
                axios.get(
                    `https://api.opensea.io/api/v2/collections/${slug}/stats`,
                    {
                        headers: {
                            'X-API-KEY': this.apiKey,
                            'accept': 'application/json',
                        },
                    }
                ).catch(() => null),
            ]);

            const col = detailRes.data;
            const stats = statsRes?.data?.total || {};

            return {
                name: col.name || slug,
                slug: col.collection || slug,
                image: col.image_url || '',
                banner: col.banner_image_url || '',
                description: col.description || '',
                contract: col.contracts?.[0]?.address || '',
                owner: col.owner ? `${col.owner.slice(0, 6)}...${col.owner.slice(-4)}` : '',
                totalSupply: col.total_supply || 0,
                createdDate: col.created_date || '',
                category: col.category || 'PFPs',
                floorPrice: stats.floor_price,
                totalVolume: stats.volume,
                owners: stats.num_owners,
            };
        } catch (error: any) {
            console.warn(`Failed to fetch collection details for ${slug}:`, error?.message);
            const fallback = TOP_COLLECTIONS.find(c => c.slug === slug);
            return {
                name: fallback?.name || slug,
                slug,
                image: fallback?.image || '',
                banner: '',
                description: '',
                contract: fallback?.contract || '',
                owner: '',
                totalSupply: 0,
                createdDate: '',
                category: 'PFPs',
            };
        }
    }

    async fetchTopCollections(limit = 10): Promise<TopCollectionModel[]> {
        try {
            const response = await axios.get(
                `https://api.opensea.io/api/v2/collections`,
                {
                    headers: {
                        'X-API-KEY': this.apiKey,
                        'accept': 'application/json',
                    },
                    params: {
                        chain: 'ethereum',
                        order_by: 'one_day_volume',
                        limit,
                    },
                }
            );

            const collections: TopCollectionModel[] = (response.data.collections || []).map((col: any) => ({
                name: col.name || col.collection,
                slug: col.collection,
                image: col.image_url || '',
                contract: col.contracts?.[0]?.address || '',
                floorPrice: col.floor_price,
                totalVolume: col.total_volume,
            }));

            if (collections.length > 0) {
                return collections;
            }

            // Fallback if API returns empty
            return TOP_COLLECTIONS.map(c => ({
                name: c.name,
                slug: c.slug,
                image: c.image,
                contract: c.contract,
            }));
        } catch (error) {
            console.warn('Failed to fetch top collections from OpenSea, using fallback:', error);
            return TOP_COLLECTIONS.map(c => ({
                name: c.name,
                slug: c.slug,
                image: c.image,
                contract: c.contract,
            }));
        }
    }
}

export const openSeaService = new OpenSeaService();
