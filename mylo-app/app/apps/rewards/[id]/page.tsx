import RewardEdit from '@/components/apps/RewardEdit';

export const metadata = { title: 'Edit reward · Mylo' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RewardEdit id={id} />;
}

/* Any id is fine: the page is made the first time an address is asked for and kept. */
export function generateStaticParams() { return []; }
