'use client';

import CaptureSheet from './CaptureSheet';
import VisitPill from '@/components/world/VisitPill';
import { FieldMic } from '@/components/ui/Mic';
import MyloBanner from './MyloBanner';
import Notifier from './Notifier';
import ProofSheet from './ProofSheet';
import PullRefresh from './PullRefresh';
import FirstRun from './FirstRun';

/* The parts of the app that wait for you: the new-task sheet, the gift box and the
   first-time tips, the photo before a tick, banners and the rest. Nothing here is needed to draw a
   screen, so AppShell loads it just after the first one is up. */
export default function Later() {
  return (
    <>
      <FirstRun />
      <PullRefresh />
      <Notifier />
      <MyloBanner />
      <FieldMic />
      <VisitPill />
      <ProofSheet />
      <CaptureSheet />
    </>
  );
}
