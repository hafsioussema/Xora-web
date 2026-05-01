'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    // Update state so the next render will show the fallback UI.
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error inside ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div className="flex h-full w-full items-center justify-center p-4 min-h-[200px] border border-[--semantic-error] bg-[--semantic-error]/10 rounded-lg">
          <div className="text-center space-y-2">
            <h2 className="text-lg font-bold text-[--semantic-error]">Widget Error</h2>
            <p className="text-sm text-gray-400">
              {this.state.error?.message || 'Failed to load component.'}
            </p>
            <button
              className="px-4 py-2 mt-2 text-sm bg-[--semantic-error] text-white rounded hover:opacity-80 transition-opacity"
              onClick={() => this.setState({ hasError: false, error: undefined })}
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
