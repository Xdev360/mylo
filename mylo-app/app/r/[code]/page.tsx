import { loadRoomCard } from '@/lib/server/og-room';
import Go from './Go';

/* A short room invite link (/r/CODE): its preview is the room card, and
   opening it goes on to join the room. */
export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = await loadRoomCard(decodeURIComponent(code));
  const title = r ? `Join ${r.title || 'my room'} on Mylo` : 'Join my room on Mylo';
  const description = r ? `${r.member_count} ${r.member_count === 1 ? 'person' : 'people'} doing their goals together.` : 'Goals, together.';
  return { title, description, openGraph: { title, description, siteName: 'Mylo', type: 'website' }, twitter: { card: 'summary_large_image', title, description } };
}

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <Go to={`/rooms/join?code=${encodeURIComponent(decodeURIComponent(code))}`} />;
}

export const revalidate = 300;
export function generateStaticParams() { return []; }
