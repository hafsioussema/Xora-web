import React, { useState } from 'react';
import styles from './SmartContractGenerator.module.css';

interface GenerationProgress {
  step: 'idle' | 'analyzing' | 'generating' | 'compiling' | 'success' | 'error';
  message: string;
  iteration?: number;
  totalIterations?: number;
}

export const SmartContractGenerator: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [progress, setProgress] = useState<GenerationProgress>({
    step: 'idle',
    message: 'Ready to generate',
  });
  const [response, setResponse] = useState<any>(null);
  const [showCode, setShowCode] = useState(false);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setProgress({ step: 'error', message: 'Please enter a prompt' });
      return;
    }

    try {
      setProgress({ step: 'analyzing', message: 'Analyzing your requirements...' });

      const res = await fetch('http://localhost:3000/api/integration/analyze-and-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          maxIterations: 3,
        }),
      });

      const data = await res.json();
      setResponse(data);

      if (data.success) {
        setProgress({
          step: 'success',
          message: `✅ Contract generated successfully in ${data.codeGeneration.totalIterations} iteration(s)`,
          totalIterations: data.codeGeneration.totalIterations,
        });
      } else {
        setProgress({
          step: 'error',
          message: `❌ Generation failed after ${data.codeGeneration.totalIterations} iterations`,
        });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setProgress({ step: 'error', message: `Error: ${errorMessage}` });
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(response?.codeGeneration?.code);
    alert('Code copied to clipboard!');
  };

  const handleDownload = () => {
    const element = document.createElement('a');
    const file = new Blob([response?.codeGeneration?.code], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = `${response?.codeGeneration?.blueprint?.contractName}.sol`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className={styles.container}>
      <h1>🤖 Smart Contract AI Generator</h1>

      {/* Input Section */}
      <div className={styles.inputSection}>
        <textarea
          className={styles.textarea}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe your smart contract... e.g., 'Create an ERC20 token with mint and burn functions'"
          rows={4}
        />
        <button
          className={styles.button}
          onClick={handleGenerate}
          disabled={progress.step !== 'idle' && progress.step !== 'success' && progress.step !== 'error'}
        >
          {progress.step === 'idle' ? 'Generate Contract' : 'Generating...'}
        </button>
      </div>

      {/* Progress Section */}
      {progress.step !== 'idle' && (
        <div className={`${styles.progress} ${styles[progress.step]}`}>
          <p>{progress.message}</p>
          {progress.iteration && progress.totalIterations && (
            <p>Iteration: {progress.iteration}/{progress.totalIterations}</p>
          )}
        </div>
      )}

      {/* Response Section */}
      {response && (
        <div className={styles.responseSection}>
          <h2>Generated Contract: {response.codeGeneration?.blueprint?.contractName}</h2>

          {/* Blueprint Details */}
          <div className={styles.blueprintMeta}>
            <p><strong>Description:</strong> {response.codeGeneration?.blueprint?.description}</p>
            <p><strong>Confidence:</strong> {response.codeGeneration?.blueprint?.confidence}%</p>
            <p><strong>Inheritance:</strong> {response.codeGeneration?.blueprint?.inheritance?.join(', ') || 'None'}</p>
            <p><strong>Functions:</strong> {response.codeGeneration?.blueprint?.functions?.length || 0}</p>
            <p><strong>Events:</strong> {response.codeGeneration?.blueprint?.events?.length || 0}</p>
          </div>

          {/* Code Preview */}
          <div className={styles.codeSection}>
            <div className={styles.codeHeader}>
              <h3>Solidity Code</h3>
              <button onClick={() => setShowCode(!showCode)}>
                {showCode ? 'Hide' : 'Show'}
              </button>
            </div>
            {showCode && (
              <pre className={styles.code}>
                {response.codeGeneration?.code}
              </pre>
            )}
            <div className={styles.codeActions}>
              <button onClick={handleCopyCode}>Copy Code</button>
              <button onClick={handleDownload}>Download .sol</button>
            </div>
          </div>

          {/* Iterations */}
          <div className={styles.iterations}>
            <h3>Generation Iterations ({response.codeGeneration?.totalIterations})</h3>
            {response.codeGeneration?.iterations?.map((iteration: any, idx: number) => (
              <div key={idx} className={`${styles.iteration} ${iteration.compilation.success ? styles.success : styles.error}`}>
                <p><strong>Iteration {iteration.iteration}:</strong></p>
                <p>Status: {iteration.compilation.success ? '✅ Success' : '❌ Error'}</p>
                {iteration.errors && iteration.errors.length > 0 && (
                  <p>Errors: {iteration.errors.map((e: any) => e.message).join(', ')}</p>
                )}
              </div>
            ))}
          </div>

          {/* Compilation Details */}
          {response.codeGeneration?.compilation && (
            <div className={styles.compilation}>
              <h3>Compilation Details</h3>
              <p><strong>Status:</strong> {response.codeGeneration.compilation.success ? '✅ Valid' : '❌ Failed'}</p>
              <p><strong>Compile Time:</strong> {response.codeGeneration.compilation.compileTime}ms</p>
              {response.codeGeneration.compilation.abi && (
                <p><strong>ABI Available:</strong> Yes ({response.codeGeneration.compilation.abi.length} chars)</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SmartContractGenerator;
