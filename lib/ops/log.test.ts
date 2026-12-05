import { afterEach, describe, expect, it, vi } from 'vitest';

const insert = vi.fn<(row: Record<string, unknown>) => Promise<unknown>>(async () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: () => ({ insert }) }) }));
const { recordError, scrubMessage } = await import('./log.server');

afterEach(() => {
  vi.restoreAllMocks();
  insert.mockClear();
});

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

describe('recordError (instrumentation onRequestError)', () => {
  it('nunggu sampai kesimpan, pesan udah disaring', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await recordError('render /[locale]/invite/[token]', new Error('boom for a@b.co'), { digest: '123' });
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'error', source: 'render /[locale]/invite/[token]', message: 'Error: boom for <email>', digest: '123' }),
    );
  });

  it('database mati nggak bikin error baru', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    insert.mockRejectedValueOnce(new Error('db down'));
    await expect(recordError('route /api/x', new Error('x'))).resolves.toBeUndefined();
  });
});

describe('scrubMessage: detail constraint Postgres', () => {
  it('nilai di `Key (...)=(...)` dibuang', () => {
    const msg = scrubMessage({ message: 'duplicate key value violates unique constraint "profiles_username_key" Key (lower(username))=(ayu) already exists.' });
    expect(msg).toContain('Key (lower(username))=(<value>)');
    expect(msg).not.toContain('ayu');
  });
});
