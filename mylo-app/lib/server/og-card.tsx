import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { OG } from './og-assets';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/account/supabase';

/* The profile preview drawn as a picture on the server (Figma
   "01 · Profile preview"): `og` is the 1200x630 picture WhatsApp, iMessage
   and X show under a profile link; `card` is the portrait card that Save
   image and Story hand over. Both show only what anyone with the link may
   see (profile_preview, read without signing in). */
type Proof = { title: string; photo: string };
type Row = {
  username: string; display_name: string | null; avatar_url: string | null; badge: string | null; bio: string | null;
  cover: { room?: { wall?: string; floor?: string; window?: string; light?: string }; photo?: string | null } | null;
  card: { streak?: number | null; level?: { id: string; name: string; number: number } | null; xp?: number | null } | null;
  verified: boolean | null; proofs: Proof[] | null; look?: Record<string, unknown> | null;
};

const WALL: Record<string, string> = { plain: '#EDEAE4', sage: '#DDE7DA', navy: '#2E3A5C', brick: '#C9785A', panels: '#D9C2A1', tiles: '#E8EEF2', stripes: '#E9E3F0', concrete: '#C9C9CC' };
const FLOOR: Record<string, [string, string]> = {
  oak: ['#C99A63', '#B58652'], walnut: ['#7A5233', '#6A4429'], checker: ['#F2F2F2', '#2B2B30'], concrete: ['#A9A9AE', '#9A9AA0'],
  carpet: ['#8A93A6', '#7C8598'], herringbone: ['#D2A877', '#BE935F'], terrazzo: ['#E7E2DA', '#D7D0C4']
};
const SKY: Record<string, [string, string]> = { day: ['#BFE3FF', '#E8F5FF'], sunset: ['#FFB37A', '#FF7E6B'], night: ['#1B2350', '#33407A'], neon: ['#BFE3FF', '#E8F5FF'] };
const LEVELS = ['spark', 'ember', 'kindle', 'flame', 'blaze', 'beacon', 'wildfire', 'supernova'];

const asset = async (f: string) => Buffer.from(OG[f], 'base64');
const dataUrl = async (f: string) => `data:image/png;base64,${OG[f]}`;

export async function loadPreview(username: string): Promise<Row | null> {
  // Local checks only: a fixture in place of the network.
  if (process.env.MYLO_OG_FIXTURE) return JSON.parse(await readFile(process.env.MYLO_OG_FIXTURE, 'utf8')) as Row;
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/profile_preview`, {
      method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_username: username }), next: { revalidate: 300 }
    });
    if (!r.ok) return null;
    const rows = (await r.json()) as Row[];
    return rows[0] ?? null;
  } catch { return null; }
}

const ink = '#0F0F12', text2 = '#6B6B73', surface = '#F5F5F7';

function Room({ row, w, h, mylo }: { row: Row; w: number; h: number; mylo: string }) {
  if (row.cover?.photo) return <img alt="" src={row.cover.photo} width={w} height={h} style={{ objectFit: 'cover' }} />;
  const room = row.cover?.room ?? {};
  const wall = WALL[room.wall ?? 'plain'] ?? WALL.plain;
  const [floor, plank] = FLOOR[room.floor ?? 'oak'] ?? FLOOR.oak;
  const [sky1, sky2] = SKY[room.light ?? 'day'] ?? SKY.day;
  const fy = Math.round(h * 0.68);
  const ww = Math.round(Math.min(w * 0.3, h * 0.4)), wh = Math.round(Math.min(fy * 0.5, ww * 0.78));
  const mh = Math.round(Math.min(h * 0.58, w * 0.42)), mw = Math.round(mh * 300 / 360);
  return (
    <div style={{ position: 'relative', display: 'flex', width: w, height: h, background: wall, overflow: 'hidden' }}>
      {room.window !== 'none' && (
        <div style={{ position: 'absolute', left: Math.round(w * 0.6), top: Math.round(fy * 0.14), display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ display: 'flex', width: ww, height: wh, borderRadius: 6, border: `${Math.max(4, w / 90)}px solid #fff`, backgroundImage: `linear-gradient(${sky1}, ${sky2})` }} />
          <div style={{ display: 'flex', width: ww + 16, height: Math.max(6, w / 70), borderRadius: 4, background: '#fff' }} />
        </div>
      )}
      <div style={{ position: 'absolute', left: 0, top: fy, width: w, height: h - fy, display: 'flex', flexDirection: 'column', background: floor }}>
        {Array.from({ length: Math.floor((h - fy) / 16) }).map((_, i) => <div key={i} style={{ display: 'flex', marginTop: 14, height: 2, width: w, background: plank }} />)}
      </div>
      <div style={{ position: 'absolute', left: 0, top: fy - 4, width: w, height: 5, display: 'flex', background: '#fff' }} />
      <img alt="" src={mylo} width={mw} height={mh} style={{ position: 'absolute', left: Math.round(w * 0.38 - mw / 2), top: fy + Math.round(h * 0.12) - mh }} />
    </div>
  );
}

