import '@/styles/rewards.css';
import CardDetail from '@/components/rewards/CardDetail';

export const metadata = { title: 'Card · Mylo' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CardDetail id={id} />;
}

/* Any id is fine: the page is made the first time an address is asked for and kept. */
export function generateStaticParams() { return []; }
