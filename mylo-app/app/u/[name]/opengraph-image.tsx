import { renderPreview } from '@/lib/server/og-card';

/* The picture other apps show under a profile link (Figma "Outside Mylo"). */
export const alt = 'Profile on Mylo';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 300;

export default async function Image({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  return renderPreview(decodeURIComponent(name), 'og');
}
