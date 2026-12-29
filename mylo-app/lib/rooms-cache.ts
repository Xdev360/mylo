'use client';

/* Your chats as they were last time, kept on this device so the list and the
   newest messages show at once when Mylo opens, and without a connection.
   Signing out clears it. Photos meant to be seen once and messages deleted for
   everyone are never kept (see `remember` in lib/rooms-remote.ts). Everything
   here is a head start: the account's copy replaces it moments later. */
const DB = 'mylo-chats', STORE = 'last', FORM = 1;

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
  });
}
async function use<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  if (typeof indexedDB === 'undefined') return undefined;
  const db = await open();
  try {
    return await new Promise<T>((ok, no) => { const t = db.transaction(STORE, mode); const r = fn(t.objectStore(STORE)); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); });
  } finally { db.close(); }
}
/* Storage can be blocked or full: then there is simply no head start. */
export async function readChats<T>(uid: string): Promise<T | null> {
  try { const v = await use<{ form: number; data: T }>('readonly', s => s.get(uid)); return v?.form === FORM ? v.data : null; } catch { return null; }
}
export async function saveChats(uid: string, data: unknown) {
  try { await use('readwrite', s => s.put({ form: FORM, data }, uid)); } catch { /* no head start next time */ }
}
export async function forgetChats() {
  try { await use('readwrite', s => s.clear()); } catch { /* nothing kept */ }
}
