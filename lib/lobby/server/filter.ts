/**
 * Filter kata kasar + link buat chat Lobi (en + id). Isi pesan disamarkan SEBELUM disimpan (bintang sepanjang kata),
 * jadi teks kasar nggak pernah nyampe ke database atau ke penerima.
 *
 * Cara kerja: teks dipecah jadi kata, tiap kata dinormalisasi (huruf kecil, aksen dibuang, leetspeak `sh1t`/`@ss`
 * dibalikin), lalu dicocokin ke akar kata. Tiap huruf akar boleh diulang (`fuuuck`), tapi jumlah minimumnya tetap
 * (`nigger` butuh dua g, jadi `Nigeria` aman). Huruf tunggal yang dipisah titik/spasi (`f.u.c.k`) digabung dulu.
 * Akar pendek yang rawan salah tangkap (`asu`, `fag`) cuma dicocokin utuh, bukan awalan: `asumsi`, `Scunthorpe`,
 * `assistant`, `Moby Dick` lolos.
 *
 * Sebelum itu teks dibersihin (`cleanText`): NFKC (huruf fullwidth `ｆｕｃｋ` jadi biasa), karakter format tak kelihatan
 * dibuang (zero-width, pembalik arah teks; ZWJ di antara emoji dipertahankan), dan huruf Kiril/Yunani yang mirip
 * Latin (`fuсk` pakai `с` Kiril) dipetakan ke Latin waktu dicocokin.
 */

type Mode = 'exact' | 'prefix' | 'suffix' | 'contains';

const RULES: readonly (readonly [string, Mode])[] = [
  // en
  ['fuck', 'contains'],
  ['shit', 'prefix'],
  ['shit', 'suffix'],
  ['cunt', 'prefix'],
  ['bitch', 'prefix'],
  ['asshole', 'prefix'],
  ['whore', 'prefix'],
  ['slut', 'prefix'],
  ['bastard', 'prefix'],
  ['nigger', 'prefix'],
  ['nigga', 'prefix'],
  ['faggot', 'prefix'],
  ['fag', 'exact'],
  ['fags', 'exact'],
  ['retard', 'exact'],
  ['retards', 'exact'],
  ['retarded', 'exact'],
  ['kys', 'exact'],
  // id
  ['kontol', 'prefix'],
  ['memek', 'prefix'],
  ['ngentot', 'prefix'],
  ['entot', 'prefix'],
  ['ngewe', 'prefix'],
  ['jancok', 'prefix'],
  ['jancuk', 'prefix'],
  ['bangsat', 'prefix'],
  ['bajingan', 'prefix'],
  ['pelacur', 'prefix'],
  ['lonte', 'prefix'],
  ['pepek', 'prefix'],
  ['goblok', 'prefix'],
  ['tolol', 'prefix'],
  ['asu', 'exact'],
];

/** Kata asli yang kebetulan mirip akar di atas. */
const ALLOW = new Set(['shiitake', 'shitake', 'scunthorpe']);

const LEET: Readonly<Record<string, string>> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', $: 's', '!': 'i', '|': 'i' };

/** Huruf Kiril/Yunani (huruf kecil) yang bentuknya kayak huruf Latin. */
const CONFUSABLE: Readonly<Record<string, string>> = {
  // Kiril
  а: 'a', в: 'b', е: 'e', ё: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x',
  ѕ: 's', і: 'i', ї: 'i', ј: 'j', һ: 'h', ӏ: 'l', ԁ: 'd', ԛ: 'q', ԝ: 'w', ү: 'y',
  // Yunani
  α: 'a', β: 'b', ε: 'e', η: 'n', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x', ω: 'w',
};

const PICTO_BEFORE = /(?:\p{Extended_Pictographic}|\p{Emoji_Modifier})️?$/u;
const PICTO_AFTER = /^\p{Extended_Pictographic}/u;

/**
 * Bersihin teks sebelum disaring & disimpan: NFKC, buang semua karakter format (`\p{Cf}`: zero-width, pembalik arah,
 * tag tak kelihatan). ZWJ (U+200D) cuma dipertahankan di antara emoji (👩‍💻), biar emoji gabungan nggak pecah.
 */
