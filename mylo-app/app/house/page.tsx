import { Suspense } from 'react';
import HomeHouse from '@/components/home3d/HomeHouse';

export const metadata = { title: 'Your house · Mylo' };
export default function Page() { return <Suspense><HomeHouse /></Suspense>; }
