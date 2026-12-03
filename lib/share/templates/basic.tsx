/* eslint-disable @next/next/no-img-element -- next/og (Satori) cuma ngerti <img> biasa */
import type { ShareCardData } from '@/lib/share/render/data';

/**
 * Template kartu share SEMENTARA dari Orang A (hari 10–11) biar pipeline-nya bisa dites.
 * Tampilan final = Orang B (B4, folder lib/share/templates/). Kontraknya: terima ShareCardData, balikin JSX
 * yang didukung Satori (flexbox, tanpa grid). Logo pakai gambar mark asli, wordmark nggak diketik ulang.
 */
export function BasicTemplate({ data, logoSrc }: { data: ShareCardData; logoSrc: string }) {
  const s = data.scale;
  const tall = data.height > data.width;
  const names = data.names.a && data.names.b ? `${data.names.a} × ${data.names.b}` : null;
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 64 * s,
        background: '#212830',
        color: '#F0EFED',
        fontFamily: 'Geist',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <img src={logoSrc} width={72 * s} height={72 * s} alt="" />
        <div style={{ fontSize: 28 * s, color: '#B7BBC2' }}>{data.relationshipLabel}</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: tall ? 'center' : 'flex-start' }}>
        <div style={{ fontFamily: 'Instrument Serif', fontSize: (tall ? 320 : 200) * s, lineHeight: 1 }}>{`${data.score}%`}</div>
        <div style={{ fontSize: 48 * s, fontWeight: 600 }}>{data.tierLabel}</div>
        <div style={{ fontSize: 32 * s, color: '#B7BBC2', marginTop: 8 * s }}>{data.duoPersona}</div>
        {names ? <div style={{ fontSize: 28 * s, color: '#B7BBC2', marginTop: 8 * s }}>{names}</div> : null}
        {data.funLine && tall ? <div style={{ fontSize: 30 * s, marginTop: 32 * s, textAlign: 'center', maxWidth: 820 * s }}>{data.funLine}</div> : null}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 * s }}>
        {data.posters.length && tall ? (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 24 * s }}>
            {data.posters.map((src) => (
              <img key={src} src={src} width={220 * s} height={330 * s} style={{ borderRadius: 16 * s }} alt="" />
            ))}
          </div>
        ) : null}
        <div style={{ display: 'flex', height: 12 * s, borderRadius: 6 * s, backgroundImage: `linear-gradient(90deg, ${data.colors.a}, #A12A7B, #663698, ${data.colors.b})` }} />
        <div style={{ display: 'flex', fontSize: 18 * s, color: '#B7BBC2' }}>{data.attribution}</div>
      </div>
    </div>
  );
}
