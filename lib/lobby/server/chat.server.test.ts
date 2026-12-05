import { describe, expect, it, vi } from 'vitest';

/** Review PR #5 (Orang B tiruan/haigie, 5 Des): pesan yang memanjang setelah NFKC ditolak 400 sebelum nyentuh database. */
const rpc = vi.fn(async () => ({ data: { status: 'ok', id: 1, createdAt: '2026-12-05T00:00:00Z', toId: 'u2' }, error: null }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ rpc }) }));
vi.mock('./realtime.server', () => ({ broadcast: vi.fn(async () => {}), inboxTopic: (id: string) => `user:${id}` }));
vi.mock('@/lib/ops/track.server', () => ({ track: vi.fn() }));
const { sendMessage } = await import('./chat.server');
const { MESSAGE_MAX, messageBody } = await import('./schemas');

describe('sendMessage: batas panjang setelah filter', () => {
  it('ligatur NFKC (100 karakter lolos zod, jadi 1800 setelah filter) = invalid_body 400, database nggak dipanggil', async () => {
    const body = 'ﷺ'.repeat(100);
    expect(messageBody.safeParse({ body }).success).toBe(true);
    await expect(sendMessage('u1', '00000000-0000-4000-8000-000000000001', body)).rejects.toMatchObject({ code: 'invalid_body', status: 400 });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('pas 500 karakter tetap kekirim', async () => {
    const out = await sendMessage('u1', '00000000-0000-4000-8000-000000000001', 'a'.repeat(MESSAGE_MAX));
    expect(out.message.body).toHaveLength(MESSAGE_MAX);
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
