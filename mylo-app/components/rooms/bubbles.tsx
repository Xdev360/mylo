/* Chat bubble styles: your messages wear the one you pick, and everyone in
   the chat sees it. Each is Mylo's own art: a colour, an edge, and a little
   friend sitting on a corner. Only messages sent after you save it change. */

export type BubbleId = 'default' | 'mylo' | 'kitty' | 'frog' | 'bee' | 'cloud' | 'berry' | 'cactus' | 'owl' | 'snail' | 'sushi' | 'duck' | 'octo' | 'sunny';
type Skin = { id: BubbleId; name: string; bg: string; ink: string; edge: string; deco?: React.ReactNode; at?: 'tl' | 'tr' | 'bl' | 'br' | 'top' | 'bottom' };

const eye = (x: number, y: number, r = 1.6) => <circle cx={x} cy={y} r={r} fill="#1B1B1F" />;

export const BUBBLES: Skin[] = [
  { id: 'default', name: 'Default', bg: 'var(--mine)', ink: 'var(--mine-ink)', edge: 'transparent' },
  {
    id: 'mylo', name: 'Mylo peek', bg: '#FFFFFF', ink: '#0F0F12', edge: '#E4E4EA', at: 'tl',
    deco: <svg viewBox="0 0 44 30" width="44" height="30"><path d="M8 28c0-14 6-24 14-24s14 10 14 24z" fill="#fff" stroke="#D9D9E0" strokeWidth="1.2" />{eye(18, 17)}{eye(26, 17)}<path d="M19 21q3 2 6 0" stroke="#1B1B1F" strokeWidth="1.2" fill="none" strokeLinecap="round" /><circle cx="5" cy="27" r="4" fill="#fff" stroke="#D9D9E0" strokeWidth="1.2" /><circle cx="39" cy="27" r="4" fill="#fff" stroke="#D9D9E0" strokeWidth="1.2" /></svg>
  },
  {
    id: 'kitty', name: 'Sleepy kitty', bg: '#FFE9D2', ink: '#5A3410', edge: '#F2C08F', at: 'tr',
    deco: <svg viewBox="0 0 40 30" width="40" height="30"><path d="M6 28 8 6l9 8h6l9-8 2 22z" fill="#F59E4C" stroke="#C9742B" strokeWidth="1.2" strokeLinejoin="round" /><path d="M14 19q2 2 4 0M22 19q2 2 4 0" stroke="#5A3410" strokeWidth="1.3" fill="none" strokeLinecap="round" /><circle cx="20" cy="23" r="1.2" fill="#E0607E" /></svg>
  },
  {
    id: 'frog', name: 'Pond frog', bg: '#2FA35B', ink: '#FFFFFF', edge: '#1F7D43', at: 'top',
    deco: <svg viewBox="0 0 120 18" width="120" height="18" preserveAspectRatio="none"><circle cx="12" cy="12" r="9" fill="#2FA35B" stroke="#1F7D43" strokeWidth="1.2" /><circle cx="12" cy="11" r="4.5" fill="#fff" />{eye(13, 11, 2.2)}<circle cx="108" cy="12" r="9" fill="#2FA35B" stroke="#1F7D43" strokeWidth="1.2" /><circle cx="108" cy="11" r="4.5" fill="#fff" />{eye(109, 11, 2.2)}</svg>
  },
  {
    id: 'bee', name: 'Busy bee', bg: '#FFF4B8', ink: '#4A3B00', edge: '#F2D44A', at: 'tr',
    deco: <svg viewBox="0 0 36 28" width="36" height="28"><ellipse cx="14" cy="9" rx="6" ry="5" fill="#E6F4FF" stroke="#9DC4E6" /><ellipse cx="22" cy="8" rx="6" ry="5" fill="#E6F4FF" stroke="#9DC4E6" /><ellipse cx="18" cy="18" rx="11" ry="8" fill="#FFC928" stroke="#3A2E00" strokeWidth="1.2" /><path d="M14 11v14M20 10v16" stroke="#3A2E00" strokeWidth="2.4" />{eye(25, 16, 1.5)}</svg>
  },
  {
    id: 'cloud', name: 'Cloud nap', bg: '#DDF0FF', ink: '#0E3B5C', edge: '#A9D6F5', at: 'tl',
    deco: <svg viewBox="0 0 46 26" width="46" height="26"><path d="M10 24a8 8 0 0 1 1-16 11 11 0 0 1 21-1 8 8 0 0 1 4 17z" fill="#fff" stroke="#A9D6F5" strokeWidth="1.2" /><path d="M17 15q2 2 4 0M26 15q2 2 4 0" stroke="#0E3B5C" strokeWidth="1.2" fill="none" strokeLinecap="round" /><text x="36" y="8" fontSize="7" fill="#6FA8D2" fontFamily="sans-serif">z</text></svg>
  },
  {
    id: 'berry', name: 'Strawberry', bg: '#FFD9E2', ink: '#6B1027', edge: '#F59AB0', at: 'tr',
    deco: <svg viewBox="0 0 30 32" width="30" height="32"><path d="M15 9c8 0 12 4 11 10-1 7-7 12-11 12S5 26 4 19C3 13 7 9 15 9z" fill="#F0435E" stroke="#B5263E" strokeWidth="1.2" /><path d="M15 10 9 4l6 3 6-3z" fill="#3FA65B" stroke="#2B7C40" strokeLinejoin="round" /><g fill="#FFE27A"><circle cx="10" cy="17" r="1" /><circle cx="17" cy="15" r="1" /><circle cx="21" cy="21" r="1" /><circle cx="13" cy="24" r="1" /></g></svg>
  },
  {
    id: 'cactus', name: 'Cactus pal', bg: '#E3F6E8', ink: '#16452A', edge: '#9FD8B0', at: 'br',
    deco: <svg viewBox="0 0 28 36" width="28" height="36"><rect x="9" y="4" width="10" height="24" rx="5" fill="#46B26B" stroke="#2C7E49" /><path d="M9 16H5a3 3 0 0 1-3-3v-3" stroke="#2C7E49" strokeWidth="5" strokeLinecap="round" fill="none" /><path d="M19 13h4a3 3 0 0 0 3-3V8" stroke="#2C7E49" strokeWidth="5" strokeLinecap="round" fill="none" /><rect x="6" y="26" width="16" height="9" rx="2" fill="#D9824A" stroke="#A65A2B" />{eye(12, 12, 1.3)}{eye(16, 12, 1.3)}</svg>
  },
  {
    id: 'owl', name: 'Night owl', bg: '#1E2347', ink: '#F2F3FF', edge: '#3B4380', at: 'tr',
    deco: <svg viewBox="0 0 40 30" width="40" height="30"><path d="M8 4c5 4 7 4 12 4s7 0 12-4v18a12 8 0 0 1-24 0z" fill="#8C6BE8" stroke="#5B42B5" strokeWidth="1.2" /><circle cx="15" cy="14" r="5" fill="#fff" /><circle cx="25" cy="14" r="5" fill="#fff" />{eye(15, 14, 2.2)}{eye(25, 14, 2.2)}<path d="M18.5 19l1.5 2 1.5-2z" fill="#F5B13D" /><circle cx="36" cy="5" r="1.2" fill="#FFE27A" /><circle cx="3" cy="9" r="1" fill="#FFE27A" /></svg>
  },
  {
    id: 'snail', name: 'Snail mail', bg: '#F6EEDD', ink: '#4F3B1A', edge: '#E0CDA6', at: 'bl',
    deco: <svg viewBox="0 0 40 24" width="40" height="24"><path d="M3 22h30q4 0 4-4" stroke="#C9A36B" strokeWidth="3" fill="none" strokeLinecap="round" /><circle cx="20" cy="13" r="9" fill="#E7A15A" stroke="#9C6328" strokeWidth="1.2" /><path d="M20 13m-4 0a4 4 0 1 0 4-4" stroke="#9C6328" fill="none" /><path d="M33 18V8M37 18V9" stroke="#C9A36B" strokeWidth="1.5" /><circle cx="33" cy="7" r="1.6" fill="#4F3B1A" /><circle cx="37" cy="8" r="1.6" fill="#4F3B1A" /></svg>
  },
  {
    id: 'sushi', name: 'Sushi roll', bg: '#FFFFFF', ink: '#1C1C22', edge: '#F2B8A0', at: 'br',
    deco: <svg viewBox="0 0 40 26" width="40" height="26"><rect x="4" y="12" width="32" height="12" rx="6" fill="#FFFDF7" stroke="#D9D2C2" /><path d="M6 13q14-12 28 0" fill="#FF8A5B" stroke="#E0663A" strokeWidth="1.2" /><path d="M12 9l2 3M19 7l1 3M26 8l-1 3" stroke="#FFD2BD" strokeWidth="1.4" strokeLinecap="round" />{eye(16, 18, 1.3)}{eye(24, 18, 1.3)}<path d="M19 20q1 1 2 0" stroke="#1C1C22" fill="none" /></svg>
  },
  {
    id: 'duck', name: 'Bath duck', bg: '#FFF7CC', ink: '#4A3D00', edge: '#F2DE6B', at: 'tl',
    deco: <svg viewBox="0 0 36 30" width="36" height="30"><path d="M6 22c0-6 5-9 11-9 2-6 12-7 13 0 1 4-2 6-4 7 3 1 4 3 3 5-2 3-7 4-12 4-8 0-11-3-11-7z" fill="#FFD43B" stroke="#C99A00" strokeWidth="1.2" /><path d="M29 12l5 1-5 2z" fill="#FF8A3D" />{eye(26, 11, 1.4)}<path d="M12 21q4 3 8 0" stroke="#C99A00" fill="none" /></svg>
  },
  {
    id: 'octo', name: 'Little octo', bg: '#EFE6FF', ink: '#35206B', edge: '#C7B2F5', at: 'bottom',
    deco: <svg viewBox="0 0 80 14" width="80" height="14" preserveAspectRatio="none"><g fill="#A07CF0" stroke="#7552C9" strokeWidth="1"><path d="M6 0q-2 8 4 12 3-2 0-4 0-4 2-8z" /><path d="M24 0q-2 8 4 12 3-2 0-4 0-4 2-8z" /><path d="M48 0q-2 8 4 12 3-2 0-4 0-4 2-8z" /><path d="M66 0q-2 8 4 12 3-2 0-4 0-4 2-8z" /></g></svg>
  },
  {
    id: 'sunny', name: 'Sunny day', bg: '#FFE3C2', ink: '#5C2A00', edge: '#FFB570', at: 'tr',
    deco: <svg viewBox="0 0 32 32" width="32" height="32"><g stroke="#FF9A2E" strokeWidth="2" strokeLinecap="round"><path d="M16 2v4M16 26v4M2 16h4M26 16h4M6 6l3 3M23 23l3 3M26 6l-3 3M9 23l-3 3" /></g><circle cx="16" cy="16" r="8" fill="#FFC43D" stroke="#F08C00" strokeWidth="1.2" />{eye(13.5, 15, 1.3)}{eye(18.5, 15, 1.3)}<path d="M13.5 18.5q2.5 2 5 0" stroke="#5C2A00" fill="none" strokeLinecap="round" /></svg>
  }
];

