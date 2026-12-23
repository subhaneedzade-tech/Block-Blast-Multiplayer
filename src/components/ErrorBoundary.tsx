import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Unexpected error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-[100dvh] w-full bg-[#2255D6] flex items-center justify-center p-5">
        <div className="w-full max-w-[360px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 text-center shadow-[0_6px_0_#131C33] space-y-3">
          <h2 className="font-display text-lg font-extrabold text-[#131C33]">
            Xəta baş verdi
          </h2>
          <p className="text-xs font-medium text-slate-700 break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] font-display text-sm font-extrabold text-[#131C33] cursor-pointer"
          >
            Yenidən yüklə
          </button>
        </div>
      </div>
    );
  }
}
