'use client';

import { useEffect, useState } from 'react';
import { tradingApi } from '@/services/tradingApi';

export default function TestTradingApiPage() {
    const [results, setResults] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function testAPI() {
            setLoading(true);
            const tests: any = {};

            try {
                console.log('[Test] Testing healthCheck...');
                tests.healthCheck = await tradingApi.healthCheck();
                console.log('[Test] Health:', tests.healthCheck);
            } catch (error) {
                console.error('[Test] Health check failed:', error);
                tests.healthCheckError = error instanceof Error ? error.message : String(error);
            }

            try {
                console.log('[Test] Testing getCandles...');
                const candles = await tradingApi.getCandles('HBAR/USDT', '1h', 5);
                console.log('[Test] Candles:', candles);
                tests.candles = {
                    count: Array.isArray(candles) ? candles.length : 'not an array',
                    type: typeof candles,
                    isArray: Array.isArray(candles),
                    first: Array.isArray(candles) && candles[0] ? candles[0] : null,
                };
            } catch (error) {
                console.error('[Test] Candles fetch failed:', error);
                tests.candlesError = error instanceof Error ? error.message : String(error);
            }

            try {
                console.log('[Test] Testing getLatestPrediction...');
                const prediction = await tradingApi.getLatestPrediction('HBAR/USDT', '1h');
                console.log('[Test] Prediction:', prediction);
                tests.prediction = {
                    signal: prediction?.prediction,
                    confidence: prediction?.confidence,
                    raw: prediction,
                };
            } catch (error) {
                console.error('[Test] Prediction fetch failed:', error);
                tests.predictionError = error instanceof Error ? error.message : String(error);
            }

            setResults(tests);
            setLoading(false);
        }

        testAPI();
    }, []);

    return (
        <div style={{ padding: '40px', fontFamily: 'monospace' }}>
            <h1>Trading API Test Page</h1>
            <p>Testing connection to <code>http://localhost:8001</code></p>

            {loading && <p>⏳ Running tests...</p>}

            {results && (
                <div>
                    <h2>Results:</h2>
                    <pre style={{
                        background: '#f5f5f5',
                        padding: '20px',
                        borderRadius: '8px',
                        overflow: 'auto'
                    }}>
                        {JSON.stringify(results, null, 2)}
                    </pre>
                </div>
            )}

            <div style={{ marginTop: '20px' }}>
                <p><strong>Open browser console (F12) for detailed logs</strong></p>
            </div>
        </div>
    );
}
