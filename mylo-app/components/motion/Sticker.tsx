'use client';

import { useId, useMemo } from 'react';
import { stickerSvg } from '@/lib/rewards/sticker';
import { useLook, type Look } from '@/lib/mylo';

/* A badge: the level gem with your Mylo's face pressed in (or a friend's, with
   `look`). It follows when you change your Mylo's face. */
export default function Sticker({ id, earned = true, className = '', look, label }: { id: string; earned?: boolean; className?: string; look?: Partial<Look> | null; label?: string }) {
  const u = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [mine] = useLook();
  const who = look ?? mine;
  const html = useMemo(() => stickerSvg(id, who, u, { earned }), [id, who, u, earned]);
  return <svg className={`stk${earned ? '' : ' is-off'} ${className}`} viewBox="8 6 144 148" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}
              style={{ ['--bl' as string]: `${(id.length * 7 + id.charCodeAt(id.length - 1)) % 30 / 10}s` }} dangerouslySetInnerHTML={{ __html: html }} />;
}
