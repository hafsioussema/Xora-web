'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Home } from 'lucide-react';
import { toast } from 'sonner';
import PipelineStepper from '@/components/contract/generate/PipelineStepper';
import PromptInput from '@/components/contract/generate/PromptInput';
import AgentOrchestrator from '@/components/contract/generate/AgentOrchestrator';
import CodeEditor from '@/components/contract/generate/CodeEditor';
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
import TemplatePreview from '@/components/contract/template/TemplatePreview';
import DynamicForm from '@/components/contract/template/DynamicForm';
import AnalysisResult from './components/AnalysisResult';
import { generateSmartContract } from '@/lib/api/integration';
import { analyzeIntent } from '@/lib/api/analysis';
import { selectTemplate, getTemplateById, fillTemplate } from '@/lib/api/templates';
import { AnalysisResponse } from '@/types/analysis';
import { SmartContractTemplate, TemplateSelectionResult } from '@/lib/api/templates';
import { CodeGenerationResponse } from '@/lib/api/integration';
import styles from './smart-contract.module.css';

export default function SmartContractPage() {
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedTemplate, setSelectedTemplate] = useState('ERC20 + Burnable + Ownable');
  const [selectedModel, setSelectedModel] = useState('gpt-4o');
  const [generationMode, setGenerationMode] = useState<'ai' | 'template'>('ai');
  const [isProcessing, setIsProcessing] = useState(false);
  const [analysisData, setAnalysisData] = useState<AnalysisResponse | null>(null);
  const [originalPrompt, setOriginalPrompt] = useState('');
  const [useAIGeneration, setUseAIGeneration] = useState(true); // Phase 3: AI-based

  // Phase 2: Template Selection (alternative approach)
  const [selectedTemplateData, setSelectedTemplateData] = useState<SmartContractTemplate | null>(null);
  const [templateSelectionResult, setTemplateSelectionResult] = useState<TemplateSelectionResult | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);

  // Phase 3: AI Generation
  const [codeGeneration, setCodeGeneration] = useState<CodeGenerationResponse | null>(null);

  const handleAnalyze = async (prompt: string) => {
    setIsProcessing(true);
    setCurrentStep(1); // Analysis Step
    setAnalysisData(null);
    setOriginalPrompt(prompt);

    try {
      if (useAIGeneration) {
        // Phase 3: AI-based code generation (Ollama/OpenAI)
        toast.info(generationMode === 'template' ? '⚡ Matching best template...' : '🤖 Generating smart contract with AI...');
        const result = await generateSmartContract(prompt, 3, generationMode);
        setCodeGeneration(result);
        setAnalysisData(result.analysis);
        setGeneratedCode(result.codeGeneration.code);

        if (result.success) {
          toast.success(
            `✅ Contract generated successfully in ${result.codeGeneration.totalIterations} iteration(s)!`,
          );

          // Create a synthetic template from the AI result to satisfy the UI
          const blueprint = result.codeGeneration.blueprint;
          const syntheticTemplate: SmartContractTemplate = {
            id: 'generated-' + Date.now(),
            name: blueprint.contractName,
            category: 'other', // Default
            version: blueprint.solidityVersion,
            description: blueprint.description,
            tags: ['AI Generated', ...blueprint.inheritance],
            baseCode: result.codeGeneration.code,
            imports: blueprint.imports,
            parameters: [], // We could parse constructor params here if needed
            complexity: 'intermediate',
            estimatedGasUsage: 'Unknown',
            auditStatus: 'pending',
            lastUpdated: new Date().toISOString(),
            matchKeywords: [],
            relatedFeatures: []
          };

          setSelectedTemplateData(syntheticTemplate);
          setCurrentStep(3); // Move directly to code review
        } else {
          toast.error('❌ Generation failed after multiple attempts');
          setCurrentStep(2);
        }
      } else {
        // Phase 2: Template-based (fallback)
        const result = await analyzeIntent(prompt);
        setAnalysisData(result);

        try {
          const templateSelection = await selectTemplate(result);
          setTemplateSelectionResult(templateSelection);

          const template = await getTemplateById(templateSelection.templateId);
          setSelectedTemplateData(template);

          toast.success('Analysis complete! Template selected automatically.');
        } catch (templateError) {
          console.warn('Template selection failed', templateError);
          toast.info('Analysis complete! Please select a template.');
        }

        setCurrentStep(2); // Phase 2 - Template Selection
      }
    } catch (error) {
      console.error('Generation failed:', error);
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

  const handlePromptSubmit = (prompt: string, modifiedSummary?: string) => {
    // Logic for "Confirm & Generate" button
    toast.info('Generating contract...');
    console.log('Modified Summary:', modifiedSummary || 'No changes');
    setCurrentStep(2); // Move to Generation
  };

  const handleDynamicFormSubmit = async (parameters: Record<string, any>) => {
    if (!selectedTemplateData) {
      toast.error('No template selected');
      return;
    }

    setIsProcessing(true);

    try {
      const result = await fillTemplate(selectedTemplateData.id, parameters);
      setGeneratedCode(result.filledCode);
      setCurrentStep(2); // Move to Generation/Code Review
      toast.success('Contract generated successfully!');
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
      toast.success(`Template switched to ${template.name}`);
    } catch (error) {
      console.error('Failed to load template:', error);
      toast.error('Failed to load template');
    }
  };

  return (
    <div className={styles.dashboard}>
      {/* Top Bar - Home & Pipeline Stepper */}
      <div className={styles.topBar}>
        <Link href="/dashboard" className={styles.homeBtn}>
          <Home size={20} />
          <span className={styles.homeText}>Dashboard</span>
        </Link>
        <div className={styles.stepperWrapper}>
          <PipelineStepper currentStep={currentStep} onStepClick={setCurrentStep} />
        </div>
      </div>

      <div className={styles.layout}>
        {/* Left Panel - Configuration & Context */}
        <div className={styles.leftPanel}>
          <div className={styles.panelSection}>
            <div className={styles.panelTitle}>AI Configuration</div>
            <GenerationModeSelector mode={generationMode} onChange={setGenerationMode} />
            <AIModelConfig selectedModel={selectedModel} onSelect={setSelectedModel} />
          </div>
          <div className={styles.panelSection}>
            <RolesManager />
          </div>
          <div className={styles.panelSection}>
            <TemplateSelector selected={selectedTemplate} onSelect={setSelectedTemplate} />
          </div>
          <div className={styles.panelSection}>
            <EventTimeline currentStep={currentStep} />
          </div>
        </div>

        {/* Main Panel - Interaction & Code */}
        <div className={styles.mainPanel}>
          <div className={styles.panelSection}>
            <PromptInput
              onAnalyze={handleAnalyze}
              onReanalyze={handleReanalyze}
              onSubmit={handlePromptSubmit}
              isAnalyzing={isProcessing}
              analysisResult={analysisData}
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

              <div className={styles.panelSection}>
                <DynamicForm
                  parameters={selectedTemplateData.parameters}
                  onSubmit={handleDynamicFormSubmit}
                  isLoading={isProcessing}
                  foundParameters={templateSelectionResult?.foundParameters}
                />
              </div>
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
                <CodeEditor code={generatedCode} />
              </div>
              <div className={styles.panelSection}>
                <OptimizerPanel />
              </div>
            </>
          )}

          <div className={styles.panelSection}>
            {/* Show Orchestrator when processing */}
            <AgentOrchestrator isActive={isProcessing} />
          </div>
        </div>

        {/* Right Panel - Validation & Metrics */}
        <div className={styles.rightPanel}>
          <div className={styles.panelSection}>
            <ReliabilityScore currentStep={currentStep} />
          </div>
          <div className={styles.panelSection}>
            <SimulationPanel />
          </div>
          <div className={styles.panelSection}>
            <SecurityGates currentStep={currentStep} />
          </div>
          <div className={styles.panelSection}>
            <ContractExplainer currentStep={currentStep} />
          </div>
        </div>
      </div>
    </div>
  );
}
