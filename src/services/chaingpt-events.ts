import axios from 'axios';

/* ═══════ Types ═══════ */
export type EventStatus = 'active' | 'completed' | 'upcoming';

export interface ChainGPTEvent {
    id: string;
    title: string;
    slug: string;
    dateRange: string;
    startTime: string;
    endTime: string;
    status: EventStatus;
    description: string;
    coverImage: string;
    logo: string;
    stats: {
        participants: string;
        mintedNfts: string;
        reward: string;
    };
    partners: { name: string; logo: string }[];
    link: string;
    colors: { from: string; to: string };
    emoji: string;
}

/* ═══════ Color Presets (cycled per event) ═══════ */
const COLOR_PRESETS = [
    { from: '#00f0ff', to: '#8b5cf6' },
    { from: '#ff9500', to: '#ff006e' },
    { from: '#00ff87', to: '#00f0ff' },
    { from: '#8b5cf6', to: '#3b82f6' },
    { from: '#ff006e', to: '#ff9500' },
    { from: '#3b82f6', to: '#00ff87' },
];

const EMOJI_PRESETS = ['🎉', '🚀', '🎨', '👾', '💎', '⚙️', '🏰', '🎶', '🔥', '🛡️', '🌊', '🎮', '🎂'];

/* ═══════ Helpers ═══════ */
function formatDate(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatNumber(n: number): string {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return n.toLocaleString('en-US');
    return String(n);
}

function stripHtml(html: string): string {
    if (typeof window !== 'undefined') {
        const div = document.createElement('div');
        div.innerHTML = html;
        return div.textContent || div.innerText || '';
    }
    // Server-side fallback
    return html.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'");
}

function mapStatus(apiStatus: string): EventStatus {
    const s = apiStatus?.toLowerCase();
    if (s === 'live' || s === 'active') return 'active';
    if (s === 'upcoming') return 'upcoming';
    return 'completed';
}

/* ═══════ Service ═══════ */
class ChainGPTEventsService {
    private readonly endpoint = '/api/events';

    async fetchEvents(): Promise<ChainGPTEvent[]> {
        try {
            const response = await axios.get(this.endpoint, {
                timeout: 10000,
            });

            const rawEvents = response.data?.data?.events || response.data?.events || response.data?.data || [];

            if (!Array.isArray(rawEvents) || rawEvents.length === 0) {
                console.warn('ChainGPT API returned empty or unexpected data, using fallback');
                return this.getFallbackEvents();
            }

            return rawEvents.map((event: any, index: number) => {
                const status = mapStatus(event.status);
                const stats = event.completionStats || {};
                const pricePool = event.pricePool || {};

                return {
                    id: event._id || event.id || `event-${index}`,
                    title: event.title || 'Untitled Event',
                    slug: event.slug || '',
                    dateRange: `${formatDate(event.startTime)} – ${formatDate(event.endTime)}`,
                    startTime: event.startTime,
                    endTime: event.endTime,
                    status,
                    description: stripHtml(event.description || ''),
                    coverImage: event.coverImage || '',
                    logo: event.logo || '',
                    stats: {
                        participants: stats.participants ? formatNumber(stats.participants) : '—',
                        mintedNfts: stats.mintedNfts ? formatNumber(stats.mintedNfts) : '—',
                        reward: pricePool.price || '—',
                    },
                    partners: [
                        { name: 'ChainGPT', logo: 'https://static.nft.chaingpt.org/cgpt-favicon_32px.png' },
                        ...(event.logo ? [{ name: event.title?.split(' ')[0] || 'Partner', logo: event.logo }] : []),
                    ],
                    link: event.slug ? `https://nft.chaingpt.org/events/${event.slug}` : '#',
                    colors: COLOR_PRESETS[index % COLOR_PRESETS.length],
                    emoji: EMOJI_PRESETS[index % EMOJI_PRESETS.length],
                };
            });
        } catch (error: any) {
            console.warn('Failed to fetch events from ChainGPT API, using fallback:', error?.message);
            return this.getFallbackEvents();
        }
    }

    private getFallbackEvents(): ChainGPTEvent[] {
        return [
            {
                id: 'trust-wallet-anniversary',
                title: "Trust Wallet's 7th Anniversary Celebration",
                slug: 'TrustWallet7',
                dateRange: 'Sep 30 – Oct 14',
                startTime: '2024-09-30T00:00:00Z',
                endTime: '2024-10-14T00:00:00Z',
                status: 'completed',
                description: 'To celebrate Trust Wallet\'s anniversary, ChainGPT and Trust came together to host a unique on-chain celebration. Generate & mint an NFT with the theme of a celebration or a birthday party in mind, win a share of the $50,000 prize pool in $CGPT.',
                coverImage: '',
                logo: '',
                stats: { participants: '35,376', mintedNfts: '364,893', reward: '$50k' },
                partners: [{ name: 'ChainGPT', logo: '' }, { name: 'Trust Wallet', logo: '' }],
                link: 'https://nft.chaingpt.org/events/TrustWallet7',
                colors: { from: '#00f0ff', to: '#3b82f6' },
                emoji: '🎂',
            },
            {
                id: 'carbon-browser-speed',
                title: "Speed Through Web3 — Carbon Browser",
                slug: 'CarbonBrowser',
                dateRange: 'Jan 28 – Feb 18',
                startTime: '2025-01-28T00:00:00Z',
                endTime: '2025-02-18T00:00:00Z',
                status: 'completed',
                description: 'Celebrate the speed and precision of Carbon Browser! Create NFTs inspired by high-speed adventures — whether it\'s a rocket ship, an epic jetpack, or something even more powerful.',
                coverImage: '',
                logo: '',
                stats: { participants: '24,143', mintedNfts: '456,083', reward: '$20k' },
                partners: [{ name: 'ChainGPT', logo: '' }, { name: 'Carbon', logo: '' }],
                link: 'https://nft.chaingpt.org/events/CarbonBrowser',
                colors: { from: '#ff9500', to: '#ff006e' },
                emoji: '🚀',
            },
            {
                id: 'arcade-adventures',
                title: "Arcade Adventures — TON Station",
                slug: 'TonStation',
                dateRange: 'Jan 20 – Feb 11',
                startTime: '2025-01-20T00:00:00Z',
                endTime: '2025-02-11T00:00:00Z',
                status: 'completed',
                description: 'Take the TON Station mascot on an epic 8-bit arcade adventure! Create NFTs featuring the mascot in retro-inspired quests.',
                coverImage: '',
                logo: '',
                stats: { participants: '23,363', mintedNfts: '234,891', reward: '$35k' },
                partners: [{ name: 'ChainGPT', logo: '' }, { name: 'TON Station', logo: '' }],
                link: 'https://nft.chaingpt.org/events/TonStation',
                colors: { from: '#00ff87', to: '#00f0ff' },
                emoji: '👾',
            },
        ];
    }
}

export const chainGPTEventsService = new ChainGPTEventsService();
