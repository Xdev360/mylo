import { notFound } from 'next/navigation';
import { SkinPreview } from '@/components/world/Themes';

export const metadata = { title: 'Theme preview · Mylo' };

export default async function Page({ params }: { params: Promise<{ skin: string }> }) {
  const { skin } = await params;
  if (skin !== 'blush' && skin !== 'gym') notFound();
  return <SkinPreview skin={skin} />;
}

/* Any id is fine: the page is made the first time an address is asked for and kept. */
export function generateStaticParams() { return []; }
