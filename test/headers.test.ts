import { describe, expect, it } from 'vitest';
import h from '../public/_headers?raw';

const blocks = h.split(/\n(?=\/)/);
const main = blocks.find((b) => b.startsWith('/*'))!;
const worker = blocks.find((b) => b.startsWith('/exec-worker.js'))!;

describe('_headers', () => {
  it('main CSP is strict, no unsafe', () => {
    const csp = main.match(/Content-Security-Policy: (.+)/)![1];
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("worker-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe');
  });
  it('the sandbox worker only fetches its own files: no outside network and no eval', () => {
    expect(worker).toContain('! Content-Security-Policy');
    const csp = worker.match(/^  Content-Security-Policy: (.+)/m)![1];
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toMatch(/https?:|\*/);
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("default-src 'none'");
  });
  it('the .NET runtime is cached and served as wasm', () => {
    expect(blocks.find((x) => x.startsWith('/dotnet/*\n'))!).toContain('max-age=');
    expect(blocks.find((x) => x.startsWith('/dotnet/*.wasm'))!).toContain('application/wasm');
  });
  it('core security headers', () => {
    for (const k of ['Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'X-Frame-Options']) expect(main).toContain(k);
  });
});
