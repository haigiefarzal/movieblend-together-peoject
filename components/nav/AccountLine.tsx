import { useTranslations } from 'next-intl';
import { cx } from '@/components/ui/cx';

/**
 * "Masuk sebagai {email}. Bukan kamu? Ganti akun" (Orang B tiruan/haigie, 5 Des). Pagar login CSRF (docs/security.md): link
 * email pakai `token_hash`, jadi orang lain bisa aja bikin kamu masuk ke akunnya. Di layar yang nulis data (import film,
 * terima undangan) email akun yang lagi dipakai selalu kelihatan, dan ganti akun balik ke halaman yang sama lewat login.
 * Server component atau client, sama aja (cuma teks + form POST biasa, tanpa JS).
 */
export function AccountLine({ email, next, className }: { email: string | null; next: string; className?: string }) {
  const t = useTranslations();
  if (!email) return null;
  return (
    <form action="/auth/signout" method="post" className={cx('flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted', className)}>
      <span className="min-w-0 break-all">{t.rich('account.signedInAs', { email, b: (c) => <strong className="font-medium text-text">{c}</strong> })}</span>
      <input type="hidden" name="next" value={next} />
      <button
        type="submit"
        className="inline-flex min-h-11 items-center rounded-control px-1 text-text underline decoration-line-strong underline-offset-4 outline-none hover:decoration-text focus-visible:ring-2 focus-visible:ring-text"
      >
        {t('account.notYou')}
      </button>
    </form>
  );
}
