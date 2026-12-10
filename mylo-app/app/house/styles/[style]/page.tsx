import { UseKey } from '@/components/world/House';

export const metadata = { title: 'Use a key · Mylo' };

export default async function Page({ params }: { params: Promise<{ style: string }> }) {
  const { style } = await params;
  return <UseKey style={style} />;
}

/* Any id is fine: the page is made the first time an address is asked for and kept. */
export function generateStaticParams() { return []; }
