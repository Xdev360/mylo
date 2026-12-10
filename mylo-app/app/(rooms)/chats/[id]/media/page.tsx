import Media from '@/components/rooms/Media';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Media id={id} />;
}

/* Any id is fine: the page is made the first time an address is asked for and kept. */
export function generateStaticParams() { return []; }
