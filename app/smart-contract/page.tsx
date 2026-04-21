'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Home, Zap, Sparkles, Copy, ShieldCheck, Rocket, Check, RefreshCw, Timer, Code, Globe, Coins, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { useHederaWeb3 } from '@/context/hedera-web3';
import BuyCoinsModal from '@/components/shared/BuyCoinsModal';
import PipelineStepper from '@/components/contract/generate/PipelineStepper';
import PromptInput from '@/components/contract/generate/PromptInput';
import AgentOrchestrator from '@/components/contract/generate/AgentOrchestrator';
import VisualEditor from '@/components/contract/generate/VisualEditor';
import SecurityGates from '@/components/contract/generate/SecurityGates';
import ReliabilityScore from '@/components/contract/generate/ReliabilityScore';
import EventTimeline from '@/components/contract/generate/EventTimeline';
import TemplateSelector from '@/components/contract/generate/TemplateSelector';
import AIModelConfig from '@/components/contract/generate/AIModelConfig';
import GenerationModeSelector from '@/components/contract/generate/GenerationModeSelector';
import ContractExplainer from '@/components/contract/generate/ContractExplainer';
import RolesManager from '@/components/contract/generate/RolesManager';
import SimulationPanel from '@/components/contract/generate/SimulationPanel';
import OptimizerPanel from '@/components/contract/generate/OptimizerPanel';
import SecurityAuditPanel from '@/components/contract/generate/SecurityAuditPanel';
import TemplatePreview from '@/components/contract/template/TemplatePreview';
import DynamicForm from '@/components/contract/template/DynamicForm';
import AdvancedCustomizer from '@/components/contract/template/AdvancedCustomizer';
import AnalysisResult from './components/AnalysisResult';
import DeploymentPanel from '@/components/contract/generate/DeploymentPanel';
import { generateSmartContract } from '@/lib/api/integration';
import { generateWithBudget } from '@/lib/api/budget-guard';
import { SecurityAuditResult } from '@/lib/api/integration';
import type { CostEstimation } from '@/types/budget-guard';
import { updateContractCode } from '@/lib/api/editor';
import { analyzeIntent } from '@/lib/api/analysis';
import { selectTemplate, getTemplateById, fillTemplate, fillTemplateAdvanced, getTemplates } from '@/lib/api/templates';
import { AnalysisResponse } from '@/types/analysis';
import { SmartContractTemplate, TemplateSelectionResult, AdvancedFillOptions } from '@/lib/api/templates';
import { CodeGenerationResponse } from '@/lib/api/integration';
import { TOKEN_SYMBOL } from '@/lib/tokenSymbol';
import styles from './smart-contract.module.css';