function Avatar({ row, size, mylo }: { row: Row; size: number; mylo: string }) {
  const photo = row.avatar_url && row.avatar_url !== 'mylo' ? row.avatar_url : null;
  return (
    <div style={{ display: 'flex', width: size, height: size, borderRadius: size, overflow: 'hidden', background: '#E7F1FF', border: `${Math.round(size / 18)}px solid #fff`, alignItems: 'flex-end', justifyContent: 'center' }}>
      {photo ? <img alt="" src={photo} width={size} height={size} style={{ objectFit: 'cover' }} />
        : <img alt="" src={mylo} width={Math.round(size * 0.86)} height={Math.round(size * 1.03)} style={{ marginBottom: -Math.round(size * 0.12) }} />}
    </div>
  );
}

const Seal = ({ size, colour }: { size: number; colour: string }) => (
  <svg width={size} height={size} viewBox="0 0 22 22">
    <path d="M11 0l2.888 2.108 3.575-.009 1.1 3.401 2.896 2.099L20.35 11l1.109 3.401-2.896 2.099-1.1 3.4-3.575-.008L11 22l-2.888-2.108-3.575.009-1.1-3.401L.541 14.401 1.65 11 .541 7.599 3.437 5.5l1.1-3.401 3.575.009L11 0z" fill={colour} />
    <path d="M6.967 11.275l2.75 2.658 5.316-5.5" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Flame = ({ s }: { s: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24"><path opacity={0.28} d="M12 2.5C15.67 5.5 17.83 8.83 18.5 12.5C19.17 17.17 17 20.17 12 21.5C7 20.17 4.83 17.33 5.5 13C5.83 10.67 6.83 8.83 8.5 7.5C8.83 9.5 9.5 10.67 10.5 11C10.83 8 11.33 5.17 12 2.5Z" fill="#F5A524" /><path d="M12 11C14 12.67 15 14.5 15 16.5C15 18.5 14 19.5 12 19.5C10 19.5 9 18.5 9 16.5C9 14.83 10 13 12 11Z" fill="#F5A524" /></svg>
);
const Bolt = ({ s }: { s: number }) => (<svg width={s} height={s} viewBox="0 0 24 24"><path d="M13.5 2.5 4.5 13.5h6.5l-1 8 9.5-11.5H13l.5-7.5z" fill="#E8950F" /></svg>);

function Stat({ icon, big, small, k }: { icon: React.ReactNode; big: string; small: string; k: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 * k }}>
      {icon}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 15 * k, fontWeight: 600, color: ink, lineHeight: 1.15 }}>{big}</span>
        <span style={{ fontSize: 11 * k, fontWeight: 500, color: text2, lineHeight: 1.15 }}>{small}</span>
      </div>
    </div>
  );
}

function Stats({ row, k, levels }: { row: Row; k: number; levels: Record<string, string> }) {
  const c = row.card;
  if (!c) return null;
  return (
    <>
      {c.streak != null && <Stat k={k} icon={<Flame s={22 * k} />} big={String(c.streak)} small="day streak" />}
      {c.level && <Stat k={k} icon={<img alt="" src={levels[c.level.id] ?? levels.spark} width={24 * k} height={24 * k} />} big={c.level.name} small={`Level ${c.level.number}`} />}
      {c.xp != null && <Stat k={k} icon={<Bolt s={22 * k} />} big={c.xp.toLocaleString('en-GB')} small="XP" />}
    </>
  );
}

function Name({ row, size }: { row: Row; size: number }) {
  const role = row.badge === 'founder' ? '#F76707' : row.badge === 'tester' ? '#1FA463' : null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.25 }}>
      <span style={{ fontSize: size, fontWeight: 600, color: ink, lineHeight: 1.2, maxWidth: size * 14, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{row.display_name || row.username}</span>
      {row.verified && <Seal size={size * 0.8} colour="#3E7BFA" />}
      {role && <Seal size={size * 0.8} colour={role} />}
    </div>
  );
}

