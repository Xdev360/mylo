import { MailCode } from '@/components/signin/EmailCode';

export const metadata = { title: 'Your code · Mylo', robots: { index: false } };

/* Short link from the code emails: /c?c=CODE&e=EMAIL&k=signin|password */
export default async function MailCodePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  return <MailCode code={q.c ?? ''} email={(q.e ?? '').trim().toLowerCase()} kind={q.k ?? 'signin'} />;
}
