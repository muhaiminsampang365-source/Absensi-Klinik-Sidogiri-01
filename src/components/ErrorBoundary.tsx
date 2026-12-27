import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { clearCachesAndReload } from './AppUpdateManager';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.warn('UI ErrorBoundary caught:', error.message, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="min-h-screen w-full flex items-center justify-center p-6 text-white"
        style={{
          background: 'linear-gradient(160deg, #b91c1c 0%, #7f1d1d 55%, #590a10 100%)',
        }}
      >
        <div className="w-full max-w-sm rounded-3xl bg-white text-[#1f0d10] p-6 shadow-2xl text-center">
          <h1 className="font-bold text-lg text-[#7f1d1d]">Terjadi Gangguan Tampilan</h1>
          <p className="mt-2 text-sm text-[#5c3d41] leading-relaxed">
            Mohon maaf, tampilan perlu dimuat ulang. Data absensi di server tetap aman.
          </p>
          <button
            type="button"
            onClick={() => void clearCachesAndReload()}
            className="mt-5 w-full min-h-[48px] rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Muat Ulang Aplikasi
          </button>
        </div>
      </div>
    );
  }
}
