import { Suspense } from 'react';
import '@/styles/rewards.css';
import FromQuery from './FromQuery';

export const metadata = { title: 'Gift a card · Mylo' };

export default function Page() {
  return <Suspense fallback={<main className="screen" aria-busy="true" />}><FromQuery /></Suspense>;
}
