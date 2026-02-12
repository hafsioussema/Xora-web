'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Home } from 'lucide-react';
import PipelineStepper from '@/components/contract/generate/PipelineStepper';
import PromptInput from '@/components/contract/generate/PromptInput';
import AgentOrchestrator from '@/components/contract/generate/AgentOrchestrator';
import CodeEditor from '@/components/contract/generate/CodeEditor';
import SecurityGates from '@/components/contract/generate/SecurityGates';
import ReliabilityScore from '@/components/contract/generate/ReliabilityScore';
import EventTimeline from '@/components/contract/generate/EventTimeline';
import TemplateSelector from '@/components/contract/generate/TemplateSelector';
import AIModelConfig from '@/components/contract/generate/AIModelConfig';
import ContractExplainer from '@/components/contract/generate/ContractExplainer';
import RolesManager from '@/components/contract/generate/RolesManager';
import SimulationPanel from '@/components/contract/generate/SimulationPanel';
import OptimizerPanel from '@/components/contract/generate/OptimizerPanel';
import styles from './smart-contract.module.css';

export default function SmartContractPage() {
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedTemplate, setSelectedTemplate] = useState('ERC20 + Burnable + Ownable');
  const [selectedModel, setSelectedModel] = useState('gpt-4o');
  const [isProcessing, setIsProcessing] = useState(false);

  // Auto-advance simulation
  const handlePromptSubmit = (prompt: string) => {
    setIsProcessing(true);
    setCurrentStep(1); // Intent Analysis

    // Simulate pipeline progression
    setTimeout(() => setCurrentStep(2), 2500); // Generate
    setTimeout(() => setCurrentStep(3), 6000); // Edit
    setTimeout(() => setCurrentStep(4), 8000); // Security
    setTimeout(() => setCurrentStep(5), 11000); // Tests
    setTimeout(() => setCurrentStep(6), 14000); // Optimize
    setTimeout(() => setCurrentStep(7), 16000); // Validate
    setTimeout(() => {
      setCurrentStep(8);
      setIsProcessing(false);
    }, 18000); // Ready to deploy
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
            <PromptInput onSubmit={handlePromptSubmit} />
          </div>
          {currentStep >= 2 && (
            <>
              <div className={styles.panelSection}>
                <CodeEditor />
              </div>
              <div className={styles.panelSection}>
                <OptimizerPanel />
              </div>
            </>
          )}
          <div className={styles.panelSection}>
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
