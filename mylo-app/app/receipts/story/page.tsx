import '@/styles/world.css';
import { Suspense } from 'react';
import YearCards from '@/components/receipts/Story';

export const metadata = { title: 'The long receipt · Mylo' };
export default function Page() { return <Suspense><YearCards /></Suspense>; }
