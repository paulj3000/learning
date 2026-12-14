import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * The app's one child-safe error page, for the error boundary and the router's error element
 * alike (REV-02 H-B1). It shows nothing from the error itself (no message, stack or status), and
 * its way out is a plain link to the start of the app, never the browser's Back.
 */
export function AppErrorPage() {
  return (
    <div role="alert">
      <h1>Something went wrong</h1>
      <p>Please refresh the page. If this keeps happening, tell a grown-up.</p>
      <a href="/">Go to the start</a>
    </div>
  );
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled application error', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return <AppErrorPage />;
    }

    return this.props.children;
  }
}
