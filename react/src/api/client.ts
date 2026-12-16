import { CHILD_CSRF_HEADER, childPrincipal, type ChildPrincipalAccess } from './childPrincipal';
import { ApiError, kindForStatus, type ValidationDetail } from './errors';
import { reportSessionExpired } from './sessionExpiry';

/**
 * A minimal JSON client for the Django API (TR-6). It knows the transport
 * and the error envelope, nothing about gameplay.
 *
 * - Every request carries `Authorization: Bearer <access token>`, asked for
 *   fresh each time (`getAccessToken`). No token at all is `unauthenticated`
 *   without a network call.
 * - A 401 is retried exactly once with a forced token refresh, so an access
 *   token that expired a moment ago does not look like a signed-out parent.
 *   A second 401 is `unauthenticated`: the parent must sign in again. It is
 *   also reported as the end of the session (`onSessionExpired`, by default
 *   the app-wide `reportSessionExpired`), as is a token that disappeared, so
 *   the auth layer can send the parent to sign in and back (LAI-NAV-08).
 *   A token that could not be read in time is not: that is a slow network.
 * - A 503 is `unavailable` and never treated as signed out (ADR-024).
 * - With `provisionAccount`, a `403 account_not_provisioned` (a valid
 *   Cognito sign-in whose parent account Django has not set up yet) is
 *   answered by the explicit onboarding call, `POST me/` (ADR-024: the
 *   account is created only by that endpoint, never by authentication), and
 *   the request is retried once. Concurrent requests share one setup call.
 *   If setup fails the error is `forbidden` / `account_setup_failed`, never
 *   `unauthenticated`: the parent is signed in, so "sign in again" would be
 *   wrong.
 * - Every request is bounded in time (`timeoutMs`, default `DEFAULT_REQUEST_TIMEOUT_MS`),
 *   including reading the token and the body. A request that runs out of time is a
 *   `network` error with code `timeout`, so no page waits forever on a stalled server.
 * - Child mode: while a child who signed in on their own has a session
 *   (`childPrincipal`), every request goes without `Authorization`, with
 *   `credentials: 'same-origin'` (the HttpOnly session cookie) and, on writes, the
 *   `X-LAI-Child-CSRF` header. A 401 asks the session to restore itself once from the
 *   remembered device and retries once; if that fails the session is expired and the error
 *   is `unauthenticated`. No parent token is read, so a parent token and a child session
 *   never mix in one request.
 * - Every failure is an `ApiError`; nothing else is thrown.
 */

/** The default bound on one request (token, response and body), in milliseconds. */
export const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;
export const REQUEST_TIMEOUT_CODE = 'timeout';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const BODY_METHODS: ReadonlySet<HttpMethod> = new Set(['POST', 'PUT', 'PATCH']);

export interface ApiClientOptions {
  baseUrl: string;
  getAccessToken: (options?: { forceRefresh?: boolean }) => Promise<string | null>;
  fetch?: typeof fetch;
  /** Set up the Django parent account on first use (`POST me/`); see above. */
  provisionAccount?: boolean;
  /** Bound on each request; see above. */
  timeoutMs?: number;
  /** Called when Django refuses the session; defaults to `reportSessionExpired`. */
  onSessionExpired?: () => void;
  /** Child mode; defaults to the app's child session (inactive unless a child signed in). */
  childPrincipal?: ChildPrincipalAccess;
}

export interface RequestOptions {
  body?: Record<string, unknown>;
  /**
   * A binary body sent as-is with its own `Content-Type`, instead of JSON (the child photo
   * upload, LAI-0905). Takes precedence over `body`.
   */
  rawBody?: { data: Blob; contentType: string };
  /** `blob` reads a successful response as bytes (`data` is a `Blob`); errors are still JSON. */
  responseType?: 'json' | 'blob';
  signal?: AbortSignal;
}

export interface ApiClient {
  request(method: HttpMethod, path: string, options?: RequestOptions): Promise<ApiResponse>;
}

export interface ApiResponse {
  status: number;
  data: unknown;
}

