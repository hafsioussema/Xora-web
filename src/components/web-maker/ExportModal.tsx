'use client';

import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Download, FolderTree, Layers, LayoutGrid,
  Box, Hexagon, Sparkles, Loader2,
  Monitor, Server, Database, ChevronRight, ChevronDown, Github,
} from 'lucide-react';
import { useWebMakerStore } from '@/src/store/webMakerStore';
import { apiService } from '@/src/services/api';
import styles from '@/app/web-maker/web-maker.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

type Architecture = 'flat' | 'feature' | 'mvc' | 'mvvm' | 'clean';
type StackTier = 'frontend' | 'fullstack-api' | 'fullstack-db';
type DbType = 'mongodb' | 'postgresql';

/* ─── Stack Tiers ─── */
const stackTiers = [
  {
    id: 'frontend' as StackTier,
    name: 'Frontend',
    desc: 'Next.js + React + Tailwind',
    icon: <Monitor size={20} />,
    badge: null,
  },
  {
    id: 'fullstack-api' as StackTier,
    name: 'Frontend + API',
    desc: '+ Express server with REST routes',
    icon: <Server size={20} />,
    badge: 'API',
  },
  {
    id: 'fullstack-db' as StackTier,
    name: 'Full-Stack',
    desc: '+ Database, models, seed, Docker',
    icon: <Database size={20} />,
    badge: 'DB',
  },
];

/* ─── Architectures ─── */
const architectures = [
  { id: 'flat' as Architecture, name: 'Flat', desc: 'Simple and direct', icon: <LayoutGrid size={18} /> },
  { id: 'feature' as Architecture, name: 'Feature-Based', desc: 'Organized by feature', icon: <Layers size={18} /> },
  { id: 'mvc' as Architecture, name: 'MVC', desc: 'Model-View-Controller', icon: <Box size={18} /> },
  { id: 'mvvm' as Architecture, name: 'MVVM', desc: 'Model-View-ViewModel', icon: <Hexagon size={18} /> },
  { id: 'clean' as Architecture, name: 'Clean Architecture', desc: 'Strict layer separation', icon: <Sparkles size={18} /> },
];

/* ─── File tree generators ─── */
function getFileTree(arch: Architecture, stack: StackTier, db: DbType): string[] {
  const frontendPrefix = stack === 'frontend' ? '' : 'frontend/';

  const archTrees: Record<Architecture, string[]> = {
    flat: [`📁 ${frontendPrefix}app/`, `   page.tsx`, `   layout.tsx`, `📁 ${frontendPrefix}components/`, `   App.tsx`],
    feature: [`📁 ${frontendPrefix}app/`, `   page.tsx`, `📁 ${frontendPrefix}features/home/`, `   📁 components/`, `      App.tsx`, `   📁 hooks/`, `📁 ${frontendPrefix}shared/`],
    mvc: [`📁 ${frontendPrefix}app/`, `   page.tsx`, `📁 ${frontendPrefix}views/`, `   App.tsx`, `📁 ${frontendPrefix}controllers/`, `📁 ${frontendPrefix}models/`, `📁 ${frontendPrefix}services/`],
    mvvm: [`📁 ${frontendPrefix}app/`, `   page.tsx`, `📁 ${frontendPrefix}views/`, `   App.tsx`, `📁 ${frontendPrefix}viewmodels/`, `📁 ${frontendPrefix}models/`],
    clean: [`📁 ${frontendPrefix}app/`, `   page.tsx`, `📁 ${frontendPrefix}presentation/`, `   📁 pages/`, `      App.tsx`, `📁 ${frontendPrefix}domain/`, `   📁 entities/`, `   📁 usecases/`, `📁 ${frontendPrefix}data/`],
  };

  const common = [`📄 ${frontendPrefix}package.json`, `📄 ${frontendPrefix}postcss.config.mjs`];
  const frontendTree = [...archTrees[arch], ...common];

  if (stack === 'frontend') {
    return [`📄 package.json`, `📄 .gitignore`, ...frontendTree];
  }

  const backendTree = [
    '',
    '📁 backend/',
    '   📄 server.js',
    '   📁 routes/',
    '      items.js',
    '   📁 middleware/',
    '      errorHandler.js',
    '   📄 package.json',
  ];

  if (stack === 'fullstack-db') {
    if (db === 'mongodb') {
      backendTree.push('   📁 models/', '      Item.js', '   📁 config/', '      database.js', '   📄 seed.js');
    } else {
      backendTree.push('   📁 prisma/', '      schema.prisma', '   📁 config/', '      database.js', '   📄 seed.js');
    }
  }

  const rootFiles = ['📄 package.json', '📄 .env.example', '📄 README.md', '📄 .gitignore'];
  if (stack === 'fullstack-db') rootFiles.push('📄 docker-compose.yml');

  return [...rootFiles, '', ...frontendTree, ...backendTree];
}

