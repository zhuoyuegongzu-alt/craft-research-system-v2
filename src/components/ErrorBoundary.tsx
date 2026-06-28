import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary] caught:", error, info);
  }

  reset = () => this.setState({ hasError: false, error: null });

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-card border border-border rounded-lg p-6">
            <h1 className="text-lg font-semibold mb-2">页面渲染出错</h1>
            <p className="text-sm text-muted-foreground mb-4 break-all">
              {this.state.error?.message ?? "未知错误"}
            </p>
            <div className="flex gap-2">
              <button
                onClick={this.reset}
                className="text-sm px-3 py-1.5 rounded border border-border hover:bg-muted"
              >
                重试
              </button>
              <a
                href="/"
                className="text-sm px-3 py-1.5 rounded border border-border hover:bg-muted"
              >
                返回首页
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
