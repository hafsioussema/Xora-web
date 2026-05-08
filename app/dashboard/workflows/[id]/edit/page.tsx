'use client';

import { useEffect, useState, useRef } from 'react';
import { useAuthStore } from '@/context/auth';
import { workflowsApi, Workflow, extractPaymentRequirement } from '@/lib/api/workflows';
import { useRouter, useParams } from 'next/navigation';
import { Activity, Loader2, Sparkles, Zap, Mic, Square, Brain, Coins } from 'lucide-react';
import { WorkflowEditor } from '@/components/workflow/WorkflowEditor';
import { WorkflowVersioning } from '@/components/workflow/WorkflowVersioning';
import { WorkflowAnalysisModal } from './components/WorkflowAnalysisModal';
import { generateWorkflowAnalysisPDF } from '@/lib/utils/pdf-generator';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import WorkflowPageNav from '@/components/workflow/WorkflowPageNav';
import { usePctBalance } from '@/hooks/usePctBalance';
import styles from './editor.module.css';

const WORKFLOW_ANALYSIS_MIN_PCT = 6;
const WORKFLOW_ANALYSIS_MAX_PCT = 20;
const WORKFLOW_AI_EDIT_MIN_PCT = 5;
const WORKFLOW_AI_EDIT_MAX_PCT = 18;
const NAV_SYNC_TIMEOUT_MS = 1600;

