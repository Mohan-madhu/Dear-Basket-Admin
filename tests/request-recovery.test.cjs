const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../App_Utils/Services/APIService.js'), 'utf8').replace(/^import .*$/gm, '').replaceAll('export ', '');
function client(fetch, noAbort = false) {
  let token = 'qa-session';
  const storage = { getItem: async () => JSON.stringify(token), removeItem: async () => { token = null; } };
  const factory = new Function('AsyncStorage', 'Config', 'BASE_URL', 'fetch', 'setTimeout', '__DEV__', 'AbortController', source + ';return {apiRequest,fetchWithTimeout};');
  const api = factory(storage, { API_URL: 'https://qa.invalid' }, 'https://qa.invalid', fetch, fn => setTimeout(fn, 5), false, noAbort ? undefined : AbortController);
  return { ...api, setToken: next => { token = next; } };
}
test('a forbidden read preserves its status and is never retried', async () => {
  let requests = 0;
  const api = client(async () => { requests++; return { ok: false, status: 403, text: async () => '{"message":"Access denied"}' }; });
  await assert.rejects(api.apiRequest('private'), error => error.status === 403 && !error.recoverable && !error.mutationUncertain && /Access denied/.test(error.message));
  assert.equal(requests, 1);
});
test('offline reads retry within a bound while uncertain writes are never replayed', async () => {
  let requests = 0;
  const api = client(async () => { requests++; throw Error('Network request failed'); });
  await assert.rejects(api.apiRequest('catalog'), error => error.recoverable && !error.mutationUncertain && /Network request failed|Unable to connect/.test(error.message));
  assert.equal(requests, 3);
  requests = 0;
  await assert.rejects(api.apiRequest('checkout', 'POST', { qa: true }), error => error.recoverable && error.mutationUncertain && /Refresh to verify/.test(error.message));
  assert.equal(requests, 1);
});
test('header and body stalls terminate with and without AbortController', async () => {
  for (const noAbort of [false, true]) for (const stallBody of [false, true]) {
    let signal;
    const api = client(async (_, options) => {
      signal = options.signal;
      if (!stallBody) return new Promise(() => {});
      return { ok: true, status: 200, text: () => new Promise(() => {}) };
    }, noAbort);
    await assert.rejects(api.fetchWithTimeout('https://qa.invalid', { method: 'GET' }, 20), /timed out/i);
    if (!noAbort) assert.equal(signal.aborted, true);
  }
});
test('a session change stops a failed read from retrying with the previous token', async () => {
  let requests = 0, api;
  api = client(async () => { requests++; api.setToken('different-session'); throw Error('Network request failed'); });
  await assert.rejects(api.apiRequest('catalog'), /Network request failed|Unable to connect/);
  assert.equal(requests, 1);
});
