'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

interface OrderLine {
    price: number;
    amount: number;
    total: number;
}

export default function OrderBookWidget({ symbol, currentPrice }: { symbol: string, currentPrice: number }) {
    const [asks, setAsks] = useState<OrderLine[]>([]);
    const [bids, setBids] = useState<OrderLine[]>([]);
    
    // Simulate real-time orderbook
    useEffect(() => {
        let maxTotalAsks = 0;
        let maxTotalBids = 0;
        
        const generateLevel = (basePrice: number, isAsk: boolean, index: number, prevTotal: number) => {
            const spread = currentPrice * 0.0005; 
            const offset = (index + 1) * spread * (isAsk ? 1 : -1);
            const price = basePrice + offset;
            const amount = Math.random() * 15000 + 1000;
            const total = prevTotal + amount;
            return { price, amount, total };
        };

        const interval = setInterval(() => {
            const newAsks: OrderLine[] = [];
            const newBids: OrderLine[] = [];
            
            let tempTotalAsk = 0;
            let tempTotalBid = 0;
            
            for (let i = 0; i < 12; i++) {
                const ask = generateLevel(currentPrice, true, i, tempTotalAsk);
                newAsks.unshift(ask);
                tempTotalAsk = ask.total;
                maxTotalAsks = Math.max(maxTotalAsks, ask.total);
                
                const bid = generateLevel(currentPrice, false, i, tempTotalBid);
                newBids.push(bid);
                tempTotalBid = bid.total;
                maxTotalBids = Math.max(maxTotalBids, bid.total);
            }
            
            setAsks(newAsks);
            setBids(newBids);
        }, 800);

        return () => clearInterval(interval);
    }, [currentPrice]);

    const maxTotal = Math.max(...asks.map(a => a.total), ...bids.map(b => b.total), 1);

    const renderRow = (order: OrderLine, type: 'ask' | 'bid', idx: number) => {
        const pct = (order.total / maxTotal) * 100;
        const color = type === 'ask' ? '#ff006e' : '#00ff87';
        const bg = type === 'ask' ? 'rgba(255, 0, 110, 0.15)' : 'rgba(0, 255, 135, 0.15)';
        
        return (
            <div key={`${type}-${idx}`} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', fontSize: '11px', fontFamily: 'monospace', padding: '2px 8px', position: 'relative', zIndex: 1 }}>
                <div style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: `${pct}%`, background: bg, zIndex: -1, borderRadius: '2px' }} />
                <span style={{ color }}>${order.price.toFixed(4)}</span>
                <span style={{ color: '#d1d5db', textAlign: 'right' }}>{(order.amount / 1000).toFixed(1)}k</span>
                <span style={{ color: '#9ca3af', textAlign: 'right' }}>{(order.total / 1000).toFixed(1)}k</span>
            </div>
        );
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'rgba(5, 5, 16, 0.6)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '12px', padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', alignItems: 'center' }}>
                <h3 style={{ fontSize: '13px', fontWeight: 600, color: '#fff', margin: 0 }}>Order Book</h3>
                <span style={{ fontSize: '11px', color: '#6b7280' }}>{symbol}</span>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', fontSize: '10px', color: '#6b7280', textTransform: 'uppercase', marginBottom: '8px', padding: '0 8px' }}>
                <span>Price</span>
                <span style={{ textAlign: 'right' }}>Amount</span>
                <span style={{ textAlign: 'right' }}>Total</span>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: '2px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                    {asks.map((a, i) => renderRow(a, 'ask', i))}
                </div>
                
                <div style={{ padding: '8px', textAlign: 'center', fontWeight: 'bold', fontSize: '16px', color: '#fff', background: 'rgba(255,255,255,0.02)', margin: '4px 0', borderRadius: '4px' }}>
                    ${currentPrice.toFixed(4)}
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                    {bids.map((b, i) => renderRow(b, 'bid', i))}
                </div>
            </div>
        </div>
    );
}
