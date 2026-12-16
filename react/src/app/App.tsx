import { useEffect, useState, type ReactNode } from 'react';
import {
  createBrowserRouter,
  RouterProvider,
  useRouteError,
  type RouteObject,
} from 'react-router-dom';
import { AppRoutes } from './AppRoutes';
import { AppErrorPage, ErrorBoundary } from './ErrorBoundary';
import { AuthProvider } from '../features/auth/AuthContext';
import { ChildAudioPreferencesSync } from '../audio/preferences';
import { ChildSessionProvider } from '../features/child-auth/ChildSessionContext';
import { DjangoAccountProvider } from '../features/auth/DjangoAccountContext';

/**
 * Everything under the router: unchanged from the `BrowserRouter` days, plus the child's own
 * sign-in session (ADR-075), which the audio preferences and the routes' guards read.
 */
function AppRoot() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <ChildSessionProvider>
        <ChildAudioPreferencesSync />
        <AppRoutes />
      </ChildSessionProvider>
    </>
  );
}

/**
 * LAI-NAV-16h (owner decision 16h, 2026-12-08): a data router, so the Navigation Engine can use
 * react-router's own `useBlocker` for browser Back and Forward while an activity has unsaved
 * work. It is generic: one catch-all route renders the same `AppRoutes` as before, so every route,
 * redirect and guard is unchanged. Nothing here knows about any activity.
 */
export function createAppRouter() {
  return createBrowserRouter(appRouteObjects());
}

/**
 * REV-02 H-B1: a data router catches a route's render error itself (the app's `ErrorBoundary` sits
 * outside it), and without an error element it shows its developer screen with the message and
 * stack. The catch-all route therefore renders the app's own child-safe page instead. Exported
 * with a stand-in root for tests.
 */
export function appRouteObjects(root: ReactNode = <AppRoot />): RouteObject[] {
  return [{ path: '*', element: root, errorElement: <RouteErrorPage /> }];
}

function RouteErrorPage() {
  const error = useRouteError();
  useEffect(() => {
    // Same as `ErrorBoundary`: to the console for developers, never to the page.
    console.error('Unhandled route error', error);
  }, [error]);
  return <AppErrorPage />;
}

export function App() {
  // One router per mounted app (not at import time), so tests and hot reload stay clean.
  const [router] = useState(createAppRouter);
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DjangoAccountProvider>
          <RouterProvider router={router} />
        </DjangoAccountProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