function stackTierLabel(id: StackTier): string {
  return stackTiers.find((t) => t.id === id)?.name ?? id;
}

function archLabel(id: Architecture): string {
  return architectures.find((a) => a.id === id)?.name ?? id;
}

function dbLabel(id: DbType): string {
  return id === 'mongodb' ? 'MongoDB' : 'PostgreSQL';
}

/* ─── Component ─── */
interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ExportModal({ isOpen, onClose }: ExportModalProps) {
  const {
    generatedCode,
    confirmedStack,
    confirmedArch,
    confirmedDb,
    confirmedAppName,
    codegenModelId,
  } = useWebMakerStore();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [selectedStack, setSelectedStack] = useState<StackTier>('frontend');
  const [selectedArch, setSelectedArch] = useState<Architecture>('feature');
  const [selectedDb, setSelectedDb] = useState<DbType>('mongodb');
  const [projectName, setProjectName] = useState('my-promptchain-app');
  const [repoName, setRepoName] = useState('my-promptchain-app');
  const [repoVisibility, setRepoVisibility] = useState<'public' | 'private'>('public');
  const [repoDescription, setRepoDescription] = useState('Generated with PromptChain Web Maker');
  const [isExporting, setIsExporting] = useState(false);
  const [isPushingGithub, setIsPushingGithub] = useState(false);
  const [githubRepoUrl, setGithubRepoUrl] = useState<string | null>(null);
  const [githubRepoName, setGithubRepoName] = useState<string | null>(null);

  const confirmedStackSafe = (confirmedStack as StackTier) || 'frontend';
  const confirmedArchSafe = (confirmedArch as Architecture) || 'feature';
  const confirmedDbSafe = (confirmedDb as DbType) || 'mongodb';

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const repoUrl = params.get('github_repo_url');
    const repoName = params.get('github_repo_name');

    if (repoUrl) setGithubRepoUrl(repoUrl);
    if (repoName) setGithubRepoName(repoName);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setAdvancedOpen(false);
      setSelectedStack((confirmedStack as StackTier) || 'frontend');
      setSelectedArch((confirmedArch as Architecture) || 'feature');
      setSelectedDb((confirmedDb as DbType) || 'mongodb');
      const suggestedName = confirmedAppName?.toLowerCase().replace(/[^a-z0-9-]/g, '-') || 'my-promptchain-app';
      setProjectName(suggestedName);
      setRepoName(suggestedName);
      setRepoVisibility('public');
      setRepoDescription(`Generated with PromptChain Web Maker: ${suggestedName}`);
    }
  }, [isOpen, confirmedStack, confirmedArch, confirmedDb, confirmedAppName]);

  const effectiveStack = advancedOpen ? selectedStack : confirmedStackSafe;
  const effectiveArch = advancedOpen ? selectedArch : confirmedArchSafe;
  const effectiveDb = advancedOpen ? selectedDb : confirmedDbSafe;

  const fileTree = useMemo(
    () => getFileTree(effectiveArch, effectiveStack, effectiveDb),
    [effectiveArch, effectiveStack, effectiveDb],
  );

  const openAdvanced = () => {
    setSelectedStack(confirmedStackSafe);
    setSelectedArch(confirmedArchSafe);
    setSelectedDb(confirmedDbSafe);
    setAdvancedOpen(true);
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const res = await fetch(`${API_URL}/api/codegen/web-maker/export-zip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: generatedCode,
          architecture: effectiveArch,
          stackTier: effectiveStack,
          dbType: effectiveDb,
          projectName,
          codegenModelId,
        }),
      });

      if (!res.ok) throw new Error('Export failed');

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${projectName}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onClose();
    } catch (err) {
      console.error('Export error:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePushToGithub = async () => {
    setIsPushingGithub(true);
    try {
      const accessToken = apiService.getAccessToken();
      if (!accessToken) {
        throw new Error('Please login first to push your project to GitHub.');
      }

      const res = await fetch(`${API_URL}/api/codegen/web-maker/github/authorize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          code: generatedCode,
          architecture: effectiveArch,
          stackTier: effectiveStack,
          dbType: effectiveDb,
          projectName: repoName,
          repositoryVisibility: repoVisibility,
          repositoryDescription: repoDescription.trim() || 'Generated with PromptChain Web Maker',
          codegenModelId,
        }),
      });

      if (!res.ok) {
        const maybeJson = await res.json().catch(() => null);
        const backendMessage =
          (typeof maybeJson?.message === 'string' && maybeJson.message) ||
          (Array.isArray(maybeJson?.message) ? maybeJson.message.join(', ') : null);
        throw new Error(backendMessage || 'GitHub authorization failed');
      }

      const data = await res.json();
      if (!data?.authUrl) throw new Error('Missing GitHub authorization URL');

      window.location.href = data.authUrl;
    } catch (err: unknown) {
      console.error('GitHub push error:', err);
      const message = err instanceof Error ? err.message : 'Unable to push project to GitHub.';
      window.alert(message);
    } finally {
      setIsPushingGithub(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className={styles.modalOverlay}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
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
                <h2 className={styles.modalTitle}>Export project</h2>
                <p className={styles.modalSub}>
                  The ZIP uses the stack and architecture chosen at creation. Adjust the folder name or advanced options if needed.
                </p>
              </div>
              <button className={styles.modalCloseBtn} onClick={onClose}>
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div className={styles.modalBody}>
              <div className={styles.sectionLabel}>Export configuration</div>
              <div className={styles.exportSummary}>
                <div>
                  <strong>Stack:</strong> {stackTierLabel(confirmedStackSafe)}
                  {confirmedStackSafe === 'fullstack-db' && (
                    <> · <strong>Database:</strong> {dbLabel(confirmedDbSafe)}</>
                  )}
                </div>
                <div>
                  <strong>Architecture:</strong> {archLabel(confirmedArchSafe)}
                </div>
              </div>
              <p className={styles.exportHint}>
                You don&apos;t need to pick everything again: this matches the startup dialog. Open advanced options only if you want a different ZIP (e.g. frontend-only when the project was full-stack).
              </p>

              {!advancedOpen ? (
                <button
                  type="button"
                  className={styles.exportAdvancedToggle}
                  onClick={openAdvanced}
                >
                  <ChevronRight size={16} aria-hidden />
                  Advanced options (stack, architecture, database)
                </button>
              ) : (
                <div className={styles.exportAdvancedBlock}>
                  <button
                    type="button"
                    className={styles.exportAdvancedToggle}
                    onClick={() => setAdvancedOpen(false)}
                  >
                    <ChevronDown size={16} aria-hidden />
                    Back to summary (use creation config)
                  </button>

                  <div className={styles.sectionLabel}>Technical stack</div>
                  <div className={styles.stackGrid}>
                    {stackTiers.map((tier) => (
                      <button
                        key={tier.id}
                        type="button"
                        className={`${styles.stackCard} ${selectedStack === tier.id ? styles.stackCardActive : ''}`}
                        onClick={() => setSelectedStack(tier.id)}
                      >
                        <div className={styles.stackCardIcon}>{tier.icon}</div>
                        <div className={styles.stackCardName}>{tier.name}</div>
                        <div className={styles.stackCardDesc}>{tier.desc}</div>
                        {tier.badge && <span className={styles.stackBadge}>{tier.badge}</span>}
                      </button>
                    ))}
                  </div>

                  {selectedStack === 'fullstack-db' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className={styles.dbSection}
                    >
                      <div className={styles.sectionLabel}>Database</div>
                      <div className={styles.dbToggle}>
                        <button
                          type="button"
                          className={`${styles.dbBtn} ${selectedDb === 'mongodb' ? styles.dbBtnActive : ''}`}
                          onClick={() => setSelectedDb('mongodb')}
                        >
                          <span className={styles.dbBtnIcon}>🍃</span>
                          MongoDB
                        </button>
                        <button
                          type="button"
                          className={`${styles.dbBtn} ${selectedDb === 'postgresql' ? styles.dbBtnActive : ''}`}
                          onClick={() => setSelectedDb('postgresql')}
                        >
                          <span className={styles.dbBtnIcon}>🐘</span>
                          PostgreSQL
                        </button>
                      </div>
                    </motion.div>
                  )}

                  <div className={styles.sectionLabel}>Architecture</div>
                  <div className={styles.archGrid}>
                    {architectures.map((arch) => (
                      <button
                        key={arch.id}
                        type="button"
                        className={`${styles.archCard} ${selectedArch === arch.id ? styles.archCardActive : ''}`}
                        onClick={() => setSelectedArch(arch.id)}
                      >
                        <div className={styles.archCardIcon}>{arch.icon}</div>
                        <div className={styles.archCardName}>{arch.name}</div>
                        <div className={styles.archCardDesc}>{arch.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className={styles.sectionLabel}>Folder name (ZIP)</div>
              <div className={styles.projectNameRow}>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className={styles.projectNameInput}
                  placeholder="my-app"
                />
              </div>

              <div className={styles.sectionLabel}>Repository name (GitHub)</div>
              <div className={styles.projectNameRow}>
                <input
                  type="text"
                  value={repoName}
                  onChange={(e) => setRepoName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                  className={styles.projectNameInput}
                  placeholder="my-github-repo"
                />
              </div>

              <div className={styles.sectionLabel}>Repository visibility</div>
              <div className={styles.dbToggle}>
                <button
                  type="button"
                  className={`${styles.dbBtn} ${repoVisibility === 'public' ? styles.dbBtnActive : ''}`}
                  onClick={() => setRepoVisibility('public')}
                >
                  Public
                </button>
                <button
                  type="button"
                  className={`${styles.dbBtn} ${repoVisibility === 'private' ? styles.dbBtnActive : ''}`}
                  onClick={() => setRepoVisibility('private')}
                >
                  Private
                </button>
              </div>

              <div className={styles.sectionLabel}>Repository description</div>
              <div className={styles.projectNameRow}>
                <input
                  type="text"
                  value={repoDescription}
                  onChange={(e) => setRepoDescription(e.target.value)}
                  className={styles.projectNameInput}
                  placeholder="Describe this repository"
                />
              </div>

              {/* File Tree Preview */}
              <div className={styles.fileTreeSection}>
                <div className={styles.fileTreeTitle}>
                  <FolderTree size={12} style={{ display: 'inline', marginRight: 6 }} />
                  Project file tree
                </div>
                <div className={styles.fileTree}>
                  {fileTree.map((line, i) => {
                    if (line === '') return <div key={i} style={{ height: 8 }} />;
                    const isFolder = line.includes('📁');
                    const isBackend = line.includes('backend/') || line.includes('server.') || line.includes('routes/') || line.includes('models/') || line.includes('prisma/') || line.includes('seed.');
                    const isDb = line.includes('docker-compose') || line.includes('.env') || line.includes('database.') || line.includes('schema.prisma');
                    const isHighlight = line.includes('App.tsx') || line.includes('page.tsx') || line.includes('server.js');

                    let className = styles.treeFile;
                    if (isFolder) className = styles.treeFolder;
                    else if (isHighlight) className = styles.treeFileHighlight;
                    else if (isBackend) className = styles.treeFileBackend;
                    else if (isDb) className = styles.treeFileDb;

                    return <div key={i} className={className}>{line}</div>;
                  })}
                </div>
              </div>

              {githubRepoUrl && (
                <div className={styles.exportSummary}>
                  <div>
                    <strong>GitHub repository:</strong>{' '}
                    <a href={githubRepoUrl} target="_blank" rel="noopener noreferrer">
                      {githubRepoName || githubRepoUrl}
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className={styles.modalFooter}>
              <button className={styles.secondaryBtn} onClick={onClose}>
                Cancel
              </button>
              <button
                className={styles.secondaryBtn}
                onClick={handlePushToGithub}
                disabled={isPushingGithub || isExporting || !repoName.trim()}
              >
                {isPushingGithub ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Github size={16} />
                )}
                {isPushingGithub ? 'Connecting GitHub...' : 'Push to GitHub'}
              </button>
              <button
                className={styles.primaryBtn}
                onClick={handleExport}
                disabled={isExporting || !projectName.trim()}
              >
                {isExporting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Download size={16} />
                )}
                {isExporting
                  ? effectiveStack === 'frontend' ? 'Generating...' : 'Generating backend with AI...'
                  : 'Download ZIP'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
