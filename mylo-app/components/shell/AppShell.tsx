'use client';

import { Suspense, ViewTransition, useEffect, useState, type ComponentType } from 'react';
import { usePathname } from 'next/navigation';
import NavMotion from './NavMotion';

import { StoreProvider } from '@/lib/goals/store';
import { SessionProvider } from '@/lib/account/session';
import Sidebar from './Sidebar';
import TabBar from './TabBar';
import OfflineBanner from './OfflineBanner';
import InstallCapture from './InstallCapture';
/* The looks every screen may need, in this order, ready before the parts that use them. */
import '@/styles/system.css';
import '@/styles/rooms.css';
import '@/styles/proof.css';
import '@/styles/tour.css';
import Keep from './Keep';
import Gates, { Held } from './Gates';
import Sync from '@/lib/account/sync';
import SocialSync from '@/lib/social/sync';
import { PushKeeper } from '@/lib/account/push';
import UsernameGate from './UsernameGate';
import CoverSync from './CoverSync';
import Here from './Here';
import Ambient from './Ambient';
import { useStampedTheme } from '@/lib/mylo';
import { TickProvider } from '@/components/goals/Tick';
import EmailReact from './EmailReact';
import Greet from '@/components/home3d/Greet';
import { LANGUAGES, usePrefs } from '@/lib/account/system';
import { applyLanguage } from '@/lib/core/translate';

/* The language picked in Settings, applied on every open. */
function useLanguage() {
  const [prefs] = usePrefs();
  const lang = LANGUAGES.find(l => l.label === prefs.language)?.lang ?? 'en-GB';
  useEffect(() => { applyLanguage(lang); }, [lang]);
}

/* Just after the first screen is up, or on the first touch if that is sooner.
   Fetched by hand, not with next/dynamic: that lands as a transition, and the
   whole screen would play a page change for it. */
function useLater() {
  const [Part, setPart] = useState<ComponentType | null>(null);
  useEffect(() => {
    let asked = false;
    const go = () => { if (asked) return; asked = true; import('./Later').then(m => setPart(() => m.default), () => { asked = false; }); };
    const idle = 'requestIdleCallback' in window;
    const n = idle ? requestIdleCallback(go, { timeout: 1200 }) : (setTimeout(go, 400) as unknown as number);
    window.addEventListener('pointerdown', go, { once: true, capture: true });
    return () => { if (idle) cancelIdleCallback(n); else clearTimeout(n); window.removeEventListener('pointerdown', go, true); };
  }, []);
  return Part;
}

/* Every screen sits in here: the sidebar on a wide screen, the tab bar on a
   phone, the capture sheet either can open, the tick moment (C3) every list
   shares, the offline bar (S27) and the browser's install offer (S10, S11). */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const Later = useLater();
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
        <Here />
        <Ambient />
        <Suspense fallback={null}><Gates /></Suspense>
        <div className="app">
          <Sidebar />
          <div className="app-main"><Held>{children}</Held></div>
        </div>
        <TabBar />
        <Greet />
        {Later && <Later />}
      </TickProvider>
    </StoreProvider>
    </SessionProvider>
  );
}
