import React from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error?.message || 'An unexpected system anomaly occurred.';
    try {
      const parsed = JSON.parse(message);
      if (parsed && parsed.operationType && parsed.error) {
        message = `Database ${parsed.operationType} error: ${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('J.A.R.V.I.S HUD ErrorBoundary caught error:', error, info.componentStack);
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#02050c] text-cyan-100 flex items-center justify-center p-6 font-mono">
          <div className="max-w-lg w-full hud-panel corner-brackets p-6 rounded-xl border border-rose-500/50 space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <ShieldAlert className="w-7 h-7 shrink-0" />
              <div>
                <h2 className="text-base font-hud font-bold uppercase tracking-wider text-rose-200">
                  J.A.R.V.I.S Recovery Protocol
                </h2>
                <p className="text-[11px] text-rose-400/80">Core interface intercepted an unexpected exception</p>
              </div>
            </div>
            <div className="p-3 rounded bg-black/60 border border-rose-500/30 text-xs text-rose-200/90 break-words">
              {this.state.errorMessage}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={this.handleRecover}
                className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore HUD</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/30 text-cyan-200 text-xs cursor-pointer"
              >
                Reload Interface
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
