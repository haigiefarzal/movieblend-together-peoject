import { describe, expect, it } from 'vitest';
import { readBody, readText } from './http';

const streamOf = (...parts: string[]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      for (const p of parts) controller.enqueue(new TextEncoder().encode(p));
      controller.close();
    },
  });

describe('readBody', () => {
  it('batasnya byte, bukan karakter (UTF-8 multibyte)', async () => {
    const body = 'é'.repeat(10); // 10 karakter, 20 byte
    expect((await readText(new Request('http://x', { method: 'POST', body }), 19)).ok).toBe(false);
    expect(await readText(new Request('http://x', { method: 'POST', body }), 20)).toEqual({ ok: true, text: body });
  });

  it('stream tanpa content-length berhenti begitu lewat batas', async () => {
    const req = new Request('http://x', { method: 'POST', body: streamOf('a'.repeat(10), 'b'.repeat(10)), duplex: 'half' } as RequestInit);
    expect((await readBody(req, 15)).ok).toBe(false);
  });

  it('content-length yang ngaku kegedean langsung ditolak', async () => {
    const req = new Request('http://x', { method: 'POST', body: 'x', headers: { 'content-length': '999999' } });
    expect((await readBody(req, 100)).ok).toBe(false);
  });
});
