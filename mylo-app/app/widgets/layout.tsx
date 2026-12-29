import '@/styles/world.css';
import { Suspense } from 'react';
import { NeedApp } from '@/components/apps/AppPage';

export default function WorldLayout({ children }: { children: React.ReactNode }) {
  return <Suspense><NeedApp app="widgets">{children}</NeedApp></Suspense>;
}
