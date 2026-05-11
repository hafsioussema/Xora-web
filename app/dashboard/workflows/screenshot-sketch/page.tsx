'use client';

import {
  DefaultQuickActions,
  Tldraw,
  TldrawUiMenuActionItem,
  type TLUiComponents,
  type TLUiOverrides,
  useCanRedo,
  useCanUndo,
} from 'tldraw';
import 'tldraw/tldraw.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/auth';
import { useHederaWeb3 } from '@/context/hedera-web3';
import { workflowsApi, extractPaymentRequirement } from '@/lib/api/workflows';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import { N8nCanvasPreview } from '@/components/workflow/N8nCanvasPreview';
import WorkflowPageNav from '@/components/workflow/WorkflowPageNav';
import { getApiOrigin } from '@/lib/runtime-config';

import {
  CheckCircle2,
  ImagePlus,
  PencilLine,
  Upload,
} from 'lucide-react';
import styles from '../workflows.module.css';

type TabType = 'screenshot' | 'sketch';
type DrawingTool = 'pen' | 'line' | 'arrow' | 'rect' | 'circle' | 'text' | 'eraser';

interface Step {
  id: string;
  description: string;
  nodeType: string;
}

interface WorkflowNode {
  id: string;
  name: string;
  type: string;
  typeVersion?: number;
  position?: [number, number];
  parameters?: Record<string, any>;
}

interface AnalysisData {
  detectedSteps: Array<{
    id?: string;
    order?: number;
    stepNumber?: number;
    description: string;
    suggestedNodeType: string;
    detectedServices?: string[];
  }>;
  overallStructureConfidence: 'clear' | 'unclear' | 'corrupted' | string;
  qualityIssues?: string[];
  rawDescription?: string;
  sourceType?: 'screenshot' | 'sketch';
}

interface WorkflowPreviewDto {
  workflow: {
    name: string;
    nodes: WorkflowNode[];
    connections?: Record<string, any>;
    settings?: Record<string, any>;
  };
  analysis: AnalysisData;
  correctionsMade: boolean;
  suggestedIntegrations: string[];
  analysisTier?: string;
}

const MOCK_SIGNATURE_PAIRS = [
  ['n8n-nodes-base.twilio', 'Send WhatsApp message'],
  ['n8n-nodes-base.mongodb', 'Save to database'],
] as const;

const isLikelyMockResponse = (preview?: WorkflowPreviewDto): boolean => {
  const nodes = preview?.workflow?.nodes || [];
  if (nodes.length !== 2) return false;

  return MOCK_SIGNATURE_PAIRS.every(([type, fragment], idx) => {
    const node = nodes[idx];
    if (!node) return false;
    return node.type === type && (node.name || '').includes(fragment);
  });
};

interface AnalysisResult {
  steps: Step[];
  previewPayload?: WorkflowPreviewDto;
  workflow?: {
    nodes: WorkflowNode[];
    connections?: Record<string, any>;
  };
  sourceType?: 'screenshot' | 'sketch';
  analysisTier?: string;
  detectedServices: string[];
  qualityScore: number;
  ambiguities?: string[];
}

type ApiErrorLike = {
  code?: string;
  message?: string;
  detail?: string;
  retryAfter?: string;
};

const mapAnalysisErrorMessage = (error: unknown): string => {
  const maybe = error as {
    response?: { data?: ApiErrorLike; status?: number };
    message?: string;
  };
  const data = maybe?.response?.data;
  const code = String(data?.code || '').toUpperCase();

  if (code === 'PROVIDER_UNAVAILABLE') {
    return data?.detail || 'AI provider is temporarily unavailable. Please retry shortly.';
  }
  if (code === 'PROVIDER_RATE_LIMIT') {
    return `AI provider rate limit reached. Please retry in ${data?.retryAfter || 'a moment'}.`;
  }
  if (code === 'PROVIDER_QUOTA_EXCEEDED') {
    return 'AI provider quota exceeded. Please retry later or switch provider configuration.';
  }
  if (code === 'INVALID_API_KEY') {
    return data?.detail || 'AI provider authentication failed. Please verify provider credentials.';
  }
  if (code === 'PROVIDER_PERMISSION_DENIED') {
    return data?.detail || 'AI provider permission denied. Please verify required scopes.';
  }

  return data?.detail || data?.message || maybe?.message || 'Unknown error';
};

