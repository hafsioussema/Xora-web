import type { Metadata } from "next";
import "./globals.css";
import AnimatedBackground from "@/app/components/AnimatedBackground";
import { Web3Provider } from "@/context/web3";
import { Toaster } from 'sonner';
import AuthGuard from "@/components/AuthGuard";
import ErrorBoundary from "@/components/ErrorBoundary";

export const metadata: Metadata = {
  title: "PromptChain — AI-Powered Smart Contract Generation",
  description:
    "Generate, test, audit, and deploy secure smart contracts using 13 specialized AI agents. From plain language to production-ready code in minutes.",
  keywords: ['smart contracts', 'AI', 'blockchain', 'Solidity', 'Web3', 'DeFi', 'multi-agent'],
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
        />
      </head>

      <body className="antialiased" style={{ position: 'relative', minHeight: '100vh', overflowX: 'hidden' }}>
        <ErrorBoundary>
          <Web3Provider>
            <AnimatedBackground />
            <AuthGuard>
              <div style={{ position: 'relative', zIndex: 10 }}>
                {children}
              </div>

            </AuthGuard>
            <Toaster position="top-right" theme="dark" richColors />
          </Web3Provider>
        </ErrorBoundary>

      </body>
    </html>
  );
}
