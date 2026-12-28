const IDEMPOTENT_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export async function fetchJsonFast<T = Record<string, unknown>>(
  url: string,
  options: RequestInit & { timeoutMs?: number; retries?: number } = {},
): Promise<{ ok: boolean; status: number; data: T }> {
  const method = (options.method ?? 'GET').toUpperCase();
  const defaultRetries = IDEMPOTENT_METHODS.has(method) ? 1 : 0;
  const { timeoutMs = 15000, retries = defaultRetries, ...init } = options;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
        credentials: init.credentials ?? 'same-origin',
      });
      const data = (await response.json().catch(() => ({}))) as T;
      return { ok: response.ok, status: response.status, data };
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Request failed. Check your connection.');
}
