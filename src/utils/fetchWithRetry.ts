export interface FetchRetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  timeoutMs?: number;
  retryableStatuses?: number[];
  onRetry?: (info: {
    attempt: number;
    maxRetries: number;
    delayMs: number;
    status?: number;
    error?: unknown;
  }) => void;
}

const DEFAULT_RETRYABLE_STATUSES = [408, 429, 500, 502, 503, 504];

function computeBackoffDelay(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
  retryAfterHeader?: string | null
): number {
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader);
    if (!Number.isNaN(seconds) && seconds >= 0) {
      return Math.min(maxDelayMs, Math.max(100, seconds * 1000));
    }
  }
  const exponential = baseDelayMs * Math.pow(2, attempt - 1);
  const jitter = exponential * (Math.random() * 0.25);
  return Math.min(maxDelayMs, Math.round(exponential + jitter));
}

function sleepWithAbort(ms: number, signal?: AbortSignal | null): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    function onAbort() {
      clearTimeout(timer);
      reject(new DOMException('The operation was aborted.', 'AbortError'));
    }

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

export async function fetchWithRetry(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: FetchRetryOptions = {}
): Promise<Response> {
  const {
    maxRetries = 3,
    baseDelayMs = 600,
    maxDelayMs = 8000,
    timeoutMs,
    retryableStatuses = DEFAULT_RETRYABLE_STATUSES,
    onRetry,
  } = options;

  const retryableSet = new Set(retryableStatuses);
  const externalSignal = init.signal;

  for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
    if (externalSignal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }

    const attemptController = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let timedOut = false;

    const onExternalAbort = () => attemptController.abort();
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

    if (timeoutMs && timeoutMs > 0) {
      timeoutId = setTimeout(() => {
        timedOut = true;
        attemptController.abort();
      }, timeoutMs);
    }

    try {
      const response = await fetch(input, {
        ...init,
        signal: attemptController.signal,
      });

      if (timeoutId) clearTimeout(timeoutId);
      externalSignal?.removeEventListener('abort', onExternalAbort);

      if (retryableSet.has(response.status) && attempt <= maxRetries) {
        const delayMs = computeBackoffDelay(
          attempt,
          baseDelayMs,
          maxDelayMs,
          response.headers.get('Retry-After')
        );
        // Drain/cancel body before retrying so sockets can be reused cleanly
        try {
          await response.body?.cancel();
        } catch {
          // Ignore body cancel errors
        }
        onRetry?.({
          attempt,
          maxRetries,
          delayMs,
          status: response.status,
        });
        await sleepWithAbort(delayMs, externalSignal);
        continue;
      }

      return response;
    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      externalSignal?.removeEventListener('abort', onExternalAbort);

      // If caller aborted explicitly (not an attempt timeout), stop immediately
      if (externalSignal?.aborted) {
        throw isAbortError(error)
          ? error
          : new DOMException('The operation was aborted.', 'AbortError');
      }
      if (isAbortError(error) && !timedOut) {
        throw error;
      }

      if (attempt <= maxRetries) {
        const delayMs = computeBackoffDelay(attempt, baseDelayMs, maxDelayMs);
        onRetry?.({
          attempt,
          maxRetries,
          delayMs,
          error,
        });
        await sleepWithAbort(delayMs, externalSignal);
        continue;
      }

      if (timedOut) {
        throw new Error('Tempo limite excedido ao comunicar com o servidor.');
      }
      throw error;
    }
  }

  throw new Error('Falha inesperada após tentativas automáticas.');
}
