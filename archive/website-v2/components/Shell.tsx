import Link from 'next/link';
import { SITE } from '@/lib/content';

/* The name on the left, the way in on the right. That is the whole menu. */
export default function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="sh">
      <header className="sh-bar">
        <Link href="/" className="sh-name"><img src="/brand/mylo-logo-192.webp?v=20261214" alt="" width={36} height={36} />mylo</Link>
        <a href={SITE.appUrl} className="sh-in" data-cta="header">Try the app</a>
      </header>
      {children}
    </div>
  );
}
