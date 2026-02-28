/**
 * ErrorBoundary Component
 * 
 * Global React error boundary for catching rendering errors.
 * Provides fallback UI and error logging.
 * 
 * Responsibilities:
 * - Catch React component errors
 * - Display fallback UI
 * - Log errors for debugging
 * - Allow recovery from errors
 */

'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { 
    AlertTriangle, 
    RefreshCw, 
    Home,
    Bug,
    Copy,
    Check
} from 'lucide-react';
import styles from './ErrorBoundary.module.css';

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
    onError?: (error: Error, errorInfo: ErrorInfo) => void;
    resetKeys?: any[];
}

interface State {
    hasError: boolean;
    error: Error | null;
    errorInfo: ErrorInfo | null;
    copied: boolean;
}

class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = {
            hasError: false,
            error: null,
            errorInfo: null,
            copied: false,
        };
    }

    static getDerivedStateFromError(error: Error): Partial<State> {
        return {
            hasError: true,
            error,
        };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
        this.setState({
            error,
            errorInfo,
        });
        
        // Log error to console or error reporting service
        console.error('ErrorBoundary caught an error:', error, errorInfo);
        
        // Call optional error callback
        if (this.props.onError) {
            this.props.onError(error, errorInfo);
        }
    }

    componentDidUpdate(prevProps: Props): void {
        // Reset error state when resetKeys change
        if (this.props.resetKeys) {
            const hasResetKeyChanged = 
                !prevProps.resetKeys || 
                this.props.resetKeys.some((key, index) => key !== prevProps.resetKeys?.[index]);
            
            if (hasResetKeyChanged && this.state.hasError) {
                this.resetError();
            }
        }
    }

    resetError = (): void => {
        this.setState({
            hasError: false,
            error: null,
            errorInfo: null,
            copied: false,
        });
    };

    handleReload = (): void => {
        window.location.reload();
    };

    handleGoHome = (): void => {
        window.location.href = '/';
    };

    handleCopyError = (): void => {
        const { error, errorInfo } = this.state;
        const errorText = `
Error: ${error?.message}
Stack: ${error?.stack}
Component Stack: ${errorInfo?.componentStack}
        `.trim();
        
        navigator.clipboard.writeText(errorText).then(() => {
            this.setState({ copied: true });
            setTimeout(() => this.setState({ copied: false }), 2000);
        });
    };

    render(): ReactNode {
        if (this.state.hasError) {
            // Custom fallback UI
            if (this.props.fallback) {
                return this.props.fallback;
            }

            return (
                <div className={styles.errorContainer}>
                    <div className={styles.errorCard}>
                        {/* Icon */}
                        <div className={styles.icon}>
                            <AlertTriangle size={48} />
                        </div>

                        {/* Title */}
                        <h1 className={styles.title}>Something went wrong</h1>
                        <p className={styles.subtitle}>
                            An unexpected error occurred while rendering this component.
                        </p>

                        {/* Error Details */}
                        {this.state.error && (
                            <div className={styles.errorDetails}>
                                <div className={styles.errorMessage}>
                                    <strong>Error:</strong> {this.state.error.message}
                                </div>
                            </div>
                        )}

                        {/* Actions */}
                        <div className={styles.actions}>
                            <button 
                                onClick={this.resetError}
                                className={styles.primaryButton}
                            >
                                <RefreshCw size={18} />
                                Try Again
                            </button>
                            
                            <button 
                                onClick={this.handleReload}
                                className={styles.secondaryButton}
                            >
                                <RefreshCw size={18} />
                                Reload Page
                            </button>
                            
                            <button 
                                onClick={this.handleGoHome}
                                className={styles.secondaryButton}
                            >
                                <Home size={18} />
                                Go Home
                            </button>
                            
                            <button 
                                onClick={this.handleCopyError}
                                className={styles.secondaryButton}
                            >
                                {this.state.copied ? <Check size={18} /> : <Copy size={18} />}
                                {this.state.copied ? 'Copied!' : 'Copy Error'}
                            </button>
                        </div>

                        {/* Dev Info */}
                        {process.env.NODE_ENV === 'development' && (
                            <details className={styles.devInfo}>
                                <summary>
                                    <Bug size={14} />
                                    Developer Info
                                </summary>
                                <pre className={styles.stackTrace}>
                                    {this.state.error?.stack}
                                    {this.state.errorInfo?.componentStack}
                                </pre>
                            </details>
                        )}
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;

// Hook for using error boundary functionality in functional components
export const useErrorHandler = () => {
    const [error, setError] = React.useState<Error | null>(null);

    const resetError = React.useCallback(() => {
        setError(null);
    }, []);

    React.useEffect(() => {
        if (error) {
            throw error;
        }
    }, [error]);

    return { setError, resetError };
};
