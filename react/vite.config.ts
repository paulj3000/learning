/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { djangoDevProxy, djangoDevTarget } from './src/api/devProxy.ts';
import { assertValidApiBase } from './src/api/apiBase.ts';
import {
  cognitoEnvFallback,
  diagnosticsLines,
  probeDjango,
  type CognitoSource,
  type DiagnosticsEnv,
} from './src/api/devDiagnostics.ts';

/**
 * Prints the /api proxy target (Django, the only backend; whether it answers there) and
 * whether Cognito is configured, once the dev server is listening. `vite dev` only.
 */
function laiDevDiagnostics(env: DiagnosticsEnv, cognitoSource: CognitoSource): Plugin {
  return {
    name: 'lai-dev-diagnostics',
    apply: 'serve',
    configureServer(server) {
      server.httpServer?.once('listening', () => {
        const health =
          server.config.mode === 'development'
            ? probeDjango(djangoDevTarget(env))
            : Promise.resolve(null);
        void health.then((result) => {
          for (const line of diagnosticsLines({ env, cognitoSource, health: result })) {
            server.config.logger.info(line);
          }
        });
      });
    },
  };
}

export default defineConfig(({ mode, command }) => {
  // react/.env*, then the shell. Server-side only: the client still sees only VITE_* values.
  const reactEnv = loadEnv(mode, process.cwd(), '');
  // The repository-root .env (`cp .env.sample .env`) that `make runserver` reads, so the Django
  // port and the Cognito pool are written once for both servers. react/ and the shell win.
  const rootEnv = loadEnv(mode, '..', ['DJANGO_DEV_PORT', 'COGNITO_']);
  const env: DiagnosticsEnv = {
    ...reactEnv,
    DJANGO_DEV_PORT: reactEnv.DJANGO_DEV_PORT || rootEnv.DJANGO_DEV_PORT,
  };
  // An unusable API origin would silently fall back to same-origin at runtime; refuse it here.
  assertValidApiBase({
    VITE_DJANGO_API_BASE: reactEnv.VITE_DJANGO_API_BASE,
    DEV: command === 'serve',
  });

  let cognitoSource: CognitoSource = null;
  if (command === 'serve' && mode === 'development') {
    // `vite dev` only: a build (site-release), a unit test or the e2e harness names
    // VITE_COGNITO_* explicitly and never falls back.
    const cognito = cognitoEnvFallback(reactEnv, rootEnv);
    cognitoSource = cognito.source;
    for (const key of ['VITE_COGNITO_USER_POOL_ID', 'VITE_COGNITO_CLIENT_ID'] as const) {
      const value = cognito.env[key];
      if (value && !process.env[key]) process.env[key] = value;
      env[key] = value;
    }
  }

  return {
    // My Island is on by default in a build (MLI web flag). The shipped-content suites (content
    // export, portal gate, scene asset index, manifests) describe the base world, so a unit-test
    // run has it off unless the shell sets it; My Island tests name the flag they need.
    define:
      mode === 'test' && !process.env.VITE_LAI_MY_ISLAND_ENABLED
        ? { 'import.meta.env.VITE_LAI_MY_ISLAND_ENABLED': JSON.stringify('false') }
        : {},
    // Tailwind only compiles CSS that imports it: src/features/admin/admin.css (ADR-023)
    // and src/features/portal/portal.css (ADR-052).
    plugins: [react(), tailwindcss(), laiDevDiagnostics(env, cognitoSource)],
    // `vite dev` only: forwards /api to the local Django (TR-D14), the only backend (AMP-03).
    // Port 5183 by default (owner, 2026-11-05; 5173 is used by other checkouts); VITE_DEV_PORT
    // overrides. Django's port: DJANGO_DEV_PORT (default 8010; the owner's setup uses 8000).
    server: {
      port: Number(reactEnv.VITE_DEV_PORT) || 5183,
      strictPort: true,
      proxy: djangoDevProxy(env),
    },
    test: {
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      css: true,
      exclude: ['node_modules', 'dist', 'e2e'],
      // Starting a jsdom environment for every file was most of the suite's time. Component
      // tests (`.test.tsx`) get jsdom; logic tests (`.test.ts`) run in Node, and one that needs
      // a DOM opts in with a `// @vitest-environment jsdom` docblock (as `game/` does).
      projects: [
        {
          extends: true,
          test: {
            name: 'dom',
            environment: 'jsdom',
            include: ['src/**/*.{test,spec}.tsx'],
          },
        },
        {
          extends: true,
          test: {
            name: 'node',
            environment: 'node',
            include: ['src/**/*.{test,spec}.ts', '../server/**/*.test.ts', '../infra/**/*.test.ts'],
          },
        },
      ],
    },
  };
});
