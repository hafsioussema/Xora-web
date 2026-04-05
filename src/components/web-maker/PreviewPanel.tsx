'use client';

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useWebMakerStore } from '@/src/store/webMakerStore';
import {
  SandpackProvider,
  SandpackLayout,
  SandpackPreview,
  SandpackCodeEditor
} from '@codesandbox/sandpack-react';
import { Monitor, Code2 } from 'lucide-react';
import { ProjectIDE } from './ProjectIDE';
import styles from '@/app/web-maker/web-maker.module.css';

const DEFAULT_CODE = `import React from "react";
import { Sparkles } from "lucide-react";

export default function App() {
  return (
    <div className="min-h-screen bg-gray-950 text-white font-sans flex flex-col items-center justify-center p-8">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-cyan-900/20 via-gray-950 to-gray-950" />
      <div className="relative z-10 w-full max-w-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-12 rounded-3xl shadow-2xl text-center">
        <div className="mx-auto w-16 h-16 mb-8 bg-gradient-to-br from-cyan-400 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg shadow-cyan-500/20">
          <Sparkles className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight mb-4 bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">
          PromptChain Studio
        </h1>
        <p className="text-gray-400 text-lg leading-relaxed">
          Décrivez l'interface que vous souhaitez construire dans le panneau de gauche.
        </p>
        <div className="mt-8 flex items-center justify-center gap-2 text-sm text-gray-500">
          <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          Prêt à créer
        </div>
      </div>
    </div>
  );
}`;

const TAILWIND_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
      * { margin: 0; padding: 0; }
      html, body { width: 100%; height: 100%; }
      #root { width: 100%; height: 100%; }
    </style>
  </head>
  <body><div id="root"></div></body>
</html>`;

function DeviceFrameWrapper({ children }: { children: React.ReactNode }) {
  const { deviceFrame } = useWebMakerStore();

  const wrapClass = `${styles.deviceFrameWrap} ${
    deviceFrame === 'desktop' ? styles.deviceFrameDesktop :
    deviceFrame === 'tablet' ? styles.deviceFrameTablet :
    styles.deviceFrameMobile
  }`;

  const frameClass = `${styles.deviceFrame} ${
    deviceFrame === 'desktop' ? styles.frameDesktop :
    deviceFrame === 'tablet' ? styles.frameTablet :
    styles.frameMobile
  }`;

  return (
    <div className={wrapClass}>
      <div className={frameClass}>
        {deviceFrame === 'mobile' && <div className={styles.deviceNotch} />}
        {children}
      </div>
    </div>
  );
}

export function PreviewPanel() {
  const { generatedCode, viewMode, isGenerating, ensureProjectIdeFiles } = useWebMakerStore();

  // Sandpack gets ONLY the final generated code, never the partial stream buffer
  const sandpackCode = generatedCode || DEFAULT_CODE;

  useEffect(() => {
    if (viewMode === 'code' && !isGenerating) {
      ensureProjectIdeFiles();
    }
  }, [viewMode, isGenerating, generatedCode, ensureProjectIdeFiles]);

  if (viewMode === 'preview') {
    if (isGenerating) {
      return <ProjectIDE />;
    }
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
        style={{ position: 'absolute', inset: 0 }}
      >
        {(
          <DeviceFrameWrapper>
            <SandpackProvider
              template="react"
              theme="dark"
              files={{
                '/App.js': sandpackCode,
                '/public/index.html': TAILWIND_HTML,
              }}
              customSetup={{ dependencies: { 'lucide-react': 'latest', 'framer-motion': 'latest' } }}
              options={{
                externalResources: ['https://cdn.tailwindcss.com'],
                autorun: true,
                recompileMode: 'immediate' as const,
              }}
            >
              <div style={{ position: 'absolute', inset: 0, zIndex: 10 }}>
                <SandpackLayout style={{ height: '100%', width: '100%', border: 'none', borderRadius: 0 }}>
                  <SandpackPreview
                    showRefreshButton
                    showOpenInCodeSandbox={false}
                    style={{ height: '100%', width: '100%' }}
                  />
                </SandpackLayout>
              </div>
            </SandpackProvider>
          </DeviceFrameWrapper>
        )}
      </motion.div>
    );
  }

  if (viewMode === 'code') {
    if (isGenerating) {
      return <ProjectIDE />;
    }
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
        className={styles.codeViewFull}
      >
        <ProjectIDE allowEditApp hideProgress />
      </motion.div>
    );
  }

  // Split mode
  if (isGenerating) {
    return <ProjectIDE />;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className={styles.splitView}
    >
      <SandpackProvider
        template="react"
        theme="dark"
        files={{
          '/App.js': sandpackCode,
          '/public/index.html': TAILWIND_HTML,
        }}
        customSetup={{ dependencies: { 'lucide-react': 'latest', 'framer-motion': 'latest' } }}
        options={{
          externalResources: ['https://cdn.tailwindcss.com'],
          autorun: true,
          recompileMode: 'immediate' as const,
        }}
      >
        {/* Code Side */}
        <div className={`${styles.splitPane} ${styles.splitPaneCode}`}>
          <div className={styles.splitPaneHeader}>
            <span className={styles.codeViewIcon}><Code2 size={14} /></span>
            <span className={styles.codeViewLabel}>Code</span>
          </div>
          <div className={styles.splitPaneBody}>
            <SandpackCodeEditor
              showTabs={false}
              showLineNumbers
              style={{ height: '100%', width: '100%' }}
            />
          </div>
        </div>

        {/* Preview Side */}
        <div className={`${styles.splitPane} ${styles.splitPanePreview}`}>
          <div className={styles.splitPaneHeader}>
            <span className={styles.codeViewIcon}><Monitor size={14} /></span>
            <span className={styles.codeViewLabel}>Preview</span>
          </div>
          <div className={styles.splitPaneBody}>
            <DeviceFrameWrapper>
              <SandpackPreview
                showRefreshButton
                showOpenInCodeSandbox={false}
                style={{ height: '100%', width: '100%' }}
              />
            </DeviceFrameWrapper>
          </div>
        </div>
      </SandpackProvider>
    </motion.div>
  );
}
