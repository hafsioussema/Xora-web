'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Sparkles, Layers, LayoutGrid, Box, Hexagon,
  Monitor, Server, Database, Check, Loader2, Wand2,
} from 'lucide-react';
import { useWebMakerStore } from '@/src/store/webMakerStore';
import { useWebMakerSocket } from '@/src/hooks/useWebMakerSocket';
import { WEBMAKER_CODEGEN_MODELS } from '@/src/lib/webMakerModels';
import styles from '@/app/web-maker/web-maker.module.css';

type Architecture = 'flat' | 'feature' | 'mvc' | 'mvvm' | 'clean';
type StackTier = 'frontend' | 'fullstack-api' | 'fullstack-db';
type DbType = 'mongodb' | 'postgresql';

const stackTiers = [
  { id: 'frontend' as StackTier, name: 'Frontend', desc: 'Next.js + React + Tailwind', icon: <Monitor size={20} />, badge: null },
  { id: 'fullstack-api' as StackTier, name: 'Frontend + API', desc: '+ Serveur Express REST', icon: <Server size={20} />, badge: 'API' },
  { id: 'fullstack-db' as StackTier, name: 'Full-Stack', desc: '+ Base de données + Docker', icon: <Database size={20} />, badge: 'DB' },
];

const architectures = [
  { id: 'flat' as Architecture, name: 'Flat', desc: 'Simple et direct', icon: <LayoutGrid size={18} /> },
  { id: 'feature' as Architecture, name: 'Feature-Based', desc: 'Par fonctionnalité', icon: <Layers size={18} /> },
  { id: 'mvc' as Architecture, name: 'MVC', desc: 'Model-View-Controller', icon: <Box size={18} /> },
  { id: 'mvvm' as Architecture, name: 'MVVM', desc: 'Model-View-ViewModel', icon: <Hexagon size={18} /> },
  { id: 'clean' as Architecture, name: 'Clean', desc: 'Séparation stricte', icon: <Sparkles size={18} /> },
];

