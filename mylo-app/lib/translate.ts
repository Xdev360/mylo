'use client';

/* Settings > Language: the whole app in the language picked. Mylo is
   written in English; for any other language the page is translated on
   the phone by Google's page translator (the same one Chrome uses), and it
   keeps translating as screens change. English turns it off. */
type Gt = { translate?: { TranslateElement: new (o: Record<string, unknown>, id: string) => unknown } };
declare global { interface Window { myloGt?: () => void } }

const code = (lang: string) => (lang.startsWith('en') ? 'en' : lang.split('-')[0]);
const host = () => location.hostname.split('.').slice(-2).join('.');
function cookie(v: string | null) {
  const base = 'googtrans=' + (v ?? '') + '; path=/';
  const gone = v ? '' : '; expires=Thu, 01 Jan 1970 00:00:00 GMT';
  document.cookie = base + gone;
  if (location.hostname.includes('.')) document.cookie = `${base}; domain=.${host()}${gone}`;
}

/* Google's translator rewraps text in its own tags; React then trips when
   it moves or removes a node that is no longer where it left it. These two
   guards make React carry on instead of failing the screen. */
let guarded = false;
function guard() {
  if (guarded || typeof Node === 'undefined') return; guarded = true;
  const remove = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child;
    return remove.call(this, child) as T;
  };
  const insert = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T {
    if (ref && ref.parentNode !== this) return insert.call(this, node, null) as T;
    return insert.call(this, node, ref) as T;
  };
}

let loaded = false;
export function applyLanguage(lang: string) {
  if (typeof window === 'undefined') return;
  document.documentElement.lang = lang;
  const to = code(lang);
  const on = /googtrans=\/en\/[a-z]/.test(document.cookie);
  if (to === 'en') {
    if (on) { cookie(null); location.reload(); }
    return;
  }
  const want = `/en/${to}`;
  const had = (document.cookie.match(/googtrans=([^;]+)/) ?? [])[1];
  cookie(want);
  guard();
  if (loaded) { if (had !== want) location.reload(); return; }
  loaded = true;
  if (!document.getElementById('gt-el')) { const d = document.createElement('div'); d.id = 'gt-el'; d.style.display = 'none'; document.body.appendChild(d); }
  window.myloGt = () => { try { new (window as unknown as { google: Gt }).google.translate!.TranslateElement({ pageLanguage: 'en', autoDisplay: false }, 'gt-el'); } catch { /* offline */ } };
  const s = document.createElement('script');
  s.src = 'https://translate.google.com/translate_a/element.js?cb=myloGt';
  s.async = true;
  document.head.appendChild(s);
}
