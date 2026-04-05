import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  buildProjectFilePaths,
  findAppFilePath,
  getTemplateContent,
} from '@/src/lib/webMakerTemplates';
import { DEFAULT_WEBMAKER_CODEGEN_MODEL_ID } from '@/src/lib/webMakerModels';

export type ViewMode = 'preview' | 'code' | 'split';
export type DeviceFrame = 'desktop' | 'tablet' | 'mobile';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  metadata?: {
    code?: string;
    isGenerating?: boolean;
  };
}

export interface WebMakerProject {
  id: string;
  name: string;
  code: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

interface HistoryEntry {
  code: string;
  prompt: string;
  timestamp: number;
}

export type FileStatus = 'pending' | 'writing' | 'done';

export interface ProjectFile {
  path: string;
  content: string;
  status: FileStatus;
}

export interface AnalysisConfig {
  enrichedPrompt: string;
  appName: string;
  detectedType: string;
  recommendedStack: string;
  recommendedDb: string;
  recommendedArch: string;
  features: { label: string; enabled: boolean }[];
}

interface WebMakerState {
  viewMode: ViewMode;
  deviceFrame: DeviceFrame;
  isGenerating: boolean;
  isAnalyzing: boolean;
  generatedCode: string;
  streamBuffer: string;
  currentProject: WebMakerProject | null;
  projects: WebMakerProject[];
  messages: Message[];
  codeHistory: HistoryEntry[];
  historyIndex: number;
  configModalOpen: boolean;
  analysisConfig: AnalysisConfig | null;
  confirmedStack: string;
  confirmedArch: string;
  confirmedDb: string;
  confirmedAppName: string;
  projectFiles: ProjectFile[];
  activeFilePath: string | null;
  /** After at least one successful AI generation: further prompts edit code without re-running analysis / ConfigModal. */
  hasCompletedAiGeneration: boolean;
  /** Gemini model for code generation / edits (allowlist enforced on the API). */
  codegenModelId: string;

