/**
 * Error yang sengaja dikirim ke client: kode stabil (key i18n `error.<code>` di UI) + status HTTP.
 * Dilempar dari service/handler, diubah jadi JSON oleh `route()` (lib/api/route.ts). Error lain = 503 + dicatat.
 */
export class HttpError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    public readonly extra?: Record<string, unknown>,
  ) {
    super(code);
    this.name = 'HttpError';
  }
}
