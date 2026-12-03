import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: () => ({ insert: async () => ({}) }) }) }));
const { scrubMessage } = await import('./log.server');

describe('scrubMessage', () => {
  it('buang email, query string, dan token panjang dari pesan error', () => {
    const token = 'A'.repeat(43);
    const msg = scrubMessage(new Error(`fail for ayu@example.com at /api/invites/${token}?locale=id&x=1`));
    expect(msg).toBe('Error: fail for <email> at /api/invites/<token>?<query>');
  });

  it('maks 300 karakter, objek error Supabase kebaca', () => {
    expect(scrubMessage(new Error('ab '.repeat(400))).length).toBe(300);
    expect(scrubMessage({ message: 'duplicate key', code: '23505' })).toBe('duplicate key');
  });
});
