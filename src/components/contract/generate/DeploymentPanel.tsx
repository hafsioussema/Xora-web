import React, { useState, useMemo } from 'react';
import { Rocket, Copy, Check, AlertCircle, Loader } from 'lucide-react';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { toast } from 'sonner';
import styles from './DeploymentPanel.module.css';
import WalletConnector from './WalletConnector';

interface AbiInput {
  name: string;
  type: string;
  internalType?: string;
}

interface DeploymentPanelProps {
  code: string;
  abi: string;
  bytecode: string;
  contractName: string;
}

/** Parse constructor inputs from an ABI JSON string */
function getConstructorInputs(abi: string): AbiInput[] {
  try {
    const parsed = typeof abi === 'string' ? JSON.parse(abi) : abi;
    if (!Array.isArray(parsed)) return [];
    const ctor = parsed.find((entry: any) => entry.type === 'constructor');
    return ctor?.inputs ?? [];
  } catch {
    return [];
  }
}

/** Coerce a string value into the appropriate JS type for a Solidity type */
function coerceArg(value: string, solidityType: string): any {
  if (solidityType.startsWith('uint') || solidityType.startsWith('int'))
    return value; // ethers accepts numeric strings
  if (solidityType === 'bool')
    return value === 'true' || value === '1';
  if (solidityType === 'address')
    return value.trim();
  // bytes, string, arrays – pass as-is
  return value;
}

/** Best-effort default value for a Solidity type */
function defaultFor(name: string, type: string): string {
  if (type === 'string') {
    if (/name/i.test(name)) return 'MyToken';
    if (/symbol/i.test(name)) return 'MTK';
    return '';
  }
  if (type.startsWith('uint')) {
    if (/decimal/i.test(name)) return '18';
    if (/supply|amount|cap/i.test(name)) return '1000000';
    return '0';
  }
  if (type.startsWith('int')) return '0';
  if (type === 'bool') return 'false';
  if (type === 'address') return '0x0000000000000000000000000000000000000000';
  return '';
}