export const API_PREFIX = '/api/v1/';
export const ACCOUNT_PATH = 'me/';
export const ACCOUNT_NOT_PROVISIONED = 'account_not_provisioned';
export const ACCOUNT_SETUP_FAILED = 'account_setup_failed';

export function createApiClient(options: ApiClientOptions): ApiClient {
  const doFetch = options.fetch ?? globalThis.fetch.bind(globalThis);
  const timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  const sessionExpired = options.onSessionExpired ?? reportSessionExpired;
  const principal = options.childPrincipal ?? childPrincipal;

  async function send(
    method: HttpMethod,
    path: string,
    request: RequestOptions,
    forceRefresh: boolean,
  ): Promise<Response> {
    const childCsrf = principal.csrfToken();
    const headers: Record<string, string> = { Accept: 'application/json' };
    const init: RequestInit = { method, headers, signal: request.signal };
    if (childCsrf !== null) {
      // Child mode: the HttpOnly cookie is the credential; never an Authorization header.
      init.credentials = 'same-origin';
      if (method !== 'GET') headers[CHILD_CSRF_HEADER] = childCsrf;
    } else {
      let token: string | null;
      try {
        token = await raceAbort(options.getAccessToken({ forceRefresh }), request.signal);
      } catch {
        if (request.signal?.aborted) throw new ApiError('aborted');
        throw new ApiError('unauthenticated', { code: 'token_unavailable' });
      }
      if (!token) {
        sessionExpired();
        throw new ApiError('unauthenticated', { code: 'not_signed_in' });
      }
      headers.Authorization = `Bearer ${token}`;
    }
    if (request.responseType === 'blob') headers.Accept = '*/*';
    if (request.rawBody && BODY_METHODS.has(method)) {
      headers['Content-Type'] = request.rawBody.contentType;
      init.body = request.rawBody.data;
    } else if (BODY_METHODS.has(method)) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(request.body ?? {});
    }
    try {
      return await doFetch(`${options.baseUrl}${API_PREFIX}${path}`, init);
    } catch (error) {
      if (
        request.signal?.aborted ||
        (error instanceof DOMException && error.name === 'AbortError')
      ) {
        throw new ApiError('aborted');
      }
      throw new ApiError('network');
    }
  }

  async function attempt(
    method: HttpMethod,
    path: string,
    request: RequestOptions,
  ): Promise<ApiResponse> {
    const deadline = boundedSignal(request.signal, timeoutMs);
    try {
      return await attemptWithin(method, path, { ...request, signal: deadline.signal });
    } catch (error) {
      if (deadline.timedOut()) {
        throw new ApiError('network', { code: REQUEST_TIMEOUT_CODE });
      }
      throw error;
    } finally {
      deadline.dispose();
    }
  }

  async function attemptWithin(
    method: HttpMethod,
    path: string,
    request: RequestOptions,
  ): Promise<ApiResponse> {
    let response = await send(method, path, request, false);
    if (response.status === 401) {
      if (principal.csrfToken() !== null) {
        // Child mode: only a session the server refused (`authentication_failed`: expired,
        // revoked, idle) is worth reopening from the remembered device. A route that never
        // reads the child cookie answers `not_authenticated`; restoring would not help and
        // would rotate the device for nothing, so that 401 is returned as it is. A child's
        // session ends through `principal.expired()`, never the parent's session-expired report.
        const refused = await readJson(response, request.signal);
        if (errorCodeOf(refused) !== 'authentication_failed') {
          throw errorFromEnvelope(response.status, refused);
        }
        // Reopen the session from the remembered device once, then retry once.
        const restored = await principal.restore();
        if (restored === null) {
          principal.expired();
          throw new ApiError('unauthenticated', { status: 401, code: 'child_session_ended' });
        }
        response = await send(method, path, request, false);
      } else {
        response = await send(method, path, request, true);
        if (response.status === 401) sessionExpired();
      }
    }
    if (response.ok && request.responseType === 'blob') {
      return { status: response.status, data: await readBlob(response, request.signal) };
    }
    const data = await readJson(response, request.signal);
    if (response.ok) return { status: response.status, data };
    throw errorFromEnvelope(response.status, data);
  }

  let provisioning: Promise<void> | null = null;
  function provision(): Promise<void> {
    provisioning ??= attempt('POST', ACCOUNT_PATH, {})
      .then(() => undefined)
      .catch((error: unknown) => {
        if (
          error instanceof ApiError &&
          (error.kind === 'unauthenticated' || error.kind === 'network')
        )
          throw error;
        throw new ApiError('forbidden', { status: 403, code: ACCOUNT_SETUP_FAILED });
      })
      .finally(() => {
        provisioning = null;
      });
    return provisioning;
  }

  return {
    async request(method, path, request = {}) {
      try {
        return await attempt(method, path, request);
      } catch (error) {
        const notProvisioned =
          error instanceof ApiError &&
          error.status === 403 &&
          error.code === ACCOUNT_NOT_PROVISIONED;
        if (!notProvisioned || !options.provisionAccount || path === ACCOUNT_PATH) throw error;
      }
      await provision();
      return attempt(method, path, request);
    },
  };
}

