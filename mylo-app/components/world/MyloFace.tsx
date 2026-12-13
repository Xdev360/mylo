'use client';

import Mylo from './Mylo';
import { DEFAULT_LOOK, type Look } from '@/lib/world';

/* Someone's Mylo as a profile picture: cropped in close on the face, with
   their background behind it, so it reads at any size from 24 to 96. */
export default function MyloFace({ look, className = '' }: { look?: Partial<Look> | null; className?: string }) {
  const l: Look = { ...DEFAULT_LOOK, ...(look ?? {}) };
  return (
    <span className={`mylo-face-pic ${className}`} style={{ backgroundImage: `url(/figma/world/bg/${l.backdrop || 'sky'}.svg)` }} aria-hidden>
      <Mylo look={l} shadow={false} className="mylo-face-pic-mylo" />
    </span>
  );
}
