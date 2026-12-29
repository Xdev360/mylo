import { ChallengeDetail } from '@/components/games/Challenges';

export const metadata = { title: 'Challenge · Mylo' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChallengeDetail id={decodeURIComponent(id)} />;
}

/* Any id is fine: the page is made the first time an address is asked for and kept. */
export function generateStaticParams() { return []; }