const sketchUiOverrides: TLUiOverrides = {
  actions(editor, actions) {
    return {
      ...actions,
      'clear-canvas': {
        id: 'clear-canvas',
        icon: 'trash',
        label: 'Clear canvas',
        onSelect() {
          const idsValue =
            typeof editor.getCurrentPageShapeIds === 'function'
              ? editor.getCurrentPageShapeIds()
              : [];
          const shapeIds = Array.isArray(idsValue) ? idsValue : Array.from(idsValue ?? []);

          if (shapeIds.length === 0) {
            return;
          }

          editor.select(...shapeIds);
          editor.markHistoryStoppingPoint('clear-canvas');
          editor.deleteShapes(shapeIds);
          editor.selectNone();
        },
      },
    };
  },
};

function SketchQuickActions() {
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();

  return (
    <DefaultQuickActions>
      <TldrawUiMenuActionItem actionId="undo" disabled={!canUndo} />
      <TldrawUiMenuActionItem actionId="redo" disabled={!canRedo} />
      <TldrawUiMenuActionItem actionId="clear-canvas" />
    </DefaultQuickActions>
  );
}

const sketchUiComponents: TLUiComponents = {
  QuickActions: SketchQuickActions,
};

const DIRECT_API_BASE = getApiOrigin()
  .replace(/\/$/, '')
  .replace(/\/api$/, '');

const SCREENSHOT_ANALYSIS_MIN_PCT = 16;
const SCREENSHOT_ANALYSIS_MAX_PCT = 55;
const SKETCH_ANALYSIS_MIN_PCT = 15;
const SKETCH_ANALYSIS_MAX_PCT = 50;


function SketchEditor({ onMount }: { onMount: any }) {
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: 14,
        overflow: 'hidden',
        height: 400,
        position: 'relative'
      }}>
        <Tldraw onMount={onMount} overrides={sketchUiOverrides} components={sketchUiComponents} />
      </div>
    </div>
  )
}