export default function DeploymentPanel({
  code,
  abi,
  bytecode,
  contractName,
}: DeploymentPanelProps) {
  const { wallet, deployContract } = useHederaWeb3();
  const [isDeploying, setIsDeploying] = useState(false);
  const [deploymentResult, setDeploymentResult] = useState<any>(null);
  const [showCode, setShowCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // --- Constructor args ---
  const constructorInputs = useMemo(() => getConstructorInputs(abi), [abi]);

  const [argValues, setArgValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    getConstructorInputs(abi).forEach((inp) => {
      init[inp.name] = defaultFor(inp.name, inp.type);
    });
    return init;
  });

  const handleArgChange = (name: string, value: string) => {
    setArgValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleDeploy = async () => {
    if (!wallet.isConnected) {
      toast.error('Please connect your wallet first');
      return;
    }

    // Validate bytecode is not empty
    const cleanBytecode = bytecode?.replace(/^0x/, '') || '';
    if (!cleanBytecode || cleanBytecode.length < 2) {
      toast.error('❌ Missing bytecode — compile the contract first');
      return;
    }
    if (!abi || abi === '[]') {
      toast.error('❌ Missing ABI — compile the contract first');
      return;
    }

    // Build ordered constructor args from input values
    const orderedArgs = constructorInputs.map((inp) =>
      coerceArg(argValues[inp.name] ?? '', inp.type),
    );

    setIsDeploying(true);
    try {
      const result = await deployContract(abi, bytecode, orderedArgs);
      setDeploymentResult(result);

      if (result.success) {
        toast.success(`✅ Contract deployed successfully!`);
      }
    } catch (error: any) {
      toast.error(`❌ Deployment failed: ${error.message}`);
    } finally {
      setIsDeploying(false);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
    toast.success('Code copied to clipboard');
  };

  return (
    <div className={styles.deploymentPanel}>
      <div className={styles.header}>
        <Rocket size={20} />
        <h3>Testnet Deployment (Hedera)</h3>
      </div>

      {/* Wallet Connection */}
      <div className={styles.section}>
        <h4>Step 1: Connect Wallet</h4>
        <WalletConnector />
        {wallet.isConnected && (
          <div className={styles.successStatus}>
            <Check size={16} />
            Wallet connected and ready
          </div>
        )}
      </div>

      {/* Contract Summary */}
      <div className={styles.section}>
        <h4>Step 2: Review Contract</h4>
        <div className={styles.contractSummary}>
          <div className={styles.summaryItem}>
            <span className={styles.label}>Contract Name:</span>
            <span className={styles.value}>{contractName}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.label}>Code Size:</span>
            <span className={styles.value}>{(code.length / 1024).toFixed(2)} KB</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.label}>Network:</span>
            <span className={styles.value}>Hedera {wallet.network}</span>
          </div>
        </div>

        {/* Code Preview */}
        <div className={styles.codePreview}>
          <button
            className={styles.toggleCodeBtn}
            onClick={() => setShowCode(!showCode)}
          >
            {showCode ? '▼ Hide Code' : '▶ Show Code'}
          </button>

          {showCode && (
            <div className={styles.codeBox}>
              <pre>{code}</pre>
              <button className={styles.copyBtn} onClick={handleCopyCode}>
                {copiedCode ? (
                  <>
                    <Check size={14} />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    Copy Code
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Deploy Button */}
      {!deploymentResult?.success && (
        <div className={styles.section}>
          <h4>Step 3: {constructorInputs.length > 0 ? 'Configure & Deploy' : 'Deploy'}</h4>

          {/* Constructor Arguments Form */}
          {constructorInputs.length > 0 && (
            <div className={styles.constructorArgs}>
              <p className={styles.argsHint}>
                This contract requires constructor parameters:
              </p>
              {constructorInputs.map((inp) => (
                <div key={inp.name} className={styles.argField}>
                  <label className={styles.argLabel}>
                    <span className={styles.argName}>{inp.name}</span>
                    <span className={styles.argType}>{inp.type}</span>
                  </label>
                  <input
                    className={styles.argInput}
                    type={inp.type.startsWith('uint') || inp.type.startsWith('int') ? 'text' : 'text'}
                    value={argValues[inp.name] ?? ''}
                    onChange={(e) => handleArgChange(inp.name, e.target.value)}
                    placeholder={`Enter ${inp.name} (${inp.type})`}
                    disabled={isDeploying}
                  />
                </div>
              ))}
            </div>
          )}

          <button
            className={`${styles.deployBtn} ${!wallet.isConnected ? styles.disabled : ''}`}
            onClick={handleDeploy}
            disabled={!wallet.isConnected || isDeploying}
          >
            {isDeploying ? (
              <>
                <Loader size={16} className={styles.spinner} />
                Deploying...
              </>
            ) : (
              <>
                <Rocket size={16} />
                Deploy to Hedera {wallet.network}
              </>
            )}
          </button>
          {!wallet.isConnected && (
            <p className={styles.warningText}>
              <AlertCircle size={14} />
              Connect your wallet to deploy
            </p>
          )}
        </div>
      )}

      {/* Deployment Results */}
      {deploymentResult && (
        <div className={styles.section}>
          <h4>Deployment Results</h4>
          {deploymentResult.success ? (
            <div className={styles.successResult}>
              <Check size={20} />
              <div>
                <p className={styles.resultTitle}>✅ Deployment Successful!</p>
                <div className={styles.resultItems}>
                  <div className={styles.resultItem}>
                    <span className={styles.label}>Contract Address:</span>
                    <a
                      href={`https://hashscan.io/${wallet.network}/contract/${deploymentResult.contractAddress}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.explorerLink}
                    >
                      <code className={styles.contractAddress}>
                        {deploymentResult.contractAddress}
                      </code>
                    </a>
                    <button
                      className={styles.copyAddressBtn}
                      onClick={() => {
                        navigator.clipboard.writeText(deploymentResult.contractAddress);
                        toast.success('Address copied');
                      }}
                    >
                      <Copy size={12} />
                    </button>
                  </div>
                  <div className={styles.resultItem}>
                    <span className={styles.label}>Transaction Hash:</span>
                    <a
                      href={`https://hashscan.io/${wallet.network}/transaction/${deploymentResult.transactionHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.explorerLink}
                    >
                      View on HashScan →
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className={styles.errorResult}>
              <AlertCircle size={20} />
              <div>
                <p className={styles.resultTitle}>❌ Deployment Failed</p>
                <p className={styles.errorMessage}>{deploymentResult.error}</p>
              </div>
            </div>
          )}

          <button
            className={styles.resetBtn}
            onClick={() => setDeploymentResult(null)}
          >
            Try Again
          </button>
        </div>
      )}
    </div>
  );
}
