const TOKEN_KEY = 'jobtrail_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** Error thrown for any non-2xx response; carries the server's field errors. */
export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }

  /** Turns [{ field, message }] into { field: message } for forms. */
  fieldErrors() {
    return Object.fromEntries(this.details.map((d) => [d.field, d.message]));
  }
}

/**
 * Small wrapper around fetch: adds the JSON headers and auth token, parses the
 * body and throws ApiError for failures, so callers only handle the happy path
 * and a single error type.
 */
export async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'Cannot reach the server. Is the API running?');
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && token) {
      // Token expired or revoked: let the app sign the user out.
      window.dispatchEvent(new Event('auth:expired'));
    }
    // No JSON error body on a 5xx usually means a proxy answered because the API is down.
    const fallback =
      response.status >= 500 ? 'The server is unavailable right now. Please try again.' : `Request failed (${response.status})`;
    throw new ApiError(
      response.status,
      data?.error?.message || fallback,
      data?.error?.details,
    );
  }

  return data;
}
