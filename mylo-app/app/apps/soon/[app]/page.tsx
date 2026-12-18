import { SoonApp } from '@/components/apps/Soon';

export const metadata = { title: 'Coming soon · Mylo' };
export function generateStaticParams() { return ['resub', 'lift', 'stride', 'wake'].map(app => ({ app })); }

export default async function Page({ params }: { params: Promise<{ app: string }> }) {
  const { app } = await params;
  return <SoonApp id={app} />;
}
