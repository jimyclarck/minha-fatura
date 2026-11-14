import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchWithRetry } from './fetchWithRetry.ts';

test('Retorna imediatamente quando a primeira chamada tem sucesso', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;

  globalThis.fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  try {
    const res = await fetchWithRetry('/api/health', {}, { maxRetries: 3, baseDelayMs: 5 });
    assert.equal(res.status, 200);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Faz retry com backoff exponencial em erros de rede transitórios e recupera', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  const retryAttempts: number[] = [];

  globalThis.fetch = async () => {
    calls += 1;
    if (calls < 3) {
      throw new TypeError('Failed to fetch');
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  try {
    const res = await fetchWithRetry(
      '/api/invoices/extract',
      { method: 'POST' },
      {
        maxRetries: 3,
        baseDelayMs: 5,
        onRetry: ({ attempt }) => retryAttempts.push(attempt),
      }
    );
    assert.equal(res.status, 200);
    assert.equal(calls, 3);
    assert.deepEqual(retryAttempts, [1, 2]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Faz retry em status transitórios (503/429) e não repete em 400/401', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;

  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response('unavailable', { status: 503 });
    }
    if (calls === 2) {
      return new Response('rate limit', { status: 429, headers: { 'Retry-After': '0' } });
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  try {
    const res = await fetchWithRetry('/api/test', {}, { maxRetries: 3, baseDelayMs: 5 });
    assert.equal(res.status, 200);
    assert.equal(calls, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }

  let clientErrCalls = 0;
  globalThis.fetch = async () => {
    clientErrCalls += 1;
    return new Response('unauthorized', { status: 401 });
  };

  try {
    const res = await fetchWithRetry('/api/test', {}, { maxRetries: 3, baseDelayMs: 5 });
    assert.equal(res.status, 401);
    assert.equal(clientErrCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Interrompe imediatamente quando AbortController cancela a operação', async () => {
  const originalFetch = globalThis.fetch;
  const controller = new AbortController();
  let calls = 0;

  globalThis.fetch = async () => {
    calls += 1;
    controller.abort();
    throw new TypeError('Failed to fetch');
  };

  try {
    await assert.rejects(
      () =>
        fetchWithRetry(
          '/api/test',
          { signal: controller.signal },
          { maxRetries: 3, baseDelayMs: 50 }
        ),
      (err: unknown) => err instanceof Error && err.name === 'AbortError'
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
