import { renderPreview } from '@/lib/server/og-card';

/* The share card as a picture, for Save image and Story on the share screen. */
export const dynamic = 'force-dynamic';
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  return renderPreview(decodeURIComponent(name), 'card');
}
