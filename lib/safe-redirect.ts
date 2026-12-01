/**
 * Path redirect yang aman: cuma path relatif di situs sendiri.
 * Nolak URL absolut, protocol-relative (//evil.com), dan backslash trick (/\evil.com).
 */
export function safeNextPath(next: string | null | undefined, fallback = '/'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  if (/[\r\n\t]/.test(next)) return fallback;
  return next;
}