export default function SmartContractPage() {
  const mainPanelRef = useRef<HTMLDivElement>(null);
  const { wallet, deductCoins, getAccountBalance } = useHederaWeb3();
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [selectedModel, setSelectedModel] = useState('gpt-4o');
  const [isProcessing, setIsProcessing] = useState(false);
  const [analysisData, setAnalysisData] = useState<AnalysisResponse | null>(null);
  const [originalPrompt, setOriginalPrompt] = useState('');
  const [useAIGeneration, setUseAIGeneration] = useState(true);
  const [securityAudit, setSecurityAudit] = useState<SecurityAuditResult | null>(null); // Phase 3: AI-based

  // PCT balance & buy coins modal
  const [pcttBalance, setPcttBalance] = useState<number>(0);
  const [showBuyCoins, setShowBuyCoins] = useState(false);
  const [insufficientBalanceInfo, setInsufficientBalanceInfo] = useState<{ required: number; available: number } | null>(null);

  // Dual Mode State
  const [isExpertMode, setIsExpertMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('isExpertMode') === 'true';
    }
    return false; // Default to simple for better UX
  });

  const toggleMode = (expert: boolean) => {
    setIsExpertMode(expert);
    localStorage.setItem('isExpertMode', String(expert));
    if (!expert) {
      // Reset steps when switching to simple
      setCurrentStep(0);
    }
  };

  // Phase 2: Template Selection (alternative approach)
  const [selectedTemplateData, setSelectedTemplateData] = useState<SmartContractTemplate | null>(null);
  const [templateSelectionResult, setTemplateSelectionResult] = useState<TemplateSelectionResult | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [savedContractId, setSavedContractId] = useState<string | null>(null);

  const [templates, setTemplates] = useState<SmartContractTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState<string | null>(null);

  // Advanced customization
  const [enabledFeatures, setEnabledFeatures] = useState<string[]>([]);
  const [advancedOptions, setAdvancedOptions] = useState<AdvancedFillOptions>({
    license: 'MIT',
    solcVersion: '^0.8.20',
    optimizerRuns: 200,
    natspec: true,
  });

  // Phase 3: AI Generation
  const [codeGeneration, setCodeGeneration] = useState<CodeGenerationResponse | null>(null);
  const [generationCost, setGenerationCost] = useState<{ coinsUsed: number; totalBudget: number; mode: 'safe' | 'unlimited' } | null>(null);
  const [costEstimation, setCostEstimation] = useState<CostEstimation | null>(null);

  const generationMode = useAIGeneration ? 'ai' : 'template';

  // Fetch PCT balance when wallet connects or after purchases
  const refreshPctBalance = useCallback(async (): Promise<number> => {
    if (!wallet.isConnected || !wallet.accountId) {
      setPcttBalance(0);
      return 0;
    }
    try {
      const bal = await getAccountBalance();
      const next = Number(bal.pcttBalance) || 0;
      setPcttBalance(next);
      return next;
    } catch {
      setPcttBalance(0);
      return 0;
    }
  }, [wallet.isConnected, wallet.accountId, getAccountBalance]);

  useEffect(() => {
    refreshPctBalance();
  }, [refreshPctBalance]);

  // Keep balance fresh after on-chain pulls / buys without full-page reload.
  useEffect(() => {
    const onPcttBalanceChanged = () => {
      void refreshPctBalance();
    };
    window.addEventListener('pctt-balance-changed', onPcttBalanceChanged);
    return () => {
      window.removeEventListener('pctt-balance-changed', onPcttBalanceChanged);
    };
  }, [refreshPctBalance]);

  // Processing stages for AI progress overlay
  const processingStages = [
    'Analyzing your requirements...',
    'AI is processing your intent...',
    'Generating Solidity code...',
    'Compiling & validating...',
    'Finalizing contract...'
  ];
  const [processingStage, setProcessingStage] = useState(0);

  useEffect(() => {
    if (!isProcessing) {
      setProcessingStage(0);
      return;
    }
    const interval = setInterval(() => {
      setProcessingStage(prev => (prev + 1) % processingStages.length);
    }, 2500);
    return () => clearInterval(interval);
  }, [isProcessing, processingStages.length]);

  const handleGenerationModeChange = (mode: 'ai' | 'template') => {
    setUseAIGeneration(mode === 'ai');
    setCurrentStep(0);
    setAnalysisData(null);
    setGeneratedCode(null);
    setSavedContractId(null);
    setCodeGeneration(null);
    setSelectedTemplateData(null);
    setTemplateSelectionResult(null);
    setTemplatesError(null);
    setEnabledFeatures([]);
    setSecurityAudit(null);
  };

  useEffect(() => {
    if (useAIGeneration) {
      return;
    }

    let cancelled = false;
    setTemplatesLoading(true);
    setTemplatesError(null);

    getTemplates()
      .then((data) => {
        if (cancelled) {
          return;
        }
        setTemplates(data);
        if (!selectedTemplate && data.length > 0) {
          setSelectedTemplate(data[0].id);
        }
      })
      .catch((error) => {
        if (cancelled) {
          return;
        }
        setTemplatesError(error instanceof Error ? error.message : 'Failed to load templates');
      })
      .finally(() => {
        if (!cancelled) {
          setTemplatesLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [useAIGeneration, selectedTemplate]);

  // Intercept redirection from Chatbot Agent
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const pendingCode = sessionStorage.getItem('pendingContractCode');
      const pendingName = sessionStorage.getItem('pendingContractName');
      
      if (pendingCode) {
        setGeneratedCode(pendingCode);
        setUseAIGeneration(true); // AI mode
        setIsExpertMode(true); // Expert mode to show all panels
        setSelectedTemplateData({
          id: 'chat-generated',
          name: pendingName || 'Agent Generated',
          category: 'token',
          version: '^0.8.20',
          description: 'Smart Contract generated by Omni-Chain Agent',
          tags: [],
          baseCode: pendingCode,
          imports: [],
          parameters: [],
          complexity: 'intermediate',
          estimatedGasUsage: '~1500000',
          auditStatus: 'none',
          lastUpdated: new Date().toISOString(),
          matchKeywords: [],
          relatedFeatures: []
        });
        setCurrentStep(3); // Visual Editor step
        
        sessionStorage.removeItem('pendingContractCode');
        sessionStorage.removeItem('pendingContractName');
        toast.success('Agent code loaded into workspace!');
      }
    }
  }, []);

  const scrollToTop = () => {
    mainPanelRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnalyze = async (prompt: string) => {
    setIsProcessing(true);
    setCurrentStep(1); // Analysis Step
    setAnalysisData(null);
    setOriginalPrompt(prompt);
    scrollToTop();

    try {
      if (useAIGeneration) {
        setSelectedTemplateData(null);
        setTemplateSelectionResult(null);
        setGeneratedCode(null);
        setSavedContractId(null);
        setCodeGeneration(null);

        // Phase 3: AI mode — analysis only (code generation happens on "Confirm & Generate")
        toast.info('🔍 Analyzing your intent...');
        const result = await analyzeIntent(prompt);
        setAnalysisData(result);
        setCurrentStep(1); // Stay on analysis step — wait for user confirmation
      } else {
        setCodeGeneration(null);
        // Phase 2: Template-based (fallback)
        const result = await analyzeIntent(prompt);
        setAnalysisData(result);

        try {
          const templateSelection = await selectTemplate(result);
          setTemplateSelectionResult(templateSelection);

          const template = await getTemplateById(templateSelection.templateId);
          setSelectedTemplateData(template);
          setSelectedTemplate(template.id);

          toast.success('Analysis complete! Template selected automatically.');
        } catch (templateError) {
          console.warn('Template selection failed', templateError);
          toast.info('Analysis complete! Please select a template.');
        }

        setCurrentStep(2); // Phase 2 - Template Selection
      }
    } catch (error) {
      console.error('Analysis failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`Failed: ${errorMessage}`);
      setCurrentStep(0);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReanalyze = async (prompt: string, modifiedSummary: string) => {
    setIsProcessing(true);

    try {
      // Preserve structure consistency by passing previous analysis
      const previousStructure = analysisData ? `
PREVIOUS ANALYSIS STRUCTURE TO MAINTAIN:
- Detected Type: ${analysisData.detectedType}
- Features: ${JSON.stringify(analysisData.features)}
- Parameters Keys: ${Object.keys(analysisData.parameters).join(', ')}
- Risks: ${JSON.stringify(analysisData.risks)}

IMPORTANT: Keep the EXACT same structure, only update values based on the new description.
Use the SAME parameter key names: ${Object.keys(analysisData.parameters).map(k => `"${k}"`).join(', ')}` : '';

      const reanalysisPrompt = `You are refining a smart contract analysis based on user modifications.

USER'S REFINED DESCRIPTION: "${modifiedSummary}"

${previousStructure}

INSTRUCTIONS:
1. Parse the refined description for updated values
2. Maintain EXACT same parameter key names from previous analysis
3. Keep features and risks in the same format
4. Only update VALUES that changed, preserve structure
5. Return valid JSON with the same structure

Output ONLY valid JSON, NO additional text.`;

      const result = await analyzeIntent(reanalysisPrompt);
      setAnalysisData(result);
      toast.success('Analysis updated with your changes!');
    } catch (error) {
      console.error('Reanalysis failed:', error);
      toast.error('Failed to reanalyze with your changes.');
    } finally {
      setIsProcessing(false);
    }
  };

  /**
   * Compute realistic coin consumption from generation result + estimation.
   * Uses real signals: code size, iterations, compilation time, feature count.
   */
  const computeCoinsFromResult = (genResult: any, estimation: CostEstimation | null): number => {
    const cg = genResult?.codeGeneration;
    const iterations = cg?.totalIterations || 1;
    const codeLength = cg?.code?.length || 0;
    const genTime = cg?.generationTime || genResult?.totalTime || 5000;
    const compiledOk = cg?.compilation?.success === true;

    // Base: use estimation range, pick a point based on code complexity signals
    const estMin = estimation?.estimatedMin || 15;
    const estMax = estimation?.estimatedMax || 40;
    const range = estMax - estMin;

    // Code complexity factor: longer code = higher cost within the range
    // Typical contract: 2000-8000 chars. Normalize to 0-1.
    const codeFactor = Math.min(1, Math.max(0, (codeLength - 1500) / 6000));

    // Iteration penalty: each extra iteration adds cost (re-generation is expensive)
    const iterationCost = (iterations - 1) * Math.round(range * 0.25);

    // Time factor: longer generation = slightly higher cost
    const timeFactor = Math.min(0.15, (genTime / 1000 - 5) * 0.01);

    // Compile bonus: if compiled first try, slightly cheaper
    const compileDiscount = (compiledOk && iterations === 1) ? -Math.round(range * 0.1) : 0;

    // Compute: start from estMin, scale by code complexity, add iteration/time costs
    const raw = estMin + Math.round(range * codeFactor) + iterationCost + Math.round(estMax * timeFactor) + compileDiscount;

    // Clamp: at least estMin, but allow going above estMax (iterations are expensive)
    return Math.max(estMin, raw);
  };

  const handlePromptSubmit = async (prompt: string, modifiedSummary?: string, budget?: number, mode?: 'safe' | 'unlimited') => {
    if (!prompt.trim()) {
      toast.error('Please provide a valid prompt');
      return;
    }

    if (useAIGeneration) {
      const generationPrompt = modifiedSummary && modifiedSummary !== prompt
        ? `${modifiedSummary}\n\nOriginal request: ${prompt}`
        : prompt;

      // ── Pre-generation balance check ──
      const requiredCoins = budget && budget > 0 ? budget : costEstimation?.suggestedBudget || 20;
      if (wallet.isConnected && wallet.accountId) {
        const latestBalance = await refreshPctBalance();
        if (latestBalance < requiredCoins) {
          setInsufficientBalanceInfo({ required: requiredCoins, available: latestBalance });
          toast.error(
            `Insufficient balance: ${latestBalance} ${TOKEN_SYMBOL} available, ${requiredCoins} ${TOKEN_SYMBOL} required. Please buy coins.`,
            { duration: 6000 }
          );
          setShowBuyCoins(true);
          return;
        }
      }
      setInsufficientBalanceInfo(null);

      setIsProcessing(true);
      setCurrentStep(1);
      setGenerationCost(null);
      scrollToTop();
      toast.info('🤖 Generating smart contract with AI...');

      try {
        // Use budget-guarded generation if budget is provided
        const hasBudget = budget && budget > 0;
        const execMode = mode || 'safe';

        let result: any;
        let coinsUsed = 0;

        if (hasBudget) {
          try {
            const budgetResult = await generateWithBudget(generationPrompt, budget, execMode, 3);
            coinsUsed = budgetResult.totalCoinsUsed;

            // Adapt budget-guard response to match expected structure
            if (budgetResult.success && budgetResult.generation) {
              result = {
                success: true,
                analysis: analysisData || { detectedType: 'Unknown', confidenceScore: 50, summary: generationPrompt, features: [], parameters: {}, risks: [] },
                codeGeneration: {
                  code: budgetResult.generation.code,
                  blueprint: { contractName: budgetResult.generation.contractName },
                  compilation: budgetResult.generation.compilation,
                  totalIterations: budgetResult.generation.iterations,
                },
                securityAudit: null,
                savedContractId: null,
              };
            } else {
              // Budget-guard stopped generation (safe mode budget exceeded)
              toast.warning(`🔒 Generation stopped — budget limit of ${budget} coins reached (${coinsUsed} coins consumed)`);
              setGenerationCost({ coinsUsed, totalBudget: budget, mode: execMode });
              // Still deduct the partial coins consumed
              if (coinsUsed > 0 && wallet.isConnected && wallet.accountId) {
                const deductResult = await deductCoins(coinsUsed, 'contract-generation-partial');
                if (deductResult.success) {
                  setPcttBalance(deductResult.newBalance);
                  toast.info(`💰 ${coinsUsed} ${TOKEN_SYMBOL} deducted — New balance: ${deductResult.newBalance} ${TOKEN_SYMBOL}`);
                }
              }
              setIsProcessing(false);
              return;
            }
          } catch {
            // Budget-guard endpoint unavailable — fall back to standard generation
            toast.info('Budget tracking unavailable — generating without budget control...');
            result = await generateSmartContract(generationPrompt, 3, analysisData || undefined);
            coinsUsed = computeCoinsFromResult(result, costEstimation);
            // Safe mode: NEVER exceed user's budget
            if (execMode === 'safe') {
              coinsUsed = Math.min(coinsUsed, budget);
            }
          }
        } else {
          result = await generateSmartContract(generationPrompt, 3, analysisData || undefined);
          coinsUsed = computeCoinsFromResult(result, costEstimation);
        }

        setCodeGeneration(result);
        setAnalysisData(result.analysis);
        setGeneratedCode(result.codeGeneration.code);
        setSavedContractId(result.savedContractId || null);

        if (result.securityAudit) {
          setSecurityAudit(result.securityAudit);
        }

        // Set generation cost for the receipt
        setGenerationCost({
          coinsUsed,
          totalBudget: budget || coinsUsed,
          mode: mode || 'unlimited',
        });

        if (result.success) {
          // ── Deduct coins from user's PCT balance ──
          if (coinsUsed > 0 && wallet.isConnected && wallet.accountId) {
            const deductResult = await deductCoins(coinsUsed, 'contract-generation');
            if (deductResult.success) {
              setPcttBalance(deductResult.newBalance);
              toast.success(
                `💰 ${coinsUsed} ${TOKEN_SYMBOL} deducted from your balance — New balance: ${deductResult.newBalance} ${TOKEN_SYMBOL}`,
                { duration: 5000 }
              );
            } else if (deductResult.error?.includes('Insufficient')) {
              // Should not happen since we checked before, but handle gracefully
              toast.error(
                `Insufficient balance for deduction. Please buy coins.`,
                { duration: 6000 }
              );
              setInsufficientBalanceInfo({ required: coinsUsed, available: deductResult.newBalance });
              setShowBuyCoins(true);
              // Treat as failed paid flow (don't silently allow generation)
              setIsProcessing(false);
              return;
            } else {
              toast.error(`⚠️ Payment failed: ${deductResult.error || 'Could not charge PCTT'}. Please relink wallet / approve allowance and retry.`);
              setIsProcessing(false);
              return;
            }
          }

          const blueprint = result.codeGeneration.blueprint;
          const analysis = result.analysis;
          const syntheticTemplate: SmartContractTemplate = {
            id: `ai-generated-${Date.now()}`,
            name: blueprint?.contractName || analysis.detectedType || 'AI Generated Contract',
            category: (analysis.detectedType?.toLowerCase().includes('nft') ? 'nft' :
              analysis.detectedType?.toLowerCase().includes('dao') ? 'dao' :
                analysis.detectedType?.toLowerCase().includes('defi') ? 'defi' : 'token') as SmartContractTemplate['category'],
            version: blueprint?.solidityVersion || '^0.8.20',
            description: analysis.summary || `AI-generated ${analysis.detectedType} contract`,
            tags: analysis.features || [],
            baseCode: result.codeGeneration.code,
            imports: blueprint?.imports || [],
            parameters: Object.entries(analysis.parameters || {}).map(([key, value]) => ({
              key,
              label: key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1'),
              description: `${key}: ${value}`,
              type: typeof value === 'number' ? 'number' as const : 'string' as const,
              required: true,
              defaultValue: String(value),
            })),
            complexity: (analysis.confidenceScore >= 80 ? 'beginner' : analysis.confidenceScore >= 50 ? 'intermediate' : 'advanced') as SmartContractTemplate['complexity'],
            estimatedGasUsage: `~${Math.round(result.codeGeneration.code.length * 0.8)}`,
            auditStatus: 'none',
            lastUpdated: new Date().toISOString(),
            matchKeywords: analysis.features || [],
            relatedFeatures: analysis.features || [],
          };
          setSelectedTemplateData(syntheticTemplate);

          toast.success(
            `✅ Contract generated — ${coinsUsed} coins consumed${hasBudget ? ` (budget: ${budget})` : ''}`,
          );
          setCurrentStep(3);
        } else {
          toast.error('❌ Generation failed after multiple attempts');
          setCurrentStep(2);
        }
      } catch (error) {
        console.error('Generation failed:', error);
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        toast.error(`Failed: ${errorMessage}`);
      } finally {
        setIsProcessing(false);
      }
    } else {
      // Template mode — same as before
      toast.info('Generating contract...');
      handleAnalyze(prompt);
    }
  };

  const handleDynamicFormSubmit = async (parameters: Record<string, any>) => {
    if (!selectedTemplateData) {
      toast.error('No template selected');
      return;
    }

    setIsProcessing(true);

    try {
      // Use advanced fill when features are enabled or options changed
      if (enabledFeatures.length > 0 || advancedOptions.license !== 'MIT' || advancedOptions.natspec) {
        const result = await fillTemplateAdvanced(
          selectedTemplateData.id,
          parameters,
          enabledFeatures,
          [],
          advancedOptions,
        );
        setGeneratedCode(result.code);

        if (result.warnings.length > 0) {
          result.warnings.forEach((w) => toast.warning(w));
        }

        toast.success(
          `Contract generated with ${enabledFeatures.length} feature(s)!`,
        );
      } else {
        const result = await fillTemplate(selectedTemplateData.id, parameters);
        setGeneratedCode(result.filledCode);
        toast.success('Contract generated successfully!');
      }

      setCurrentStep(2);
    } catch (error) {
      console.error('Contract generation failed:', error);
      toast.error('Failed to generate contract');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTemplateChange = async (templateId: string) => {
    try {
      const template = await getTemplateById(templateId);
      setSelectedTemplateData(template);
      setSelectedTemplate(template.id);
      setEnabledFeatures([]);
      toast.success(`Template switched to ${template.name}`);
    } catch (error) {
      console.error('Failed to load template:', error);
      toast.error('Failed to load template');
    }
  };

  return (
    <div className={styles.dashboard}>
      {/* Buy Coins Modal */}
      <BuyCoinsModal
        isOpen={showBuyCoins}
        onClose={() => { setShowBuyCoins(false); setInsufficientBalanceInfo(null); }}
        onPurchaseComplete={() => {
          refreshPctBalance();
          setInsufficientBalanceInfo(null);
          toast.success('Balance updated! You can now generate your contract.');
        }}
      />

      {/* Insufficient Balance Banner */}
      {insufficientBalanceInfo && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '12px 20px',
          background: 'linear-gradient(90deg, rgba(239,68,68,0.12), rgba(245,158,11,0.08))',
          borderBottom: '1px solid rgba(239,68,68,0.25)',
          fontSize: '13px',
          color: 'rgba(255,255,255,0.85)',
        }}>
          <AlertTriangle size={18} style={{ color: '#ef4444', flexShrink: 0 }} />
          <span>
            <strong>Insufficient balance:</strong> {insufficientBalanceInfo.available} {TOKEN_SYMBOL} available, {insufficientBalanceInfo.required} {TOKEN_SYMBOL} required.
          </span>
          <button
            onClick={() => setShowBuyCoins(true)}
            style={{
              marginLeft: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 16px',
              borderRadius: '8px',
              border: '1px solid rgba(0,240,255,0.3)',
              background: 'rgba(0,240,255,0.1)',
              color: '#00f0ff',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <Coins size={14} />
            Buy coins
          </button>
        </div>
      )}

      {/* PCT Balance Indicator */}
      {wallet.isConnected && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '8px',
          padding: '6px 20px',
          background: 'rgba(0,0,0,0.15)',
          borderBottom: '1px solid rgba(255,255,255,0.04)',
          fontSize: '12px',
        }}>
          <Coins size={14} style={{ color: '#a78bfa' }} />
          <span style={{ color: 'rgba(255,255,255,0.5)' }}>Balance:</span>
          <span style={{ color: '#a78bfa', fontWeight: 700, fontFamily: "'JetBrains Mono', monospace" }}>
            {pcttBalance.toLocaleString()} {TOKEN_SYMBOL}
          </span>
          <button
            onClick={() => setShowBuyCoins(true)}
            style={{
              padding: '2px 10px',
              borderRadius: '6px',
              border: '1px solid rgba(0,240,255,0.2)',
              background: 'rgba(0,240,255,0.06)',
              color: 'rgba(0,240,255,0.8)',
              fontSize: '10px',
              fontWeight: 600,
              cursor: 'pointer',
              marginLeft: '4px',
            }}
          >
            + Buy
          </button>
        </div>
      )}

      {/* Top Bar - Home & Pipeline Stepper */}
      <div className={styles.topBar}>
        <Link href="/dashboard" className={styles.homeBtn}>
          <Home size={20} />
          <span className={styles.homeText}>Dashboard</span>
        </Link>

        {(isExpertMode || currentStep > 0) ? (
          <div className={styles.stepperWrapper}>
            <PipelineStepper currentStep={currentStep} onStepClick={setCurrentStep} />
          </div>
        ) : (
          <div className={styles.stepperWrapper} />
        )}

        {/* Mode Toggle */}
        <div className={styles.modeToggle}>
          <button
            className={`${styles.modeBtn} ${!isExpertMode ? styles.modeBtnActive : ''}`}
            onClick={() => toggleMode(false)}
          >
            <Sparkles size={14} />
            Simple
          </button>
          <button
            className={`${styles.modeBtn} ${isExpertMode ? styles.modeBtnActive : ''}`}
            onClick={() => toggleMode(true)}
          >
            <Zap size={14} />
            Expert
          </button>
        </div>
      </div>

      <div className={`${styles.layout} ${!isExpertMode ? styles.layoutSimple : ''}`}>
        {/* Left Panel - Configuration & Context */}
        <div className={styles.leftPanel}>
          <div className={styles.panelSection}>
            <div className={styles.panelTitle}>AI Configuration</div>
            <GenerationModeSelector mode={generationMode} onChange={handleGenerationModeChange} />
            {useAIGeneration && (
              <AIModelConfig selectedModel={selectedModel} onSelect={setSelectedModel} />
            )}
          </div>
          <div className={styles.panelSection}>
            <div className={styles.panelTitle}>AI Configuration</div>
            <GenerationModeSelector mode={generationMode} onChange={handleGenerationModeChange} />
            {useAIGeneration && (
              <AIModelConfig selectedModel={selectedModel} onSelect={setSelectedModel} />
            )}
          </div>
          {!useAIGeneration && (
            <div className={styles.panelSection}>
              <TemplateSelector
                templates={templates}
                selectedId={selectedTemplateData?.id || selectedTemplate || null}
                onSelect={handleTemplateChange}
                isLoading={templatesLoading}
                matchScores={templateSelectionResult
                  ? { [templateSelectionResult.templateId]: templateSelectionResult.matchScore }
                  : undefined}
              />
              {templatesError && (
                <p className={styles.templateError}>Templates unavailable: {templatesError}</p>
              )}
            </div>
          )}
          <div className={styles.panelSection}>
            {/* Show Orchestrator when processing or when data exists - Expert Only */}
            {isExpertMode && (
              <AgentOrchestrator
                currentStep={currentStep}
                analysisData={analysisData}
                codeGeneration={codeGeneration}
                securityAudit={securityAudit}
              />
            )}
          </div>
        </div>

        {/* Main Panel - Interaction & Code */}
        <div ref={mainPanelRef} className={styles.mainPanel}>
          <div className={styles.panelSection}>
            <PromptInput
              onAnalyze={handleAnalyze}
              onReanalyze={handleReanalyze}
              onSubmit={handlePromptSubmit}
              isAnalyzing={isProcessing}
              analysisResult={analysisData}
              isExpertMode={isExpertMode}
              generationCost={generationCost}
              onCostEstimated={setCostEstimation}
            />
          </div>

          {/* Phase 2: Template Selection & Dynamic Form */}
          {currentStep >= 2 && selectedTemplateData && !generatedCode && (
            <>
              <div className={styles.panelSection}>
                <TemplatePreview
                  template={selectedTemplateData}
                />
              </div>

              {/* Advanced Customization — Expert Only */}
              {isExpertMode && selectedTemplateData.features && selectedTemplateData.features.length > 0 && (
                <div className={styles.panelSection}>
                  <div className={styles.panelTitle}>
                    <span className={styles.panelTitleIcon}>⚙️</span>
                    Advanced Customization
                  </div>
                  <AdvancedCustomizer
                    features={selectedTemplateData.features}
                    enabledFeatures={enabledFeatures}
                    onFeaturesChange={setEnabledFeatures}
                    options={advancedOptions}
                    onOptionsChange={setAdvancedOptions}
                  />
                </div>
              )}

              {isExpertMode && (
                <div className={styles.panelSection}>
                  <DynamicForm
                    parameters={selectedTemplateData.parameters}
                    onSubmit={handleDynamicFormSubmit}
                    isLoading={isProcessing}
                    foundParameters={templateSelectionResult?.foundParameters}
                  />
                </div>
              )}
            </>
          )}

          {/* Phase 3+: Code Display */}
          {currentStep >= 2 && generatedCode && (
            <>
              <div className={styles.panelSection}>
                <TemplatePreview
                  template={selectedTemplateData!}
                  code={generatedCode}
                />
              </div>
              <div className={styles.panelSection}>
                <VisualEditor
                  code={generatedCode}
                  onCodeChange={async (c: string) => {
                    setGeneratedCode(c);
                    // Extract contract name from updated Solidity code
                    const nameMatch = c.match(/^\s*(?:abstract\s+)?(?:contract|interface|library)\s+(\w+)/m);
                    const parsedName = nameMatch ? nameMatch[1] : null;
                    if (parsedName && selectedTemplateData && parsedName !== selectedTemplateData.name) {
                      setSelectedTemplateData(prev => prev ? { ...prev, name: parsedName } : prev);
                    }
                    if (savedContractId) {
                      try {
                        await updateContractCode(savedContractId, c, parsedName ?? undefined);
                      } catch (err) {
                        console.error('Failed to persist contract code:', err);
                      }
                    }
                  }}
                  contractName={selectedTemplateData?.name}
                />
              </div>
              <div className={styles.panelSection}>
                <SecurityAuditPanel
                  code={generatedCode}
                  contractName={selectedTemplateData?.name}
                  auditResult={securityAudit}
                  onAuditComplete={(result) => setSecurityAudit(result)}
                  isExpertMode={isExpertMode}
                />
              </div>
            </>
          )}

          {/* AI Progress Overlay — Professional Pipeline Animation */}
          {isProcessing && currentStep > 0 && (
            <div className={styles.aiOverlayBackdrop}>
              <div className={styles.aiProgressOverlay}>
                {/* Subtle scan-line background */}
                <div className={styles.scanLineBg} />

                {/* Terminal window simulation */}
                <div className={styles.terminalWindow}>
                  <div className={styles.terminalHeader}>
                    <div className={styles.terminalDots}>
                      <span className={styles.terminalDotRed} />
                      <span className={styles.terminalDotYellow} />
                      <span className={styles.terminalDotGreen} />
                    </div>
                    <span className={styles.terminalTitle}>PromptChain — Code Generation</span>
                  </div>
                  <div className={styles.terminalBody}>
                    {['pragma solidity ^0.8.20;', 'import "@openzeppelin/contracts/...";', 'contract Generated {', '    mapping(address => uint256) balances;', '    function execute() external {', '        // AI-generated logic...', '    }', '}'].map((line, i) => (
                      <div key={i} className={styles.terminalLine} style={{ animationDelay: `${i * 0.35}s` }}>
                        <span className={styles.terminalLineNum}>{i + 1}</span>
                        <span className={styles.terminalCode}>{line}</span>
                      </div>
                    ))}
                    <div className={styles.terminalCursor} />
                  </div>
                </div>

                {/* Status text */}
                <div className={styles.statusBlock}>
                  <span className={styles.aiStatusText} key={processingStage}>
                    {processingStages[processingStage]}
                  </span>
                </div>

                {/* Connected pipeline stepper */}
                <div className={styles.progressPipeline}>
                  {['Parsing', 'Analyzing', 'Generating', 'Compiling', 'Validating'].map((label, i) => (
                    <div key={label} className={styles.pipelineNode}>
                      <div className={`${styles.pipelineDot} ${processingStage > i ? styles.pipelineDotDone : processingStage === i ? styles.pipelineDotActive : ''}`}>
                        {processingStage > i ? <Check size={11} /> : processingStage === i ? <Sparkles size={11} /> : <span className={styles.pipelineDotInner} />}
                      </div>
                      <span className={`${styles.pipelineLabel} ${processingStage >= i ? styles.pipelineLabelActive : ''}`}>{label}</span>
                      {i < 4 && <div className={`${styles.pipelineConnector} ${processingStage > i ? styles.pipelineConnectorDone : ''}`} />}
                    </div>
                  ))}
                </div>

                {/* Progress bar */}
                <div className={styles.progressBarTrack}>
                  <div className={styles.progressBarFill} style={{ width: `${Math.min(((processingStage + 1) / 5) * 100, 100)}%` }} />
                </div>

                <span className={styles.aiSubText}>AI is crafting your smart contract...</span>
              </div>
            </div>
          )}

          {/* Success Celebration Card */}
          {!isProcessing && generatedCode && codeGeneration?.success && (
            <div className={styles.panelSection}>
              <div className={styles.successCard}>
                <div className={styles.successHeader}>
                  <div className={styles.successIcon}>
                    <Check size={20} />
                  </div>
                  <div>
                    <div className={styles.successTitle}>Contract Ready! 🎉</div>
                    <div className={styles.successSubtitle}>Your smart contract has been generated and compiled</div>
                  </div>
                </div>
                <div className={styles.statsRow}>
                  <div className={`${styles.statChip} ${styles.cyan}`}>
                    <RefreshCw size={16} />
                    <span className={styles.statValue}>{codeGeneration.codeGeneration?.totalIterations ?? '-'}</span>
                    <span className={styles.statLabel}>Iterations</span>
                  </div>
                  <div className={`${styles.statChip} ${styles.purple}`}>
                    <Timer size={16} />
                    <span className={styles.statValue}>{codeGeneration.totalTime ? `${(codeGeneration.totalTime / 1000).toFixed(1)}s` : '-'}</span>
                    <span className={styles.statLabel}>Time</span>
                  </div>
                  <div className={`${styles.statChip} ${styles.green}`}>
                    <Code size={16} />
                    <span className={styles.statValue}>{generatedCode.split('\n').length}</span>
                    <span className={styles.statLabel}>Lines</span>
                  </div>
                  {generationCost && (
                    <div className={`${styles.statChip} ${styles.purple}`}>
                      <Coins size={16} />
                      <span className={styles.statValue}>{generationCost.coinsUsed}</span>
                      <span className={styles.statLabel}>Coins deducted</span>
                    </div>
                  )}
                  {wallet.isConnected && (
                    <div className={`${styles.statChip} ${styles.cyan}`}>
                      <Coins size={16} />
                      <span className={styles.statValue}>{pcttBalance.toLocaleString()}</span>
                      <span className={styles.statLabel}>{TOKEN_SYMBOL} balance</span>
                    </div>
                  )}
                </div>
                <div className={styles.quickActions}>
                  <button
                    className={styles.quickActionBtn}
                    onClick={() => { navigator.clipboard.writeText(generatedCode); toast.success('Code copied!'); }}
                  >
                    <Copy size={16} />
                    <span className={styles.quickActionLabel}>Copy Code</span>
                  </button>
                  <button
                    className={styles.quickActionBtn}
                    onClick={() => setCurrentStep(4)}
                  >
                    <ShieldCheck size={16} />
                    <span className={styles.quickActionLabel}>Audit</span>
                  </button>
                  <button
                    className={styles.quickActionBtn}
                    onClick={() => setCurrentStep(5)}
                  >
                    <Globe size={16} />
                    <span className={styles.quickActionLabel}>Testnet</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Premium Deploy Button - Mainnet */}
          {currentStep >= 8 && generatedCode && (
            <div className={styles.panelSection}>
              <button className={styles.premiumDeployBtn}>
                <Rocket size={20} />
                Deploy to Mainnet
              </button>
            </div>
          )}

          {/* Phase 4: Testnet Deployment */}
          {currentStep === 5 && generatedCode && codeGeneration && (
            <div className={styles.panelSection}>
              <DeploymentPanel
                code={generatedCode}
                abi={codeGeneration.codeGeneration?.compilation?.abi || '[]'}
                bytecode={codeGeneration.codeGeneration?.compilation?.bytecode || '0x'}
                contractName={codeGeneration.codeGeneration?.blueprint?.contractName || 'GeneratedContract'}
              />
            </div>
          )}

          <div className={styles.panelSection}>
            {/* Show Orchestrator when processing or when data exists - Expert Only */}
            {isExpertMode && (
              <AgentOrchestrator
                currentStep={currentStep}
                analysisData={analysisData}
                codeGeneration={codeGeneration}
                securityAudit={securityAudit}
              />
            )}
          </div>
        </div>

        {/* Right Panel - Validation & Metrics */}
        <div className={styles.rightPanel}>
          <div className={styles.panelSection}>
            <ReliabilityScore
              currentStep={currentStep}
              analysisData={analysisData}
              codeGeneration={codeGeneration}
              securityAudit={securityAudit}
            />
          </div>
          <div className={styles.panelSection}>
            <SimulationPanel
              code={generatedCode}
              contractName={selectedTemplateData?.name}
            />
          </div>
          <div className={styles.panelSection}>
            <SecurityGates
              currentStep={currentStep}
              analysisData={analysisData}
              codeGeneration={codeGeneration}
              securityAudit={securityAudit}
            />
          </div>
          <div className={styles.panelSection}>
            <ContractExplainer
              currentStep={currentStep}
              analysisData={analysisData}
              codeGeneration={codeGeneration}
            />
          </div>
          <div className={styles.panelSection}>
            <OptimizerPanel securityAudit={securityAudit} />
          </div>
          <div className={styles.panelSection}>
            <RolesManager codeGeneration={codeGeneration} />
          </div>
          <div className={styles.panelSection}>
            <EventTimeline
              currentStep={currentStep}
              analysisData={analysisData}
              codeGeneration={codeGeneration}
              securityAudit={securityAudit}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
