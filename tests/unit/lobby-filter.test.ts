import { describe, expect, it } from 'vitest';
import { filterMessage, isBadWord, normalizeWord } from '@/lib/lobby/server/filter';

describe('filter chat Lobi', () => {
  it.each([
    ['fuck you', '**** you'],
    ['what the FUCK', 'what the ****'],
    ['fuuuuck', '*******'],
    ['sh1t movie', '**** movie'],
    ['this is bullshit', 'this is ********'],
    ['motherfucker', '************'],
    ['f.u.c.k off', '******* off'],
    ['f u c k', '*******'],
    ['dasar kontol', 'dasar ******'],
    ['k0nt0l', '******'],
    ['jancuk lah', '****** lah'],
    ['ngentot', '*******'],
    ['asu', '***'],
    ['you b1tch!', 'you *****!'],
  ])('%s -> disamarkan', (input, expected) => {
    expect(filterMessage(input)).toEqual({ text: expected, flagged: true });
  });

  it.each([
    'Scunthorpe United',
    'that assistant was great',
    'class analysis of Parasite',
    'Moby Dick is long',
    'asumsi aku sih bagus',
    'Nigeria and Niger',
    'shiitake ramen after the movie',
    'cocktail before Cocktail (1988)',
    'Mr. Robot and Se7en',
    'Anjing lucu banget di film itu',
    'kontrakan deket bioskop',
    'I rate it 4.5/5',
    'fire retardant',
  ])('%s -> lolos utuh', (input) => {
    expect(filterMessage(input)).toEqual({ text: input, flagged: false });
  });

  it('link, domain, dan email disamarkan', () => {
    expect(filterMessage('watch here https://evil.example/x?y=1 now').text).toBe('watch here *** now');
    expect(filterMessage('go to www.free-movies.example').text).toBe('go to ***');
    expect(filterMessage('dm me at bit.ly/abc').text).toBe('dm me at ***');
    expect(filterMessage('email me: someone@example.com').text).toBe('email me: ***');
    expect(filterMessage('freefilms.xyz gratis').flagged).toBe(true);
  });

  it('trik nyamarin: zero-width, huruf Kiril, fullwidth, pembalik arah', () => {
    expect(filterMessage('fu​ck you')).toEqual({ text: '**** you', flagged: true });
    expect(filterMessage('fuсk')).toEqual({ text: '****', flagged: true }); // с Kiril
    expect(filterMessage('ｆｕｃｋ')).toEqual({ text: '****', flagged: true });
    expect(filterMessage('‮halo‬')).toEqual({ text: 'halo', flagged: false });
    expect(filterMessage('k⁠o⁠n⁠t⁠o⁠l').flagged).toBe(true);
  });

  it('link yang titiknya disamarin', () => {
    expect(filterMessage('go to evil．com now').text).toBe('go to *** now');
    expect(filterMessage('evil。com').text).toBe('***');
    expect(filterMessage('cek freefilms dot com ya').text).toBe('cek *** ya');
    expect(filterMessage('freefilms(dot)xyz').text).toBe('***');
    expect(filterMessage('freefilms [.] xyz').text).toBe('***');
    expect(filterMessage('the dot matrix printer').flagged).toBe(false);
  });

  it('emoji gabungan (ZWJ) tetap utuh', () => {
    expect(filterMessage('👩‍💻 nonton bareng 👨‍👩‍👧')).toEqual({ text: '👩‍💻 nonton bareng 👨‍👩‍👧', flagged: false });
    expect(filterMessage('👍🏽 mantap')).toEqual({ text: '👍🏽 mantap', flagged: false });
  });

  it('spasi di ujung dibuang', () => {
    expect(filterMessage('  halo  ')).toEqual({ text: 'halo', flagged: false });
  });

  it('normalisasi: aksen & leetspeak', () => {
    expect(normalizeWord('Fück')).toBe('fuck');
    expect(normalizeWord('$h!t')).toBe('shit');
    expect(isBadWord('Fück')).toBe(true);
    expect(isBadWord('ass')).toBe(false);
  });
});
