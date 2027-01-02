'use client';

import '@/styles/home3d.css';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { canGoBack, goBack } from '@/components/shell/NavMotion';
import { dressed, L, sound, state } from './kit';
import { reads } from './reads';
import { useReads } from './useReads';
import { useSharedLook } from './useLook3d';

export default function Reads() {
  const router = useRouter(), params = useSearchParams(), look = useSharedLook(), { api, stamp, loading } = useReads();
  const box = useRef<HTMLDivElement>(null), ui = useRef<ReturnType<typeof reads> | null>(null), first = useRef({ book: params.get('book') ?? undefined, room: params.get('room') ?? undefined, page: params.get('p') ? Math.max(0, Number(params.get('p')) - 1 || 0) : undefined });
  useEffect(() => {
    if (loading) return; let off = false; const el = box.current!; sound.warm();
    void dressed(state.look, L(look)).then(() => { if (off) return; ui.current = reads(el, api, { ...first.current, close: () => (canGoBack() ? goBack(router) : router.push('/apps')), at: q => { first.current = { ...first.current, ...q, page: undefined }; const u = new URLSearchParams(); if (q.book) u.set('book', q.book); if (q.room) u.set('room', q.room); window.history.replaceState(window.history.state, '', `/reads${u.size ? `?${u}` : ''}`); } }); });
    return () => { off = true; ui.current?.destroy(); ui.current = null; sound.hush(); };
  }, [api, router, loading]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { ui.current?.redraw(); }, [stamp]);
  return <main className="mx is-reads no-tabs" aria-label="Reads"><div ref={box} className="rhome" /></main>;
}
