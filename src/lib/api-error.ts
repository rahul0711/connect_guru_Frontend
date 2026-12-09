/**
 * Backend-driven messages. Every user-facing result message comes from the API
 * (`{ success, message, data }`, ASP.NET `{ title, errors }`). The app never invents business
 * text: if the server sent no message, only a transport-level status is shown (no connection,
 * timeout, server unavailable) — never a made-up business reason.
 */

type ApiLike = { message?: unknown } | null | undefined;

/** The server's message on a successful (or `success: false`) response, or '' if none. */
export function apiMessage(res: ApiLike): string {
  return typeof res?.message === 'string' ? res.message.trim() : '';
}

/** The server's message from a failed request (axios error), or '' if the server sent none. */
export function backendErrorMessage(err: any): string {
  const data = err?.response?.data;
  if (typeof data === 'string' && data.trim() && !data.trim().startsWith('<')) return data.trim();
  if (typeof data?.message === 'string' && data.message.trim()) return data.message.trim();
  if (data?.errors && typeof data.errors === 'object') {
    const messages = Object.entries(data.errors as Record<string, string[]>)
      .filter(([key]) => key !== 'dto')
      .flatMap(([, msgs]) => (Array.isArray(msgs) ? msgs : [String(msgs)]))
      .filter(Boolean);
    if (messages.length > 0) return messages.join('\n');
  }
  if (typeof data?.title === 'string' && data.title.trim()) return data.title.trim();
  return '';
}

/** Transport-level status when the server gave no message (not a business message). */
function transportMessage(err: any): string {
  if (err?.code === 'ECONNABORTED') return 'The request timed out.';
  if (!err?.response) return 'No internet connection.';
  return `Server error (${err.response.status}).`;
}

/**
 * Message to show for a failed request: the backend's message, else a transport status.
 * (The old second "fallback" argument is no longer used: the app doesn't invent messages.)
 */
export function getApiErrorMessage(err: any, _legacyFallback?: string): string {
  return backendErrorMessage(err) || transportMessage(err);
}

/** True when the server answered 404 — e.g. an endpoint the deployed backend doesn't have yet. */
export function isNotFound(err: any): boolean {
  return err?.response?.status === 404;
}