export default function EditWorkflowPage() {
  const { token } = useAuthStore();
  const { pcttBalance } = usePctBalance();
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
  const [assistantStatus, setAssistantStatus] = useState<string | null>(null);
  const [assistantMessages, setAssistantMessages] = useState<Array<any>>([]);
  const [assistantReadyToApply, setAssistantReadyToApply] = useState(false);
  const [assistantPendingInstruction, setAssistantPendingInstruction] = useState<string | null>(null);
  const [assistantUsage, setAssistantUsage] = useState<{ todayUserMessages: number; freeDailyLimit: number; willChargeOnApply: boolean } | null>(null);
  const [assistantThreadLoading, setAssistantThreadLoading] = useState(false);
  const [assistantTyping, setAssistantTyping] = useState(false);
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
  const [showBuyCoins, setShowBuyCoins] = useState(false);
  const chatTimelineRef = useRef<HTMLDivElement | null>(null);

  // Versioning state
  const [versioningKey, setVersioningKey] = useState(0);

  const applyAssistantThreadState = (thread: any) => {
    const messages = Array.isArray(thread?.messages) ? thread.messages : [];
    setAssistantMessages(messages);
    const lastAssistant = [...messages].reverse().find((msg: any) => msg?.role === 'assistant');
    const hasApplyReadySignal =
      typeof lastAssistant?.content === 'string'
      && /ready to apply/i.test(lastAssistant.content);
    setAssistantReadyToApply(Boolean(thread?.readyToApply) && hasApplyReadySignal);
    setAssistantPendingInstruction(thread?.pendingInstruction || null);
    setAssistantUsage(thread?.usage || null);
  };

  const appendLocalMessage = (message: any) => {
    setAssistantMessages((prev) => [...prev, message]);
  };

  const refreshAssistantThread = async (silent = false) => {
    if (!token || !id) {
      return;
    }

    if (!silent) {
      setAssistantThreadLoading(true);
    }

    try {
      const thread = await workflowsApi.getWorkflowAssistantThread(id, token);
      applyAssistantThreadState(thread);
    } catch (error) {
      console.error('Failed to load workflow assistant thread:', error);
    } finally {
      if (!silent) {
        setAssistantThreadLoading(false);
      }
    }
  };

  const handleExit = async (path: string) => {
    if (!token || !id) {
      router.push(path);
      return;
    }

    router.push(path);
    setIsSyncing(true);
    try {
      await Promise.race([
        workflowsApi.syncWorkflowFromN8n(id, token),
        new Promise((resolve) => setTimeout(resolve, NAV_SYNC_TIMEOUT_MS)),
      ]);
    } catch (error) {
      console.error('Failed to sync workflow before exit:', error);
    } finally {
      setIsSyncing(false);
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
          setInstruction((prev) => (prev ? `${prev} ${result.text}` : result.text));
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
        const thread = await workflowsApi.getWorkflowAssistantThread(id, token);
        applyAssistantThreadState(thread);
      } catch (error) {
        console.error('Failed to load workflow for editor:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchWorkflow();
  }, [id, token]);

  useEffect(() => {
    if (!chatOpen) {
      return;
    }

    const el = chatTimelineRef.current;
    if (!el) {
      return;
    }

    el.scrollTop = el.scrollHeight;
  }, [assistantMessages, chatOpen]);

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
        <WorkflowPageNav
          onBack={() => router.push('/dashboard/workflows')}
          backLabel="Back to Workflows"
          currentLabel="Not Found"
        />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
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
              Analyzing...
            </>
          ) : (
            <>
              <Brain size={14} />
              Analyze Workflow • {analysisEstimatedPct ?? `${WORKFLOW_ANALYSIS_MIN_PCT}-${WORKFLOW_ANALYSIS_MAX_PCT}`} PCT
            </>
          )}
        </button>

        {pcttBalance !== null && (
          <div className={styles.inlinePctPill} title="Current PCT balance">
            <Coins size={13} />
            {Number.isFinite(Number(pcttBalance)) ? Number(pcttBalance).toLocaleString() : '0'} PCT
          </div>
        )}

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
              onClick={() => {
                setChatOpen(true);
                refreshAssistantThread().catch(() => undefined);
              }}
              title="Natural Language Edit"
            >
              <Sparkles size={20} />
            </button>
          ) : (
            <div className={styles.floatingPanel}>
              <div className={styles.floatingPanelHeader}>
                <div className={styles.floatingPanelTitle}>
                  <Zap size={16} /> Workflow Assistant
                </div>
                <button
                  className={styles.floatingPanelClose}
                  onClick={() => {
                    setChatOpen(false);
                    setInstruction('');
                    setAssistantStatus(null);
                  }}
                >
                  ✕
                </button>
              </div>

              <div className={styles.floatingPanelContent}>
                {assistantUsage && (
                  <div className={styles.assistantUsageBar}>
                    <span>
                      {assistantUsage.todayUserMessages} messages today (free {assistantUsage.freeDailyLimit})
                    </span>
                    <span>
                      {assistantUsage.willChargeOnApply
                        ? `Apply charges ~${WORKFLOW_AI_EDIT_MIN_PCT}-${WORKFLOW_AI_EDIT_MAX_PCT} PCT`
                        : 'Apply is free for now'}
                    </span>
                  </div>
                )}

                <div ref={chatTimelineRef} className={styles.chatTimeline}>
                  {assistantThreadLoading && assistantMessages.length === 0 && (
                    <div className={styles.chatStateLine}>
                      <Loader2 size={14} className="animate-spin" /> Loading assistant context...
                    </div>
                  )}

                  {!assistantThreadLoading && assistantMessages.length === 0 && (
                    <div className={styles.chatStateLine}>
                      Describe the change, and I will ask clarifying questions before applying.
                    </div>
                  )}

                  {assistantMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`${styles.chatMessage} ${msg.role === 'user' ? styles.chatMessageUser : styles.chatMessageAssistant}`}
                    >
                      <div className={styles.chatMessageRole}>{msg.role === 'user' ? 'You' : 'Assistant'}</div>
                      <div className={styles.chatMessageText}>{msg.content}</div>
                    </div>
                  ))}

                  {assistantTyping && (
                    <div className={`${styles.chatMessage} ${styles.chatMessageAssistant}`}>
                      <div className={styles.chatMessageRole}>Assistant</div>
                      <div className={styles.typingIndicator}>
                        <span className={styles.typingDot}></span>
                        <span className={styles.typingDot}></span>
                        <span className={styles.typingDot}></span>
                      </div>
                    </div>
                  )}
                </div>

                <div className={styles.voiceInputContainer}>
                  <textarea
                    className={styles.floatingInput}
                    value={instruction}
                    onChange={(e) => setInstruction(e.target.value)}
                    placeholder="Type or say your workflow change request..."
                    disabled={assistantLoading || isRecording || transcribingVoice}
                    rows={4}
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

                {assistantStatus && (
                  <div className={styles.floatingStatusMessage}>{assistantStatus}</div>
                )}

                <div className={styles.floatingPanelActions}>
                  <button
                    className={styles.floatingSecondaryBtn}
                    disabled={!instruction.trim() || assistantLoading || !token || transcribingVoice || isRecording}
                    onClick={async () => {
                      if (!token || !instruction.trim()) {
                        return;
                      }

                      const outgoingText = instruction.trim();
                      const localUserMessage = {
                        id: `local-user-${Date.now()}`,
                        role: 'user',
                        content: outgoingText,
                        type: 'message',
                        createdAt: new Date().toISOString(),
                      };

                      appendLocalMessage(localUserMessage);
                      setInstruction('');
                      setAssistantLoading(true);
                      setAssistantTyping(true);
                      setAssistantStatus(null);
                      try {
                        const res = await workflowsApi.sendWorkflowAssistantMessage(
                          id,
                          { message: outgoingText },
                          token,
                        );
                        applyAssistantThreadState(res.thread);
                        if (res.thread.readyToApply) {
                          setAssistantStatus('I have enough context. You can apply changes now.');
                        }
                      } catch (error: any) {
                        setAssistantMessages((prev) => prev.filter((msg) => msg.id !== localUserMessage.id));
                        setAssistantStatus(error?.response?.data?.message || error?.message || 'Failed to send message');
                      } finally {
                        setAssistantTyping(false);
                        setAssistantLoading(false);
                      }
                    }}
                  >
                    {assistantLoading ? (
                      <>
                        <Loader2 size={14} className="animate-spin" /> Thinking...
                      </>
                    ) : (
                      <>
                        <Sparkles size={14} /> Send
                      </>
                    )}
                  </button>

                  <button
                    className={styles.floatingApplyBtn}
                    disabled={!assistantReadyToApply || assistantLoading || !token}
                    onClick={async () => {
                      if (!token || !assistantReadyToApply) {
                        return;
                      }

                      setAssistantLoading(true);
                      setEditorLoadingState(true);
                      setAssistantStatus(null);
                      try {
                        const res = await workflowsApi.applyWorkflowAssistantChanges(
                          id,
                          { instruction: assistantPendingInstruction || undefined },
                          token,
                        );
                        applyAssistantThreadState(res.thread);
                        setInstruction('');
                        await workflowsApi.syncWorkflowFromN8n(id, token).catch(() => undefined);
                        setEditorRefreshKey((k) => k + 1);

                        if (res?.billing?.charged) {
                          setAssistantStatus(`Changes applied. ${res.billing.chargedPct || ''} PCT charged.`.trim());
                        } else {
                          setAssistantStatus('Changes applied. No PCT charge for this apply.');
                        }
                      } catch (error: any) {
                        const payment = extractPaymentRequirement(error);
                        if (payment.isPaymentRequired) {
                          setAssistantStatus(payment.detail || payment.message);
                          setShowBuyCoins(true);
                        } else {
                          setAssistantStatus(error?.response?.data?.message || error?.message || 'Failed to apply changes');
                        }
                      } finally {
                        setEditorLoadingState(false);
                        setAssistantLoading(false);
                        refreshAssistantThread(true).catch(() => undefined);
                      }
                    }}
                  >
                    {assistantLoading && editorLoadingState ? (
                      <>
                        <Loader2 size={14} className="animate-spin" /> Applying...
                      </>
                    ) : (
                      <>
                        <Zap size={14} />
                        {assistantUsage?.willChargeOnApply
                          ? `Apply • ${WORKFLOW_AI_EDIT_MIN_PCT}-${WORKFLOW_AI_EDIT_MAX_PCT} PCT`
                          : 'Apply • Free'}
                      </>
                    )}
                  </button>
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