/** An abort signal that fires when `parent` aborts or `ms` elapses, whichever is first. */
function boundedSignal(
  parent: AbortSignal | undefined,
  ms: number,
): { signal: AbortSignal; timedOut: () => boolean; dispose: () => void } {
  const controller = new AbortController();
  let expired = false;
  const onParentAbort = () => controller.abort(parent?.reason);
  if (parent?.aborted) controller.abort(parent.reason);
  else parent?.addEventListener('abort', onParentAbort, { once: true });
  const timer = setTimeout(() => {
    expired = true;
    controller.abort(new DOMException('The request timed out', 'TimeoutError'));
  }, ms);
  return {
    signal: controller.signal,
    timedOut: () => expired,
    dispose: () => {
      clearTimeout(timer);
      parent?.removeEventListener('abort', onParentAbort);
    },
  };
}

/** Settles with `promise`, or rejects as soon as `signal` aborts (the work itself continues). */
function raceAbort<T>(promise: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new ApiError('aborted'));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new ApiError('aborted'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}

async function readBlob(response: Response, signal?: AbortSignal): Promise<Blob> {
  try {
    return await response.blob();
  } catch {
    if (signal?.aborted) throw new ApiError('aborted');
    throw new ApiError('network');
  }
}

async function readJson(response: Response, signal?: AbortSignal): Promise<unknown> {
  if (response.status === 204) return null;
  try {
    return await response.json();
  } catch {
    if (signal?.aborted) throw new ApiError('aborted');
    if (!response.ok) return null; // e.g. an HTML 502 from a proxy: the status says enough
    throw new ApiError('invalid_response', { status: response.status, code: 'not_json' });
  }
}

/** The `error.code` of an error envelope, if there is one. */
function errorCodeOf(data: unknown): string | undefined {
  const error = isRecord(data) && isRecord(data.error) ? data.error : {};
  return typeof error.code === 'string' ? error.code : undefined;
}

/** Reads `{"error": {"code", "message", "details"}, "request_id"}` defensively. */
export function errorFromEnvelope(status: number, data: unknown): ApiError {
  const body = isRecord(data) ? data : {};
  const error = isRecord(body.error) ? body.error : {};
  const code = typeof error.code === 'string' ? error.code : undefined;
  const requestId = typeof body.request_id === 'string' ? body.request_id : null;
  return new ApiError(kindForStatus(status), {
    status,
    code,
    requestId,
    details: readDetails(error.details),
  });
}

function readDetails(value: unknown): Record<string, readonly ValidationDetail[]> {
  if (!isRecord(value)) return {};
  const details: Record<string, ValidationDetail[]> = {};
  for (const [field, entries] of Object.entries(value)) {
    if (!Array.isArray(entries)) continue;
    details[field] = entries.filter(isRecord).map((entry) => ({
      message: typeof entry.message === 'string' ? entry.message : '',
      code: typeof entry.code === 'string' ? entry.code : 'invalid',
    }));
  }
  return details;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
