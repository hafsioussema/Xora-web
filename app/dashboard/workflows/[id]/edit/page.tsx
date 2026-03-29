'use client';

import { useEffect, useState, useRef } from 'react';
import { useAuthStore } from '@/context/auth';
import { workflowsApi, Workflow, extractPaymentRequirement } from '@/lib/api/workflows';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, Activity, Loader2, Sparkles, CheckCircle2, XCircle, Zap, Mic, Square, Brain } from 'lucide-react';
import { WorkflowEditor } from '@/components/workflow/WorkflowEditor';
import { WorkflowVersioning } from '@/components/workflow/WorkflowVersioning';
import { WorkflowAnalysisModal } from './components/WorkflowAnalysisModal';
import { generateWorkflowAnalysisPDF } from '@/lib/utils/pdf-generator';
import BuyCoinsModal from '@/app/dashboard/BuyCoinsModal';
import styles from './editor.module.css';

const WORKFLOW_ANALYSIS_MIN_PCT = 6;
const WORKFLOW_ANALYSIS_MAX_PCT = 20;
const WORKFLOW_AI_EDIT_MIN_PCT = 5;
const WORKFLOW_AI_EDIT_MAX_PCT = 18;

export default function EditWorkflowPage() {
  const { token } = useAuthStore();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [editorRefreshKey, setEditorRefreshKey] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantPendingSuggestion, setAssistantPendingSuggestion] = useState<string | null>(null);
  const [assistantStatus, setAssistantStatus] = useState<string | null>(null);
  const [editorLoadingState, setEditorLoadingState] = useState(false);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Analysis modal state
  const [showAnalysisModal, setShowAnalysisModal] = useState(false);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisEstimatedPct, setAnalysisEstimatedPct] = useState<number | null>(null);
  const [aiEditEstimatedPct, setAiEditEstimatedPct] = useState<number | null>(null);
  const [showBuyCoins, setShowBuyCoins] = useState(false);

  // Versioning state
  const [versioningKey, setVersioningKey] = useState(0);

  const handleExit = async (path: string) => {
    if (!token || !id) {
      router.push(path);
      return;
    }
    
    setIsSyncing(true);
    try {
      await workflowsApi.syncWorkflowFromN8n(id, token);
    } catch (error) {
      console.error('Failed to sync workflow before exit:', error);
    } finally {
      setIsSyncing(false);
      router.push(path);
    }
  };

  // Voice Recording Functions
  const startVoiceRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        setTranscribingVoice(true);
        try {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
          const result = await workflowsApi.transcribeVoiceCommand(audioBlob, token!);
          setInstruction(result.text);
        } catch (error: any) {
          setAssistantStatus(error?.response?.data?.message || 'Transcription failed');
        } finally {
          setTranscribingVoice(false);
        }
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      mediaRecorderRef.current = mediaRecorder;
      setIsRecording(true);
    } catch (error) {
      setAssistantStatus('Microphone access denied');
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  // Analysis Handlers
  const handleAnalyzeWorkflow = async () => {
    if (!token || !id) return;
    setAnalysisLoading(true);
    setAnalysisError(null);
    try {
      const estimate = await workflowsApi.estimateAnalyzeWorkflow(id, token);
      setAnalysisEstimatedPct(estimate.estimatedPct);
      if (!estimate.canAffordMinimum) {
        setAnalysisError(
          `Insufficient PCT balance: ${estimate.currentBalance} available, ${estimate.minimumPct} minimum required.`,
        );
        setShowAnalysisModal(true);
        setShowBuyCoins(true);
        return;
      }

      const result = await workflowsApi.analyzeWorkflow(id, token);
      setAnalysisResult(result);
      setShowAnalysisModal(true);
    } catch (error: any) {
      const payment = extractPaymentRequirement(error);
      if (payment.isPaymentRequired) {
        setAnalysisError(payment.detail || payment.message);
        setShowBuyCoins(true);
      } else {
        setAnalysisError(error?.response?.data?.message || error?.message || 'Analysis failed');
      }
      setShowAnalysisModal(true);
    } finally {
      setAnalysisLoading(false);
    }
  };

  const handleApplyAllRecommendations = async () => {
    if (!token || !id || !analysisResult) return;
    setAnalysisLoading(true);
    try {
      const result = await workflowsApi.applyAllRecommendations(id, analysisResult.recommendations, token);

      if (!result?.success || !result?.allIssuesResolved) {
        const blockers = Array.isArray(result?.blockingIssues)
          ? result.blockingIssues.slice(0, 3).map((issue: any) => `${issue.category}: ${issue.title}`).join(' | ')
          : '';

        const reason = blockers
          ? `Apply-all failed gate. Remaining blockers: ${blockers}`
          : (result?.errors?.[0] || 'Apply-all failed gate. Workflow was not accepted.');

        setAssistantStatus('Apply-all did not pass validation');
        setAnalysisError(reason);

        if (result?.reanalysis) {
          setAnalysisResult(result.reanalysis);
        }

        return;
      }

      setAnalysisError(null);
      setAssistantStatus('All recommendations applied and verified!');
      await workflowsApi.syncWorkflowFromN8n(id, token).catch(() => undefined);
      setEditorRefreshKey((k) => k + 1);
      setShowAnalysisModal(false);
      setAnalysisResult(null);
    } catch (error: any) {
      setAnalysisError(error?.response?.data?.message || 'Failed to apply recommendations');
    } finally {
      setAnalysisLoading(false);
    }
  };

  const handleApplySingleRecommendation = async (recommendation: any) => {
    if (!token || !id) return;
    setAnalysisLoading(true);
    try {
      await workflowsApi.applySingleRecommendation(id, recommendation, token);
      setAssistantStatus('Recommendation applied!');
      await workflowsApi.syncWorkflowFromN8n(id, token).catch(() => undefined);
      setEditorRefreshKey((k) => k + 1);
    } catch (error: any) {
      setAnalysisError(error?.response?.data?.message || 'Failed to apply recommendation');
    } finally {
      setAnalysisLoading(false);
    }
  };

  const handleGeneratePDF = async () => {
    if (!analysisResult) return;
    try {
      await generateWorkflowAnalysisPDF(analysisResult, workflow?.name || 'Workflow');
    } catch (error) {
      setAnalysisError('Failed to generate PDF');
    }
  };

  useEffect(() => {
    const fetchWorkflow = async () => {
      if (!token || !id) return;
      try {
        const data = await workflowsApi.getWorkflow(id, token);
        setWorkflow(data);
        const estimate = await workflowsApi.estimateAnalyzeWorkflow(id, token);
        setAnalysisEstimatedPct(estimate.estimatedPct);
      } catch (error) {
        console.error('Failed to load workflow for editor:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchWorkflow();
  }, [id, token]);

  useEffect(() => {
    if (!token || !id || !instruction.trim()) {
      setAiEditEstimatedPct(null);
      return;
    }

    const timeout = setTimeout(async () => {
      try {
        const estimate = await workflowsApi.estimateAiEditWorkflow(id, instruction.trim(), token);
        setAiEditEstimatedPct(estimate.estimatedPct);
      } catch {
        // Best-effort estimate for button label
      }
    }, 350);

    return () => clearTimeout(timeout);
  }, [id, instruction, token]);

  if (loading) {
    return (
      <div className={styles.loadingScreen}>
        <div className="animate-spin"><Activity size={32} color="#3b82f6" /></div>
      </div>
    );
  }

  if (!workflow) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <button className={styles.backButton} onClick={() => router.back()} title="Go back" aria-label="Go back">
            <ArrowLeft size={18} />
          </button>
          <div className={styles.breadcrumbCurrent}>Workflow Not Found</div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button
          className={styles.backButton}
          onClick={() => handleExit(`/dashboard/workflows/${id}`)}
          title="Return to Details"
          disabled={isSyncing}
        >
          {isSyncing ? <Loader2 size={18} className="animate-spin" /> : <ArrowLeft size={18} />}
        </button>
        <div className={styles.breadcrumb}>
          <span className={`${styles.breadcrumbLink} ${styles.breadcrumbClickable}`} onClick={() => handleExit('/dashboard/workflows')}>Workflows</span>
          <span className={styles.breadcrumbDivider}>/</span>
          <span className={`${styles.breadcrumbLink} ${styles.breadcrumbClickable}`} onClick={() => handleExit(`/dashboard/workflows/${id}`)}>{workflow.name}</span>
          <span className={styles.breadcrumbDivider}>/</span>
          <span className={styles.breadcrumbCurrent}>{isSyncing ? 'Syncing...' : 'Edit'}</span>
        </div>
        <button
          className={styles.analyzeButton}
          onClick={handleAnalyzeWorkflow}
          disabled={analysisLoading || !workflow}
          title="Analyze Workflow for Optimization"
        >
          {analysisLoading ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              Optimizing...
            </>
          ) : (
            <>
              <Brain size={14} />
              Optimize Workflow • {analysisEstimatedPct ?? `${WORKFLOW_ANALYSIS_MIN_PCT}-${WORKFLOW_ANALYSIS_MAX_PCT}`} PCT
            </>
          )}
        </button>

        {/* Versioning Controls */}
        <div className={styles.versioningControls}>
          <WorkflowVersioning
            key={versioningKey}
            workflowId={id}
            workflowName={workflow?.name || 'Workflow'}
            currentWorkflow={workflow?.n8nWorkflowJson || {}}
            token={token || ''}
            onVersionRestored={() => {
              setEditorRefreshKey((k) => k + 1);
              setVersioningKey((k) => k + 1);
            }}
          />
        </div>
        
      </div>

      <div className={styles.editorContainer}>
        <WorkflowEditor
          workflowId={id}
          refreshKey={editorRefreshKey}
          isLoading={editorLoadingState}
          onRefreshComplete={() => setEditorLoadingState(false)}
        />

        {/* Analysis Modal */}
        <WorkflowAnalysisModal
          isOpen={showAnalysisModal}
          isLoading={analysisLoading}
          result={analysisResult}
          error={analysisError}
          onClose={() => {
            setShowAnalysisModal(false);
            setAnalysisError(null);
          }}
          onApplyAll={handleApplyAllRecommendations}
          onApplySingle={handleApplySingleRecommendation}
          onGeneratePDF={handleGeneratePDF}
        />

        {/* Loading Overlay */}
        {editorLoadingState && (
          <div className={styles.editorLoadingOverlay}>
            <div className={styles.editorLoadingContent}>
              <div className={styles.editorLoadingSpinner}></div>
              <div className={styles.editorLoadingText}>Processing your workflow...</div>
              <div className={styles.editorLoadingSubtext}>Applying AI-generated changes</div>
            </div>
          </div>
        )}

        {/* Floating AI Chat Bubble */}
        <div className={styles.floatingBubbleWrapper}>
          {!chatOpen ? (
            <button
              className={styles.floatingBubble}
              onClick={() => setChatOpen(true)}
              title="Natural Language Edit"
            >
              <Sparkles size={20} />
            </button>
          ) : (
            <div className={styles.floatingPanel}>
              <div className={styles.floatingPanelHeader}>
                <div className={styles.floatingPanelTitle}>
                  <Zap size={16} /> AI Workflow Edit
                </div>
                <button
                  className={styles.floatingPanelClose}
                  onClick={() => {
                    setChatOpen(false);
                    setInstruction('');
                    setAssistantStatus(null);
                    setAssistantPendingSuggestion(null);
                  }}
                >
                  ✕
                </button>
              </div>

              <div className={styles.floatingPanelContent}>
                <div className={styles.voiceInputContainer}>
                  <textarea
                    className={styles.floatingInput}
                    value={instruction}
                    onChange={(e) => setInstruction(e.target.value)}
                    placeholder="Type or say your desired workflow changes..."
                    disabled={assistantLoading || isRecording || transcribingVoice}
                    rows={5}
                  />
                  <button
                    className={`${styles.voiceButton} ${isRecording ? styles.recording : ''}`}
                    onClick={isRecording ? stopVoiceRecording : startVoiceRecording}
                    disabled={assistantLoading || transcribingVoice}
                    title={isRecording ? 'Stop Recording' : 'Start Recording'}
                  >
                    {isRecording ? (
                      <>
                        <Square size={12} /> Stop
                      </>
                    ) : (
                      <>
                        <Mic size={12} /> Voice
                      </>
                    )}
                  </button>
                </div>

                {transcribingVoice && (
                  <div className={styles.voiceTranscribingText}>
                    <Loader2 size={12} className="inline-block animate-spin mr-1" />
                    Transcribing audio...
                  </div>
                )}

                {isRecording && !transcribingVoice && (
                  <div className={styles.voiceTranscribingText}>
                    <span className="inline-block w-2 h-2 bg-red-500 rounded-full mr-2 animate-pulse"></span>
                    Recording...
                  </div>
                )}

                {assistantPendingSuggestion && (
                  <div className={styles.floatingSuggestion}>
                    <div className={styles.floatingSuggestionLabel}>AI Suggestion:</div>
                    <div className={styles.floatingSuggestionText}>{assistantPendingSuggestion}</div>
                  </div>
                )}

                {assistantStatus && (
                  <div className={styles.floatingStatusMessage}>{assistantStatus}</div>
                )}

                <div className={styles.floatingPanelActions}>
                   {!assistantPendingSuggestion ? (
                    <button
                      className={styles.floatingApplyBtn}
                      disabled={!instruction.trim() || assistantLoading || !token}
                      onClick={async () => {
                        if (!token || !instruction.trim()) return;
                        setAssistantLoading(true);
                        setEditorLoadingState(true);
                        setAssistantStatus(null);
                        setAssistantPendingSuggestion(null);
                        try {
                          const estimate = await workflowsApi.estimateAiEditWorkflow(id, instruction.trim(), token);
                          setAiEditEstimatedPct(estimate.estimatedPct);
                          if (!estimate.canAffordMinimum) {
                            setAssistantStatus(
                              `Insufficient PCT balance: ${estimate.currentBalance} available, ${estimate.minimumPct} minimum required.`,
                            );
                            setShowBuyCoins(true);
                            setEditorLoadingState(false);
                            return;
                          }

                          const res = await workflowsApi.aiEditWorkflow(id, { instruction: instruction.trim() }, token);
                          if (res.requiresConfirmation) {
                            setAssistantPendingSuggestion(res.suggestion || instruction.trim());
                            setAssistantStatus(res.message || 'Review suggestion below');
                            setEditorLoadingState(false);
                          } else {
                            setAssistantStatus('Applying changes...');
                            await workflowsApi.syncWorkflowFromN8n(id, token).catch(() => undefined);
                            setInstruction('');
                            setEditorRefreshKey((k) => k + 1);
                            setEditorLoadingState(false);
                          }
                        } catch (error: any) {
                          const payment = extractPaymentRequirement(error);
                          if (payment.isPaymentRequired) {
                            setAssistantStatus(payment.detail || payment.message);
                            setShowBuyCoins(true);
                          } else {
                            setAssistantStatus(error?.response?.data?.message || error?.message || 'Failed');
                          }
                          setEditorLoadingState(false);
                        } finally {
                          setAssistantLoading(false);
                        }
                      }}
                    >
                      {assistantLoading ? (
                        <>
                          <Loader2 size={14} className="animate-spin" /> Processing...
                        </>
                      ) : (
                        <>
                          <Zap size={14} /> Apply • {aiEditEstimatedPct ?? `${WORKFLOW_AI_EDIT_MIN_PCT}-${WORKFLOW_AI_EDIT_MAX_PCT}`} PCT
                        </>
                      )}
                    </button>
                  ) : (
                    <div className={styles.floatingConfirmActions}>
                      <button
                        className={styles.floatingYesBtn}
                        disabled={assistantLoading}
                        onClick={async () => {
                          if (!token) return;
                          setAssistantLoading(true);
                          setEditorLoadingState(true);
                          try {
                            const estimate = await workflowsApi.estimateAiEditWorkflow(
                              id,
                              assistantPendingSuggestion || '',
                              token,
                            );
                            setAiEditEstimatedPct(estimate.estimatedPct);
                            if (!estimate.canAffordMinimum) {
                              setAssistantStatus(
                                `Insufficient PCT balance: ${estimate.currentBalance} available, ${estimate.minimumPct} minimum required.`,
                              );
                              setShowBuyCoins(true);
                              setEditorLoadingState(false);
                              return;
                            }

                            await workflowsApi.aiEditWorkflow(id, { instruction: assistantPendingSuggestion, forceApply: true }, token);
                            setAssistantStatus('Applying changes...');
                            setAssistantPendingSuggestion(null);
                            setInstruction('');
                            await workflowsApi.syncWorkflowFromN8n(id, token).catch(() => undefined);
                            setEditorRefreshKey((k) => k + 1);
                            setEditorLoadingState(false);
                          } catch (error: any) {
                            const payment = extractPaymentRequirement(error);
                            if (payment.isPaymentRequired) {
                              setAssistantStatus(payment.detail || payment.message);
                              setShowBuyCoins(true);
                            } else {
                              setAssistantStatus(error?.response?.data?.message || 'Failed');
                            }
                            setEditorLoadingState(false);
                          } finally {
                            setAssistantLoading(false);
                          }
                        }}
                      >
                        <CheckCircle2 size={14} /> Yes • {aiEditEstimatedPct ?? `${WORKFLOW_AI_EDIT_MIN_PCT}-${WORKFLOW_AI_EDIT_MAX_PCT}`} PCT
                      </button>
                      <button
                        className={styles.floatingNoBtn}
                        disabled={assistantLoading}
                        onClick={() => {
                          setAssistantPendingSuggestion(null);
                          setAssistantStatus(null);
                          setEditorLoadingState(false);
                        }}
                      >
                        <XCircle size={14} /> No
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <BuyCoinsModal
        isOpen={showBuyCoins}
        onClose={() => setShowBuyCoins(false)}
      />
    </div>
  );
}
