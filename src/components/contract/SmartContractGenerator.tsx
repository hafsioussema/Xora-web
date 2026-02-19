import React, { useEffect, useRef, useState } from 'react';
import styles from './SmartContractGenerator.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
const STREAM_TOKEN_DELAY_MS = 25;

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
  const [streamedCode, setStreamedCode] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isExpertMode, setIsExpertMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('isExpertMode') === 'true';
    }
    return false;
  });
  const tokenQueueRef = useRef<string[]>([]);
  const streamTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const handleToggleMode = (expert: boolean) => {
    setIsExpertMode(expert);
    localStorage.setItem('isExpertMode', String(expert));
  };

  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      if (streamTimerRef.current) {
        clearInterval(streamTimerRef.current);
      }
    };
  }, []);

  const enqueueToken = (token: string) => {
    tokenQueueRef.current.push(token);

    if (!streamTimerRef.current) {
      streamTimerRef.current = setInterval(() => {
        const nextToken = tokenQueueRef.current.shift();
        if (nextToken !== undefined) {
          setStreamedCode((prev) => prev + nextToken);
          return;
        }

        if (!streamingRef.current) {
          clearInterval(streamTimerRef.current as ReturnType<typeof setInterval>);
          streamTimerRef.current = null;
        }
      }, STREAM_TOKEN_DELAY_MS);
    }
  };

  const resetStreamingState = () => {
    tokenQueueRef.current = [];
    streamingRef.current = false;
    setIsStreaming(false);
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
  };

  const cancelStreaming = (reason: string) => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    streamingRef.current = false;
    setIsStreaming(false);
    setProgress({ step: 'error', message: reason });
  };

  const updateProgressFromEvent = (eventData: any) => {
    let step: GenerationProgress['step'] = 'generating';

    switch (eventData.step) {
      case 'analysis':
        step = 'analyzing';
        break;
      case 'compilation':
        step = 'compiling';
        break;
      case 'error':
        step = 'error';
        break;
      case 'codegen':
      case 'iteration':
      case 'code_stream':
      default:
        step = 'generating';
        break;
    }

    setProgress({
      step,
      message: eventData.message || 'Generating...',
      iteration: eventData.iteration,
      totalIterations: eventData.totalIterations,
    });
  };

  const handleSseEvent = (rawEvent: string) => {
    const lines = rawEvent.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];

    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(':')) {
        return;
      }
      if (trimmed.startsWith('event:')) {
        eventName = trimmed.slice('event:'.length).trim();
        return;
      }
      if (trimmed.startsWith('data:')) {
        dataLines.push(trimmed.slice('data:'.length).trim());
      }
    });

    const dataText = dataLines.join('\n');
    let payload: any = dataText;
    try {
      payload = JSON.parse(dataText);
    } catch {
      // Keep raw payload for non-JSON data
    }

    if (eventName === 'progress') {
      updateProgressFromEvent(payload);
      return;
    }

    if (eventName === 'code') {
      if (payload?.token) {
        enqueueToken(payload.token);
      }
      return;
    }

    if (eventName === 'done') {
      const finalResponse = payload?.response;
      if (finalResponse) {
        setResponse(finalResponse);
        setProgress({
          step: finalResponse.success ? 'success' : 'error',
          message: finalResponse.success
            ? `✅ Contract generated successfully in ${finalResponse.codeGeneration?.totalIterations} iteration(s)`
            : `❌ Generation failed after ${finalResponse.codeGeneration?.totalIterations} iterations`,
          totalIterations: finalResponse.codeGeneration?.totalIterations,
        });
      }
      streamingRef.current = false;
      setIsStreaming(false);
      abortRef.current = null;
      return;
    }

    if (eventName === 'error') {
      setProgress({
        step: 'error',
        message: payload?.message || 'Streaming error',
      });
      streamingRef.current = false;
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setProgress({ step: 'error', message: 'Please enter a prompt' });
      return;
    }

    try {
      if (abortRef.current) {
        abortRef.current.abort();
      }

      resetStreamingState();
      setResponse(null);
      setStreamedCode('');
      setShowCode(true); // Don't show code immediately, wait for response
      setIsStreaming(true); // Keep loading state
      streamingRef.current = true;
      setProgress({ step: 'analyzing', message: 'Analyzing and generating smart contract...' });

      abortRef.current = new AbortController();

      // Use the synchronous endpoint as the backend does not support streaming
      const res = await fetch(`${API_URL}/api/integration/analyze-and-generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          maxIterations: 3,
        }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) {
        throw new Error(`Server returned ${res.status}: ${res.statusText}`);
      }

      const data = await res.json();

      // Simulate the 'done' event from the stream
      if (data && data.success) {
        setResponse(data);
        setProgress({
          step: 'success',
          message: `✅ Contract generated successfully in ${data.codeGeneration?.totalIterations || 1} iteration(s)`,
          totalIterations: data.codeGeneration?.totalIterations,
        });
        // If there is code, show it
        if (data.codeGeneration?.code) {
          setShowCode(true);
        }
      } else {
        throw new Error(data.message || 'Generation failed');
      }

    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        cancelStreaming('Generation canceled');
        resetStreamingState();
        abortRef.current = null;
        return;
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setProgress({ step: 'error', message: `Error: ${errorMessage}` });
      resetStreamingState();
      abortRef.current = null;
    } finally {
      setIsStreaming(false);
      streamingRef.current = false;
    }
  };

  const handleCancel = () => {
    cancelStreaming('Generation canceled');
    resetStreamingState();
  };

  const handleCopyCode = () => {
    const codeToCopy = response?.codeGeneration?.code || streamedCode;
    if (!codeToCopy) {
      return;
    }
    navigator.clipboard.writeText(codeToCopy);
    alert('Code copied to clipboard!');
  };

  const handleDownload = () => {
    const codeToDownload = response?.codeGeneration?.code || streamedCode;
    if (!codeToDownload) {
      return;
    }
    const contractName = response?.codeGeneration?.blueprint?.contractName || 'GeneratedContract';
    const element = document.createElement('a');
    const file = new Blob([codeToDownload], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = `${contractName}.sol`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <h1>🤖 Smart Contract AI Generator</h1>
        <div className={styles.modeToggle}>
          <button
            className={`${styles.modeTab} ${!isExpertMode ? styles.modeTabActive : ''}`}
            onClick={() => handleToggleMode(false)}
          >
            ⚡ Simple
          </button>
          <button
            className={`${styles.modeTab} ${isExpertMode ? styles.modeTabActive : ''}`}
            onClick={() => handleToggleMode(true)}
          >
            🔧 Expert
          </button>
        </div>
      </div>

      {/* Input Section */}
      <div className={styles.inputSection}>
        <textarea
          className={styles.textarea}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe your smart contract... e.g., 'Create an ERC20 token with mint and burn functions'"
          rows={4}
        />
        <div className={styles.actionsRow}>
          <button
            className={styles.button}
            onClick={handleGenerate}
            disabled={isStreaming || (progress.step !== 'idle' && progress.step !== 'success' && progress.step !== 'error')}
          >
            {progress.step === 'idle' ? 'Generate Contract' : 'Generating...'}
          </button>
          {isStreaming && (
            <button className={styles.secondaryButton} onClick={handleCancel}>
              Cancel
            </button>
          )}
          <span className={styles.helperText}>Streaming words in real time</span>
        </div>
      </div>

      {/* Progress Section (expert-only iteration details) */}
      {progress.step !== 'idle' && (
        <div className={`${styles.progress} ${styles[progress.step]}`}>
          <p>{progress.message}</p>
          {isExpertMode && progress.iteration && progress.totalIterations && (
            <p>Iteration: {progress.iteration}/{progress.totalIterations}</p>
          )}
          {isStreaming && (
            <div className={styles.statusRow}>
              <span className={styles.streamingDot} />
              <span className={styles.statusText}>Live streaming</span>
            </div>
          )}
        </div>
      )}

      {/* Response Section */}
      {(response || streamedCode) && (
        <div className={styles.responseSection}>
          {response && (
            <>
              <h2>Generated Contract: {response.codeGeneration?.blueprint?.contractName}</h2>

              {/* Blueprint Details (expert-only) */}
              {isExpertMode && (
                <div className={styles.blueprintMeta}>
                  <p><strong>Description:</strong> {response.codeGeneration?.blueprint?.description}</p>
                  <p><strong>Confidence:</strong> {response.codeGeneration?.blueprint?.confidence}%</p>
                  <p><strong>Inheritance:</strong> {response.codeGeneration?.blueprint?.inheritance?.join(', ') || 'None'}</p>
                  <p><strong>Functions:</strong> {response.codeGeneration?.blueprint?.functions?.length || 0}</p>
                  <p><strong>Events:</strong> {response.codeGeneration?.blueprint?.events?.length || 0}</p>
                </div>
              )}

              {/* AI Analysis Panel (expert-only) */}
              {isExpertMode && response.analysis && (
                <div className={styles.analysisPanel}>
                  <h3>🔍 AI Analysis</h3>
                  <p className={styles.analysisSummary}>{response.analysis.summary}</p>
                  <div className={styles.analysisGrid}>
                    {response.analysis.features?.length > 0 && (
                      <div className={styles.analysisCard}>
                        <h4>⚡ Features</h4>
                        <ul>
                          {response.analysis.features.map((f: string, i: number) => (
                            <li key={i}>{f}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {response.analysis.risks?.length > 0 && (
                      <div className={`${styles.analysisCard} ${styles.risksCard}`}>
                        <h4>⚠️ Risks</h4>
                        <ul>
                          {response.analysis.risks.map((r: string, i: number) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {response.analysis.suggestions?.length > 0 && (
                      <div className={`${styles.analysisCard} ${styles.suggestionsCard}`}>
                        <h4>💡 Suggestions</h4>
                        <ul>
                          {response.analysis.suggestions.map((s: string, i: number) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {response.analysis.advice?.length > 0 && (
                      <div className={`${styles.analysisCard} ${styles.adviceCard}`}>
                        <h4>📋 Advice</h4>
                        <ul>
                          {response.analysis.advice.map((a: string, i: number) => (
                            <li key={i}>{a}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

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
                {streamedCode || response?.codeGeneration?.code}
              </pre>
            )}
            <div className={styles.codeActions}>
              <button onClick={handleCopyCode}>Copy Code</button>
              <button onClick={handleDownload}>Download .sol</button>
            </div>
          </div>

          {/* Iterations & Compilation (expert-only) */}
          {isExpertMode && response && (
            <>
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
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default SmartContractGenerator;
