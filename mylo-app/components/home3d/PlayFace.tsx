'use client';

import { useEffect, useRef } from 'react';
import type { Look } from '@/lib/mylo/data';
import { dressed, mylo } from './kit';

/* Somebody's own Mylo, drawn by the app's own drawing. */
export const Face = ({ look, face, size = 120 }: { look: Look; face: string; size?: number }) => {
  const el = useRef<HTMLSpanElement>(null), key = JSON.stringify(look);
  useEffect(() => { let on = true; const draw = () => { if (on && el.current) el.current.innerHTML = mylo(look, face, true); }; draw(); void dressed(look).then(draw); return () => { on = false; }; }, [key, face]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={el} className="pf" style={{ width: size }} aria-hidden />;
};
