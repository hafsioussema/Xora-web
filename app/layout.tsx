import type { Metadata } from "next";
import "./globals.css";
import AnimatedBackground from "@/app/components/AnimatedBackground";
import { Web3Provider } from "@/context/web3";
import { Toaster } from 'sonner';
import AuthGuard from "@/components/AuthGuard";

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
      <body className="antialiased" style={{ position: 'relative', minHeight: '100vh', overflowX: 'hidden' }}>
        <Web3Provider>
          <AnimatedBackground />
          <AuthGuard>
            <div style={{ position: 'relative', zIndex: 10 }}>
              {children}
            </div>
          </AuthGuard>
          <Toaster position="top-right" theme="dark" richColors />
        </Web3Provider>
      </body>
    </html>
  );
}
