'use client';

import styles from './trading.module.css';

interface ReliabilityRow {
    confidence_range: string;
    trades: number;
    win_rate: number;
    avg_pnl_pct: number;
    avg_confidence: number;
    calibration_gap: number;
}

interface BacktestConfidenceTableProps {
    rows?: ReliabilityRow[];
}

export default function BacktestConfidenceTable({ rows = [] }: BacktestConfidenceTableProps) {
    if (!rows || rows.length === 0) return null;

    return (
        <div style={{ marginTop: 24 }}>
            <div style={{
                fontSize: '0.75rem',
                color: '#9ca3af',
                marginBottom: 12,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                fontWeight: 700,
            }}>
                AI Confidence Reliability
            </div>

            <div style={{ border: '1px solid rgba(255,255,255,0.05)', borderRadius: 8, overflow: 'hidden' }}>
                <table className={styles.backtestTable}>
                    <thead>
                        <tr>
                            <th>Confidence Bin</th>
                            <th>Trades</th>
                            <th>Win Rate</th>
                            <th>Avg P&L</th>
                            <th>Avg Confidence</th>
                            <th>Calibration Gap</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, idx) => (
                            <tr key={`${row.confidence_range}-${idx}`}>
                                <td>{row.confidence_range}</td>
                                <td>{row.trades}</td>
                                <td>{(row.win_rate * 100).toFixed(1)}%</td>
                                <td style={{ color: row.avg_pnl_pct >= 0 ? 'var(--semantic-success)' : 'var(--semantic-error)' }}>
                                    {row.avg_pnl_pct >= 0 ? '+' : ''}{row.avg_pnl_pct.toFixed(2)}%
                                </td>
                                <td>{(row.avg_confidence * 100).toFixed(1)}%</td>
                                <td style={{ color: row.calibration_gap >= 0 ? 'var(--semantic-success)' : 'var(--semantic-error)' }}>
                                    {row.calibration_gap >= 0 ? '+' : ''}{(row.calibration_gap * 100).toFixed(1)}%
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