export async function renderPreview(username: string, kind: 'og' | 'card') {
  const [row, f500, f600, mylo, logo, ...lv] = await Promise.all([
    loadPreview(username), asset('figtree-500.woff'), asset('figtree-600.woff'), dataUrl('mylo.png'), dataUrl('logo.png'),
    ...LEVELS.map(l => dataUrl(`level-${l}.png`))
  ]);
  const levels = Object.fromEntries(LEVELS.map((l, i) => [l, lv[i] as string]));
  const fonts = [
    { name: 'Figtree', data: f500 as Buffer, weight: 500 as const, style: 'normal' as const },
    { name: 'Figtree', data: f600 as Buffer, weight: 600 as const, style: 'normal' as const }
  ];
  const r = row as Row | null;
  const proofs = (r?.proofs ?? []).slice(0, 3);

  if (kind === 'og') {
    const W = 1200, H = 630, k = 2;
    const el = !r ? (
      <div style={{ display: 'flex', width: W, height: H, alignItems: 'center', justifyContent: 'center', background: '#fff', gap: 32, fontFamily: 'Figtree' }}>
        <img alt="" src={mylo} width={200} height={240} />
        <span style={{ fontSize: 64, fontWeight: 600, color: ink }}>Mylo</span>
      </div>
    ) : (
      <div style={{ display: 'flex', width: W, height: H, background: '#fff', fontFamily: 'Figtree' }}>
        <Room row={r} w={500} h={H} mylo={mylo} />
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '64px 56px 48px', gap: 34 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 26 }}>
            <Avatar row={r} size={168} mylo={mylo} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <Name row={r} size={50} />
              <span style={{ fontSize: 30, fontWeight: 500, color: text2 }}>@{r.username}</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 56 }}><Stats row={r} k={k} levels={levels} /></div>
          <div style={{ display: 'flex', flex: 1, alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 14 }}>
              {proofs.map((p, i) => <img key={i} src={p.photo} width={124} height={124} style={{ borderRadius: 20, objectFit: 'cover' }} />)}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px 28px', borderRadius: 24, background: ink, color: '#fff', fontSize: 26, fontWeight: 600 }}>
              <img alt="" src={logo} width={34} height={34} style={{ borderRadius: 8 }} />Add me on Mylo
            </div>
          </div>
        </div>
      </div>
    );
    return new ImageResponse(el, { width: W, height: H, fonts, headers: { 'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=86400' } });
  }

  // Portrait card, 4x the 340-wide card on the share screen, so it stays sharp in a story.
  const k = 4, W = 340 * k;
  const bio = r?.bio ?? null;
  const H = (150 + 46 + (bio ? 72 : 50) + 78 + (proofs.length ? 168 : 0) + 58 + 22 + 22) * k;
  if (!r) return new Response('Not found', { status: 404 });
  const el = (
    <div style={{ display: 'flex', flexDirection: 'column', width: W, height: H, background: '#fff', fontFamily: 'Figtree' }}>
      <Room row={r} w={W} h={150 * k} mylo={mylo} />
      <div style={{ display: 'flex', flexDirection: 'column', position: 'relative', padding: `${46 * k}px ${20 * k}px ${20 * k}px`, gap: 14 * k }}>
        <div style={{ display: 'flex', position: 'absolute', left: 18 * k, top: -40 * k }}><Avatar row={r} size={76 * k} mylo={mylo} /></div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 * k }}>
          <Name row={r} size={22 * k} />
          <span style={{ fontSize: 14 * k, fontWeight: 500, color: text2 }}>@{r.username}</span>
          {bio && <span style={{ fontSize: 14 * k, fontWeight: 500, color: ink }}>{bio}</span>}
        </div>
        {r.card && <div style={{ display: 'flex', justifyContent: 'space-between', padding: `${12 * k}px ${14 * k}px`, borderRadius: 18 * k, background: surface }}><Stats row={r} k={k} levels={levels} /></div>}
        {proofs.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 * k }}>
            <span style={{ fontSize: 14 * k, fontWeight: 600, color: ink }}>Recent wins</span>
            <div style={{ display: 'flex', gap: 8 * k }}>
              {proofs.map((p, i) => (
                <div key={i} style={{ display: 'flex', position: 'relative', width: 94 * k, height: 118 * k, borderRadius: 14 * k, overflow: 'hidden' }}>
                  <img alt="" src={p.photo} width={94 * k} height={118 * k} style={{ objectFit: 'cover' }} />
                  <div style={{ display: 'flex', position: 'absolute', left: 6 * k, right: 6 * k, bottom: 6 * k, padding: `${4 * k}px ${6 * k}px`, borderRadius: 8 * k, background: 'rgba(255,255,255,.92)', fontSize: 10 * k, fontWeight: 600, color: ink, overflow: 'hidden', whiteSpace: 'nowrap' }}>{p.title}</div>
                </div>
              ))}
            </div>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 44 * k, borderRadius: 14 * k, background: ink, color: '#fff', fontSize: 14 * k, fontWeight: 600 }}>Add me on Mylo</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 * k, fontSize: 13 * k, fontWeight: 600, color: ink }}><img alt="" src={logo} width={22 * k} height={22 * k} style={{ borderRadius: 6 * k }} />Mylo</div>
          <span style={{ fontSize: 12 * k, fontWeight: 500, color: text2 }}>staymylo.com/u/{r.username}</span>
        </div>
      </div>
    </div>
  );
  return new ImageResponse(el, { width: W, height: H, fonts, headers: { 'Cache-Control': 'no-store' } });
}
