import { Suspense } from 'react';
import Reads from '@/components/home3d/Reads';

export const metadata = { title: 'Reads · Mylo', description: 'Read a book on the same page as your friends.' };
export default function Page() { return <Suspense><Reads /></Suspense>; }
