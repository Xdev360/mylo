import { Suspense } from 'react';
import '@/styles/profile.css';
import FriendView from '@/components/profile/FriendView';
import { loadPreview } from '@/lib/server/og-card';

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const u = decodeURIComponent(name);
  const r = await loadPreview(u);
  const who = r ? `${r.display_name || r.username} (@${r.username})` : `@${u}`;
  const bits = r?.card ? [r.card.streak != null ? `${r.card.streak} day streak` : null, r.card.level ? `Level ${r.card.level.number}` : null].filter(Boolean).join(' · ') : '';
  const description = `${bits ? `${bits}. ` : ''}Add me on Mylo.`;
  return {
    title: `${who} on Mylo`, description,
    openGraph: { title: `${who} on Mylo`, description, type: 'profile', siteName: 'Mylo' },
    twitter: { card: 'summary_large_image', title: `${who} on Mylo`, description }
  };
}

export default async function Page({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  return <Suspense fallback={<main className="screen on-desk" aria-busy="true" />}><FriendView username={decodeURIComponent(name)} /></Suspense>;
}

/* Pages and their link previews are drawn again every five minutes. */
export const revalidate = 300;

/* Any id is fine: the page is made the first time an address is asked for and kept. */
export function generateStaticParams() { return []; }
