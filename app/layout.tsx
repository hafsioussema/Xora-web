import type { Metadata } from "next";
import "./globals.css";
import "animate.css";
import AnimatedBackground from "@/app/components/AnimatedBackground";
import { Web3Provider } from "@/context/web3";
import { HederaWeb3Provider } from "@/context/hedera-web3";
import { Toaster } from 'sonner';
import AuthGuard from "@/components/AuthGuard";
import ServerDownGate from '@/components/system/ServerDownGate';

export const metadata: Metadata = {
  title: "Xora — AI-Powered Workflow Automation",
  description:
    "Build autonomous bots and workflows with AI. Generate n8n workflows from text, images, or sketches in minutes.",
  keywords: ['AI', 'workflows', 'automation', 'n8n', 'bots', 'telegram', 'whatsapp'],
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
        <link rel="icon" href="/favicon.ico" type="image/x-icon" />
        <link rel="apple-touch-icon" href="/logoWithBackAndName.png" />
      </head>

      <body className="antialiased" style={{ position: 'relative', minHeight: '100vh', overflowX: 'hidden' }}>
        <Web3Provider>
          <HederaWeb3Provider>
            <AnimatedBackground />
            <AuthGuard>
              <div style={{ position: 'relative', zIndex: 10 }}>
                {children}
              </div>
            </AuthGuard>
            <ServerDownGate />
            <Toaster 
              position="top-center"
              theme="dark"
              richColors
              toastOptions={{
                style: {
                  background: 'linear-gradient(135deg, #0d0f1a 0%, #1a1d2e 100%)',
                  border: '1px solid rgba(139, 92, 246, 0.3)',
                  borderRadius: '16px',
                  boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5), 0 0 30px rgba(139, 92, 246, 0.1)',
                  padding: '1.5rem 2rem',
                  minWidth: '320px',
                  maxWidth: '420px',
                  textAlign: 'center',
                },
              }}
            />
          </HederaWeb3Provider>
        </Web3Provider>
      </body>
    </html>
  );
}
