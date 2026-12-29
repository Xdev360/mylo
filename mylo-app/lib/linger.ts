'use client';

import { useEffect, useState } from 'react';

/* True while something is open and for a moment after, so what is inside can
   slide away before it leaves the page. A closed sheet then costs nothing:
   no hidden pictures, no hidden Mylos still moving. */
export function useLinger(open: boolean, ms = 450) {
  const [on, setOn] = useState(open);
  if (open && !on) setOn(true);
  useEffect(() => {
    if (open || !on) return;
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [open, on, ms]);
  return open || on;
}
