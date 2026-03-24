'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpRight, Calendar, Users, Hexagon, Trophy, Loader2 } from 'lucide-react';
import TopBar from '@/app/components/TopBar';
import { chainGPTEventsService, type ChainGPTEvent, type EventStatus } from '@/services/chaingpt-events';
import styles from './events.module.css';

/* ═══════ Filter Tabs ═══════ */
const filterTabs: { label: string; value: EventStatus | 'all' }[] = [
    { label: 'All Events', value: 'all' },
    { label: 'Active', value: 'active' },
    { label: 'Upcoming', value: 'upcoming' },
    { label: 'Completed', value: 'completed' },
];

const statusLabels: Record<EventStatus, string> = {
    active: 'ACTIVE',
    completed: 'COMPLETED',
    upcoming: 'UPCOMING',
};

const statusStyles: Record<EventStatus, string> = {
    active: styles.statusActive,
    completed: styles.statusCompleted,
    upcoming: styles.statusUpcoming,
};

export default function EventsPage() {
    const [activeFilter, setActiveFilter] = useState<EventStatus | 'all'>('all');
    const [events, setEvents] = useState<ChainGPTEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;

        async function loadEvents() {
            setLoading(true);
            setError(null);
            try {
                const data = await chainGPTEventsService.fetchEvents();
                if (!cancelled) {
                    setEvents(data);
                }
            } catch (err: any) {
                if (!cancelled) {
                    setError(err?.message || 'Failed to load events');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadEvents();
        return () => { cancelled = true; };
    }, []);

    const filteredEvents = activeFilter === 'all'
        ? events
        : events.filter(e => e.status === activeFilter);

    const counts = {
        all: events.length,
        active: events.filter(e => e.status === 'active').length,
        upcoming: events.filter(e => e.status === 'upcoming').length,
        completed: events.filter(e => e.status === 'completed').length,
    };

    return (
        <div className={styles.events}>
            {/* ─── Ambient Background ─── */}
            <div className={styles.bgOrb1} />
            <div className={styles.bgOrb2} />
            <div className={styles.bgGrid} />

            {/* ─── Shared Top Bar ─── */}
            <TopBar />

            {/* ─── Main Content ─── */}
            <main className={styles.main}>
                {/* Page Header */}
                <motion.div
                    className={styles.pageHeader}
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7 }}
                >
                    <h1 className={styles.pageTitle}>
                        All <span className={styles.pageTitleAccent}>Events</span>
                    </h1>
                    <p className={styles.pageSubtitle}>
                        Discover and participate in active campaigns, where you can
                        generate and mint exclusive NFTs. Join now for a chance to win
                        exciting rewards!
                    </p>
                </motion.div>

                {/* ─── Filter Tabs ─── */}
                <motion.div
                    className={styles.filterBar}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.2 }}
                >
                    {filterTabs.map((tab) => (
                        <button
                            key={tab.value}
                            className={`${styles.filterBtn} ${activeFilter === tab.value ? styles.filterActive : ''}`}
                            onClick={() => setActiveFilter(tab.value)}
                        >
                            {tab.label}
                            <span className={styles.filterCount}>{counts[tab.value]}</span>
                        </button>
                    ))}
                </motion.div>

                {/* ─── Loading State ─── */}
                {loading && (
                    <div className={styles.loadingState}>
                        <Loader2 className={styles.loadingSpinner} size={32} />
                        <p>Loading events...</p>
                    </div>
                )}

                {/* ─── Error State ─── */}
                {error && !loading && (
                    <div className={styles.emptyState}>
                        <div className={styles.emptyIcon}>⚠️</div>
                        <p>Error loading events: {error}</p>
                    </div>
                )}

                {/* ─── Event Cards ─── */}
                {!loading && !error && (
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeFilter}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            transition={{ duration: 0.35 }}
                        >
                            {filteredEvents.length === 0 ? (
                                <div className={styles.emptyState}>
                                    <div className={styles.emptyIcon}>📭</div>
                                    <p>No {activeFilter} events at the moment.</p>
                                </div>
                            ) : (
                                filteredEvents.map((event, index) => (
                                    <motion.div
                                        key={event.id}
                                        className={styles.eventCard}
                                        initial={{ opacity: 0, y: 40 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.5, delay: index * 0.1 }}
                                    >
                                        {/* Left — Image Side */}
                                        <div
                                            className={styles.eventImageSide}
                                            style={{ '--ph-from': event.colors.from, '--ph-to': event.colors.to } as React.CSSProperties}
                                        >
                                            {event.coverImage ? (
                                                <img
                                                    src={event.coverImage}
                                                    alt={event.title}
                                                    className={styles.eventImage}
                                                />
                                            ) : (
                                                <div className={styles.eventImagePlaceholder}>
                                                    <div className={styles.placeholderShapes}>
                                                        <span />
                                                        <span />
                                                        <span />
                                                    </div>
                                                    <span className={styles.placeholderEmoji}>{event.emoji}</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Right — Content Side */}
                                        <div className={styles.eventContent}>
                                            <div className={styles.eventDateRow}>
                                                <Calendar size={14} />
                                                <span>{event.dateRange}</span>
                                                <span className={`${styles.statusBadge} ${statusStyles[event.status]}`}>
                                                    {statusLabels[event.status]}
                                                </span>
                                            </div>

                                            <h2 className={styles.eventTitle}>{event.title}</h2>

                                            <p className={styles.eventDescription}>
                                                {event.description.length > 200
                                                    ? event.description.slice(0, 200) + '...'
                                                    : event.description}
                                            </p>

                                            <div className={styles.eventStatsRow}>
                                                <div className={styles.eventStat}>
                                                    <span className={styles.eventStatLabel}>
                                                        <Users size={11} /> Participants
                                                    </span>
                                                    <span className={styles.eventStatValue}>{event.stats.participants}</span>
                                                </div>
                                                <div className={styles.eventStat}>
                                                    <span className={styles.eventStatLabel}>
                                                        <Hexagon size={11} /> Minted NFTs
                                                    </span>
                                                    <span className={styles.eventStatValue}>{event.stats.mintedNfts}</span>
                                                </div>
                                                <div className={styles.eventStat}>
                                                    <span className={styles.eventStatLabel}>
                                                        <Trophy size={11} /> Reward Pool
                                                    </span>
                                                    <span className={styles.eventStatValue}>{event.stats.reward}</span>
                                                </div>
                                            </div>

                                            <div className={styles.eventFooter}>
                                                <div className={styles.partnersRow}>
                                                    {event.partners.map((partner, i) => (
                                                        <div key={`${partner.name}-${i}`} className={styles.partnerChip}>
                                                            {partner.logo ? (
                                                                <img
                                                                    src={partner.logo}
                                                                    alt={partner.name}
                                                                    className={styles.partnerLogoImg}
                                                                />
                                                            ) : (
                                                                <span className={styles.partnerLogo}>⚡</span>
                                                            )}
                                                            {partner.name}
                                                        </div>
                                                    ))}
                                                </div>

                                                <a
                                                    href={event.link}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className={styles.viewEventBtn}
                                                >
                                                    VIEW EVENT <ArrowUpRight size={14} />
                                                </a>
                                            </div>
                                        </div>
                                    </motion.div>
                                ))
                            )}
                        </motion.div>
                    </AnimatePresence>
                )}
            </main>
        </div>
    );
}
