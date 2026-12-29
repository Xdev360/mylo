import { ImageResponse } from 'next/og';
import { OG } from './og-assets';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/account/supabase';

/* A room invite link drawn as a card, in the profile preview's style: the
   room's picture on the left, its name, people and a Join button on the
   right. Read with the invite code, so only what the link holder may see. */
export type RoomCard = { title: string | null; avatar_url: string | null; category: string | null; member_count: number; faces: { name: string | null; photo: string | null }[] };

export async function loadRoomCard(code: string): Promise<RoomCard | null> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/room_card_by_code`, {
      method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_code: code }), next: { revalidate: 300 }
    });
    if (!r.ok) return null;
    const rows = (await r.json()) as RoomCard[];
    return rows[0] ?? null;
  } catch { return null; }
}

const ink = '#0F0F12', text2 = '#6B6B73';
const b64 = (f: string) => Buffer.from(OG[f], 'base64');
const url = (f: string) => `data:image/png;base64,${OG[f]}`;

function Face({ f, size, mylo, i }: { f: { name: string | null; photo: string | null }; size: number; mylo: string; i: number }) {
  const photo = f.photo && f.photo !== 'mylo' ? f.photo : null;
  return (
    <div style={{ display: 'flex', width: size, height: size, marginLeft: i ? -size * 0.28 : 0, borderRadius: size, overflow: 'hidden', background: '#E7F1FF', border: `${Math.round(size / 14)}px solid #fff`, alignItems: 'flex-end', justifyContent: 'center' }}>
      {photo ? <img alt="" src={photo} width={size} height={size} style={{ objectFit: 'cover' }} />
        : <img alt="" src={mylo} width={Math.round(size * 0.86)} height={Math.round(size * 1.03)} style={{ marginBottom: -Math.round(size * 0.12) }} />}
    </div>
  );
}

export async function renderRoomCard(code: string) {
  const r = await loadRoomCard(code);
  const mylo = url('mylo.png'), logo = url('logo.png');
  const fonts = [
    { name: 'Figtree', data: b64('figtree-500.woff'), weight: 500 as const, style: 'normal' as const },
    { name: 'Figtree', data: b64('figtree-600.woff'), weight: 600 as const, style: 'normal' as const }
  ];
  const W = 1200, H = 630;
  const faces = (r?.faces ?? []).slice(0, 5);
  const el = !r ? (
    <div style={{ display: 'flex', width: W, height: H, alignItems: 'center', justifyContent: 'center', background: '#fff', gap: 32, fontFamily: 'Figtree' }}>
      <img alt="" src={mylo} width={200} height={240} />
      <span style={{ fontSize: 64, fontWeight: 600, color: ink }}>Join on Mylo</span>
    </div>
  ) : (
    <div style={{ display: 'flex', width: W, height: H, background: '#fff', fontFamily: 'Figtree' }}>
      <div style={{ display: 'flex', width: 500, height: H, alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(160deg, #EEF0F6, #D9DEEA)', overflow: 'hidden' }}>
        {r.avatar_url
          ? <img alt="" src={r.avatar_url} width={500} height={H} style={{ objectFit: 'cover' }} />
          : <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <img alt="" src={mylo} width={170} height={204} style={{ marginRight: -30 }} />
              <img alt="" src={mylo} width={220} height={264} />
            </div>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '70px 56px 48px', gap: 26 }}>
        <span style={{ fontSize: 28, fontWeight: 500, color: text2 }}>You're invited to</span>
        <span style={{ fontSize: 60, fontWeight: 600, color: ink, lineHeight: 1.1, maxHeight: 140, overflow: 'hidden' }}>{r.title || 'a room'}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          {faces.length > 0 && <div style={{ display: 'flex' }}>{faces.map((f, i) => <Face key={i} f={f} size={72} mylo={mylo} i={i} />)}</div>}
          <span style={{ fontSize: 28, fontWeight: 500, color: text2 }}>{r.member_count} {r.member_count === 1 ? 'person' : 'people'}{r.category ? ` · ${r.category}` : ''}</span>
        </div>
        <div style={{ display: 'flex', flex: 1, alignItems: 'flex-end', justifyContent: 'flex-end' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px 28px', borderRadius: 24, background: ink, color: '#fff', fontSize: 26, fontWeight: 600 }}>
            <img alt="" src={logo} width={34} height={34} style={{ borderRadius: 8 }} />Join on Mylo
          </div>
        </div>
      </div>
    </div>
  );
  return new ImageResponse(el, { width: W, height: H, fonts, headers: { 'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=86400' } });
}
