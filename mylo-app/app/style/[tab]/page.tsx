import { notFound } from 'next/navigation';
import { StyleStudio, type STab } from '@/components/world/Customise';

export const metadata = { title: 'Mylo style · Mylo' };

const TABS = ['colour', 'face', 'outfit', 'extras', 'background'];

export default async function Page({ params }: { params: Promise<{ tab: string }> }) {
  const { tab } = await params;
  if (!TABS.includes(tab)) notFound();
  return <StyleStudio start={tab as STab} />;
}

/* Any id is fine: the page is made the first time an address is asked for and kept. */
export function generateStaticParams() { return []; }
