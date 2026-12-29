'use client';

import { useCallback } from 'react';
import { useLocal } from '@/lib/core/local';

/* Apps taken off the Apps page. They stay yours, and come back from the Store. */
const NONE: string[] = [];
export function useRemoved() {
  const [removed, set] = useLocal<string[]>('mylo.apps.removed.v1', NONE);
  const putBack = useCallback((id: string) => set(l => (l.includes(id) ? l.filter(x => x !== id) : l)), [set]);
  const remove = useCallback((id: string) => set(l => (l.includes(id) ? l : [...l, id])), [set]);
  return { removed, putBack, remove };
}
