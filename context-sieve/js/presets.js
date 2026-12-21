// Contoh output tool yang realistis dan berisik, untuk langsung dicoba.
function npmLog() {
  const pkgs = ['react','vue','vite','typescript','eslint','prettier','rollup','esbuild','postcss','tailwindcss'];
  const lines = ['$ npm install', 'npm warn deprecated inflight@1.0.6: This module is not supported'];
  for (let i = 0; i < 220; i++) lines.push(`npm http fetch GET 200 https://registry.npmjs.org/${pkgs[i % pkgs.length]} ${40 + (i * 37) % 900}ms (cache ${i % 3 ? 'miss' : 'hit'})`);
  lines.push('npm error code ERESOLVE', 'npm error ERESOLVE could not resolve dependency tree',
    'npm error While resolving: my-app@1.0.0', 'npm error Found: react@19.1.0',
    'npm error Could not resolve peer react@"^18.2.0" from legacy-widget@2.4.1',
    'npm error Fix the upstream dependency conflict, or retry with --legacy-peer-deps',
    'npm error A complete log of this run can be found in: /home/dev/.npm/_logs/debug-0.log');
  return lines.join('\n');
}
function testLog() {
  const lines = ['$ npm test', 'RUN v3.2.0 /project'];
  for (let i = 1; i <= 180; i++) lines.push(` ✓ src/modul-${i}.test.ts (${3 + i % 9} tests) ${20 + i % 140}ms`);
  lines.push(' ❯ src/checkout.test.ts (12 tests | 1 failed)',
    '   × menghitung total dengan kupon kedaluwarsa',
    'AssertionError: expected 150000 to be 120000',
    '  at src/checkout.ts:84:17 applyCoupon', '  at src/checkout.test.ts:41:22',
    ' Test Files  1 failed | 180 passed (181)', ' Duration  14.22s');
  return lines.join('\n');
}
function deployLog() {
  const lines = ['$ deploy --env production'];
  for (let i = 0; i < 160; i++) lines.push(`[build] layer ${i} cache ${i % 4 ? 'hit' : 'miss'} sha256:${(i * 7919).toString(16)}`);
  lines.push('[deploy] uploading bundle 48.2 MB', '[health] GET /health 503 attempt 1',
    '[health] GET /health 503 attempt 2', '[error] database connection timeout after 5000ms host=db.internal',
    '[error] pool exhausted: 20/20 connections in use, waiting queue 37',
    '[deploy] rollback triggered, previous release restored', '[deploy] FAILED in 96s');
  return lines.join('\n');
}
function apiLog() {
  const lines = ['$ curl -v https://api.example.com/v2/orders?limit=100'];
  for (let i = 0; i < 140; i++) lines.push(`{"id":${1000 + i},"status":"${i % 5 ? 'paid' : 'pending'}","total":${(i * 137) % 900 + 50},"currency":"IDR"}`);
  lines.push('HTTP/2 429', 'x-ratelimit-limit: 100', 'x-ratelimit-remaining: 0',
    '{"error":"rate_limit_exceeded","retry_after_seconds":42,"message":"Too many requests, slow down"}');
  return lines.join('\n');
}
export const PRESETS = [
  { id: 'npm', label: 'npm install gagal', query: 'ERESOLVE peer react legacy-widget', make: npmLog },
  { id: 'test', label: 'Test suite besar', query: 'checkout kupon AssertionError', make: testLog },
  { id: 'deploy', label: 'Deploy + rollback', query: 'database timeout pool exhausted rollback', make: deployLog },
  { id: 'api', label: 'Respons API + 429', query: 'rate_limit_exceeded retry_after', make: apiLog },
];
