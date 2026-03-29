'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Newspaper, ArrowLeft, Search, Clock, TrendingUp, 
  Cpu, Zap, Shield, Layers, Sparkles,
  ChevronRight, ExternalLink, RefreshCw, Loader2, X,
  Heart, Share2, Eye
} from 'lucide-react';
import { toast } from 'sonner';
import AnimatedBackground from '@/app/components/AnimatedBackground';
import { apiService } from '@/services/api';
import styles from './news.module.css';

/* ═══════════════════════════════════════════════════
   AI Generated News Hub — Real Crypto Intelligence
   ═══════════════════════════════════════════════════ */

interface NewsItem {
  id: string;
  title: string;
  summary: string;
  category: 'blockchain' | 'defi' | 'nft' | 'ai' | 'security' | 'regulation';
  source: string;
  publishedAt: string;
  readTime: number;
  trending: boolean;
  imageUrl?: string;
  url: string;
  originalData: any;
}

const CATEGORIES = [
  { id: 'all', label: 'All News', icon: Newspaper, color: '#00f0ff' },
  { id: 'blockchain', label: 'Blockchain', icon: Layers, color: '#8b5cf6' },
  { id: 'defi', label: 'DeFi', icon: TrendingUp, color: '#00ff87' },
  { id: 'nft', label: 'NFTs', icon: Sparkles, color: '#ff9500' },
  { id: 'ai', label: 'AI & Web3', icon: Cpu, color: '#f472b6' },
  { id: 'security', label: 'Security', icon: Shield, color: '#ef4444' },
];

