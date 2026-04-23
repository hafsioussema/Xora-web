'use client';

import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useWebMakerStore } from '@/src/store/webMakerStore';
import { Message, AnalysisConfig } from '@/src/store/webMakerStore';
import { getTemplateContent, findAppFilePath } from '@/src/lib/webMakerTemplates';
import { v4 as uuidv4 } from 'uuid';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

function cleanStreamChunk(buffer: string): string {
  return buffer
    .replace(/^```(?:jsx?|tsx?|javascript|typescript|react)?\n?/gim, '')
    .replace(/```\s*$/gm, '')
    .replace(/^(javascript|typescript|jsx|tsx)\s*\n/i, '');
}

export function useWebMakerSocket() {
  const socketRef = useRef<Socket | null>(null);
  const streamAccRef = useRef('');
  const fileTimerRef = useRef<NodeJS.Timeout | null>(null);
  const {
    setIsGenerating,
    setIsAnalyzing,
    setGeneratedCode,
    appendStreamBuffer,
    clearStreamBuffer,
    addMessage,
    setConfigModalOpen,
    setAnalysisConfig,
    setHasCompletedAiGeneration,
  } = useWebMakerStore();

  useEffect(() => {
    const accessToken =
      (typeof window !== 'undefined' && (localStorage.getItem('access_token') || sessionStorage.getItem('access_token'))) ||
      '';
    const socket = io(API_URL, {
      transports: ['websocket'],
      path: '/socket.io',
      auth: { token: accessToken },
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('[WebMaker] Connected to server');
    });

    socket.on('analysis-result', (data: AnalysisConfig) => {
      setIsAnalyzing(false);
      setAnalysisConfig(data);
      setConfigModalOpen(true);
    });

    socket.on('generation-start', () => {
      setIsAnalyzing(false);
      setIsGenerating(true);
      clearStreamBuffer();
      streamAccRef.current = '';

      // Start populating template files progressively
      const store = useWebMakerStore.getState();
      const files = store.projectFiles;
      const appName = store.confirmedAppName || 'my-app';
      const appPath = findAppFilePath(files);

      let fileIndex = 0;
      const templateFiles = files.filter(f => f.path !== appPath);

      const writeNextFile = () => {
        if (fileIndex >= templateFiles.length) {
          // All template files done, now the App file is "writing" (streaming)
          if (appPath) {
            useWebMakerStore.getState().updateProjectFile(appPath, '', 'writing');
            useWebMakerStore.getState().setActiveFilePath(appPath);
          }
          return;
        }

        const file = templateFiles[fileIndex];
        const content = getTemplateContent(file.path, appName);

        useWebMakerStore.getState().updateProjectFile(file.path, '', 'writing');
        useWebMakerStore.getState().setActiveFilePath(file.path);

        setTimeout(() => {
          useWebMakerStore.getState().updateProjectFile(file.path, content, 'done');
          fileIndex++;
          writeNextFile();
        }, 250 + Math.random() * 200);
      };

      fileTimerRef.current = setTimeout(writeNextFile, 300);
    });

    socket.on('generation-chunk', (chunk: string) => {
      streamAccRef.current += chunk;
      const cleaned = cleanStreamChunk(streamAccRef.current);
      useWebMakerStore.setState({ streamBuffer: cleaned });
    });

    socket.on('generation-complete', (data: { code: string; description: string } | string) => {
      setIsGenerating(false);
      setHasCompletedAiGeneration(true);
      if (fileTimerRef.current) clearTimeout(fileTimerRef.current);

      let code: string;
      let description: string;

      if (typeof data === 'string') {
        code = data;
        description = 'Component generated successfully.';
      } else {
        code = data.code;
        description = data.description || 'Component generated successfully.';
      }

      const lastUserMsg = useWebMakerStore.getState().messages
        .filter(m => m.role === 'user')
        .pop();

      setGeneratedCode(code, lastUserMsg?.content || '');
      clearStreamBuffer();
      streamAccRef.current = '';

      // Mark App file as done and all remaining pending files as done
      const files = useWebMakerStore.getState().projectFiles;
      const appPath = findAppFilePath(files);
      const updatedFiles = files.map(f => {
        if (f.path === appPath) return { ...f, content: code, status: 'done' as const };
        if (f.status === 'pending' || f.status === 'writing') {
          const content = getTemplateContent(f.path, useWebMakerStore.getState().confirmedAppName || 'my-app');
          return { ...f, content, status: 'done' as const };
        }
        return f;
      });
      useWebMakerStore.setState({ projectFiles: updatedFiles });

      const assistantMessage: Message = {
        id: uuidv4(),
        role: 'assistant',
        content: description,
        timestamp: Date.now(),
        metadata: { code },
      };
      addMessage(assistantMessage);
    });

    socket.on('generation-error', (error: string) => {
      setIsGenerating(false);
      setIsAnalyzing(false);
      clearStreamBuffer();
      streamAccRef.current = '';
      if (fileTimerRef.current) clearTimeout(fileTimerRef.current);

      const errorMessage: Message = {
        id: uuidv4(),
        role: 'assistant',
        content: `Error: ${error}. Please try again.`,
        timestamp: Date.now(),
      };
      addMessage(errorMessage);
    });

    return () => {
      socket.disconnect();
      if (fileTimerRef.current) clearTimeout(fileTimerRef.current);
    };
  }, [setIsGenerating, setIsAnalyzing, setGeneratedCode, setHasCompletedAiGeneration, appendStreamBuffer, clearStreamBuffer, addMessage, setConfigModalOpen, setAnalysisConfig]);

  const sendPrompt = useCallback((prompt: string, context?: string) => {
    if (socketRef.current) {
      const { generatedCode: code, hasCompletedAiGeneration, codegenModelId } =
        useWebMakerStore.getState();
      setIsAnalyzing(true);
      socketRef.current.emit('webmaker-generate', {
        prompt,
        context,
        currentCode: code,
        hasCompletedAiGeneration,
        codegenModelId,
      });
    }
  }, [setIsAnalyzing]);

  const sendConfirmedConfig = useCallback((config: {
    enrichedPrompt: string;
    features: { label: string; enabled: boolean }[];
    extraInstructions?: string;
    codegenModelId?: string;
  }) => {
    if (socketRef.current) {
      // Initialize project structure before sending
      const store = useWebMakerStore.getState();
      store.initProjectStructure(store.confirmedArch, store.confirmedStack);

      socketRef.current.emit('webmaker-confirm-generate', {
        ...config,
        codegenModelId: config.codegenModelId ?? store.codegenModelId,
      });
    }
  }, []);

  return { sendPrompt, sendConfirmedConfig, socket: socketRef.current };
}
