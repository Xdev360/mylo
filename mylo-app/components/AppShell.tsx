'use client';

import dynamic from 'next/dynamic';
import { Suspense, ViewTransition, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import NavMotion from './NavMotion';

import { StoreProvider } from '@/lib/store';
import { SessionProvider } from '@/lib/session';
import Sidebar from './Sidebar';
import TabBar from './TabBar';
import OfflineBanner from './system/OfflineBanner';
import InstallCapture from './system/InstallCapture';
/* The looks every screen may need, in this order, ready before the parts that use them. */
import '@/styles/system.css';
import '@/styles/rooms.css';
import '@/styles/proof.css';
import '@/styles/tour.css';
import Keep from './system/Keep';
import Gates, { Held } from './system/Gates';
import Sync from '@/lib/sync';
import SocialSync from '@/lib/social-sync';
import { PushKeeper } from '@/lib/push';
import UsernameGate from './system/UsernameGate';
import CoverSync from './system/CoverSync';
import Ambient from './system/Ambient';
import { useStampedTheme } from '@/lib/world';
import { TickProvider } from './goals/Tick';
import EmailReact from './system/EmailReact';
import { LANGUAGES, usePrefs } from '@/lib/system';
import { applyLanguage } from '@/lib/translate';

/* The language picked in Settings, applied on every open. */
function useLanguage() {
  const [prefs] = usePrefs();
  const lang = LANGUAGES.find(l => l.label === prefs.language)?.lang ?? 'en-GB';
  useEffect(() => { applyLanguage(lang); }, [lang]);
}

const Later = dynamic(() => import('./system/Later'), { ssr: false });
/* Just after the first screen is up, or on the first touch if that is sooner. */
function useLater() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const go = () => setOn(true);
    const idle = 'requestIdleCallback' in window;
    const n = idle ? requestIdleCallback(go, { timeout: 1200 }) : (setTimeout(go, 400) as unknown as number);
    window.addEventListener('pointerdown', go, { once: true, capture: true });
    return () => { if (idle) cancelIdleCallback(n); else clearTimeout(n); window.removeEventListener('pointerdown', go, true); };
  }, []);
  return on;
}

/* Every screen sits in here: the sidebar on a wide screen, the tab bar on a
   phone, the capture sheet either can open, the tick moment (C3) every list
   shares, the offline bar (S27) and the browser's install offer (S10, S11). */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const later = useLater();
  useStampedTheme();
  useLanguage();
  return (
    <SessionProvider>
    <StoreProvider>
      <TickProvider>
        <NavMotion />
        <EmailReact />
        {/* Marks each route change, so the page moves as one (see globals.css). */}
        <ViewTransition key={path}><span className="vt-tick" aria-hidden /></ViewTransition>
        <OfflineBanner />
        <InstallCapture />
        <Keep />
        <Sync />
        <SocialSync />
        <PushKeeper />
        <UsernameGate />
        <CoverSync />
        <Ambient />
        <Suspense fallback={null}><Gates /></Suspense>
        <div className="app">
          <Sidebar />
          <div className="app-main"><Held>{children}</Held></div>
        </div>
        <TabBar />
        {later && <Later />}
      </TickProvider>
    </StoreProvider>
    </SessionProvider>
  );
}
