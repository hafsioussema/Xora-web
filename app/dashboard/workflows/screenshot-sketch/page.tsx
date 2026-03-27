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
import { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import { useRouter } from 'next/navigation';

import {
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  PencilLine,
  Upload,
  Home,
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
    stepNumber: number;
    description: string;
    suggestedNodeType: string;
    detectedServices?: string[];
  }>;
  overallStructureConfidence: string;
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
}

interface AnalysisResult {
  steps: Step[];
  detectedServices: string[];
  qualityScore: number;
  ambiguities?: string[];
}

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
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<TabType>('screenshot');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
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

  const handleAnalyze = async () => {
    if (activeTab === 'screenshot' && !uploadedFile) {
      alert('Please upload a screenshot first');
      return;
    }

    setIsAnalyzing(true);

    try {
      const formData = new FormData();
      let endpoint = '/api/ai/screenshot/analyze';

      if (activeTab === 'screenshot') {
        formData.append('file', uploadedFile as File);
      } else {
        endpoint = '/api/ai/sketch/analyze';
        const blob = await getSketchBlob();
        formData.append('file', blob, 'sketch.png');
      }

      console.log('📤 Request sent, waiting for response...');

      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ API Error:', response.status, errorText);

        let errorDetail = errorText;
        try {
          const errorJson = JSON.parse(errorText);
          errorDetail = errorJson.detail || errorJson.message || errorText;
        } catch (e) {
          //
        }

        if (response.status === 429) {
          throw new Error(`API quota exceeded. Please try again tomorrow or use a paid API key.`);
        } else {
          throw new Error(`Analysis failed: ${errorDetail}`);
        }
      }

      const responseText = await response.text();
      const data = JSON.parse(responseText) as WorkflowPreviewDto;

      const transformedResult: AnalysisResult = {
        steps: data.analysis.detectedSteps.map((step) => ({
          id: `step-${step.stepNumber}`,
          description: step.description,
          nodeType: step.suggestedNodeType,
        })),
        detectedServices: data.suggestedIntegrations || [],
        qualityScore: data.analysis.overallStructureConfidence === 'high' ? 0.9 : data.analysis.overallStructureConfidence === 'medium' ? 0.6 : 0.3,
        ambiguities: data.analysis.qualityIssues,
      };

      setAnalysisResult(transformedResult);
    } catch (error) {
      console.error('Analysis error:', error);
      alert(`Failed to analyze: ${error instanceof Error ? error.message : 'Unknown error'}`);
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

  if (showSuccess && analysisResult) {
    return (
      <div className={styles.shell}>
        <div className={styles.bgOrb1} />
        <div className={styles.bgOrb2} />
        <div className={styles.bgGrid} />

        <div className={styles.content}>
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
            <motion.button
              whileHover={{ x: -4 }}
              className={styles.aiBackBtn}
              onClick={resetAll}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 14px',
                borderRadius: 10,
              }}
            >
              <ArrowLeft size={15} /> Back
            </motion.button>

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
                Review the detected workflow structure and make adjustments if needed.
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

                <div>
                  <div className={styles.reviewLabel} style={{ marginBottom: 8 }}>Detected Steps ({analysisResult.steps.length})</div>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {analysisResult.steps.map((step, idx) => (
                      <div
                        key={step.id}
                        style={{
                          background: 'rgba(255, 255, 255, 0.04)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          borderRadius: 10,
                          padding: 12,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                        }}
                      >
                        <div
                          style={{
                            background: 'var(--neon-cyan)',
                            color: '#000',
                            width: 28,
                            height: 28,
                            borderRadius: 6,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: 12,
                          }}
                        >
                          {idx + 1}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 3 }}>{step.nodeType}</div>
                          <div style={{ color: 'var(--text-primary)' }}>{step.description}</div>
                        </div>
                      </div>
                    ))}
                  </div>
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
                  onClick={() => setShowSuccess(true)}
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
          <div style={{ marginBottom: 18 }}>
            <motion.button
              whileHover={{ x: -4 }}
              className={styles.aiBackBtn}
              onClick={() => router.back()}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 16px',
                borderRadius: 10,
                border: '1px solid rgba(0, 240, 255, 0.3)',
                background: 'rgba(0, 240, 255, 0.08)',
              }}
            >
              <Home size={16} /> Back to Dashboard
            </motion.button>
          </div>

          <header style={{ marginBottom: 22 }}>
            <div className={styles.aiPageBadge}>VISION WORKFLOW BUILDER</div>
            <h1 className={styles.aiPageTitle} style={{ maxWidth: 720, marginTop: 14 }}>
              Upload Screenshot Or Draw Your Workflow
            </h1>
            <p className={styles.aiPageSubtitle}>
              Convert existing automations into editable n8n workflows in one flow.
            </p>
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
                {isAnalyzing ? 'Analyzing...' : 'Analyze & Generate'}
              </motion.button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ScreenshotSketchPage;
