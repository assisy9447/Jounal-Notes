import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Alba ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F5F2] flex items-center justify-center p-6">
          <div className="bg-white border border-[#EAE6DF] rounded-2xl max-w-md w-full p-6 shadow-sm">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              Something went wrong
            </h2>
            <p className="text-sm text-[#7A7670] mt-2 leading-relaxed">
              We hit an unexpected issue while syncing your workspace. You can reload to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90 transition-opacity"
            >
              Reload workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
