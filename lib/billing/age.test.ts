import { describe, expect, it } from 'vitest';
import { purchaseAgeError } from './age';

describe('purchaseAgeError (beli cuma 18+)', () => {
  const confirmed = '2026-12-01T00:00:00Z';

  it('dewasa yang udah konfirmasi umur boleh beli', () => {
    expect(purchaseAgeError({ is_adult: true, age_confirmed_at: confirmed })).toBeNull();
  });

  it('umur belum dikonfirmasi -> age_required, walau is_adult kebetulan true', () => {
    expect(purchaseAgeError({ is_adult: false, age_confirmed_at: null })).toBe('age_required');
    expect(purchaseAgeError({ is_adult: true, age_confirmed_at: null })).toBe('age_required');
  });

  it('profil nggak ketemu -> age_required (default tolak)', () => {
    expect(purchaseAgeError(null)).toBe('age_required');
  });

  it('udah konfirmasi tapi di bawah 18 (termasuk di bawah 13) -> adults_only', () => {
    expect(purchaseAgeError({ is_adult: false, age_confirmed_at: confirmed })).toBe('adults_only');
    expect(purchaseAgeError({ is_adult: null, age_confirmed_at: confirmed })).toBe('adults_only');
  });
});
