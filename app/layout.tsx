import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AnimatedBackground from "@/app/components/AnimatedBackground";
import HolographicCore from "@/app/components/HolographicCore";
import { Web3Provider } from "@/context/web3";
import { Toaster } from 'sonner';
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PromptChain - Plateforme IA + Blockchain",
  description: "Plateforme d'IA et Blockchain type ChainGPT",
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
    <html lang="fr">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased relative min-h-screen overflow-x-hidden`}
      >
        <Web3Provider>
          <AnimatedBackground />
          <div className="fixed inset-0 pointer-events-none z-0">
            <HolographicCore />
          </div>
          <div className="relative z-10">
            {children}
          </div>
          <Toaster position="top-right" theme="dark" richColors />
        </Web3Provider>
      </body>
    </html>
  );
}
