import '@/styles/world.css';
import '@/styles/rooms.css';
import { notFound } from 'next/navigation';
import OneReceipt from '@/components/receipts/One';
import type { Kind } from '@/lib/goals/receipts';

export const metadata = { title: 'Receipt · Mylo' };
export default async function Page({ params }: { params: Promise<{ kind: string; key: string }> }) {
  const { kind, key } = await params;
  if (!['day', 'week', 'month', 'quarter', 'year'].includes(kind)) notFound();
  return <OneReceipt key={`${kind}${key}`} kind={kind as Kind} id={key} />;
}
