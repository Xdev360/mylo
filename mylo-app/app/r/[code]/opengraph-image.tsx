import { renderRoomCard } from '@/lib/server/og-room';

/* The card other apps show under a room invite link. */
export const alt = 'Join my room on Mylo';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 300;

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return renderRoomCard(decodeURIComponent(code));
}
