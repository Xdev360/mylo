import { Suspense } from 'react';
import Play from '@/components/home3d/Play';

/* What the link says in a chat: which game, and that nobody needs an account. */
const SAY: Record<string, string> = { rush: 'You have a seat. Mylo Cards', scrabble: 'Your turn to spell. Scrabble', hide: 'Come and hide. Hide and seek' };
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }) {
  const title = `${SAY[(await params).token.split('-')[0]] ?? 'You are up. Chess'} on Mylo`, description = 'A friend saved you a seat. Tap to play, no account needed for the first round.';
  return { title, description, openGraph: { title, description }, robots: { index: false } };
}
export default async function Page({ params }: { params: Promise<{ token: string }> }) { const { token } = await params; return <Suspense><Play token={token.slice(0, 40)} /></Suspense>; }
