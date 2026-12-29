'use client';

import { useEffect } from 'react';
import { captureInstall } from '@/lib/account/system';

/* Keeps the browser's install offer from the moment the app opens. On its own,
   so the whole install guide is not loaded with every screen. */
export default function InstallCapture() {
  useEffect(() => { captureInstall(); }, []);
  return null;
}