export default function NewsPage() {
  const router = useRouter();
  const [articles, setArticles] = useState<NewsItem[]>([]);
  const [filteredArticles, setFilteredArticles] = useState<NewsItem[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<NewsItem | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());

  // Load news from API (via our backend)
  const fetchNews = useCallback(async (showToast = false) => {
    try {
      const response = await apiService.getCryptoNews(30, 'EN');
      const cryptoNews = response.articles || [];
      
      if (cryptoNews.length === 0) {
        toast.error('No articles available from news sources');
        setArticles([]);
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }
      
      const mappedNews: NewsItem[] = cryptoNews.map((article: any) => ({
        id: article.id.toString(),
        title: article.title,
        summary: article.body?.length > 200 
          ? article.body.substring(0, 200) + '...' 
          : (article.body || article.title),
        category: mapCategory(article) as NewsItem['category'],
        source: article.source_info?.name || 'Crypto News',
        publishedAt: formatRelativeTime(article.published_on),
        readTime: calculateReadTime(article.body || ''),
        trending: isTrending(article),
        imageUrl: article.imageurl,
        url: article.url,
        originalData: article,
      }));

      setArticles(mappedNews);
      setLastUpdated(new Date());
      
      if (showToast) {
        toast.success(`${mappedNews.length} real articles loaded from ${response.source}`);
      }
    } catch (error) {
      console.error('Failed to fetch news:', error);
      toast.error('Failed to load news from server');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNews();
  }, [fetchNews]);

  // Filter articles
  useEffect(() => {
    let filtered = articles;
    
    if (activeCategory !== 'all') {
      filtered = filtered.filter(a => a.category === activeCategory);
    }
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(a => 
        a.title.toLowerCase().includes(query) || 
        a.summary.toLowerCase().includes(query)
      );
    }
    
    setFilteredArticles(filtered);
  }, [activeCategory, searchQuery, articles]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchNews(true);
  };

  const toggleFavorite = (id: string) => {
    setFavorites(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
        toast.info('Removed from favorites');
      } else {
        newSet.add(id);
        toast.success('Added to favorites');
      }
      return newSet;
    });
  };

  const shareArticle = async (article: NewsItem) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: article.title,
          text: article.summary,
          url: article.url,
        });
      } catch {
        // User cancelled
      }
    } else {
      navigator.clipboard.writeText(article.url);
      toast.success('Link copied to clipboard');
    }
  };

  const openExternalLink = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const trendingCount = articles.filter(a => a.trending).length;
  const favoriteCount = favorites.size;

  if (isLoading) {
    return (
      <div className={styles.pageContainer}>
        <AnimatedBackground />
        <div className={styles.loadingContainer}>
          <Loader2 size={48} className={styles.spin} />
          <p>Loading latest crypto intelligence...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.pageContainer}>
      <AnimatedBackground />
      
      {/* Ambient Orbs */}
      <div className={styles.bgOrb1} />
      <div className={styles.bgOrb2} />

      <main className={styles.main}>
        {/* Header */}
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <button 
              className={styles.backButton}
              onClick={() => router.push('/dashboard')}
            >
              <ArrowLeft size={20} />
              <span>Dashboard</span>
            </button>
          </div>

          <div className={styles.titleWrapper}>
            <div className={styles.iconBox}>
              <Newspaper size={28} className={styles.iconGlow} />
            </div>
            <div>
              <h1 className={styles.title}>
                AI Curated <span className={styles.gradientText}>News</span>
              </h1>
              <p className={styles.subtitle}>
                Real-time blockchain intelligence from top crypto sources
              </p>
            </div>
          </div>

          <div className={styles.headerRight}>
            <button 
              className={styles.refreshButton}
              onClick={handleRefresh}
              disabled={isRefreshing}
            >
              {isRefreshing ? <Loader2 size={18} className={styles.spin} /> : <RefreshCw size={18} />}
              <span>Refresh</span>
            </button>
          </div>
        </header>

        {/* Stats Bar */}
        <section className={styles.statsBar}>
          <motion.div 
            className={styles.statCard}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <span className={styles.statValue}>{articles.length}</span>
            <span className={styles.statLabel}>Live Articles</span>
          </motion.div>
          <motion.div 
            className={styles.statCard}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <span className={styles.statValue} style={{ color: '#ff9500' }}>{trendingCount}</span>
            <span className={styles.statLabel}>Trending</span>
          </motion.div>
          <motion.div 
            className={styles.statCard}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <span className={styles.statValue} style={{ color: '#00ff87' }}>{CATEGORIES.length - 1}</span>
            <span className={styles.statLabel}>Categories</span>
          </motion.div>
          <motion.div 
            className={styles.statCard}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <span className={styles.statValue} style={{ color: '#f472b6' }}>{favoriteCount}</span>
            <span className={styles.statLabel}>Saved</span>
          </motion.div>
        </section>

        {/* Search & Filters */}
        <section className={styles.controls}>
          <div className={styles.searchBox}>
            <Search size={18} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search news articles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
            />
          </div>

          <div className={styles.filterBar}>
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  className={`${styles.filterChip} ${isActive ? styles.active : ''}`}
                  onClick={() => setActiveCategory(cat.id)}
                  style={{ '--chip-color': cat.color } as React.CSSProperties}
                >
                  <Icon size={14} />
                  <span>{cat.label}</span>
                  {isActive && <motion.div layoutId="activeIndicator" className={styles.activeIndicator} />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Last Updated */}
        {lastUpdated && (
          <div className={styles.metaInfo}>
            <Clock size={14} />
            <span>Last updated: {lastUpdated.toLocaleTimeString()}</span>
            <span className={styles.sourceBadge}>via CryptoCompare API</span>
          </div>
        )}

        {/* News Grid */}
        <section className={styles.newsGrid}>
          <AnimatePresence mode="popLayout">
            {filteredArticles.map((article, index) => (
              <motion.article
                key={article.id}
                className={styles.articleCard}
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                whileHover={{ y: -6, transition: { duration: 0.2 } }}
                onClick={() => setSelectedArticle(article)}
              >
                {/* Image */}
                {article.imageUrl && (
                  <div className={styles.cardImage}>
                    <img 
                      src={article.imageUrl} 
                      alt={article.title}
                      className={styles.image}
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                    <div className={styles.imageOverlay} />
                  </div>
                )}

                <div className={styles.cardContent}>
                  <div className={styles.cardHeader}>
                    <div className={styles.categoryBadge} style={{ 
                      background: `rgba(${getCategoryColor(article.category)}, 0.1)`,
                      borderColor: `rgba(${getCategoryColor(article.category)}, 0.3)`,
                      color: `rgb(${getCategoryColor(article.category)})`
                    }}>
                      {article.category.toUpperCase()}
                    </div>
                    {article.trending && (
                      <div className={styles.trendingBadge}>
                        <Zap size={12} />
                        <span>TRENDING</span>
                      </div>
                    )}
                  </div>

                  <h3 className={styles.articleTitle}>{article.title}</h3>
                  <p className={styles.articleSummary}>{article.summary}</p>

                  <div className={styles.cardFooter}>
                    <div className={styles.metaLeft}>
                      <span className={styles.source}>{article.source}</span>
                      <span className={styles.separator}>•</span>
                      <span className={styles.time}>{article.publishedAt}</span>
                      <span className={styles.separator}>•</span>
                      <span className={styles.readTime}>{article.readTime} min read</span>
                    </div>
                  </div>

                  <div className={styles.cardActions}>
                    <button 
                      className={styles.actionBtn}
                      onClick={(e) => { e.stopPropagation(); toggleFavorite(article.id); }}
                    >
                      <Heart 
                        size={16} 
                        className={favorites.has(article.id) ? styles.favoriteActive : ''} 
                        fill={favorites.has(article.id) ? '#ef4444' : 'none'}
                      />
                    </button>
                    <button 
                      className={styles.actionBtn}
                      onClick={(e) => { e.stopPropagation(); shareArticle(article); }}
                    >
                      <Share2 size={16} />
                    </button>
                    <button 
                      className={styles.readMoreBtn}
                      onClick={(e) => { e.stopPropagation(); setSelectedArticle(article); }}
                    >
                      Read <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </section>

        {filteredArticles.length === 0 && !isLoading && (
          <motion.div 
            className={styles.emptyState}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <Newspaper size={48} className={styles.emptyIcon} />
            <h3>No articles found</h3>
            <p>Try adjusting your search or category filters</p>
          </motion.div>
        )}
      </main>

      {/* Article Modal */}
      <AnimatePresence>
        {selectedArticle && (
          <motion.div 
            className={styles.modalOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedArticle(null)}
          >
            <motion.div 
              className={styles.modal}
              initial={{ opacity: 0, scale: 0.9, y: 50 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 50 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                className={styles.modalClose}
                onClick={() => setSelectedArticle(null)}
              >
                <X size={24} />
              </button>

              {selectedArticle.imageUrl && (
                <div className={styles.modalImage}>
                  <img src={selectedArticle.imageUrl} alt={selectedArticle.title} />
                </div>
              )}

              <div className={styles.modalContent}>
                <div className={styles.modalHeader}>
                  <div 
                    className={styles.modalCategory}
                    style={{ color: `rgb(${getCategoryColor(selectedArticle.category)})` }}
                  >
                    {selectedArticle.category.toUpperCase()}
                  </div>
                  {selectedArticle.trending && (
                    <div className={styles.modalTrending}>
                      <Zap size={14} />
                      <span>TRENDING</span>
                    </div>
                  )}
                </div>

                <h2 className={styles.modalTitle}>{selectedArticle.title}</h2>

                <div className={styles.modalMeta}>
                  <span className={styles.modalSource}>{selectedArticle.source}</span>
                  <span>•</span>
                  <span>{selectedArticle.publishedAt}</span>
                  <span>•</span>
                  <span>{selectedArticle.readTime} min read</span>
                </div>

                <p className={styles.modalSummary}>{selectedArticle.summary}</p>

                <div className={styles.modalActions}>
                  <button 
                    className={styles.modalBtnPrimary}
                    onClick={() => openExternalLink(selectedArticle.url)}
                  >
                    <span>Read Full Article</span>
                    <ExternalLink size={16} />
                  </button>
                  
                  <button 
                    className={styles.modalBtnSecondary}
                    onClick={() => toggleFavorite(selectedArticle.id)}
                  >
                    <Heart 
                      size={18} 
                      fill={favorites.has(selectedArticle.id) ? '#ef4444' : 'none'}
                      className={favorites.has(selectedArticle.id) ? styles.favoriteActive : ''}
                    />
                    <span>{favorites.has(selectedArticle.id) ? 'Saved' : 'Save'}</span>
                  </button>
                  
                  <button 
                    className={styles.modalBtnSecondary}
                    onClick={() => shareArticle(selectedArticle)}
                  >
                    <Share2 size={18} />
                    <span>Share</span>
                  </button>
                </div>

                <div className={styles.modalStats}>
                  <div className={styles.modalStat}>
                    <Eye size={16} />
                    <span>{selectedArticle.originalData.upvotes + selectedArticle.originalData.downvotes} views</span>
                  </div>
                  <div className={styles.modalStat}>
                    <Heart size={16} />
                    <span>{selectedArticle.originalData.upvotes} upvotes</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Helper functions
function formatRelativeTime(timestamp: number): string {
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

function calculateReadTime(body: string): number {
  const wordsPerMinute = 200;
  const words = body.split(/\s+/).length;
  return Math.max(1, Math.ceil(words / wordsPerMinute));
}

function isTrending(article: any): boolean {
  const trendingScore = (article.upvotes || 0) + ((article.downvotes || 0) * -0.5);
  return trendingScore > 10 || ((article.upvotes || 0) > 5 && (article.downvotes || 0) < 2);
}

function mapCategory(article: any): string {
  const text = `${article.tags || ''} ${article.categories || ''} ${article.title || ''}`.toLowerCase();
  
  if (text.includes('nft') || text.includes('collectible') || text.includes('metaverse')) return 'nft';
  if (text.includes('defi') || text.includes('decentralized finance') || text.includes('yield')) return 'defi';
  if (text.includes('ai') || text.includes('artificial intelligence') || text.includes('gpt')) return 'ai';
  if (text.includes('security') || text.includes('hack') || text.includes('audit')) return 'security';
  if (text.includes('regulation') || text.includes('sec') || text.includes('law')) return 'regulation';
  return 'blockchain';
}

// Helper function for category colors
function getCategoryColor(category: string): string {
  const colors: Record<string, string> = {
    blockchain: '139, 92, 246',
    defi: '0, 255, 135',
    nft: '255, 149, 0',
    ai: '244, 114, 182',
    security: '239, 68, 68',
    regulation: '148, 163, 184',
  };
  return colors[category] || '0, 240, 255';
}
