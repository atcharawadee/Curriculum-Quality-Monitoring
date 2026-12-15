import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    // Log internally for developers only; never expose stack traces or tokens in the UI
    console.error('Application ErrorBoundary caught an error:', error.message, info.componentStack);
  }

  private handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
          <div
            role="alert"
            className="w-full max-w-md rounded-xl border border-rose-200 bg-white p-7 text-center shadow-[0_1px_3px_rgba(15,23,42,0.06)]"
          >
            <div
              aria-hidden="true"
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700"
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="mt-4 text-base font-bold text-slate-900">
              ไม่สามารถดำเนินการได้ กรุณาลองใหม่อีกครั้ง
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              เกิดข้อผิดพลาดที่ไม่คาดคิดในระบบ กรุณารีโหลดหน้าจอหรือติดต่อผู้ดูแลระบบหากปัญหายังคงอยู่
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-5 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
              <span>โหลดหน้าจอใหม่</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
