import { loadPreview } from '@/lib/server/og-card';
import { loadParts, myloPng } from '@/lib/server/mylo-picture';
import type { Look } from '@/lib/mylo/data';

/* This person's own Mylo as a sharp transparent picture (?wave=1 raises a hand). */
export const runtime = 'nodejs';
export const revalidate = 3600;

export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const p = await loadPreview(decodeURIComponent(name));
  const look = (p?.look ?? null) as Partial<Look> | null;
  const u = new URL(req.url);
  const png = myloPng(look, await loadParts(look, u.origin), 600, u.searchParams.get('wave') ? { wave: 20, face: 'happy' } : {});
  return new Response(Buffer.from(png), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400' } });
}
