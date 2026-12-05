import { describe, expect, it } from 'vitest';
import { CODE_PATTERN, createVerificationCode, hasVerificationList } from './verify';

describe('kode verifikasi', () => {
  it('format MB-XXXX tanpa huruf ambigu', () => {
    for (let i = 0; i < 200; i++) expect(createVerificationCode()).toMatch(CODE_PATTERN);
    expect(createVerificationCode(() => new Uint8Array([0, 1, 2, 3]))).toBe('MB-2345');
  });

  it('cocok kalau ada list berjudul kode itu (huruf besar/kecil & spasi diabaikan)', () => {
    expect(hasVerificationList([{ title: ' mb-7k2q ' }], 'MB-7K2Q')).toBe(true);
    expect(hasVerificationList([{ title: 'My favorites' }], 'MB-7K2Q')).toBe(false);
    expect(hasVerificationList([{ title: 'MB-7K2Q extra' }], 'MB-7K2Q')).toBe(false);
  });

  it('kode yang formatnya salah nggak pernah cocok', () => {
    expect(hasVerificationList([{ title: '' }], '')).toBe(false);
    expect(hasVerificationList([{ title: 'MB-0000' }], 'MB-0000')).toBe(false);
  });
});
