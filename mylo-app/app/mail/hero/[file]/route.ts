import { loadPreview } from '@/lib/server/og-card';
import { loadParts } from '@/lib/server/mylo-picture';
import { heroGif, heroPng, type HeroKind } from '@/lib/server/email-hero';
import type { Look } from '@/lib/mylo/data';

/* The picture at the top of each Mylo email, with the reader's own Mylo
   waving when the email says who they are (?u=username), and the plain
   white Mylo when it doesn't (someone signing up has no Mylo yet).
   /mail/hero/welcome.gif, /mail/hero/code.png and so on. */
export const runtime = 'nodejs';
export const maxDuration = 30;

const KINDS: HeroKind[] = ['welcome', 'launch', 'thanks', 'code', 'password', 'confirm', 'email'];

export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const m = /^([a-z]+)\.(gif|png)$/.exec(file);
  if (!m || !KINDS.includes(m[1] as HeroKind)) return new Response('Not found', { status: 404 });
  const kind = m[1] as HeroKind, ext = m[2];
  const url = new URL(req.url);
  const u = (url.searchParams.get('u') ?? '').trim().toLowerCase();
  const p = /^[a-z0-9_.]{2,32}$/.test(u) ? await loadPreview(u) : null;
  const look = (p?.look ?? null) as Partial<Look> | null;
  const first = (p?.display_name || p?.username || '').trim().split(/\s+/)[0] || null;
  const name = first && first.length <= 14 ? first : null;
  const parts = await loadParts(look, url.origin);
  const body = ext === 'gif' ? heroGif(kind, name, look, parts) : heroPng(kind, name, look, parts);
  return new Response(Buffer.from(body), {
    headers: { 'Content-Type': ext === 'gif' ? 'image/gif' : 'image/png', 'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400' }
  });
}
