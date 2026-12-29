'use client';

/* In-app notifications: what MyloBanner shows while Mylo is open. */
export type NoteKind = 'message' | 'task' | 'friend' | 'game' | 'reward' | 'general';
export type InAppNote = { id: string; title: string; body: string; url: string; kind: NoteKind; who?: { id: string; name: string } };

/* The kind from a notification tag, as the app and the push function name them. */
export function kindOf(tag = ''): NoteKind {
  if (/^(room|msg|dm|chat)-/.test(tag)) return 'message';
  if (/^task-/.test(tag)) return 'task';
  if (/^(friend|req|follow)-/.test(tag)) return 'friend';
  if (/^(game|turn|move)-/.test(tag)) return 'game';
  if (/^(reward|chest|level|badge)-/.test(tag)) return 'reward';
  return 'general';
}

export function notifyInApp(n: Omit<InAppNote, 'kind'> & { kind?: NoteKind }) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<InAppNote>('mylo:notify', { detail: { ...n, kind: n.kind ?? kindOf(n.id) } }));
}
