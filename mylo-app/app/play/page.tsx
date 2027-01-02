import { Suspense } from 'react';
import Play from '@/components/home3d/Play';

export const metadata = { title: 'Play a friend · Mylo', description: 'Play a round with Mylo, or send a friend the link. Nobody needs an account for the first one.' };
export default function Page() { return <Suspense><Play /></Suspense>; }
