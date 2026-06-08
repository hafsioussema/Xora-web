'use client';

import { motion } from 'framer-motion';
import { Smartphone, Download, CheckCircle, Shield, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import styles from './download.module.css';

export default function DownloadPage() {
  return (
    <div className={styles.page}>
      <div className={styles.container}>
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className={styles.header}
        >
          <Link href="/" className={styles.backLink}>
            <ArrowLeft size={18} />
            Back to Xora
          </Link>
        </motion.div>

        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className={styles.hero}
        >
          <div className={styles.iconWrapper}>
            <Smartphone size={48} />
          </div>
          <h1 className={styles.title}>
            Download <span className={styles.gradient}>Xora Mobile</span>
          </h1>
          <p className={styles.subtitle}>
            Trade, generate smart contracts, and manage your portfolio — all from your phone.
          </p>
        </motion.div>

        {/* Download Card */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.25 }}
          className={styles.card}
        >
          <div className={styles.cardHeader}>
            <Shield size={20} className={styles.shieldIcon} />
            <span>Verified Release v1.0.0</span>
          </div>

          <a
            href="https://github.com/ChkiliSaif741/Xora-app-release/releases/download/1/app-release.apk"
            download
            className={styles.downloadBtn}
          >
            <Download size={22} />
            <span>Download APK</span>
          </a>

          <p className={styles.sizeNote}>23 MB · Android 6.0+</p>
        </motion.div>

        {/* Steps */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className={styles.steps}
        >
          <h2 className={styles.stepsTitle}>How to Install</h2>

          <div className={styles.stepList}>
            <div className={styles.step}>
              <div className={styles.stepNumber}>1</div>
              <div className={styles.stepContent}>
                <h3>Download the APK</h3>
                <p>Tap the button above. The file will save to your Downloads folder.</p>
              </div>
              <CheckCircle size={20} className={styles.checkIcon} />
            </div>

            <div className={styles.step}>
              <div className={styles.stepNumber}>2</div>
              <div className={styles.stepContent}>
                <h3>Open Downloads</h3>
                <p>Pull down your notification shade and tap the downloaded file, or open Files &gt; Downloads.</p>
              </div>
              <CheckCircle size={20} className={styles.checkIcon} />
            </div>

            <div className={styles.step}>
              <div className={styles.stepNumber}>3</div>
              <div className={styles.stepContent}>
                <h3>Allow Installation</h3>
                <p>If prompted, tap <b>Settings</b> and enable <b>&quot;Install from this source&quot;</b>, then tap <b>Install</b>.</p>
              </div>
              <CheckCircle size={20} className={styles.checkIcon} />
            </div>

            <div className={styles.step}>
              <div className={styles.stepNumber}>4</div>
              <div className={styles.stepContent}>
                <h3>Launch Xora</h3>
                <p>Once installed, tap <b>Open</b> and sign in with your existing account or create a new one.</p>
              </div>
              <CheckCircle size={20} className={styles.checkIcon} />
            </div>
          </div>
        </motion.div>

        {/* Footer */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.6 }}
          className={styles.footerNote}
        >
          Having trouble? Contact us at <a href="mailto:support@xora.app">support@xora.app</a>
        </motion.p>
      </div>
    </div>
  );
}