function ScreenshotSketchPage() {
  const router = useRouter();
  const { token } = useAuthStore();
  const { getAccountBalance } = useHederaWeb3();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<TabType>('screenshot');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [analysisEstimatedPct, setAnalysisEstimatedPct] = useState<number | null>(null);
  const [analysisBalance, setAnalysisBalance] = useState<number | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [showBuyCoins, setShowBuyCoins] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [editor, setEditor] = useState<any>(null);

  const getEditorShapes = useCallback((editorInstance: any): any[] => {
    if (!editorInstance) return [];

    if (typeof editorInstance.getCurrentPageShapes === 'function') {
      const shapes = editorInstance.getCurrentPageShapes();
      return Array.isArray(shapes) ? shapes : [];
    }

    if (typeof editorInstance.getCurrentPageShapeIds === 'function' && typeof editorInstance.getShape === 'function') {
      const idsValue = editorInstance.getCurrentPageShapeIds();
      const ids = Array.isArray(idsValue) ? idsValue : Array.from(idsValue ?? []);
      return ids
        .map((id) => editorInstance.getShape(id))
        .filter(Boolean);
    }

    return [];
  }, []);

  const handleEditorMount = (nextEditor: any) => {
    setEditor(nextEditor);
  };


  const setUploaded = useCallback((file: File | null) => {
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('File size must be less than 5MB');
      return;
    }

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      alert('File must be PNG, JPG, or WebP');
      return;
    }

    setUploadedFile(file);
    const reader = new FileReader();
    reader.onload = (event) => setPreviewUrl(String(event.target?.result || ''));
    reader.readAsDataURL(file);
  }, []);

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setUploaded(e.currentTarget.files?.[0] || null);
    },
    [setUploaded]
  );

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    setUploadedFile(null);
    setPreviewUrl('');
    setDragActive(false);
  };

  const getSketchBlob = async (): Promise<Blob> => {
    if (!editor) throw new Error('Editor is not available');

    const shapeIds =
      typeof editor.getCurrentPageShapeIds === 'function'
        ? Array.from(editor.getCurrentPageShapeIds())
        : getEditorShapes(editor)
            .map((shape) => shape?.id)
            .filter(Boolean);

    if (typeof editor.toImage === 'function') {
      try {
        const imageResult = await editor.toImage(shapeIds, {
          format: 'png',
          background: true,
          scale: 2,
        });

        if (imageResult?.blob instanceof Blob) {
          return imageResult.blob;
        }
      } catch {
        // Fall back below
      }
    }

    if (typeof editor.getSvgString === 'function') {
      let svgMarkup = '';
      try {
        svgMarkup = await editor.getSvgString(shapeIds, { scale: 2, background: true });
      } catch {
        svgMarkup = await editor.getSvgString([], { scale: 2, background: true });
      }

      if (!svgMarkup) {
        throw new Error('Could not export sketch from editor');
      }

      const svgBase64 = window.btoa(
        encodeURIComponent(svgMarkup).replace(/%([0-9A-F]{2})/g, (_, hex) =>
          String.fromCharCode(parseInt(hex, 16))
        )
      );
      const image = new window.Image();
      image.crossOrigin = 'anonymous';

      return new Promise((resolve, reject) => {
        image.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = image.width || 1200;
          canvas.height = image.height || 800;
          const ctx = canvas.getContext('2d');

          if (!ctx) {
            reject(new Error('Could not create canvas context'));
            return;
          }

          ctx.drawImage(image, 0, 0);
          canvas.toBlob((blob) => {
            if (!blob) {
              reject(new Error('Unable to create blob from sketch canvas'));
              return;
            }
            resolve(blob);
          }, 'image/png');
        };

        image.onerror = () => reject(new Error('Failed to render exported sketch image'));
        image.src = `data:image/svg+xml;base64,${svgBase64}`;
      });
    }

    throw new Error('Sketch export is not supported by this editor build');
  };

  const canAnalyze =
    !isAnalyzing &&
    ((activeTab === 'screenshot' && Boolean(uploadedFile)) ||
      (activeTab === 'sketch' && Boolean(editor)));
  const analyzeFallbackRange =
    activeTab === 'screenshot'
      ? `${SCREENSHOT_ANALYSIS_MIN_PCT}-${SCREENSHOT_ANALYSIS_MAX_PCT}`
      : `${SKETCH_ANALYSIS_MIN_PCT}-${SKETCH_ANALYSIS_MAX_PCT}`;

  useEffect(() => {
    if (!token) {
      setAnalysisEstimatedPct(null);
      return;
    }

    const shouldEstimateScreenshot = activeTab === 'screenshot' && Boolean(uploadedFile);
    const shouldEstimateSketch = activeTab === 'sketch' && Boolean(editor);
    if (!shouldEstimateScreenshot && !shouldEstimateSketch) {
      setAnalysisEstimatedPct(null);
      return;
    }

    const timeout = setTimeout(async () => {
      try {
        const estimate = shouldEstimateScreenshot
          ? await workflowsApi.estimateScreenshotAnalyze(uploadedFile?.name || 'screenshot', token)
          : await workflowsApi.estimateSketchAnalyze('sketch', token);

        setAnalysisEstimatedPct(estimate.estimatedPct);
        setAnalysisBalance(estimate.currentBalance);
      } catch {
        // Best-effort estimate for button label
      }
    }, 350);

    return () => clearTimeout(timeout);
  }, [activeTab, editor, token, uploadedFile]);

  const analyzeWithFallback = async (endpoint: string, formData: FormData, authToken?: string): Promise<Response> => {
    const proxyEndpoint = endpoint;
    const directEndpoint = `${DIRECT_API_BASE}${endpoint}`;
    const targets = [proxyEndpoint, directEndpoint];
    let lastError: Error | null = null;

    for (let index = 0; index < targets.length; index += 1) {
      const target = targets[index];

      try {
        const response = await fetch(target, {
          method: 'POST',
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
          body: formData,
        });

        if (response.ok) {
          return response;
        }

        const errorText = await response.text();
        let errorDetail = errorText;

        try {
          const errorJson = JSON.parse(errorText);
          errorDetail = errorJson.detail || errorJson.message || errorText;

          if (response.status === 402) {
            const paymentError: any = new Error(errorDetail || 'Payment required');
            paymentError.response = {
              status: 402,
              data: errorJson,
            };
            throw paymentError;
          }
        } catch {
          // Keep raw text when response is not JSON
        }

        if (response.status === 402) {
          const paymentError: any = new Error(errorDetail || 'Payment required');
          paymentError.response = {
            status: 402,
            data: {
              message: 'Insufficient PCT balance',
              detail: errorDetail,
            },
          };
          throw paymentError;
        }

        if (response.status === 429) {
          throw new Error('API quota exceeded. Please try again later.');
        }

        const shouldRetryWithDirectBackend =
          index < targets.length - 1 && response.status >= 500;

        if (shouldRetryWithDirectBackend) {
          console.warn(`⚠️ Proxy request failed (${response.status}). Retrying direct backend...`);
          continue;
        }

        throw new Error(mapAnalysisErrorMessage({
          response: {
            status: response.status,
            data: (() => {
              try {
                return JSON.parse(errorText);
              } catch {
                return { message: errorDetail };
              }
            })(),
          },
          message: errorDetail,
        }));
      } catch (error) {
        const normalizedError =
          error instanceof Error ? error : new Error(typeof error === 'string' ? error : 'Unknown error');

        lastError = normalizedError;

        const isNetworkFailure = /socket hang up|econnreset|failed to fetch|networkerror/i.test(
          normalizedError.message,
        );
        const canRetry = index < targets.length - 1;

        if (canRetry && isNetworkFailure) {
          console.warn('⚠️ Network/proxy failure. Retrying direct backend...', normalizedError.message);
          continue;
        }

        throw normalizedError;
      }
    }

    throw lastError || new Error('Analysis failed');
  };

  const handleAnalyze = async () => {
    if (activeTab === 'screenshot' && !uploadedFile) {
      alert('Please upload a screenshot first');
      return;
    }

    if (!token) {
      alert('You must be logged in to run AI analysis.');
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const formData = new FormData();
      let endpoint = '/api/ai/screenshot/analyze';
      const isScreenshotMode = activeTab === 'screenshot';

      const estimate = isScreenshotMode
        ? await workflowsApi.estimateScreenshotAnalyze(uploadedFile?.name || 'screenshot', token)
        : await workflowsApi.estimateSketchAnalyze('sketch', token);

      setAnalysisEstimatedPct(estimate.estimatedPct);
      setAnalysisBalance(estimate.currentBalance);

      if (!estimate.canAffordMinimum) {
        setAnalysisError(
          `Insufficient PCT balance: ${estimate.currentBalance} available, ${estimate.minimumPct} minimum required.`,
        );
        setShowBuyCoins(true);
        return;
      }

      if (isScreenshotMode) {
        formData.append('file', uploadedFile as File);
      } else {
        endpoint = '/api/ai/sketch/analyze';
        const blob = await getSketchBlob();
        formData.append('file', blob, 'sketch.png');
      }

      console.log('📤 Request sent, waiting for response...');

      const response = await analyzeWithFallback(endpoint, formData, token);
      const data = (await response.json()) as WorkflowPreviewDto;

      const transformedResult: AnalysisResult = {
        steps: data.analysis.detectedSteps.map((step, index) => ({
          id: step.id || `step-${step.order || step.stepNumber || index + 1}`,
          description: step.description,
          nodeType: step.suggestedNodeType,
        })),
        previewPayload: data,
        workflow: {
          nodes: data.workflow?.nodes || [],
          connections: data.workflow?.connections || {},
        },
        sourceType: (data.analysis?.sourceType as 'screenshot' | 'sketch') || activeTab,
        analysisTier: data.analysisTier,
        detectedServices: data.suggestedIntegrations || [],
        qualityScore:
          data.analysis.overallStructureConfidence === 'clear'
            ? 0.9
            : data.analysis.overallStructureConfidence === 'unclear'
              ? 0.6
              : 0.3,
        ambiguities: data.analysis.qualityIssues,
      };

      if (isLikelyMockResponse(data)) {
        const mockWarning =
          'You are currently on mock Moondream output. Different inputs will return the same preview until real Moondream/Gemini is enabled.';
        transformedResult.ambiguities = [...(transformedResult.ambiguities || []), mockWarning];
      }

      setAnalysisResult(transformedResult);
    } catch (error) {
      console.error('Analysis error:', error);
      const payment = extractPaymentRequirement(error as any);
      if (payment.isPaymentRequired) {
        setAnalysisError(payment.detail || payment.message);
        setShowBuyCoins(true);
      } else {
        setAnalysisError(`Failed to analyze: ${mapAnalysisErrorMessage(error)}`);
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const resetAll = () => {
    setAnalysisResult(null);
    setShowSuccess(false);
    setUploadedFile(null);
    setPreviewUrl('');
    setDragActive(false);
    if (editor && typeof editor.clear === 'function') {
      editor.clear();
    }
  };

  const handleCreateWorkflow = async () => {
    if (!analysisResult) return;

    try {
      if (!token) {
        alert('You must be logged in to create a workflow.');
        return;
      }

      const source = analysisResult.sourceType || activeTab;
      const inferredTier = analysisResult.analysisTier || 'degraded';
      const workflowName = `${source === 'sketch' ? 'Sketch' : 'Screenshot'} Workflow (${inferredTier})`;
      const payload = analysisResult.previewPayload;
      const applyResponse = await fetch(`${DIRECT_API_BASE}/api/ai/screenshot/apply`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: workflowName,
          analysis: payload?.analysis || {
            detectedSteps: analysisResult.steps.map((step, idx) => ({
              id: step.id,
              order: idx + 1,
              description: step.description,
              suggestedNodeType: step.nodeType,
              confidence: 'medium',
              detectedServices: analysisResult.detectedServices,
              ambiguities: [],
            })),
            overallStructureConfidence:
              analysisResult.qualityScore > 0.8
                ? 'clear'
                : analysisResult.qualityScore > 0.5
                  ? 'unclear'
                  : 'corrupted',
            qualityIssues: analysisResult.ambiguities || [],
            rawDescription: `${source} analysis preview`,
            sourceType: source,
          },
          workflow: payload?.workflow || analysisResult.workflow,
        }),
      });

      if (!applyResponse.ok) {
        const errText = await applyResponse.text();
        let errMessage = errText || 'Failed to create workflow';
        try {
          const errJson = JSON.parse(errText);
          errMessage = errJson?.message || errJson?.detail || errMessage;
        } catch {
          // Keep raw text
        }
        throw new Error(errMessage);
      }

      const created = await applyResponse.json();
      if (!created?.id && !created?.workflowId) {
        throw new Error('Workflow was not persisted');
      }

      setShowSuccess(true);
    } catch (error) {
      alert(`Failed to create workflow: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  if (showSuccess && analysisResult) {
    return (
      <div className={styles.shell}>
        <div className={styles.bgOrb1} />
        <div className={styles.bgOrb2} />
        <div className={styles.bgGrid} />

      <div className={styles.content}>
        <WorkflowPageNav
          onBack={() => router.push('/dashboard/workflows')}
          backLabel="Back to Workflows"
          currentLabel="Vision Builder"
        />
        <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              maxWidth: 760,
              margin: '40px auto 0',
              background: 'rgba(10, 14, 21, 0.82)',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              borderRadius: 22,
              padding: 32,
              textAlign: 'center',
              backdropFilter: 'blur(10px)',
            }}
          >
            <CheckCircle2 size={62} color="var(--neon-green)" style={{ marginBottom: 14 }} />
            <h1 className={styles.wizardTitle} style={{ marginBottom: 8 }}>Workflow Ready</h1>
            <p className={styles.wizardSubtitle} style={{ marginBottom: 22 }}>
              Your workflow has been generated from your {activeTab === 'screenshot' ? 'screenshot' : 'sketch'} input.
            </p>

            <div
              style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: 14,
                padding: 16,
                textAlign: 'left',
                marginBottom: 22,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span className={styles.reviewLabel}>Services</span>
                <span className={styles.reviewValue}>{analysisResult.detectedServices.join(', ') || 'N/A'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span className={styles.reviewLabel}>Steps</span>
                <span className={styles.reviewValue}>{analysisResult.steps.length}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className={styles.reviewLabel}>Quality</span>
                <span className={styles.reviewValue}>{Math.round(analysisResult.qualityScore * 100)}%</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={styles.btnBack}
                style={{
                  maxWidth: 220,
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                }}
                onClick={resetAll}
              >
                Create Another
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={styles.btnNext}
                style={{ maxWidth: 260 }}
                onClick={() => router.push('/dashboard/workflows')}
              >
                Go To Dashboard
              </motion.button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  if (analysisResult) {
    return (
      <div className={styles.shell}>
        <div className={styles.bgOrb1} />
        <div className={styles.bgOrb2} />
        <div className={styles.bgGrid} />

      <div className={styles.content}>
        <div style={{ maxWidth: 900, margin: '0 auto' }}>
            <WorkflowPageNav
              onBack={resetAll}
              backLabel="Back"
              currentLabel="Analysis"
            />

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              style={{
                marginTop: 16,
                background: 'rgba(10, 14, 21, 0.84)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: 20,
                padding: 32,
                backdropFilter: 'blur(10px)',
              }}
            >
              <h2 className={styles.wizardTitle} style={{ marginBottom: 4 }}>Analysis Results</h2>
              <p className={styles.wizardSubtitle} style={{ marginBottom: 24 }}>
                Review the generated workflow preview before creating it.
              </p>

              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: 14,
                  padding: 20,
                  marginBottom: 24,
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
                  <div>
                    <div className={styles.reviewLabel} style={{ marginBottom: 8 }}>Detected Services</div>
                    <div className={styles.reviewValue}>{analysisResult.detectedServices.join(', ') || 'N/A'}</div>
                  </div>
                  <div>
                    <div className={styles.reviewLabel} style={{ marginBottom: 8 }}>Quality Score</div>
                    <div className={styles.reviewValue}>{Math.round(analysisResult.qualityScore * 100)}%</div>
                  </div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <div className={styles.reviewLabel} style={{ marginBottom: 6 }}>Analysis Tier</div>
                    <div className={styles.reviewValue}>
                      {analysisResult.analysisTier || 'gemini-rag-direct'}
                    </div>
                  </div>

                <div>
                  <div className={styles.reviewLabel} style={{ marginBottom: 8 }}>
                    Workflow Preview ({analysisResult.workflow?.nodes?.length || 0} nodes)
                  </div>
                  <N8nCanvasPreview
                    workflowJson={
                      analysisResult.previewPayload?.workflow || {
                        name: 'Generated Workflow',
                        nodes: analysisResult.workflow?.nodes || [],
                        connections: analysisResult.workflow?.connections || {},
                        settings: {},
                      }
                    }
                    height={360}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={styles.btnBack}
                  onClick={resetAll}
                >
                  Go Back
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={styles.btnNext}
                  onClick={handleCreateWorkflow}
                >
                  Create Workflow
                </motion.button>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <div className={styles.bgOrb1} />
      <div className={styles.bgOrb2} />
      <div className={styles.bgOrb3} />
      <div className={styles.bgGrid} />

      <div className={styles.content}>
        <div style={{ maxWidth: 980, margin: '0 auto' }}>
          <WorkflowPageNav
            onBack={() => router.push('/dashboard/workflows')}
            backLabel="Back to Workflows"
            currentLabel="Vision Builder"
          />

          <header style={{ marginBottom: 22 }}>
            <div className={styles.aiPageBadge}>VISION WORKFLOW BUILDER</div>
            <h1 className={styles.aiPageTitle} style={{ maxWidth: 720, marginTop: 14 }}>
              Upload Screenshot Or Draw Your Workflow
            </h1>
            <p className={styles.aiPageSubtitle}>
              Convert existing automations into editable n8n workflows in one flow.
            </p>
            {analysisEstimatedPct !== null && (
              <p className={styles.formHint} style={{ marginTop: 8 }}>
                Estimated charge: {analysisEstimatedPct} PCT
                {analysisBalance !== null ? ` • Balance: ${analysisBalance} PCT` : ''}
              </p>
            )}
            {analysisError && (
              <p className={styles.aiGlobalError} style={{ marginTop: 8 }}>
                {analysisError}
              </p>
            )}
          </header>

          <div
            style={{
              background: 'rgba(10, 14, 21, 0.82)',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              borderRadius: 20,
              padding: 18,
              backdropFilter: 'blur(10px)',
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 10,
                marginBottom: 16,
              }}
            >
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleTabChange('screenshot')}
                style={{
                  height: 44,
                  borderRadius: 12,
                  border: activeTab === 'screenshot' ? '1px solid rgba(0, 240, 255, 0.35)' : '1px solid rgba(255, 255, 255, 0.1)',
                  background:
                    activeTab === 'screenshot'
                      ? 'linear-gradient(135deg, rgba(0, 240, 255, 0.2), rgba(139, 92, 246, 0.16))'
                      : 'rgba(255, 255, 255, 0.02)',
                  color: activeTab === 'screenshot' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  transition: 'all 0.2s',
                }}
              >
                <ImagePlus size={17} /> Screenshot
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleTabChange('sketch')}
                style={{
                  height: 44,
                  borderRadius: 12,
                  border: activeTab === 'sketch' ? '1px solid rgba(0, 240, 255, 0.35)' : '1px solid rgba(255, 255, 255, 0.1)',
                  background:
                    activeTab === 'sketch'
                      ? 'linear-gradient(135deg, rgba(0, 240, 255, 0.2), rgba(139, 92, 246, 0.16))'
                      : 'rgba(255, 255, 255, 0.02)',
                  color: activeTab === 'sketch' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  transition: 'all 0.2s',
                }}
              >
                <PencilLine size={17} /> Sketch
              </motion.button>
            </div>

            <AnimatePresence mode="wait">
              {activeTab === 'screenshot' ? (
                <motion.div
                  key="screenshot"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  style={{ display: 'grid', gap: 12 }}
                >
                  {!previewUrl ? (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={(e) => {
                        e.preventDefault();
                        setDragActive(false);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragActive(false);
                        setUploaded(e.dataTransfer.files?.[0] || null);
                      }}
                      style={{
                        borderRadius: 16,
                        border: dragActive
                          ? '1px solid rgba(0, 240, 255, 0.55)'
                          : '1px dashed rgba(255, 255, 255, 0.22)',
                        background: dragActive
                          ? 'rgba(0, 240, 255, 0.08)'
                          : 'linear-gradient(180deg, rgba(255, 255, 255, 0.02), rgba(255, 255, 255, 0.01))',
                        minHeight: 300,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        cursor: 'pointer',
                        padding: 20,
                      }}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleFileInput}
                        style={{ display: 'none' }}
                      />

                      <div>
                        <motion.div animate={{ y: [0, -4, 0] }} transition={{ duration: 2, repeat: Infinity }}>
                          <Upload size={48} color="var(--neon-cyan)" style={{ marginBottom: 12, marginLeft: 'auto', marginRight: 'auto' }} />
                        </motion.div>
                        <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
                          Drop your screenshot here
                        </div>
                        <div style={{ color: 'var(--text-tertiary)', fontSize: 14 }}>
                          PNG, JPG, WebP up to 5MB
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div
                        style={{
                          border: '1px solid rgba(255, 255, 255, 0.1)',
                          borderRadius: 14,
                          overflow: 'hidden',
                          background: 'rgba(0, 0, 0, 0.35)',
                          position: 'relative',
                          minHeight: 380,
                        }}
                      >
                        <Image src={previewUrl} alt="Screenshot preview" fill className="object-contain" />
                      </div>

                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className={styles.btnBack}
                        style={{
                          height: 42,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                        }}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <ImagePlus size={16} /> Choose Another File
                      </motion.button>
                    </>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="sketch"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  style={{ display: 'grid', gap: 12 }}
                >
                  <SketchEditor onMount={handleEditorMount} />
                </motion.div>
              )}
            </AnimatePresence>

            <div
              style={{
                display: 'flex',
                gap: 12,
                justifyContent: 'flex-end',
                marginTop: 20,
                paddingTop: 16,
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={styles.btnBack}
                disabled={isAnalyzing}
                onClick={() => {
                  setActiveTab('screenshot');
                  setUploadedFile(null);
                  setPreviewUrl('');
                }}
              >
                Reset
              </motion.button>

              <motion.button
                whileHover={canAnalyze ? { scale: 1.02 } : {}}
                whileTap={canAnalyze ? { scale: 0.98 } : {}}
                className={styles.btnNext}
                disabled={!canAnalyze}
                onClick={handleAnalyze}
                style={{
                  opacity: canAnalyze ? 1 : 0.5,
                  cursor: canAnalyze ? 'pointer' : 'not-allowed',
                }}
              >
                {isAnalyzing ? 'Analyzing...' : `Analyze & Generate • ${analysisEstimatedPct ?? analyzeFallbackRange} PCT`}
              </motion.button>
            </div>
          </div>
        </div>
      </div>

      <BuyCoinsModal
        isOpen={showBuyCoins}
        onClose={() => setShowBuyCoins(false)}
        onPurchaseComplete={async () => {
          const balance = await getAccountBalance();
          setAnalysisBalance(Number(balance.pcttBalance || 0));
        }}
      />
    </div>
  );
}

export default ScreenshotSketchPage;
