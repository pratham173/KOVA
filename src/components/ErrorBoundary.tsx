import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function parseErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error || 'An unexpected error occurred.');
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.toLowerCase().includes('permission')) {
        return 'Your account does not have permission to access that resource. Please sign in again or return to the storefront.';
      }
      return parsed.error;
    }
  } catch {
    // Standard non-JSON error
  }
  return raw || 'Something went wrong while rendering this view.';
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: parseErrorMessage(error),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught an error:', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-4 py-16 bg-[#F2EFE9] dark:bg-[#121214] text-[#171716] dark:text-[#F3F1EC]">
          <div className="max-w-md w-full glass-surface rounded-sm p-8 space-y-5 text-center">
            <div className="w-11 h-11 mx-auto rounded-[3px] bg-[#FEF2F2] dark:bg-[#B91C1C]/20 border border-[#B91C1C]/25 flex items-center justify-center text-[#991B1B] dark:text-[#FCA5A5]">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-bold tracking-[-0.02em]">
                Unable to display this view
              </h1>
              <p className="text-sm text-[#5C5851] dark:text-[#A4A097] leading-relaxed">
                {this.state.message}
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[3px] bg-[#171716] dark:bg-[#F3F1EC] text-[#FAF9F6] dark:text-[#141413] text-sm font-medium hover:bg-[#3B66F5] dark:hover:bg-[#3B66F5] dark:hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Return to Storefront</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