  setViewMode: (mode: ViewMode) => void;
  setDeviceFrame: (frame: DeviceFrame) => void;
  setIsGenerating: (isGenerating: boolean) => void;
  setIsAnalyzing: (isAnalyzing: boolean) => void;
  setGeneratedCode: (code: string, prompt?: string) => void;
  setGeneratedCodeDirect: (code: string) => void;
  appendStreamBuffer: (chunk: string) => void;
  clearStreamBuffer: () => void;
  addMessage: (message: Message) => void;
  createProject: (name: string) => WebMakerProject;
  updateProject: (project: WebMakerProject) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  setConfigModalOpen: (open: boolean) => void;
  setAnalysisConfig: (config: AnalysisConfig | null) => void;
  setConfirmedConfig: (stack: string, arch: string, db: string, appName: string) => void;
  setProjectFiles: (files: ProjectFile[]) => void;
  updateProjectFile: (path: string, content: string, status: FileStatus) => void;
  setActiveFilePath: (path: string | null) => void;
  initProjectStructure: (arch: string, stack: string) => void;
  /** Fill or sync the IDE file tree (Code view) with generatedCode. */
  ensureProjectIdeFiles: () => void;
  setHasCompletedAiGeneration: (value: boolean) => void;
  setCodegenModelId: (id: string) => void;
  reset: () => void;
}

const DEFAULT_CODE = `import React from "react";
import { Sparkles } from "lucide-react";

export default function App() {
  return (
    <div className="min-h-screen bg-gray-950 text-white font-sans flex flex-col items-center justify-center p-8">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-cyan-900/20 via-gray-950 to-gray-950" />
      <div className="relative z-10 w-full max-w-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-12 rounded-3xl shadow-2xl text-center">
        <div className="mx-auto w-16 h-16 mb-8 bg-gradient-to-br from-cyan-400 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg shadow-cyan-500/20">
          <Sparkles className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight mb-4 bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">
          PromptChain Studio
        </h1>
        <p className="text-gray-400 text-lg leading-relaxed">
          Describe the interface you want to build in the left panel.
        </p>
        <div className="mt-8 flex items-center justify-center gap-2 text-sm text-gray-500">
          <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          Ready to build
        </div>
      </div>
    </div>
  );
}`;

export const useWebMakerStore = create<WebMakerState>()(
  persist(
    (set, get) => ({
      viewMode: 'split',
      deviceFrame: 'desktop',
      isGenerating: false,
      isAnalyzing: false,
      generatedCode: DEFAULT_CODE,
      streamBuffer: '',
      currentProject: null,
      projects: [],
      configModalOpen: false,
      analysisConfig: null,
      confirmedStack: 'frontend',
      confirmedArch: 'feature',
      confirmedDb: 'mongodb',
      confirmedAppName: 'my-promptchain-app',
      projectFiles: [],
      activeFilePath: null,
      hasCompletedAiGeneration: false,
      codegenModelId: DEFAULT_WEBMAKER_CODEGEN_MODEL_ID,
      messages: [
        {
          id: 'welcome',
          role: 'assistant',
          content: 'Welcome! Describe what you want to build in a short sentence if you like. The AI will analyze your request and scaffold a full application automatically.',
          timestamp: Date.now(),
        }
      ],
      codeHistory: [{ code: DEFAULT_CODE, prompt: 'initial', timestamp: Date.now() }],
      historyIndex: 0,

      setViewMode: (mode) =>
        set((state) => {
          if (state.isGenerating && mode !== 'code') {
            return {};
          }
          return { viewMode: mode };
        }),
      setDeviceFrame: (frame) => set({ deviceFrame: frame }),
      setIsGenerating: (isGenerating) =>
        set((state) =>
          isGenerating
            ? { isGenerating: true, viewMode: 'code' as ViewMode }
            : { isGenerating: false },
        ),
      setIsAnalyzing: (isAnalyzing) => set({ isAnalyzing }),
      setConfigModalOpen: (open) => set({ configModalOpen: open }),
      setAnalysisConfig: (config) => set({ analysisConfig: config }),
      setConfirmedConfig: (stack, arch, db, appName) => set({
        confirmedStack: stack,
        confirmedArch: arch,
        confirmedDb: db,
        confirmedAppName: appName,
      }),

      setProjectFiles: (files) => set({ projectFiles: files }),
      setActiveFilePath: (path) => set({ activeFilePath: path }),
      updateProjectFile: (path, content, status) => set((state) => ({
        projectFiles: state.projectFiles.map(f =>
          f.path === path ? { ...f, content, status } : f
        ),
      })),

      initProjectStructure: (arch, stack) => {
        const paths = buildProjectFilePaths(arch, stack);
        const files: ProjectFile[] = paths.map((path) => ({
          path,
          content: '',
          status: 'pending' as FileStatus,
        }));
        set({ projectFiles: files, activeFilePath: null });
      },

      ensureProjectIdeFiles: () =>
        set((state) => {
          const appName = state.confirmedAppName;
          const gen = state.generatedCode;
          const arch = state.confirmedArch;
          const stack = state.confirmedStack;
          const existingApp = findAppFilePath(state.projectFiles);

          if (state.projectFiles.length > 0 && existingApp) {
            const appFile = state.projectFiles.find((f) => f.path === existingApp);
            if (appFile && appFile.content !== gen) {
              return {
                projectFiles: state.projectFiles.map((f) =>
                  f.path === existingApp ? { ...f, content: gen, status: 'done' as const } : f,
                ),
              };
            }
            return {};
          }

          const paths = buildProjectFilePaths(arch, stack);
          const mainApp = findAppFilePath(paths.map((p) => ({ path: p }))) || paths[0];
          const files: ProjectFile[] = paths.map((path) => ({
            path,
            content: path === mainApp ? gen : getTemplateContent(path, appName),
            status: 'done' as const,
          }));
          const nextActive =
            state.activeFilePath && files.some((f) => f.path === state.activeFilePath)
              ? state.activeFilePath
              : mainApp;
          return { projectFiles: files, activeFilePath: nextActive };
        }),

      setHasCompletedAiGeneration: (value) => set({ hasCompletedAiGeneration: value }),
      setCodegenModelId: (id) => set({ codegenModelId: id }),

      setGeneratedCode: (code, prompt = '') => set((state) => {
        const newHistory = state.codeHistory.slice(0, state.historyIndex + 1);
        newHistory.push({ code, prompt, timestamp: Date.now() });
        return {
          generatedCode: code,
          codeHistory: newHistory,
          historyIndex: newHistory.length - 1,
        };
      }),

      setGeneratedCodeDirect: (code) => set({ generatedCode: code }),

      appendStreamBuffer: (chunk) => set((state) => ({
        streamBuffer: state.streamBuffer + chunk
      })),
      clearStreamBuffer: () => set({ streamBuffer: '' }),

      addMessage: (message) => set((state) => ({
        messages: [...state.messages, message],
      })),

      createProject: (name) => {
        const project: WebMakerProject = {
          id: crypto.randomUUID(),
          name,
          code: DEFAULT_CODE,
          messages: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        set((state) => ({
          projects: [...state.projects, project],
          currentProject: project,
        }));
        return project;
      },

      updateProject: (project) => set((state) => ({
        projects: state.projects.map(p =>
          p.id === project.id ? { ...project, updatedAt: Date.now() } : p
        ),
        currentProject: state.currentProject?.id === project.id ? project : state.currentProject,
      })),

      undo: () => set((state) => {
        if (state.historyIndex <= 0) return state;
        const newIndex = state.historyIndex - 1;
        return {
          historyIndex: newIndex,
          generatedCode: state.codeHistory[newIndex].code,
        };
      }),

      redo: () => set((state) => {
        if (state.historyIndex >= state.codeHistory.length - 1) return state;
        const newIndex = state.historyIndex + 1;
        return {
          historyIndex: newIndex,
          generatedCode: state.codeHistory[newIndex].code,
        };
      }),

      canUndo: () => get().historyIndex > 0,
      canRedo: () => get().historyIndex < get().codeHistory.length - 1,

      reset: () => set({
        generatedCode: DEFAULT_CODE,
        streamBuffer: '',
        hasCompletedAiGeneration: false,
        projectFiles: [],
        activeFilePath: null,
        codeHistory: [{ code: DEFAULT_CODE, prompt: 'initial', timestamp: Date.now() }],
        historyIndex: 0,
        messages: [
          {
            id: 'welcome',
            role: 'assistant',
            content: 'Welcome! Describe what you want to build in a short sentence if you like. The AI will analyze your request and scaffold a full application automatically.',
            timestamp: Date.now(),
          }
        ],
      }),
    }),
    {
      name: 'web-maker-storage',
      partialize: (state) => ({
        projects: state.projects,
        codegenModelId: state.codegenModelId,
      }),
    }
  )
);
