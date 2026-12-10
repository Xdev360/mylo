import { Suspense } from 'react';
import FromQuery from './FromQuery';

export const metadata = { title: 'Chat theme · Mylo' };

export default function Page() {
  return <Suspense fallback={<main className="screen" aria-busy="true" />}><FromQuery /></Suspense>;
}
