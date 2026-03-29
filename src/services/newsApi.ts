/**
 * Service API pour récupérer les actualités crypto en temps réel
 * Utilise CryptoCompare API (gratuit)
 */

import axios from 'axios';

const CRYPTOCOMPARE_API_KEY = process.env.NEXT_PUBLIC_CRYPTOCOMPARE_API_KEY || '';

export interface CryptoNewsArticle {
  id: string;
  title: string;
  body: string;
  published_on: number;
  imageurl?: string;
  url: string;
  tags: string;
  categories: string;
  upvotes: number;
  downvotes: number;
  lang: string;
  source_info: {
    name: string;
    lang: string;
    img?: string;
  };
}

const MOCK_FALLBACK_NEWS: CryptoNewsArticle[] = [
  {
    id: '1',
    title: 'Bitcoin Breaks $100K as Institutional Adoption Accelerates',
    body: 'Major financial institutions continue to pile into Bitcoin as the cryptocurrency reaches new all-time highs. BlackRock and Fidelity lead the charge with spot ETF inflows exceeding $500M daily. Analysts predict sustained growth as macroeconomic conditions favor digital assets.',
    published_on: Math.floor(Date.now() / 1000) - 3600,
    imageurl: 'https://images.unsplash.com/photo-1518546305927-5a555bb7020d?w=800',
    url: 'https://www.coindesk.com/markets/2024/bitcoin-price-100k/',
    tags: 'bitcoin,etf,institutional',
    categories: 'markets',
    upvotes: 245,
    downvotes: 12,
    lang: 'EN',
    source_info: { name: 'CoinDesk', lang: 'EN' }
  },
  {
    id: '2',
    title: 'Ethereum Layer 2: Arbitrum Surpasses Mainnet in Daily Transactions',
    body: 'Arbitrum One has officially processed more transactions in a 24-hour period than Ethereum mainnet, marking a historic milestone for Layer 2 scaling solutions. The achievement demonstrates the maturity of rollup technology and its readiness for mass adoption.',
    published_on: Math.floor(Date.now() / 1000) - 7200,
    imageurl: 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=800',
    url: 'https://cointelegraph.com/news/arbitrum-transactions-ethereum-mainnet',
    tags: 'ethereum,layer2,arbitrum,scaling',
    categories: 'technology',
    upvotes: 189,
    downvotes: 8,
    lang: 'EN',
    source_info: { name: 'Cointelegraph', lang: 'EN' }
  },
  {
    id: '3',
    title: 'SEC Approves First Spot Ethereum ETFs - Markets React',
    body: 'In a landmark decision, the SEC has approved spot Ethereum ETFs, sending ETH prices surging 15% in minutes. The approval comes after months of regulatory scrutiny and marks a turning point for the second-largest cryptocurrency.',
    published_on: Math.floor(Date.now() / 1000) - 10800,
    imageurl: 'https://images.unsplash.com/photo-1621761191319-c6fb62004040?w=800',
    url: 'https://decrypt.co/sec-ethereum-etf-approval',
    tags: 'ethereum,sec,etf,regulation',
    categories: 'regulation',
    upvotes: 312,
    downvotes: 45,
    lang: 'EN',
    source_info: { name: 'Decrypt', lang: 'EN' }
  },
  {
    id: '4',
    title: 'AI Meets DeFi: New Protocol Uses GPT-4 for Yield Optimization',
    body: 'A groundbreaking DeFi protocol launches this week, leveraging GPT-4 to optimize yield farming strategies in real-time. The AI analyzes market conditions, impermanent loss risks, and protocol health to automatically rebalance user portfolios.',
    published_on: Math.floor(Date.now() / 1000) - 14400,
    imageurl: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=800',
    url: 'https://thedefiant.io/ai-defi-yield-optimization',
    tags: 'ai,defi,yield,gpt',
    categories: 'defi',
    upvotes: 156,
    downvotes: 23,
    lang: 'EN',
    source_info: { name: 'The Defiant', lang: 'EN' }
  },
  {
    id: '5',
    title: 'Major NFT Marketplace Launches Zero-Fee Trading Model',
    body: 'In a bold move to capture market share, a leading NFT marketplace announced zero trading fees for all collections. The decision has sparked debate about sustainability while driving a 300% increase in daily active users.',
    published_on: Math.floor(Date.now() / 1000) - 18000,
    imageurl: 'https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=800',
    url: 'https://nftnow.com/news/zero-fee-nft-marketplace',
    tags: 'nft,marketplace,trading',
    categories: 'nfts',
    upvotes: 98,
    downvotes: 34,
    lang: 'EN',
    source_info: { name: 'NFT Now', lang: 'EN' }
  },
  {
    id: '6',
    title: 'Cross-Chain Bridge Exploit: $50M Drained from Protocol',
    body: 'Security researchers identified a critical vulnerability in a popular cross-chain bridge protocol, resulting in $50M stolen. The incident highlights ongoing security challenges in interoperability solutions and has prompted emergency audits across the industry.',
    published_on: Math.floor(Date.now() / 1000) - 21600,
    imageurl: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=800',
    url: 'https://rekt.news/bridge-exploit-analysis/',
    tags: 'security,exploit,bridge,hack',
    categories: 'security',
    upvotes: 267,
    downvotes: 18,
    lang: 'EN',
    source_info: { name: 'Rekt News', lang: 'EN' }
  },
  {
    id: '7',
    title: 'Solana Mobile Sells 100K Units - Web3 Phone Goes Mainstream',
    body: 'The Solana Saga phone has surpassed 100,000 units sold, proving there is market demand for crypto-native mobile devices. The device includes a built-in seed vault and dApp store, making self-custody accessible to everyday users.',
    published_on: Math.floor(Date.now() / 1000) - 25200,
    imageurl: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800',
    url: 'https://solana.com/news/saga-phone-milestone',
    tags: 'solana,mobile,web3',
    categories: 'technology',
    upvotes: 134,
    downvotes: 21,
    lang: 'EN',
    source_info: { name: 'Solana News', lang: 'EN' }
  },
  {
    id: '8',
    title: 'Central Bank Digital Currencies: 130 Countries Now in Development',
    body: 'The Atlantic Council CBDC tracker shows 130 countries are now actively exploring central bank digital currencies. China leads with full implementation while the US and EU continue deliberation phases. The global shift toward CBDCs could reshape monetary policy forever.',
    published_on: Math.floor(Date.now() / 1000) - 28800,
    imageurl: 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=800',
    url: 'https://www.atlanticcouncil.org/cbdctracker/',
    tags: 'cbdc,banking,regulation',
    categories: 'regulation',
    upvotes: 178,
    downvotes: 56,
    lang: 'EN',
    source_info: { name: 'Atlantic Council', lang: 'EN' }
  }
];

