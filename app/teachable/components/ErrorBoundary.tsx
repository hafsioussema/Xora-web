'use client';

import { Component, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import styles from './ErrorBoundary.module.css';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

interface ErrorInfo {
  componentStack: string;
}

/**
 * React Error Boundary for TeachableAI section
 * Catches errors in the ML components and displays a user-friendly fallback
 */
export class TeachableErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log to error reporting service
    console.error('TeachableAI Error:', error, errorInfo);
    
    this.setState({
      error,
      errorInfo,
    });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    window.location.href = '/dashboard';
  };

  override render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className={styles.errorContainer}>
          <div className={styles.errorCard}>
            <div className={styles.errorIcon}>
              <AlertCircle size={48} />
            </div>
            
            <h2 className={styles.errorTitle}>Something Went Wrong</h2>
            
            <p className={styles.errorMessage}>
              An error occurred in the Teachable Model Builder. This might be due to:
            </p>
            
            <ul className={styles.errorList}>
              <li>WebGL not being available in your browser</li>
              <li>TensorFlow.js loading issues</li>
              <li>Camera access problems</li>
              <li>Insufficient memory for model training</li>
            </ul>

            {this.state.error && (
              <div className={styles.errorDetails}>
                <code>{this.state.error.message}</code>
              </div>
            )}

            <div className={styles.errorActions}>
              <button 
                className={styles.primaryBtn}
                onClick={this.handleReload}
              >
                <RefreshCw size={16} />
                Try Again
              </button>
              
              <button 
                className={styles.secondaryBtn}
                onClick={this.handleGoHome}
              >
                Go to Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * HOC to wrap components with error boundary
 */
export function withErrorBoundary<P extends object>(
  Component: React.ComponentType<P>
): React.ComponentType<P> {
  return function WithErrorBoundary(props: P) {
    return (
      <TeachableErrorBoundary>
        <Component {...props} />
      </TeachableErrorBoundary>
    );
  };
}