export const bubbleOf = (id?: string | null) => BUBBLES.find(b => b.id === id) ?? BUBBLES[0];

/* Your pick, kept on this device and stamped on each message you send. */
const KEY = 'mylo.bubble.v1';
export function myBubble(): BubbleId {
  try { const v = localStorage.getItem(KEY); return (BUBBLES.some(b => b.id === v) ? v : 'default') as BubbleId; } catch { return 'default'; }
}
export function setMyBubble(id: BubbleId) {
  try { localStorage.setItem(KEY, id); window.dispatchEvent(new Event('mylo:bubble')); } catch { /* private mode */ }
}

/* The skin around a message's own content. */
export function Skinned({ id, children, className = '' }: { id?: string | null; children: React.ReactNode; className?: string }) {
  const b = bubbleOf(id);
  if (b.id === 'default') return <>{children}</>;
  return (
    <div className={`r-skin is-${b.id} at-${b.at ?? 'tr'} ${className}`} style={{ '--sk-bg': b.bg, '--sk-ink': b.ink, '--sk-edge': b.edge } as React.CSSProperties}>
      {children}
      {b.deco && <span className="r-skin-deco" aria-hidden>{b.deco}</span>}
    </div>
  );
}

/* A small sample of a bubble, for pickers. */
export function BubbleSample({ id, text = 'Hey!' }: { id: BubbleId; text?: string }) {
  return (
    <Skinned id={id} className="is-sample">
      <div className={`r-bubble r-sample-bubble${id === 'default' ? ' is-default' : ''}`}><span className="r-text">{text}</span></div>
    </Skinned>
  );
}