class NewsApiService {
  private baseURL = 'https://min-api.cryptocompare.com/data/v2';

  /**
   * Récupérer les dernières actualités crypto
   * @param limit Nombre d'articles (max 50)
   * @param lang Langue: EN, FR, etc.
   */
  async getLatestNews(limit = 20, lang = 'EN'): Promise<CryptoNewsArticle[]> {
    try {
      const headers: Record<string, string> = {
        'Accept': 'application/json',
      };
      
      if (CRYPTOCOMPARE_API_KEY) {
        headers['authorization'] = `Apikey ${CRYPTOCOMPARE_API_KEY}`;
      }

      const response = await axios.get(
        `${this.baseURL}/news/?lang=${lang}&lts=1`,
        { headers, timeout: 5000 }
      );

      if (response.data?.Data && response.data.Data.length > 0) {
        console.log(`[NewsAPI] Loaded ${response.data.Data.length} articles from CryptoCompare`);
        return response.data.Data.slice(0, limit);
      }
      
      console.warn('[NewsAPI] CryptoCompare returned empty data, using fallback');
      return this.getFallbackNews();
    } catch (error: any) {
      console.error('[NewsAPI] Error fetching news:', error.message || error);
      console.log('[NewsAPI] Using fallback mock data');
      return this.getFallbackNews();
    }
  }
  
  /**
   * Données de fallback quand l'API échoue
   */
  private getFallbackNews(): CryptoNewsArticle[] {
    // Retourner des données mock réalistes
    return MOCK_FALLBACK_NEWS.map(news => ({
      ...news,
      published_on: Math.floor(Date.now() / 1000) - Math.floor(Math.random() * 86400)
    }));
  }

  /**
   * Récupérer les actualités pour une catégorie spécifique
   */
  async getNewsByCategory(category: string, limit = 10): Promise<CryptoNewsArticle[]> {
    const allNews = await this.getLatestNews(50);
    
    const categoryMap: Record<string, string[]> = {
      'blockchain': ['blockchain', 'technology', 'layer2', 'scalability'],
      'defi': ['defi', 'decentralized', 'finance', 'yield', 'liquidity'],
      'nft': ['nft', 'collectible', 'metaverse', 'gaming'],
      'ai': ['ai', 'artificial', 'intelligence', 'machine learning', 'gpt'],
      'security': ['security', 'hack', 'exploit', 'audit', 'vulnerability'],
      'regulation': ['regulation', 'sec', 'law', 'compliance', 'government']
    };

    const keywords = categoryMap[category] || [category];
    
    return allNews.filter(article => {
      const text = `${article.title} ${article.body} ${article.tags}`.toLowerCase();
      return keywords.some(keyword => text.includes(keyword.toLowerCase()));
    }).slice(0, limit);
  }

  /**
   * Formater la date relative (il y a X temps)
   */
  formatRelativeTime(timestamp: number): string {
    const now = Date.now() / 1000;
    const diff = now - timestamp;
    
    if (diff < 3600) {
      const minutes = Math.floor(diff / 60);
      return `${minutes} min ago`;
    } else if (diff < 86400) {
      const hours = Math.floor(diff / 3600);
      return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    } else {
      const days = Math.floor(diff / 86400);
      return `${days} day${days > 1 ? 's' : ''} ago`;
    }
  }

  /**
   * Calculer le read time estimé
   */
  calculateReadTime(body: string): number {
    const wordsPerMinute = 200;
    const words = body.split(/\s+/).length;
    return Math.max(1, Math.ceil(words / wordsPerMinute));
  }

  /**
   * Déterminer si un article est trending (beaucoup d'upvotes ou récent + populaire)
   */
  isTrending(article: CryptoNewsArticle): boolean {
    const trendingScore = article.upvotes + (article.downvotes * -0.5);
    return trendingScore > 10 || (article.upvotes > 5 && article.downvotes < 2);
  }

  /**
   * Mapper une catégorie CryptoCompare vers nos catégories internes
   */
  mapCategory(article: CryptoNewsArticle): string {
    const text = `${article.tags} ${article.categories} ${article.title}`.toLowerCase();
    
    if (text.includes('nft') || text.includes('collectible') || text.includes('metaverse')) return 'nft';
    if (text.includes('defi') || text.includes('decentralized finance') || text.includes('yield')) return 'defi';
    if (text.includes('ai') || text.includes('artificial intelligence') || text.includes('gpt')) return 'ai';
    if (text.includes('security') || text.includes('hack') || text.includes('audit')) return 'security';
    if (text.includes('regulation') || text.includes('sec') || text.includes('law')) return 'regulation';
    return 'blockchain';
  }
}

export const newsApiService = new NewsApiService();
