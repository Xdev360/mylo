import { Suspense } from 'react';
import Play from '@/components/home3d/Play';

const title = 'You are up. Chess on Mylo', description = 'A friend saved you a seat. Tap to play, no account needed for the first round.';
export const metadata = { title, description, openGraph: { title, description }, robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { const { token } = await params; return <Suspense><Play token={token.slice(0, 40)} /></Suspense>; }
