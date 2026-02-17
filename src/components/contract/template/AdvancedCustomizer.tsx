'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { ChevronDown, AlertTriangle, Shield, Key, Wrench, Scale, Zap, ArrowUpCircle, Info } from 'lucide-react';
import { FeatureExtension, AdvancedFillOptions } from '@/lib/api/templates';
import styles from './AdvancedCustomizer.module.css';

/* ─── Types ─────────────────────────────────────────────────── */

interface AdvancedCustomizerProps {
  features: FeatureExtension[];
  enabledFeatures: string[];
  onFeaturesChange: (features: string[]) => void;
  options: AdvancedFillOptions;
  onOptionsChange: (options: AdvancedFillOptions) => void;
}

type CategoryKey = FeatureExtension['category'];

interface CategoryMeta {
  label: string;
  icon: React.ReactNode;
}

/* ─── Constants ─────────────────────────────────────────────── */

const CATEGORY_META: Record<CategoryKey, CategoryMeta> = {
  security:   { label: 'Security',          icon: <Shield size={14} /> },
  access:     { label: 'Access Control',    icon: <Key size={14} /> },
  utility:    { label: 'Utility',           icon: <Wrench size={14} /> },
  compliance: { label: 'Compliance',        icon: <Scale size={14} /> },
  gas:        { label: 'Gas Optimization',  icon: <Zap size={14} /> },
  upgrade:    { label: 'Upgradeability',    icon: <ArrowUpCircle size={14} /> },
};

const CATEGORY_ORDER: CategoryKey[] = ['security', 'access', 'utility', 'compliance', 'gas', 'upgrade'];

const LICENSES = ['MIT', 'GPL-3.0', 'Apache-2.0', 'UNLICENSED', 'BUSL-1.1'];
const SOLIDITY_VERSIONS = ['^0.8.20', '^0.8.19', '^0.8.18', '^0.8.0', '>=0.8.0 <0.9.0'];

/* ─── Component ─────────────────────────────────────────────── */

