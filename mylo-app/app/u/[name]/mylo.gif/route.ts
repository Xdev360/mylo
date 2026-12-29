import { loadPreview } from '@/lib/server/og-card';
import { loadParts, myloWaveGif } from '@/lib/server/mylo-picture';
import type { Look } from '@/lib/mylo/data';

/* This person's own Mylo, waving, as a GIF for emails (welcome, launch). */
export const runtime = 'nodejs';
export const revalidate = 3600;

export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const p = await loadPreview(decodeURIComponent(name));
  const look = (p?.look ?? null) as Partial<Look> | null;
  const origin = new URL(req.url).origin;
  const bg = new URL(req.url).searchParams.get('bg');
  const gif = myloWaveGif(look, await loadParts(look, origin), 240, bg && /^[0-9a-f]{6}$/i.test(bg) ? `#${bg}` : '#ECEEF4');
  return new Response(Buffer.from(gif), { headers: { 'Content-Type': 'image/gif', 'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400' } });
}
