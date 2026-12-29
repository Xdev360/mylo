import { Suspense } from 'react';
import HideDoor from '@/components/games/hide/HideDoor';

export const metadata = { title: 'Hide and seek · Mylo' };
export default function Page() { return <Suspense><HideDoor /></Suspense>; }
