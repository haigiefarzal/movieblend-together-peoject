/**
 * Browser dalam aplikasi (Instagram, TikTok, Facebook, LINE, …). Google nolak login OAuth di sini (`disallowed_useragent`),
 * padahal link undangan paling sering dibuka dari situ (review launch 5 Des). Di browser kayak gini tombol Google diganti
 * petunjuk buka di Chrome / Safari; login email tetap jalan (link `token_hash` kebuka di browser mana pun).
 *
 * - Nama aplikasi yang dikenal di user agent.
 * - Android WebView: token `; wv)`.
 * - iOS WKWebView: WebKit tanpa token `Safari/` (Safari, Chrome iOS, Firefox iOS semuanya bawa `Safari/`).
 */
const KNOWN_APPS = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Line\/|LinkedInApp|Snapchat|musical_ly|BytedanceWebview|TikTok|trill|Pinterest|KAKAOTALK|Twitter for/i;
const ANDROID_WEBVIEW = /; wv\)/;
const IOS_WEBVIEW = /(iPhone|iPod|iPad)(?!.*Safari\/).*AppleWebKit/;

export function isInAppBrowser(userAgent: string): boolean {
  return KNOWN_APPS.test(userAgent) || ANDROID_WEBVIEW.test(userAgent) || IOS_WEBVIEW.test(userAgent);
}
