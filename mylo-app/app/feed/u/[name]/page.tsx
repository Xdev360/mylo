import { Suspense } from 'react';
import '@/styles/profile.css';
import '@/styles/post-wall.css';
import VibeProfile from '@/components/social/VibeProfile';

export const metadata = { title: 'Vibe · Mylo' };
export default async function Page({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  return <Suspense fallback={<main className="screen on-desk" aria-busy="true" />}><VibeProfile handle={decodeURIComponent(name)} /></Suspense>;
}
