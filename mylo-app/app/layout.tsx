import type { Metadata, Viewport } from 'next';
import { Figtree } from 'next/font/google';
import './globals.css';
import '@/styles/themes.css';
import '@/styles/ambient.css';
import '@/styles/scenes.css';
/* The goals pieces every screen can show: the tick toast (C3), the daily
   moments Today opens (C1, C9, C10) and the voice sheet D1 opens (D2). */
import '@/styles/goals.css';
import '@/styles/clear.css';
import '@/styles/motion.css';
import { SUPABASE_URL } from '@/lib/account/supabase';
import AppShell from '@/components/shell/AppShell';

/* Figtree at 500 and 600 only, the handoff's two weights. */
const figtree = Figtree({ subsets: ['latin'], weight: ['500', '600'], display: 'swap', variable: '--font-figtree' });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://app.staymylo.com'),
  title: 'Mylo',
  description: 'Goals with your people.',
  appleWebApp: { capable: true, title: 'Mylo', statusBarStyle: 'default' },
  icons: { icon: [{ url: '/favicon-48.png?v=20261214', sizes: '48x48', type: 'image/png' }, { url: '/icon-192.png?v=20261214', sizes: '192x192', type: 'image/png' }], apple: '/apple-touch-icon.png?v=20261214' }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Keeps the phone from zooming in when a field is tapped and leaving the page zoomed.
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#161618' }
  ]
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={figtree.variable} suppressHydrationWarning>
      {/* Shakes hands with the server while the app is still loading, so the first answer comes sooner. */}
      <head><link rel="preconnect" href={SUPABASE_URL} crossOrigin="anonymous" /></head>
      <body>
        {/* A folded sidebar and a chosen theme are stamped before the first paint, so nothing jumps. */}
        <script dangerouslySetInnerHTML={{ __html: "try{var d=document.documentElement;if(localStorage.getItem('mylo.side')==='rail')d.dataset.side='rail';var t=JSON.parse(localStorage.getItem('mylo.world.theme.v1')||'null'),m=JSON.parse(localStorage.getItem('mylo.world.mode.v1')||'null');if(m!=='light'&&m!=='dark')m=(t==='light'||t==='dark')?t:'system';var k=m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);d.dataset.mode=k?'dark':'light';if(['web','doomsday','blush','gym','study','ocean','petals','fireflies','rain','snow','autumn','candle','winter','summer','beach','forest','spring'].indexOf(t)>=0)d.dataset.theme=t;else if(m!=='system')d.dataset.theme=m;var p=JSON.parse(localStorage.getItem('mylo.system.prefs.v1')||'null'),L={'English (US)':'en-US','Français':'fr','Español':'es','Português':'pt','Deutsch':'de','Italiano':'it','Türkçe':'tr','Kiswahili':'sw','Yorùbá':'yo'};if(p&&L[p.language])d.lang=L[p.language]}catch(e){}" }} />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
