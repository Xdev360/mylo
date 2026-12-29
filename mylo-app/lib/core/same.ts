/* Two versions of the same data: hands back the old one wherever nothing
   changed, all the way down, so React can tell at a glance what is new.
   Lists of things with an id are matched by id, so one arriving in the
   middle does not make the rest look new. Plain data only. */
export function same<T>(was: T, now: T): T {
  if (Object.is(was, now)) return was;
  if (!was || !now || typeof was !== 'object' || typeof now !== 'object') return now;
  if (Array.isArray(now)) {
    if (!Array.isArray(was)) return now;
    const id = (x: unknown) => (x && typeof x === 'object' && 'id' in x ? (x as { id: unknown }).id : undefined);
    const byId = now.length && id(now[0]) !== undefined ? new Map(was.map(x => [id(x), x])) : null;
    let kept = was.length === now.length;
    const out = now.map((x, i) => { const old = byId ? byId.get(id(x)) : was[i]; const v = same(old, x); if (v !== was[i]) kept = false; return v; });
    return (kept ? was : out) as T;
  }
  if (Array.isArray(was)) return now;
  const a = was as Record<string, unknown>, b = now as Record<string, unknown>;
  const keys = Object.keys(b);
  let kept = keys.length === Object.keys(a).length;
  const out: Record<string, unknown> = {};
  for (const k of keys) { out[k] = same(a[k], b[k]); if (!(k in a) || out[k] !== a[k]) kept = false; }
  return (kept ? was : out) as T;
}
