import LiveVisit from '@/components/world/LiveVisit';

export const metadata = { title: 'Visit · Mylo' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LiveVisit id={id} />;
}
