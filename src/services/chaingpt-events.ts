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
    private readonly endpoint = '/events-proxy';

    async fetchEvents(): Promise<ChainGPTEvent[]> {
        try {
            const response = await axios.get(this.endpoint, {
                timeout: 10000,
            });

            const rawEvents = response.data?.data?.events || response.data?.events || response.data?.data || [];

            if (!Array.isArray(rawEvents) || rawEvents.length === 0) {
                throw new Error('ChainGPT API returned empty or unexpected events payload');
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
            throw new Error(error?.message || 'Failed to fetch events from ChainGPT API');
        }
    }
}

export const chainGPTEventsService = new ChainGPTEventsService();
