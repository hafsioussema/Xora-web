'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useWallet } from '@/hooks/useWallet';
import { ExternalLink, Check, X, Download, Info } from 'lucide-react';

export default function WalletsPage() {
  const { availableWallets } = useWallet();
  const [manualCheck, setManualCheck] = useState<string>('');

  // Create detection object from available wallets for compatibility
  const detection = useMemo(() => {
    const providers = availableWallets.map(w => ({
      type: w.type,
      name: w.name,
      icon: w.icon,
      chainType: w.chainType,
    }));
    
    return {
      providers,
      ethereumProviders: providers.filter(p => p.chainType === 'ethereum'),
      hederaProviders: providers.filter(p => p.chainType === 'hedera'),
      hasWallets: providers.length > 0,
    };
  }, [availableWallets]);

  const runManualDetection = () => {
    console.clear();
    console.log('🔍 MANUAL WALLET DETECTION');
    console.log('='.repeat(50));
    console.log('window.ethereum:', typeof window !== 'undefined' && window.ethereum ? '✅ Found' : '❌ Not found');
    console.log('window.hashpack:', typeof window !== 'undefined' && window.hashpack ? '✅ Found' : '❌ Not found');
    console.log('window.blade:', typeof window !== 'undefined' && window.blade ? '✅ Found' : '❌ Not found');
    console.log('='.repeat(50));
    
    let report = `Detection Results:\n`;
    report += `Total Providers: ${detection.providers.length}\n`;
    report += `Ethereum: ${detection.ethereumProviders.length}\n`;
    report += `Hedera: ${detection.hederaProviders.length}\n\n`;
    
    if (detection.providers.length > 0) {
      report += `Found:\n${detection.providers.map((p: any) => `  ✅ ${p.icon} ${p.name}`).join('\n')}`;
    } else {
      report += `❌ No wallets detected`;
    }
    
    setManualCheck(report);
    alert('Check the browser console (F12) for detailed scan results!');
  };

  const wallets = [
    {
      name: 'MetaMask',
      icon: '🦊',
      chain: 'Ethereum',
      chainColor: 'cyan',
      description: 'The most popular Ethereum wallet with browser extension and mobile app',
      installUrl: 'https://metamask.io/download/',
      features: ['Browser Extension', 'Mobile App', 'Hardware Wallet Support'],
      type: 'metamask' as const,
    },
    {
      name: 'HashPack',
      icon: '🟣',
      chain: 'Hedera',
      chainColor: 'emerald',
      description: 'Official Hedera wallet with full HBAR and token management',
      installUrl: 'https://www.hashpack.app/download',
      features: ['Browser Extension', 'Mobile App', 'NFT Support'],
      type: 'hashpack' as const,
    },
    {
      name: 'Blade Wallet',
      icon: '⚡',
      chain: 'Hedera',
      chainColor: 'emerald',
      description: 'Multi-chain wallet supporting Hedera and other networks',
      installUrl: 'https://bladewallet.io/',
      features: ['Browser Extension', 'Multi-Chain', 'Swap'],
      type: 'blade' as const,
    },
  ];

  const isInstalled = (type: string) => {
    return detection?.providers.some((p: any) => p.type === type);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="container mx-auto px-4 py-12 max-w-6xl">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
            Supported Wallets
          </h1>
          <p className="text-lg text-slate-300 max-w-2xl mx-auto">
            Connect with your favorite wallet - we support multiple blockchains and wallet providers
          </p>
        </div>

        {/* Detection Status */}
        {detection && (
          <div className="mb-8 p-6 bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl">
            <div className="flex items-center gap-3 mb-3">
              <Info className="w-5 h-5 text-cyan-400" />
              <h2 className="text-lg font-semibold text-white">Detection Status</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-white/5 rounded-lg">
                <div className="text-2xl font-bold text-cyan-400">{detection.providers.length}</div>
                <div className="text-sm text-slate-400">Wallets Detected</div>
              </div>
              <div className="p-4 bg-white/5 rounded-lg">
                <div className="text-2xl font-bold text-cyan-400">{detection.ethereumProviders.length}</div>
                <div className="text-sm text-slate-400">Ethereum Wallets</div>
              </div>
              <div className="p-4 bg-white/5 rounded-lg">
                <div className="text-2xl font-bold text-emerald-400">{detection.hederaProviders.length}</div>
                <div className="text-sm text-slate-400">Hedera Wallets</div>
              </div>
            </div>
            {detection.providers.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {detection.providers.map((p: any) => (
                  <span
                    key={p.type}
                    className="px-3 py-1 bg-emerald-500/20 text-emerald-300 text-sm rounded-full flex items-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    {p.icon} {p.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Wallet Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {wallets.map((wallet) => {
            const installed = isInstalled(wallet.type);
            return (
              <div
                key={wallet.name}
                className="p-6 bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl hover:border-white/20 transition-all"
              >
                {/* Wallet Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="text-4xl">{wallet.icon}</div>
                    <div>
                      <h3 className="text-xl font-bold text-white">{wallet.name}</h3>
                      <span
                        className={`text-sm ${
                          wallet.chainColor === 'cyan' ? 'text-cyan-400' : 'text-emerald-400'
                        }`}
                      >
                        {wallet.chain}
                      </span>
                    </div>
                  </div>
                  {installed ? (
                    <div className="flex items-center gap-1 px-3 py-1 bg-emerald-500/20 text-emerald-300 text-xs rounded-full">
                      <Check className="w-3 h-3" />
                      Installed
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 px-3 py-1 bg-slate-500/20 text-slate-400 text-xs rounded-full">
                      <X className="w-3 h-3" />
                      Not Installed
                    </div>
                  )}
                </div>

                {/* Description */}
                <p className="text-sm text-slate-300 mb-4">{wallet.description}</p>

                {/* Features */}
                <div className="mb-6">
                  <div className="text-xs text-slate-400 mb-2 uppercase tracking-wide">Features</div>
                  <div className="flex flex-wrap gap-2">
                    {wallet.features.map((feature) => (
                      <span
                        key={feature}
                        className="px-2 py-1 bg-white/5 text-slate-300 text-xs rounded-md"
                      >
                        {feature}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Install Button */}
                <a
                  href={wallet.installUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center justify-center gap-2 w-full py-3 rounded-xl font-semibold transition-all ${
                    installed
                      ? 'bg-white/5 text-slate-400 cursor-default'
                      : wallet.chainColor === 'cyan'
                      ? 'bg-cyan-500 hover:bg-cyan-600 text-white'
                      : 'bg-emerald-500 hover:bg-emerald-600 text-white'
                  }`}
                >
                  {installed ? (
                    <>
                      <Check className="w-4 h-4" />
                      Already Installed
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      Install {wallet.name}
                      <ExternalLink className="w-4 h-4" />
                    </>
                  )}
                </a>
              </div>
            );
          })}
        </div>

        {/* Debug Info */}
        <div className="p-6 bg-slate-900/80 backdrop-blur-lg border border-slate-700 rounded-2xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              <h2 className="text-lg font-semibold text-white">Debug Information</h2>
            </div>
            <button
              onClick={runManualDetection}
              className="px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-white text-sm font-semibold rounded-lg transition-colors flex items-center gap-2"
            >
              <Info className="w-4 h-4" />
              Deep Scan
            </button>
          </div>
          
          <div className="space-y-3 text-sm font-mono">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">window.ethereum:</span>
              <span className={typeof window !== 'undefined' && window.ethereum ? 'text-emerald-400' : 'text-red-400'}>
                {typeof window !== 'undefined' && window.ethereum ? '✅ Found' : '❌ Not found'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">window.hashpack:</span>
              <span className={typeof window !== 'undefined' && window.hashpack ? 'text-emerald-400' : 'text-red-400'}>
                {typeof window !== 'undefined' && window.hashpack ? '✅ Found' : '❌ Not found'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">window.hashconnect:</span>
              <span className={typeof window !== 'undefined' && (window as any).hashconnect ? 'text-emerald-400' : 'text-red-400'}>
                {typeof window !== 'undefined' && (window as any).hashconnect ? '✅ Found' : '❌ Not found'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">window.blade:</span>
              <span className={typeof window !== 'undefined' && window.blade ? 'text-emerald-400' : 'text-red-400'}>
                {typeof window !== 'undefined' && window.blade ? '✅ Found' : '❌ Not found'}
              </span>
            </div>
          </div>
          
          {manualCheck && (
            <div className="mt-4 p-4 bg-slate-800 rounded-lg">
              <pre className="text-xs text-emerald-300 whitespace-pre-wrap">{manualCheck}</pre>
            </div>
          )}
          
          {detection?.providers.length === 0 && (
            <div className="mt-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-sm text-red-300 font-semibold mb-3">
                🚨 No wallets detected! Follow these troubleshooting steps:
              </p>
              <ol className="ml-4 text-xs text-slate-300 space-y-3 list-decimal">
                <li>
                  <strong>Step 1: Install a wallet extension</strong>
                  <div className="mt-2 space-y-2">
                    <div className="flex items-center gap-2">
                      <span>• MetaMask (Ethereum):</span>
                      <a 
                        href="https://metamask.io/download.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-cyan-400 hover:underline"
                      >
                        Install →
                      </a>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>• HashPack (Hedera):</span>
                      <a 
                        href="https://www.hashpack.app/download"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-cyan-400 hover:underline"
                      >
                        Install →
                      </a>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>• Blade (Hedera):</span>
                      <a 
                        href="https://bladewallet.io/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-cyan-400 hover:underline"
                      >
                        Install →
                      </a>
                    </div>
                  </div>
                </li>
                <li>
                  <strong>Step 2: After installing, completely close this browser tab and reopen it</strong>
                  <p className="text-slate-400 mt-1">(Browser extensions need a full page reload to inject into the web page)</p>
                </li>
                <li>
                  <strong>Step 3: Unlock your wallet extension</strong>
                  <p className="text-slate-400 mt-1">Click the wallet icon in your browser toolbar and unlock with your password</p>
                </li>
                <li>
                  <strong>Step 4: Verify extension permissions</strong>
                  <ol className="ml-4 mt-2 space-y-1 list-[lower-a]">
                    <li>• Go to chrome://extensions/</li>
                    <li>• Find your wallet extension</li>
                    <li>• Click "Details"</li>
                    <li>• Scroll to "Site access"</li>
                    <li>• Set to "On all sites" or "On localhost"</li>
                  </ol>
                </li>
                <li>
                  <strong>Step 5: Check browser mode</strong>
                  <p className="text-slate-400 mt-1">Extensions are disabled in Private/Incognito mode. Use normal browsing mode.</p>
                </li>
                <li>
                  <strong>Step 6: Run Deep Scan to diagnose</strong>
                  <p className="text-slate-400 mt-1">Click the "Deep Scan" button above and check the browser console (F12 → Console tab) for detailed diagnostics</p>
                </li>
              </ol>
            </div>
          )}

          {detection?.providers.length === 0 && (
            <div className="mt-4 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
              <p className="text-sm text-yellow-300 font-semibold mb-2">
                🔧 Advanced Troubleshooting:
              </p>
              <div className="text-xs text-slate-300 space-y-2">
                <p>
                  <strong>If wallets still don't appear:</strong>
                </p>
                <ul className="ml-4 space-y-1 list-disc">
                  <li>Try refreshing the page (F5) after each step</li>
                  <li>Restart your browser completely</li>
                  <li>Check that your wallet is the latest version</li>
                  <li>Some wallets (like HashPack) may require you to click "Connect" before injecting</li>
                  <li>If using localhost, the extension might require explicit permission for http://localhost</li>
                  <li>Try accessing from a different domain (staging/production) to test if it's locale-specific</li>
                </ul>
              </div>
            </div>
          )}

          {detection?.providers.length > 0 && (
            <div className="mt-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-sm text-red-300 font-semibold mb-2">
                ⚠️ Missing a wallet? Follow these steps:
              </p>
              <ol className="ml-4 text-xs text-slate-300 space-y-2 list-decimal">
                <li>
                  <strong>Install the wallet extension:</strong>
                  <br />
                  <a 
                    href="https://chrome.google.com/webstore/detail/hashpack/gjagmgiddbbciopjhllkdnddhcglnemk"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-400 hover:underline"
                  >
                    Chrome Web Store Link →
                  </a>
                </li>
                <li><strong>After installing, CLOSE this tab and REOPEN it</strong> (extensions need page reload)</li>
                <li>Open the extension from browser toolbar and <strong>unlock it with your password</strong></li>
                <li>Click the "Deep Scan" button above and check browser console (F12)</li>
                <li>If still not detected, check extension permissions:
                  <ul className="ml-4 mt-1 space-y-1">
                    <li>• Right-click extension → "Manage Extension"</li>
                    <li>• Enable "Allow access to file URLs" if on file://</li>
                    <li>• Check "Site access" is set to "On all sites"</li>
                  </ul>
                </li>
                <li>Some wallets use event-based injection. The wallet might appear after you click "Connect"</li>
              </ol>
            </div>
          )}
          
          <div className="mt-4 p-4 bg-cyan-500/10 border border-cyan-500/30 rounded-lg">
            <p className="text-sm text-cyan-300">
              💡 <strong>Pro Tip:</strong> Click "Deep Scan" button above to run a comprehensive scan of ALL window properties and find where HashPack is hiding!
            </p>
          </div>
        </div>

        {/* Back Button */}
        <div className="mt-8 text-center">
          <Link
            href="/auth/login"
            className="inline-flex items-center gap-2 px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-xl text-white transition-all"
          >
            ← Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