export default function AdvancedCustomizer({
  features,
  enabledFeatures,
  onFeaturesChange,
  options,
  onOptionsChange,
}: AdvancedCustomizerProps) {
  const [openCategories, setOpenCategories] = useState<Set<CategoryKey>>(new Set(['security']));
  const [showNotes, setShowNotes] = useState<Set<string>>(new Set());

  // ─── Group features by category ──────────────────────────
  const grouped = useMemo(() => {
    const map: Partial<Record<CategoryKey, FeatureExtension[]>> = {};
    for (const f of features) {
      (map[f.category] ??= []).push(f);
    }
    return map;
  }, [features]);

  // ─── Compute incompatibility set ─────────────────────────
  const incompatibleSet = useMemo(() => {
    const set = new Set<string>();
    for (const fId of enabledFeatures) {
      const feat = features.find((f) => f.id === fId);
      if (feat?.incompatibleWith) {
        for (const inc of feat.incompatibleWith) set.add(inc);
      }
    }
    return set;
  }, [enabledFeatures, features]);

  // ─── Handlers ────────────────────────────────────────────

  const toggleCategory = useCallback((cat: CategoryKey) => {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      next.has(cat) ? next.delete(cat) : next.add(cat);
      return next;
    });
  }, []);

  const toggleFeature = useCallback(
    (featureId: string) => {
      const feat = features.find((f) => f.id === featureId);
      if (!feat) return;

      if (enabledFeatures.includes(featureId)) {
        // Disable — also disable any that require this
        onFeaturesChange(enabledFeatures.filter((id) => {
          if (id === featureId) return false;
          const dep = features.find((f) => f.id === id);
          return !dep?.requires?.includes(featureId);
        }));
      } else {
        // Enable — also auto-enable required features
        const toAdd = new Set([featureId]);
        if (feat.requires) {
          for (const req of feat.requires) toAdd.add(req);
        }
        // Remove incompatible features
        const next = enabledFeatures.filter((id) => !feat.incompatibleWith?.includes(id));
        onFeaturesChange([...new Set([...next, ...toAdd])]);
      }
    },
    [enabledFeatures, features, onFeaturesChange],
  );

  const toggleNote = useCallback((fId: string) => {
    setShowNotes((prev) => {
      const next = new Set(prev);
      next.has(fId) ? next.delete(fId) : next.add(fId);
      return next;
    });
  }, []);

  const resetAll = useCallback(() => {
    onFeaturesChange([]);
  }, [onFeaturesChange]);

  // ─── Gas impact summary ──────────────────────────────────
  const gasScore = useMemo(() => {
    const weights = { none: 0, low: 1, medium: 2, high: 3 };
    let total = 0;
    for (const fId of enabledFeatures) {
      const f = features.find((feat) => feat.id === fId);
      if (f) total += weights[f.gasImpact] || 0;
    }
    return total;
  }, [enabledFeatures, features]);

  const gasLabel = gasScore === 0 ? 'Minimal' : gasScore <= 3 ? 'Low' : gasScore <= 6 ? 'Medium' : 'High';
  const gasClass = gasScore === 0 ? 'good' : gasScore <= 3 ? 'good' : gasScore <= 6 ? 'warn' : 'bad';

  if (!features || features.length === 0) {
    return <div className={styles.emptyState}>No advanced features available for this template.</div>;
  }

  return (
    <div className={styles.container}>
      {/* ─── Summary Bar ──────────────────────────────────── */}
      {enabledFeatures.length > 0 && (
        <div className={styles.summaryBar}>
          <div className={styles.summaryLeft}>
            <div className={styles.summaryStat}>
              <span className={styles.summaryLabel}>Features</span>
              <span className={styles.summaryValue}>{enabledFeatures.length} active</span>
            </div>
            <div className={styles.summaryStat}>
              <span className={styles.summaryLabel}>Gas Impact</span>
              <span className={`${styles.summaryValue} ${styles[gasClass]}`}>{gasLabel}</span>
            </div>
          </div>
          <button className={styles.resetBtn} onClick={resetAll}>
            Reset All
          </button>
        </div>
      )}

      {/* ─── Incompatibility warnings ─────────────────────── */}
      {incompatibleSet.size > 0 && enabledFeatures.length > 0 && (
        <div className={styles.warningsBanner}>
          {[...incompatibleSet].map((id) => {
            const feat = features.find((f) => f.id === id);
            return (
              <div key={id} className={styles.warningItem}>
                <AlertTriangle size={12} className={styles.warningIcon} />
                <span><strong>{feat?.name || id}</strong> is disabled (incompatible with active feature)</span>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── Feature Categories ───────────────────────────── */}
      {CATEGORY_ORDER.filter((cat) => grouped[cat]?.length).map((cat) => {
        const catFeatures = grouped[cat]!;
        const isOpen = openCategories.has(cat);
        const activeInCat = catFeatures.filter((f) => enabledFeatures.includes(f.id)).length;
        const meta = CATEGORY_META[cat];

        return (
          <div key={cat}>
            <div className={styles.sectionHeader} onClick={() => toggleCategory(cat)}>
              <div className={styles.sectionHeaderLeft}>
                <div className={`${styles.sectionIcon} ${styles[cat]}`}>{meta.icon}</div>
                <span className={styles.sectionName}>
                  {meta.label}
                  <span className={styles.sectionCount}>({catFeatures.length})</span>
                </span>
              </div>
              <div className={styles.sectionHeaderLeft}>
                {activeInCat > 0 && (
                  <span className={styles.sectionActiveCount}>{activeInCat}</span>
                )}
                <ChevronDown
                  size={16}
                  className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`}
                />
              </div>
            </div>

            {isOpen && (
              <div className={styles.featuresGrid}>
                {catFeatures.map((feat) => {
                  const isActive = enabledFeatures.includes(feat.id);
                  const isIncompat = incompatibleSet.has(feat.id);
                  const noteVisible = showNotes.has(feat.id);

                  return (
                    <div
                      key={feat.id}
                      className={`${styles.featureCard} ${isActive ? styles.active : ''} ${isIncompat ? styles.incompatible : ''}`}
                    >
                      {/* Toggle */}
                      <label className={styles.toggle}>
                        <input
                          type="checkbox"
                          className={styles.toggleInput}
                          checked={isActive}
                          disabled={isIncompat}
                          onChange={() => toggleFeature(feat.id)}
                        />
                        <span className={styles.toggleTrack} />
                        <span className={styles.toggleThumb} />
                      </label>

                      {/* Info */}
                      <div className={styles.featureInfo} onClick={() => toggleFeature(feat.id)}>
                        <div className={styles.featureTop}>
                          <span className={styles.featureName}>{feat.name}</span>
                          <span className={`${styles.gasImpact} ${styles[feat.gasImpact]}`}>
                            ⛽ {feat.gasImpact}
                          </span>
                          {isIncompat && (
                            <span className={styles.incompatibleBadge}>
                              <AlertTriangle size={10} /> Incompatible
                            </span>
                          )}
                        </div>
                        <p className={styles.featureDescription}>{feat.description}</p>

                        {/* Security note (expandable) */}
                        {feat.securityNotes && isActive && (
                          <div className={styles.securityNote} onClick={(e) => { e.stopPropagation(); toggleNote(feat.id); }}>
                            <Info size={12} className={styles.securityNoteIcon} />
                            <p className={styles.securityNoteText}>{feat.securityNotes}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      {/* ─── Compiler / License Options ───────────────────── */}
      <div className={styles.compilerSection}>
        <h4 className={styles.compilerTitle}>Compiler &amp; License</h4>
        <div className={styles.compilerGrid}>
          <div className={styles.compilerField}>
            <label className={styles.compilerLabel}>License</label>
            <select
              className={styles.compilerSelect}
              value={options.license || 'MIT'}
              onChange={(e) => onOptionsChange({ ...options, license: e.target.value })}
            >
              {LICENSES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
          <div className={styles.compilerField}>
            <label className={styles.compilerLabel}>Solidity Version</label>
            <select
              className={styles.compilerSelect}
              value={options.solcVersion || '^0.8.20'}
              onChange={(e) => onOptionsChange({ ...options, solcVersion: e.target.value })}
            >
              {SOLIDITY_VERSIONS.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
          <div className={styles.compilerField}>
            <label className={styles.compilerLabel}>Optimizer Runs</label>
            <input
              type="number"
              className={styles.compilerInput}
              value={options.optimizerRuns ?? 200}
              min={1}
              max={10000}
              onChange={(e) => onOptionsChange({ ...options, optimizerRuns: parseInt(e.target.value) || 200 })}
            />
          </div>
          <div className={styles.compilerField}>
            <label className={styles.compilerLabel}>NatSpec Comments</label>
            <select
              className={styles.compilerSelect}
              value={options.natspec ? 'yes' : 'no'}
              onChange={(e) => onOptionsChange({ ...options, natspec: e.target.value === 'yes' })}
            >
              <option value="yes">Enabled</option>
              <option value="no">Disabled</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
