'use client';

import { useState } from 'react';
import { ScreenshotUploadModal } from './ScreenshotUploadModal';
import { AnalysisPreviewModal } from './AnalysisPreviewModal';
import { AnalysisCorrectionModal } from './AnalysisCorrectionModal';
import { SketchEditorModal } from './SketchEditorModal';
import { workflowsApi } from '@/lib/api/workflows';
import { useAuthStore } from '@/context/auth';
import { useRouter } from 'next/navigation';

interface DetectedWorkflowStep {
  id: string;
  description: string;
  nodeType: string;
  suggestedServices?: string[];
  potentialIssues?: string[];
}

interface AnalysisData {
  steps: DetectedWorkflowStep[];
  detectedServices: string[];
  qualityScore: number;
  ambiguities?: string[];
}

interface WorkflowCreationWrapperProps {
  onWorkflowCreated?: (workflowId: string) => void;
}

export function WorkflowCreationWrapper({ onWorkflowCreated }: WorkflowCreationWrapperProps) {
  const router = useRouter();
  const { token } = useAuthStore();
  
  // Modal visibility states
  const [showScreenshotUpload, setShowScreenshotUpload] = useState(false);
  const [showSketchEditor, setShowSketchEditor] = useState(false);
  const [showAnalysisPreview, setShowAnalysisPreview] = useState(false);
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);

  // Analysis state
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisData | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Upload screenshot and analyze
  const handleScreenshotAnalyze = async (file: File, notes: string) => {
    if (!token) {
      setError('You must be logged in to analyze screenshots');
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('notes', notes);

      const response = await fetch('/api/ai/screenshot/analyze', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Failed to analyze screenshot');
      }

      const analysis: AnalysisData = await response.json();
      setCurrentAnalysis(analysis);
      setShowScreenshotUpload(false);
      setShowAnalysisPreview(true);
    } catch (err) {
      console.error('Analysis error:', err);
      setError(err instanceof Error ? err.message : 'Failed to analyze screenshot');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Analyze sketch
  const handleSketchAnalyze = async (sketchBlob: Blob) => {
    if (!token) {
      setError('You must be logged in to analyze sketches');
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', sketchBlob, 'sketch.png');

      const response = await fetch('/api/ai/sketch/analyze', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Failed to analyze sketch');
      }

      const analysis: AnalysisData = await response.json();
      setCurrentAnalysis(analysis);
      setShowSketchEditor(false);
      setShowAnalysisPreview(true);
    } catch (err) {
      console.error('Sketch analysis error:', err);
      setError(err instanceof Error ? err.message : 'Failed to analyze sketch');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Apply corrections and regenerate workflow
  const handleApplyCorrections = async (corrections: Record<string, any>) => {
    if (!token || !currentAnalysis) {
      setError('Invalid state for regeneration');
      return;
    }

    setIsRegenerating(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/screenshot/apply-corrections', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          originalAnalysis: currentAnalysis,
          corrections,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to regenerate workflow');
      }

      const newAnalysis: AnalysisData = await response.json();
      setCurrentAnalysis(newAnalysis);
      setShowCorrectionModal(false);
    } catch (err) {
      console.error('Regeneration error:', err);
      setError(err instanceof Error ? err.message : 'Failed to regenerate workflow');
    } finally {
      setIsRegenerating(false);
    }
  };

  // Create workflow from analysis
  const handleApplyWorkflow = async () => {
    if (!token || !currentAnalysis) {
      setError('Invalid state for workflow creation');
      return;
    }

    setIsApplying(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/screenshot/apply', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          analysis: currentAnalysis,
          name: `Workflow from ${currentAnalysis.steps.length} steps`,
          description: `Auto-generated workflow with ${currentAnalysis.detectedServices.join(', ')} integration`,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create workflow');
      }

      const result = await response.json();
      setShowAnalysisPreview(false);
      setCurrentAnalysis(null);

      // Callback
      if (onWorkflowCreated) {
        onWorkflowCreated(result.workflowId);
      } else {
        // Navigate to workflow editor
        router.push(`/dashboard/workflows/${result.workflowId}/edit`);
      }
    } catch (err) {
      console.error('Workflow creation error:', err);
      setError(err instanceof Error ? err.message : 'Failed to create workflow');
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <>
      {/* Screenshot Upload Modal */}
      <ScreenshotUploadModal
        isOpen={showScreenshotUpload}
        onClose={() => setShowScreenshotUpload(false)}
        onAnalyze={handleScreenshotAnalyze}
        isAnalyzing={isAnalyzing}
      />

      {/* Sketch Editor Modal */}
      <SketchEditorModal
        isOpen={showSketchEditor}
        onClose={() => setShowSketchEditor(false)}
        onAnalyze={handleSketchAnalyze}
        isAnalyzing={isAnalyzing}
      />

      {/* Analysis Preview Modal */}
      <AnalysisPreviewModal
        isOpen={showAnalysisPreview}
        onClose={() => setShowAnalysisPreview(false)}
        onEdit={() => setShowCorrectionModal(true)}
        onApply={handleApplyWorkflow}
        analysis={currentAnalysis}
        isLoading={isAnalyzing}
        isApplying={isApplying}
      />

      {/* Correction Modal */}
      <AnalysisCorrectionModal
        isOpen={showCorrectionModal}
        onClose={() => setShowCorrectionModal(false)}
        analysis={currentAnalysis || { steps: [], detectedServices: [] }}
        onApplyCorrections={handleApplyCorrections}
        isRegenerating={isRegenerating}
      />

      {/* Error Display */}
      {error && (
        <div
          style={{
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            background: 'rgba(255, 68, 68, 0.1)',
            border: '1px solid rgba(255, 68, 68, 0.3)',
            color: '#ff6b6b',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '0.9rem',
            zIndex: 999,
          }}
        >
          {error}
        </div>
      )}

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: '10px' }}>
        <button
          onClick={() => setShowScreenshotUpload(true)}
          style={{
            padding: '10px 16px',
            background: 'rgba(0, 255, 136, 0.1)',
            border: '1px solid rgba(0, 255, 136, 0.3)',
            color: '#00ff88',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '0.9rem',
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(0, 255, 136, 0.2)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(0, 255, 136, 0.1)';
          }}
        >
          📸 Upload Screenshot
        </button>
        <button
          onClick={() => setShowSketchEditor(true)}
          style={{
            padding: '10px 16px',
            background: 'rgba(0, 255, 136, 0.1)',
            border: '1px solid rgba(0, 255, 136, 0.3)',
            color: '#00ff88',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '0.9rem',
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(0, 255, 136, 0.2)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(0, 255, 136, 0.1)';
          }}
        >
          ✏️ Draw Sketch
        </button>
      </div>
    </>
  );
}
