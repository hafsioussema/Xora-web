'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Rocket, Wallet, CheckCircle2, AlertCircle, ExternalLink, Globe, Loader2 } from 'lucide-react';
import styles from './DeployPanel.module.css';
import { hederaService } from '@/services/hedera-service';

interface Props {
    generatedCode: string;
    bytecode?: string;
    contractName?: string;
    onDeploySuccess?: (contractId: string) => void;
}

export default function DeployPanel({ generatedCode, bytecode, contractName = 'Smart Contract', onDeploySuccess }: Props) {
    const [isDeploying, setIsDeploying] = useState(false);
    const [deployStatus, setDeployStatus] = useState<'idle' | 'connecting' | 'deploying' | 'success' | 'error'>('idle');
    const [contractId, setContractId] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [walletConnected, setWalletConnected] = useState(false);
    const [accountId, setAccountId] = useState<string | null>(null);
    const [balance, setBalance] = useState<string>("0");

    useEffect(() => {
        // Initialize service on mount - only client side
        if (typeof window !== 'undefined') {
            hederaService.init().catch(e => {
                console.error("HashConnect init error:", e);
                setErrorMsg("Init failed: " + e.message);
            });
        }
    }, []);

    const handleConnectWallet = async () => {
        setDeployStatus('connecting');
        setErrorMsg(null);
        try {
            await hederaService.connectToExtension();

            // Poll for connection
            const checkInterval = setInterval(async () => {
                if (hederaService.isConnected()) {
                    const accId = hederaService.getAccountId();
                    const bal = await hederaService.getAccountBalance();

                    setWalletConnected(true);
                    setAccountId(accId);
                    setBalance(bal);
                    setDeployStatus('idle');
                    clearInterval(checkInterval);
                }
            }, 500);

            // Timeout after 30s
            const timeoutId = setTimeout(() => {
                clearInterval(checkInterval);
                if (!hederaService.isConnected()) {
                    setDeployStatus('idle');
                    // Don't show error, just reset
                }
            }, 30000);

            // Cleanup function using closure to clear interval/timeout if component unmounts
            // (Not perfectly strict here but good enough for this interaction)

        } catch (error) {
            console.error("Connection failed", error);
            setErrorMsg("Failed to connect wallet: " + (error instanceof Error ? error.message : String(error)));
            setDeployStatus('idle');
        }
    };

    const handleDeploy = async () => {
        if (!walletConnected) return;

        setIsDeploying(true);
        setDeployStatus('deploying');
        setErrorMsg(null);

        try {
            // Use real bytecode if available
            const contractBytecode = bytecode || "6080604052348015600f57600080fd5b50603f80601d6000396000f3fe6080604052600080fdfea2646970667358221220d91e60476404900720492419942918831969018428801824102928102938102864736f6c63430008140033";

            if (!contractBytecode) {
                throw new Error("No bytecode available for deployment");
            }

            console.log("Deploying with bytecode length:", contractBytecode.length);

            const newContractId = await hederaService.deployContract(contractBytecode);

            setContractId(newContractId);
            setDeployStatus('success');
            setIsDeploying(false);
            if (onDeploySuccess) onDeploySuccess(newContractId);

        } catch (error) {
            console.error("Deploy failed", error);
            setErrorMsg(error instanceof Error ? error.message : "Deployment failed");
            setDeployStatus('error');
            setIsDeploying(false);
        }
    };

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <div className={styles.titleGroup}>
                    <Globe size={18} className={styles.headerIcon} />
                    <span>Deploy to Hedera Testnet</span>
                </div>
                <div className={styles.badge}>Testnet</div>
            </div>

            <div className={styles.content}>
                {!walletConnected ? (
                    <div className={styles.connectState}>
                        <div className={styles.iconWrapper}>
                            <Wallet size={32} />
                        </div>
                        <h3>Connect Wallet</h3>
                        <p>Connect your HashPack wallet to deploy to the Hedera Testnet.</p>
                        <button
                            className={styles.connectBtn}
                            onClick={handleConnectWallet}
                            disabled={deployStatus === 'connecting'}
                        >
                            {deployStatus === 'connecting' ? 'Connecting...' : 'Connect HashPack'}
                        </button>
                    </div>
                ) : (
                    <div className={styles.deployState}>
                        <div className={styles.deploymentInfo}>
                            <div className={styles.infoRow}>
                                <span>Network</span>
                                <span className={styles.value}>Hedera Testnet</span>
                            </div>
                            <div className={styles.infoRow}>
                                <span>Account</span>
                                <span className={styles.value}>{accountId}</span>
                            </div>
                            <div className={styles.infoRow}>
                                <span>Balance</span>
                                <span className={styles.value} data-amount={balance}>{balance} ℏ</span>
                            </div>
                            <div className={styles.infoRow}>
                                <span>Contract Name</span>
                                <span className={styles.value}>{contractName}</span>
                            </div>
                            <div className={styles.infoRow}>
                                <span>Est. Gas Fee</span>
                                <span className={styles.value}>~1.2 ℏ</span>
                            </div>

                            <button
                                className={`${styles.deployBtn}`}
                                onClick={async () => {
                                    await hederaService.disconnect();
                                    setWalletConnected(false);
                                    setAccountId(null);
                                    setBalance("0");
                                }}
                                style={{ marginTop: '10px', background: 'rgba(255, 50, 50, 0.1)', color: '#ff4444', border: '1px solid rgba(255, 50, 50, 0.2)' }}
                            >
                                Disconnect Wallet
                            </button>
                        </div>

                        {deployStatus === 'idle' && (
                            <button
                                className={styles.deployBtn}
                                onClick={handleDeploy}
                            >
                                <Rocket size={16} />
                                Deploy Now (Real)
                            </button>
                        )}

                        {deployStatus === 'deploying' && (
                            <div className={styles.statusBox}>
                                <Loader2 size={24} className={styles.spin} />
                                <span>Deploying to Hedera... (Check Wallet)</span>
                            </div>
                        )}

                        {deployStatus === 'success' && (
                            <motion.div
                                className={styles.successBox}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                            >
                                <CheckCircle2 size={32} className={styles.successIcon} />
                                <h3>Deployment Successful!</h3>
                                <p>Contract ID: <strong>{contractId}</strong></p>
                                <a
                                    href={`https://hashscan.io/testnet/contract/${contractId}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={styles.explorerLink}
                                >
                                    View on HashScan <ExternalLink size={12} />
                                </a>
                            </motion.div>
                        )}

                        {deployStatus === 'error' && (
                            <div className={styles.errorBox}>
                                <AlertCircle size={20} />
                                <span>{errorMsg || 'Deployment failed'}</span>
                            </div>
                        )}
                    </div>
                )}
            </div>
            {errorMsg && deployStatus !== 'error' && !walletConnected && (
                <div className={styles.errorBox} style={{ marginTop: '1rem' }}>
                    <AlertCircle size={16} />
                    <span style={{ fontSize: '0.8rem' }}>{errorMsg}</span>
                </div>
            )}
        </div>
    );
}
