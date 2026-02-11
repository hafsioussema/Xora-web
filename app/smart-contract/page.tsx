'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/context/auth';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import styles from '@/app/dashboard/dashboard.module.css';

import ParticleNetwork from '@/components/contract/ParticleNetwork';
import NavBar from '@/components/contract/NavBar';
import HeroSection from '@/components/contract/HeroSection';
import FeaturesGrid from '@/components/contract/FeaturesGrid';
import PipelineSection from '@/components/contract/PipelineSection';
import HowItWorks from '@/components/contract/HowItWorks';
import SecuritySection from '@/components/contract/SecuritySection';
import CTASection from '@/components/contract/CTASection';
import Footer from '@/components/contract/Footer';
import ScrollProgress from '@/components/contract/ScrollProgress';

export default function Home() {
  return (
    <>
      <ScrollProgress />
      <ParticleNetwork />
      <NavBar />

      <main style={{ position: 'relative', zIndex: 1 }}>
        <HeroSection />

        <div className="section-divider" />

        <FeaturesGrid />

        <div className="section-divider" />

        <PipelineSection />

        <div className="section-divider" />

        <HowItWorks />

        <div className="section-divider" />

        <SecuritySection />

        <div className="section-divider" />

        <CTASection />
      </main>

      <Footer />
    </>
  );
}
