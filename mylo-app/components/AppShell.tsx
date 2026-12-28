'use client';

import { Suspense, ViewTransition, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import NavMotion from './NavMotion';

import { StoreProvider } from '@/lib/store';
import { SessionProvider } from '@/lib/session';
import CaptureSheet from './CaptureSheet';
import Sidebar from './Sidebar';
import TabBar from './TabBar';
import OfflineBanner from './system/OfflineBanner';
import { InstallCapture } from './system/InstallGuide';
import { FieldMic } from './system/Mic';
import VisitPill from './world/VisitPill';
import MyloBanner from './system/MyloBanner';
import Keep from './system/Keep';
import Gates, { Held } from './system/Gates';
import Sync from '@/lib/sync';
import SocialSync from '@/lib/social-sync';
import ProofSheet from '@/components/system/ProofSheet';
import { PushKeeper } from '@/lib/push';
import PullRefresh from './system/PullRefresh';
import Notifier from './system/Notifier';
import UsernameGate from './system/UsernameGate';
import CoverSync from './system/CoverSync';
import Ambient from './system/Ambient';
import { useStampedTheme } from '@/lib/world';
import { TickProvider } from './goals/Tick';
import Tour from './system/Tour';
import EmailReact from './system/EmailReact';
import { LANGUAGES, usePrefs } from '@/lib/system';
import { applyLanguage } from '@/lib/translate';

/* The language picked in Settings, applied on every open. */
function useLanguage() {
  const [prefs] = usePrefs();
  const lang = LANGUAGES.find(l => l.label === prefs.language)?.lang ?? 'en-GB';
  useEffect(() => { applyLanguage(lang); }, [lang]);
}

/* Every screen sits in here: the sidebar on a wide screen, the tab bar on a
   phone, the capture sheet either can open, the tick moment (C3) every list
   shares, the offline bar (S27) and the browser's install offer (S10, S11). */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  useStampedTheme();
  useLanguage();
  return (
    <SessionProvider>
    <StoreProvider>
      <TickProvider>
        <NavMotion />
        <Tour />
        <EmailReact />
        {/* Marks each route change, so the page moves as one (see globals.css). */}
        <ViewTransition key={path}><span className="vt-tick" aria-hidden /></ViewTransition>
        <OfflineBanner />
        <InstallCapture />
        <Keep />
        <Sync />
        <SocialSync />
        <PushKeeper />
        <PullRefresh />
        <Notifier />
        <MyloBanner />
        <FieldMic />
        <VisitPill />
        <UsernameGate />
        <CoverSync />
        <Ambient />
        <ProofSheet />
        <Suspense fallback={null}><Gates /></Suspense>
        <div className="app">
          <Sidebar />
          <div className="app-main"><Held>{children}</Held></div>
        </div>
        <TabBar />
        <CaptureSheet />
      </TickProvider>
    </StoreProvider>
    </SessionProvider>
  );
}
