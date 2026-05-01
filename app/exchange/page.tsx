'use client';

import React from 'react';
import ExchangePanel from '@/components/exchange/ExchangePanel';
import TopBar from '@/app/components/TopBar';

export default function ExchangePage() {
  return (
    <>
      <TopBar />
      <div style={{
        minHeight: 'calc(100vh - 64px)',
        background: 'linear-gradient(135deg, #0a0a1a 0%, #1a1a2e 50%, #0f1629 100%)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '40px 16px',
      }}>
        <ExchangePanel />
      </div>
    </>
  );
}
