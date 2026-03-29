'use client';

import { useState } from 'react';
import { X, Key, Copy, Check, Code, Globe, Loader2, Rocket, Terminal } from 'lucide-react';
import styles from './teachable.module.css';

interface ApiDeployModalProps {
    onClose: () => void;
    apiKey: string | null;
    endpoint: string;
    classLabels: { index: number; id: string; name: string }[];
    isDeploying: boolean;
}

export default function ApiDeployModal({ onClose, apiKey, endpoint, classLabels, isDeploying }: ApiDeployModalProps) {
    const [copied, setCopied] = useState<string | null>(null);

    const copyToClipboard = (text: string, key: string) => {
        navigator.clipboard.writeText(text);
        setCopied(key);
        setTimeout(() => setCopied(null), 2000);
    };

    const curlExample = `curl -X POST ${endpoint} \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${apiKey || 'YOUR_API_KEY'}" \\
  -d '{"input": [0.1, 0.2, ...]}'`;

    const jsExample = `const response = await fetch("${endpoint}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-api-key": "${apiKey || 'YOUR_API_KEY'}"
  },
  body: JSON.stringify({ input: featureVector })
});
const result = await response.json();
console.log(result.classLabels);`;

    const pythonExample = `import requests

response = requests.post(
    "${endpoint}",
    headers={"x-api-key": "${apiKey || 'YOUR_API_KEY'}"},
    json={"input": feature_vector}
)
result = response.json()
print(result["classLabels"])`;

    if (isDeploying) {
        return (
            <div className={styles.apiModalOverlay} onClick={onClose}>
                <div className={styles.apiModal} onClick={e => e.stopPropagation()}>
                    <div className={styles.apiDeploying}>
                        <Loader2 size={40} className={styles.spinIcon} style={{ color: '#8b5cf6' }} />
                        <h3 style={{ color: '#e2e8f0', fontWeight: 700, fontSize: '1.2rem', margin: '0.5rem 0' }}>
                            Deploying Your Model...
                        </h3>
                        <p style={{ color: '#64748b', fontSize: '0.85rem' }}>
                            Uploading weights and generating your API key
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.apiModalOverlay} onClick={onClose}>
            <div className={styles.apiModal} onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className={styles.apiModalHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div className={styles.apiIconBadge}>
                            <Rocket size={18} />
                        </div>
                        <div>
                            <h3 style={{ color: '#e2e8f0', fontWeight: 700, fontSize: '1.1rem', margin: 0 }}>
                                Model Deployed!
                            </h3>
                            <p style={{ color: '#64748b', fontSize: '0.75rem', margin: 0 }}>
                                Your AI is now accessible via API
                            </p>
                        </div>
                    </div>
                    <button className={styles.apiCloseBtn} onClick={onClose}><X size={18} /></button>
                </div>

                {/* API Key */}
                <div className={styles.apiKeySection}>
                    <label className={styles.apiLabel}><Key size={14} /> API Key</label>
                    <div className={styles.apiKeyBox}>
                        <code className={styles.apiKeyCode}>{apiKey}</code>
                        <button
                            className={styles.apiCopyBtn}
                            onClick={() => copyToClipboard(apiKey || '', 'key')}
                        >
                            {copied === 'key' ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                    </div>
                </div>

                {/* Endpoint */}
                <div className={styles.apiKeySection}>
                    <label className={styles.apiLabel}><Globe size={14} /> Endpoint</label>
                    <div className={styles.apiKeyBox}>
                        <code className={styles.apiKeyCode} style={{ fontSize: '0.75rem' }}>{endpoint}</code>
                        <button
                            className={styles.apiCopyBtn}
                            onClick={() => copyToClipboard(endpoint, 'endpoint')}
                        >
                            {copied === 'endpoint' ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                    </div>
                </div>

                {/* Class Labels */}
                <div className={styles.apiKeySection}>
                    <label className={styles.apiLabel}>Output Classes</label>
                    <div className={styles.apiClassList}>
                        {classLabels.map(cl => (
                            <span key={cl.index} className={styles.apiClassChip}>
                                <span className={styles.apiClassIndex}>{cl.index}</span>
                                {cl.name}
                            </span>
                        ))}
                    </div>
                </div>

                {/* Code Examples */}
                <div className={styles.apiKeySection}>
                    <label className={styles.apiLabel}><Code size={14} /> Usage Examples</label>
                    <ApiCodeTab tabs={[
                        { label: 'cURL', code: curlExample },
                        { label: 'JavaScript', code: jsExample },
                        { label: 'Python', code: pythonExample },
                    ]} onCopy={copyToClipboard} copied={copied} />
                </div>

                {/* Warning */}
                <div className={styles.apiWarning}>
                    <Terminal size={14} />
                    <span>Keep your API key secret. Do not expose it in client-side code in production.</span>
                </div>
            </div>
        </div>
    );
}

function ApiCodeTab({ tabs, onCopy, copied }: {
    tabs: { label: string; code: string }[];
    onCopy: (text: string, key: string) => void;
    copied: string | null;
}) {
    const [active, setActive] = useState(0);

    return (
        <div className={styles.codeTabs}>
            <div className={styles.codeTabBar}>
                {tabs.map((tab, i) => (
                    <button
                        key={tab.label}
                        className={`${styles.codeTabBtn} ${active === i ? styles.codeTabActive : ''}`}
                        onClick={() => setActive(i)}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>
            <div className={styles.codeBlock}>
                <pre className={styles.codeContent}>{tabs[active].code}</pre>
                <button
                    className={styles.codeCopyBtn}
                    onClick={() => onCopy(tabs[active].code, `code-${active}`)}
                >
                    {copied === `code-${active}` ? <Check size={12} /> : <Copy size={12} />}
                </button>
            </div>
        </div>
    );
}