export function cleanText(input: string): string {
  const s = input.normalize('NFKC');
  return s.replace(/\p{Cf}/gu, (ch: string, offset: number) =>
    ch === '‍' && PICTO_BEFORE.test(s.slice(Math.max(0, offset - 4), offset)) && PICTO_AFTER.test(s.slice(offset + 1, offset + 3)) ? ch : '',
  );
}

const escapeRe =(c: string) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const MATCHERS = RULES.map(([root, mode]) => {
  const body = [...root].map((c) => `${escapeRe(c)}+`).join('');
  return new RegExp(mode === 'exact' ? `^${body}$` : mode === 'prefix' ? `^${body}` : mode === 'suffix' ? `${body}$` : body);
});

/** Bentuk buat dicocokin: huruf kecil a-z aja, leetspeak & huruf mirip (Kiril/Yunani) dibalikin. */
export function normalizeWord(word: string): string {
  return [...word.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()]
    .map((c) => CONFUSABLE[c] ?? LEET[c] ?? c)
    .join('')
    .replace(/[^a-z]/g, '');
}

export function isBadWord(word: string): boolean {
  const w = normalizeWord(word);
  if (w.length < 3 || ALLOW.has(w)) return false;
  return MATCHERS.some((re) => re.test(w));
}

interface Span {
  start: number;
  end: number;
  text: string;
}

/** Kata = huruf/angka + simbol leetspeak di dalamnya. `!` dan `|` di ujung kata = tanda baca, dibuang. */
function words(text: string): Span[] {
  const out: Span[] = [];
  for (const m of text.matchAll(/[\p{L}\p{N}@$!|]+/gu)) {
    let start = m.index;
    let end = start + m[0].length;
    while (start < end && /[!|]/.test(text[start] ?? '')) start++;
    while (end > start && /[!|]/.test(text[end - 1] ?? '')) end--;
    if (end > start) out.push({ start, end, text: text.slice(start, end) });
  }
  return out;
}

/** Gabungin huruf tunggal berurutan yang dipisah spasi/titik/strip (`f u c k`, `k.o.n.t.o.l`), minimal 3. */
function mergeSpelledOut(text: string, spans: Span[]): Span[] {
  const out: Span[] = [];
  let i = 0;
  while (i < spans.length) {
    let j = i;
    while (
      j + 1 < spans.length &&
      [...(spans[j]?.text ?? '')].length === 1 &&
      [...(spans[j + 1]?.text ?? '')].length === 1 &&
      /^[\s.\-_*·]{1,3}$/.test(text.slice(spans[j]?.end ?? 0, spans[j + 1]?.start ?? 0))
    )
      j++;
    const first = spans[i] as Span;
    const last = spans[j] as Span;
    if (j - i >= 2) {
      const joined = spans.slice(i, j + 1).map((s) => s.text).join('');
      out.push({ start: first.start, end: last.end, text: joined });
      i = j + 1;
    } else {
      out.push(first);
      i++;
    }
  }
  return out;
}

/** Titik, termasuk yang disamarin: `。`, ` dot `, `(dot)`, `[.]`. */
const DOT = String.raw`(?:\s*[([]\s*(?:\.|dot)\s*[)\]]\s*|\s+dot\s+|[.。])`;
const TLD = '(?:com|net|org|io|gg|ly|me|co|id|xyz|app|link|site|tk|ru|info|biz|to|cc|in|us|uk|tv|live|online|shop|store|click|top)';

const LINK = new RegExp(
  [
    String.raw`\b(?:https?:\/\/|www\.)\S+`,
    String.raw`\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+`,
    String.raw`\b[a-z0-9-]+(?:${DOT}[a-z0-9-]+)*${DOT}${TLD}\b(?:\/\S*)?`,
  ].join('|'),
  'gi',
);

export interface FilterResult {
  text: string;
  flagged: boolean;
}

/** Samarkan kata kasar (bintang sepanjang kata) dan link/email (`***`). Spasi di ujung dibuang. */
export function filterMessage(input: string): FilterResult {
  let flagged = false;
  // Link dulu (biar domain nggak kepotong jadi kata-kata).
  let text = cleanText(input).trim().replace(LINK, () => {
    flagged = true;
    return '***';
  });
  const hits = mergeSpelledOut(text, words(text)).filter((s) => isBadWord(s.text));
  if (hits.length) {
    flagged = true;
    for (const s of [...hits].reverse()) text = text.slice(0, s.start) + '*'.repeat(s.end - s.start) + text.slice(s.end);
  }
  return { text, flagged };
}