export function ConfigModal() {
  const {
    configModalOpen,
    analysisConfig,
    isAnalyzing,
    setConfigModalOpen,
    setAnalysisConfig,
    setConfirmedConfig,
    codegenModelId,
    setCodegenModelId,
  } = useWebMakerStore();
  const { sendConfirmedConfig } = useWebMakerSocket();

  const [stack, setStack] = useState<StackTier>('frontend');
  const [db, setDb] = useState<DbType>('mongodb');
  const [arch, setArch] = useState<Architecture>('feature');
  const [features, setFeatures] = useState<{ label: string; enabled: boolean }[]>([]);
  const [extra, setExtra] = useState('');

  useEffect(() => {
    if (analysisConfig) {
      setStack((analysisConfig.recommendedStack as StackTier) || 'frontend');
      setDb((analysisConfig.recommendedDb as DbType) || 'mongodb');
      setArch((analysisConfig.recommendedArch as Architecture) || 'feature');
      setFeatures(analysisConfig.features || []);
      setExtra('');
    }
  }, [analysisConfig]);

  const toggleFeature = (index: number) => {
    setFeatures(prev => prev.map((f, i) => i === index ? { ...f, enabled: !f.enabled } : f));
  };

  const handleGenerate = () => {
    if (!analysisConfig) return;

    setConfirmedConfig(stack, arch, db, analysisConfig.appName || 'my-promptchain-app');
    setConfigModalOpen(false);

    sendConfirmedConfig({
      enrichedPrompt: analysisConfig.enrichedPrompt,
      features,
      extraInstructions: extra.trim() || undefined,
      codegenModelId,
    });

    setAnalysisConfig(null);
  };

  const handleCancel = () => {
    setConfigModalOpen(false);
    setAnalysisConfig(null);
  };

  return (
    <>
      {/* Analyzing overlay */}
      <AnimatePresence>
        {isAnalyzing && (
          <motion.div
            className={styles.analyzingOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Loader2 size={32} className="animate-spin" style={{ color: 'var(--neon-cyan)' }} />
            <p className={styles.analyzingText}>Analyse en cours...</p>
            <p className={styles.analyzingSub}>L&apos;IA comprend votre demande</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Config Modal */}
      <AnimatePresence>
        {configModalOpen && analysisConfig && (
          <motion.div
            className={styles.modalOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleCancel}
          >
            <motion.div
              className={styles.modalContent}
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className={styles.modalHeader}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <span className={styles.configAppName}>{analysisConfig.appName}</span>
                    <span className={styles.configTypeBadge}>{analysisConfig.detectedType}</span>
                  </div>
                  <p className={styles.modalSub}>
                    Configuration d&eacute;tect&eacute;e par l&apos;IA. Ces choix d&eacute;finissent l&apos;arborescence dans l&apos;&eacute;diteur et le ZIP &agrave; l&apos;export (une seule fois).
                  </p>
                </div>
                <button className={styles.modalCloseBtn} onClick={handleCancel}>
                  <X size={16} />
                </button>
              </div>

              {/* Body */}
              <div className={styles.modalBody}>
                {/* Stack */}
                <div className={styles.sectionLabel}>1. Stack et structure du projet</div>
                <p className={styles.exportHint} style={{ marginTop: 0, marginBottom: 14 }}>
                  L&apos;IA g&eacute;n&egrave;re l&apos;interface React dans l&apos;&eacute;diteur. Avec API ou base de donn&eacute;es, le serveur et les mod&egrave;les sont assembl&eacute;s &agrave; l&apos;export ZIP.
                </p>
                <div className={styles.stackGrid}>
                  {stackTiers.map((tier) => (
                    <button
                      key={tier.id}
                      className={`${styles.stackCard} ${stack === tier.id ? styles.stackCardActive : ''}`}
                      onClick={() => setStack(tier.id)}
                    >
                      <div className={styles.stackCardIcon}>{tier.icon}</div>
                      <div className={styles.stackCardName}>{tier.name}</div>
                      <div className={styles.stackCardDesc}>{tier.desc}</div>
                      {tier.badge && <span className={styles.stackBadge}>{tier.badge}</span>}
                    </button>
                  ))}
                </div>

                {/* DB */}
                {stack === 'fullstack-db' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className={styles.dbSection}
                  >
                    <div className={styles.sectionLabel}>Base de donn&eacute;es</div>
                    <div className={styles.dbToggle}>
                      <button
                        className={`${styles.dbBtn} ${db === 'mongodb' ? styles.dbBtnActive : ''}`}
                        onClick={() => setDb('mongodb')}
                      >
                        <span className={styles.dbBtnIcon}>🍃</span> MongoDB
                      </button>
                      <button
                        className={`${styles.dbBtn} ${db === 'postgresql' ? styles.dbBtnActive : ''}`}
                        onClick={() => setDb('postgresql')}
                      >
                        <span className={styles.dbBtnIcon}>🐘</span> PostgreSQL
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* Architecture */}
                <div className={styles.sectionLabel}>2. Architecture</div>
                <div className={styles.archGrid}>
                  {architectures.map((a) => (
                    <button
                      key={a.id}
                      className={`${styles.archCard} ${arch === a.id ? styles.archCardActive : ''}`}
                      onClick={() => setArch(a.id)}
                    >
                      <div className={styles.archCardIcon}>{a.icon}</div>
                      <div className={styles.archCardName}>{a.name}</div>
                      <div className={styles.archCardDesc}>{a.desc}</div>
                    </button>
                  ))}
                </div>

                <div className={styles.sectionLabel}>3. Mod&egrave;le Gemini (g&eacute;n&eacute;ration code)</div>
                <div className={styles.modalModelRow}>
                  <select
                    className={styles.modalModelSelect}
                    value={codegenModelId}
                    onChange={(e) => setCodegenModelId(e.target.value)}
                    aria-label="Modèle Gemini pour la génération"
                  >
                    {WEBMAKER_CODEGEN_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Features */}
                <div className={styles.sectionLabel}>4. Fonctionnalit&eacute;s d&eacute;tect&eacute;es</div>
                <div className={styles.featuresSection}>
                  <div className={styles.featuresList}>
                    {features.map((feature, i) => (
                      <div
                        key={i}
                        className={styles.featureItem}
                        onClick={() => toggleFeature(i)}
                      >
                        <div className={`${styles.featureCheckbox} ${feature.enabled ? styles.featureCheckboxChecked : ''}`}>
                          {feature.enabled && <Check size={12} />}
                        </div>
                        <span className={`${styles.featureLabel} ${!feature.enabled ? styles.featureLabelDisabled : ''}`}>
                          {feature.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  <textarea
                    value={extra}
                    onChange={(e) => setExtra(e.target.value)}
                    placeholder="Ajouter des d&eacute;tails ou fonctionnalit&eacute;s suppl&eacute;mentaires..."
                    className={styles.extraInput}
                    rows={2}
                  />
                </div>
              </div>

              {/* Footer */}
              <div className={styles.modalFooter}>
                <button className={styles.secondaryBtn} onClick={handleCancel}>
                  Annuler
                </button>
                <button className={styles.primaryBtn} onClick={handleGenerate}>
                  <Wand2 size={16} />
                  G&eacute;n&eacute;rer l&apos;application
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
