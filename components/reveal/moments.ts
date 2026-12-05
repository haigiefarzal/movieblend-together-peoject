import { safeMoment, type DuoMoment } from '@/components/character/rive-contract';
import { tierFor } from '@/lib/engine/tier';
import type { Relationship, Tier } from '@/lib/types';

/**
 * Momen ketemu dua karakter (docs/moments.md). Baris = tier dari skor, kolom = relationship hasil kesepakatan
 * (beda pilihan udah jadi `bestie` di server). Fungsi murni, dites di tests/unit/reveal.test.ts.
 *
 * - `moment` = nilai enum artboard `Duo` di character.riv (7 klip v1). Sel yang belum punya klip sendiri pakai klip terdekat.
 * - `cell` = kunci sel lengkap (20). Avatar pixel punya koreografi sendiri per sel (choreography.ts), jadi tiap sel tetap beda
 *   walau klip Rive-nya sama.
 * - `caption` = key i18n teks adegan (subtitle di bawah layar), isinya deskripsi sel di docs/moments.md.
 */

export type MomentCell = `${Tier}.${Relationship}`;

const TIER_KEY: Record<Tier, string> = {
  cinephile: 'cinephile',
  'popcorn-buddies': 'popcornBuddies',
  'movie-pals': 'moviePals',
  'wrong-theater': 'wrongTheater',
  walkout: 'walkout',
};

/** Klip v1 per sel. Komentar = adegan di docs/moments.md. */
export const MOMENT_TABLE: Record<MomentCell, DuoMoment> = {
  'cinephile.bestie': 'hug', // pelukan sambil loncat
  'cinephile.partner': 'cheek-kiss', // pelukan + cium pipi, hujan sobekan tiket
  'cinephile.rival': 'hug', // hormat, lalu pelukan
  'cinephile.family': 'hug', // pelukan + tepuk punggung
  'popcorn-buddies.bestie': 'high-five-popcorn', // tos tinggi + bagi popcorn
  'popcorn-buddies.partner': 'shoulder-lean', // gandengan masuk studio (klip terdekat yang mesra)
  'popcorn-buddies.rival': 'fist-bump',
  'popcorn-buddies.family': 'hug', // rangkulan
  'movie-pals.bestie': 'fist-bump',
  'movie-pals.partner': 'shoulder-lean', // senderan bahu di kursi bioskop
  'movie-pals.rival': 'handshake', // salaman erat
  'movie-pals.family': 'handshake',
  'wrong-theater.bestie': 'handshake', // salaman canggung, terus ketawa
  'wrong-theater.partner': 'shoulder-lean', // bagi satu headphone
  'wrong-theater.rival': 'handshake', // adu panco (tangan ketemu)
  'wrong-theater.family': 'handshake',
  'walkout.bestie': 'popcorn-fight', // perang popcorn
  'walkout.partner': 'popcorn-fight', // rebutan remote, terus pelukan
  'walkout.rival': 'popcorn-fight', // duel tatapan ala western
  'walkout.family': 'popcorn-fight', // rebutan remote
};

export interface MomentPick {
  tier: Tier;
  cell: MomentCell;
  moment: DuoMoment;
  /** Key i18n: moment.<tier>.<relationship>. */
  caption: `moment.${string}.${Relationship}`;
}

/**
 * Relationship yang boleh dipakai halaman (adegan, tier, chip): `partner` cuma kalau pilihan DUA anggota
 * (`inviter_relationship` + `invitee_relationship`) sama-sama partner. Server udah nyepakatin (beda pilihan -> bestie);
 * ini penjaga kedua dari data per anggota, dipanggil loader halaman hasil. Data nggak konsisten -> bestie.
 */
export function verifiedRelationship(agreed: Relationship, inviter: Relationship | null, invitee: Relationship | null): Relationship {
  if (agreed !== 'partner') return agreed;
  return inviter === 'partner' && invitee === 'partner' ? 'partner' : 'bestie';
}

export function momentFor(score: number, relationship: Relationship): MomentPick {
  const tier = tierFor(score);
  const cell: MomentCell = `${tier}.${relationship}`;
  // `relationship` di sini udah lewat `verifiedRelationship` (loader), jadi `partner` = dua pilihan partner. `safeMoment`
  // tetap dipasang biar sel lain nggak pernah bisa dapet `cheek-kiss` kalau tabelnya keubah.
  const moment = safeMoment(MOMENT_TABLE[cell], relationship === 'partner');
  return { tier, cell, moment, caption: `moment.${TIER_KEY[tier]}.${relationship}` };
}
