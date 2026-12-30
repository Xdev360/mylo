'use client';
import '@/styles/admin.css';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/account/supabase';
import { useSession } from '@/lib/account/session';
import { CODE_APPS } from '@/lib/apps/unlocks';
import { storeApp } from '@/lib/apps/catalogue';
import { Seal, roleColour } from '../profile/bits';

/* The founder's desk (the old Mylo CRM, rebuilt inside the app). It opens
   with your normal Mylo sign-in, and only for the founder account; every
   number and action goes through the admin_* functions, which check again
   on the server. */
const FOUNDER = 'xbigx';
type Tab = 'Overview' | 'Apps' | 'Codes' | 'Bug desk' | 'Users' | 'Rooms' | 'Requests' | 'Waitlist';
const TABS: Tab[] = ['Overview', 'Apps', 'Codes', 'Bug desk', 'Users', 'Rooms', 'Requests', 'Waitlist'];

type Json = Record<string, unknown>;
const sb = () => supabase();
const when = (iso?: unknown) => {
  const t = Date.parse(String(iso ?? ''));
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000);
  return m < 60 ? `${Math.max(1, m)}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

export default function Admin() {
  const { loading, profile, user } = useSession();
  const [ok, setOk] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>('Overview');
  const founder = String(profile?.username ?? '').toLowerCase() === FOUNDER;

  useEffect(() => {
    if (loading) return;
    if (!user) { setOk(false); return; }
    // Signed in, but the profile is still on its way: wait for it before saying no.
    if (!profile) { const t = setTimeout(() => setOk(false), 8000); return () => clearTimeout(t); }
    if (!founder) { setOk(false); return; }
    void sb().rpc('is_app_admin').then(({ data }) => setOk(!!data));
  }, [loading, user, profile, founder]);

  if (loading || ok === null) return <main className="ad-gate"><p className="t-body-s c-2">Checking your account…</p></main>;
  if (!ok) return (
    <main className="ad-gate">
      <div className="ad-gate-card">
        <img src="/icon-192.png?v=20261214" alt="" width={56} height={56} />
        <h1 className="ad-h1">Mylo CRM</h1>
        <p className="t-body-s c-2">{user ? 'This desk is only for the founder account.' : 'Sign in with your Mylo account to open the desk.'}</p>
        <Link href={user ? '/today' : '/signin?next=/admin'} className="btn-primary">{user ? 'Back to Mylo' : 'Sign in'}</Link>
      </div>
    </main>
  );

  return (
    <div className="ad">
      <aside className="ad-side">
        <div className="ad-brand"><img src="/icon-192.png?v=20261214" alt="" width={32} height={32} /><span>Mylo CRM</span></div>
        <nav className="ad-nav">
          {TABS.map(t => <button key={t} type="button" className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>{t}</button>)}
        </nav>
        <div className="ad-side-foot">
          <span className="t-caption c-2">@{String(profile?.username)}</span>
          <Link href="/today" className="ad-link">Open the app</Link>
        </div>
      </aside>
      <main className="ad-main">
        {tab === 'Overview' && <Overview go={setTab} />}
        {tab === 'Bug desk' && <BugDesk />}
        {tab === 'Apps' && <Releases />}
        {tab === 'Codes' && <Codes />}
        {tab === 'Users' && <Users />}
        {tab === 'Rooms' && <Rooms />}
        {tab === 'Requests' && <Requests />}
        {tab === 'Waitlist' && <Waitlist />}
      </main>
    </div>
  );
}

function useRpc<T>(fn: string, args: Json | undefined, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data: d, error: e } = await sb().rpc(fn, args);
    if (e) setError(e.message); else { setError(null); setData(d as T); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { void load(); }, [load]);
  return { data, error, reload: load };
}

function Head({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return <header className="ad-head"><div><h1 className="ad-h1">{title}</h1>{sub && <p className="t-body-s c-2">{sub}</p>}</div>{right}</header>;
}

function Overview({ go }: { go: (t: Tab) => void }) {
  const { data: s } = useRpc<Json>('admin_dashboard_stats', undefined, []);
  const [bugs, setBugs] = useState<{ open: number; ideas: number; fixed: number } | null>(null);
  useEffect(() => {
    void sb().from('mylo_bugs').select('kind,status').then(({ data }) => {
      const rows = (data ?? []) as { kind: string; status: string }[];
      setBugs({ open: rows.filter(r => r.kind === 'bug' && (r.status === 'new' || r.status === 'fixing')).length, fixed: rows.filter(r => r.status === 'fixed').length, ideas: rows.filter(r => r.kind === 'feature').length });
    });
  }, []);
  const n = (k: string) => Number(s?.[k] ?? 0);
  const tiles: [string, string | number, string][] = [
    ['People', n('users_total'), `${n('signups_7d')} new this week`],
    ['Signups this month', n('signups_30d'), 'Last 30 days'],
    ['Rooms', n('rooms_total'), `${n('goals_total')} goals made`],
    ['Messages', n('messages_total'), 'Across every chat'],
  ];
  return (
    <>
      <Head title="Overview" sub="How Mylo is doing today." />
      <section className="ad-tiles">
        {tiles.map(([k, v, d]) => <article key={k} className="ad-tile"><span className="t-caption c-2">{k}</span><span className="ad-tile-v">{s ? v : '…'}</span><span className="t-caption c-3">{d}</span></article>)}
      </section>
      <button type="button" className="ad-hero" onClick={() => go('Bug desk')}>
        <span>
          <span className="ad-hero-k">Bug desk</span>
          <span className="ad-hero-v">{bugs ? `${bugs.open} open bugs` : '…'}</span>
          <span className="ad-hero-sub">{bugs ? `${bugs.fixed} fixed · ${bugs.ideas} feature ideas from testers` : ''}</span>
        </span>
        <span className="ad-pill-light">Open</span>
      </button>
    </>
  );
}

type Bug = { id: string; created_at: string; kind: 'bug' | 'feature'; title: string; detail: string | null; report: string | null; status: string; issue_number: number | null; reporter: string | null };
function BugDesk() {
  const [kind, setKind] = useState<'bug' | 'feature'>('bug');
  const [list, setList] = useState<Bug[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    const { data } = await sb().from('mylo_bugs').select('*').eq('kind', kind).order('created_at', { ascending: false }).limit(200);
    const rows = (data ?? []) as Bug[];
    setList(rows);
    const ids = [...new Set(rows.map(r => r.reporter).filter(Boolean))] as string[];
    if (ids.length) {
      const { data: ps } = await sb().from('profiles').select('id,username').in('id', ids);
      setNames(Object.fromEntries(((ps ?? []) as { id: string; username: string }[]).map(p => [p.id, p.username])));
    }
  }, [kind]);
  useEffect(() => { void load(); }, [load]);
  const set = async (b: Bug, status: string) => {
    await sb().from('mylo_bugs').update({ status, fixed_at: status === 'fixed' ? new Date().toISOString() : null }).eq('id', b.id);
    void load();
  };
  return (
    <>
      <Head title="Bug desk" sub="What testers logged with #bug and #feature. Marking a bug fixed makes Mylo tell them in the chat."
            right={<div className="ad-seg">{(['bug', 'feature'] as const).map(k => <button key={k} type="button" className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>{k === 'bug' ? 'Bugs' : 'Ideas'}</button>)}</div>} />
      {list === null && <p className="t-body-s c-2">Loading…</p>}
      {list?.length === 0 && <p className="ad-empty">Nothing logged yet.</p>}
      <div className="ad-queue">
        {list?.map(b => (
          <article key={b.id} className="ad-card">
            <div className="ad-card-top">
              <span className={`ad-status is-${b.status}`}>{b.status === 'new' ? (kind === 'bug' ? 'Open' : 'New') : b.status === 'wontfix' ? 'Not planned' : b.status}</span>
              <span className="t-caption c-2">@{b.reporter ? names[b.reporter] ?? '…' : 'someone'} · {when(b.created_at)}</span>
              {b.issue_number && <a className="t-caption ad-gh" href={`https://github.com/Xdev360/mylo/issues/${b.issue_number}`} target="_blank" rel="noreferrer">#{b.issue_number}</a>}
            </div>
            <h3 className="ad-card-title">{b.title}</h3>
            {b.detail && <p className="t-body-s c-2">{b.detail}</p>}
            {b.report && <blockquote className="ad-quote">{b.report}</blockquote>}
            <div className="ad-acts">
              {kind === 'bug' && b.status !== 'fixed' && <button type="button" className="ad-btn is-ink" onClick={() => set(b, 'fixed')}>Mark fixed</button>}
              {kind === 'bug' && b.status === 'new' && <button type="button" className="ad-btn" onClick={() => set(b, 'fixing')}>Working on it</button>}
              {b.status !== 'wontfix' && <button type="button" className="ad-btn" onClick={() => set(b, 'wontfix')}>Not planned</button>}
              {b.status !== 'new' && <button type="button" className="ad-btn" onClick={() => set(b, 'new')}>Reopen</button>}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

/* Who can use each app. Changes show for everyone the next time they open
   Mylo, with no new version. */
type Rel = { app: string; state: string; waiting: number; has_it: number };
const STATES: [string, string][] = [['hidden', 'Hidden'], ['soon', 'Soon'], ['phone', 'Phone app'], ['code', 'With a code'], ['open', 'Everyone']];
function Releases() {
  const { data, error, reload } = useRpc<Rel[]>('admin_app_releases', undefined, []);
  const [tell, setTell] = useState<string | null>(null), [note, setNote] = useState('');
  const set = async (r: Rel, state: string, say: boolean) => {
    const { data: n, error: e } = await sb().rpc('admin_set_app_release', { p_app: r.app, p_state: state, p_tell: say, p_title: storeApp(r.app)?.title ?? r.app });
    if (e) { alertLine(e.message); return; } setTell(null); setNote(say ? `Told ${n ?? 0} people` : 'Saved'); setTimeout(() => setNote(''), 2500); void reload();
  };
  return (
    <>
      <Head title="Apps" sub="Hidden: not in the Store. Soon and Phone app: shown, locked. With a code: Ember and a code. Everyone: open." />
      {note && <p className="t-body-s" role="status">{note}</p>}
      {error && <p className="ad-empty">{error}</p>}
      {!!data?.length && <table className="ad-table"><thead><tr><th>App</th><th>Who can use it</th><th>Have it</th><th>Want a reminder</th><th /></tr></thead><tbody>
        {data.map(r => <tr key={r.app}><td>{storeApp(r.app)?.title ?? r.app}</td><td><div className="ad-acts">{STATES.map(([id, t]) => <button key={id} type="button" aria-pressed={r.state === id} className={`ad-btn${r.state === id ? ' is-ink' : ''}`} onClick={() => { if (r.state !== id) void set(r, id, false); }}>{t}</button>)}</div></td><td>{r.has_it}</td><td>{r.waiting}</td>
          <td className="ad-row-acts">{r.waiting > 0 && (r.state === 'code' || r.state === 'open') && (tell === r.app ? <><button type="button" className="ad-btn is-ink" onClick={() => void set(r, r.state, true)}>Send to {r.waiting}</button><button type="button" className="ad-btn" onClick={() => setTell(null)}>Cancel</button></> : <button type="button" className="ad-btn" onClick={() => setTell(r.app)}>Tell them</button>)}</td></tr>)}
      </tbody></table>}
    </>
  );
}

/* Codes that open apps in the Store. Make one, put it in a post, switch it
   off when it has done its job. */
type C = { code: string; apps: string[]; note: string | null; max_uses: number | null; uses: number; expires_at: string | null; active: boolean };
function Codes() {
  const { data, error, reload } = useRpc<C[]>('admin_app_codes', undefined, []);
  const [code, setCode] = useState(''); const [apps, setApps] = useState<string[]>([]); const [max, setMax] = useState(''); const [days, setDays] = useState('');
  const [bad, setBad] = useState(''); const [copied, setCopied] = useState('');
  const name = (a: string) => storeApp(a)?.title ?? a;
  const make = async () => {
    const { error: e } = await sb().rpc('admin_make_app_code', { p_code: code, p_apps: apps, p_max: max ? Number(max) : null, p_days: days ? Number(days) : null, p_note: null });
    if (e) { setBad(/duplicate/.test(e.message) ? 'That code already exists.' : e.message); return; }
    setBad(''); setCode(''); setApps([]); setMax(''); setDays(''); void reload();
  };
  const flip = async (c: C) => { const { error: e } = await sb().rpc('admin_set_app_code', { p_code: c.code, p_active: !c.active }); if (e) alertLine(e.message); else void reload(); };
  const copy = (c: string) => { void navigator.clipboard?.writeText(`${window.location.origin}/store?code=${c}`); setCopied(c); setTimeout(() => setCopied(''), 1500); };
  return (
    <>
      <Head title="Codes" sub="Each code opens the apps you pick. Put the code, or its link, in a post." />
      <article className="ad-card">
        <div className="ad-acts"><input className="ad-search" placeholder="Code, like LOCKIN27" value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20))} />
          <input className="ad-search" placeholder="How many people (blank: no limit)" inputMode="numeric" value={max} onChange={e => setMax(e.target.value.replace(/\D/g, ''))} />
          <input className="ad-search" placeholder="Days it lasts (blank: no end)" inputMode="numeric" value={days} onChange={e => setDays(e.target.value.replace(/\D/g, ''))} /></div>
        <div className="ad-acts">{CODE_APPS.map(a => <button key={a} type="button" aria-pressed={apps.includes(a)} className={`ad-btn${apps.includes(a) ? ' is-ink' : ''}`} onClick={() => setApps(l => (l.includes(a) ? l.filter(x => x !== a) : [...l, a]))}>{name(a)}</button>)}
          <button type="button" className="ad-btn" onClick={() => setApps([...CODE_APPS])}>All of them</button></div>
        {bad && <p className="t-body-s c-2" role="alert">{bad}</p>}
        <div className="ad-acts"><button type="button" className="ad-btn is-ink" disabled={code.length < 4 || !apps.length} onClick={() => void make()}>Make this code</button></div>
      </article>
      {error && <p className="ad-empty">{error}</p>}
      {data?.length === 0 && <p className="ad-empty">No codes yet.</p>}
      {!!data?.length && <table className="ad-table"><thead><tr><th>Code</th><th>Opens</th><th>Used</th><th>Ends</th><th /></tr></thead><tbody>
        {data.map(c => <tr key={c.code}><td><code>{c.code}</code></td><td>{c.apps.map(name).join(', ')}</td><td>{c.uses}{c.max_uses ? ` of ${c.max_uses}` : ''}</td><td>{!c.active ? 'Off' : c.expires_at ? new Date(c.expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'No end'}</td>
          <td className="ad-row-acts"><button type="button" className="ad-btn" onClick={() => copy(c.code)}>{copied === c.code ? 'Copied' : 'Copy link'}</button><button type="button" className="ad-btn" onClick={() => void flip(c)}>{c.active ? 'Turn off' : 'Turn on'}</button></td></tr>)}
      </tbody></table>}
    </>
  );
}

type U = { id: string; username: string; badge: string | null; is_admin: boolean; created_at: string; rooms_count: number; goals_count: number; banned_at?: string | null; disabled_at?: string | null };
function Users() {
  const [q, setQ] = useState('');
  const { data, error, reload } = useRpc<U[]>('admin_list_users', { p_query: q.trim() || null, p_limit: 200, p_offset: 0 }, [q]);
  const badge = async (u: U, b: string | null) => {
    const { error: e } = await sb().rpc('admin_set_badge', { p_username: u.username, p_badge: b });
    if (e) alertLine(e.message); else void reload();
  };
  return (
    <>
      <Head title="Users" sub={data ? `${data.length} people` : ''} right={<input className="ad-search" placeholder="Search a username" value={q} onChange={e => setQ(e.target.value)} />} />
      {error && <p className="ad-empty">{error}</p>}
      <table className="ad-table">
        <thead><tr><th>Person</th><th>Badge</th><th>Rooms</th><th>Goals</th><th>Joined</th><th /></tr></thead>
        <tbody>
          {data?.map(u => (
            <tr key={u.id}>
              <td><Link href={`/u/${u.username}`} className="ad-user" target="_blank">@{u.username}{u.badge === 'founder' || u.badge === 'tester' ? <Seal size={14} colour={roleColour(u.badge)} /> : null}</Link>{u.is_admin && <span className="t-caption c-3"> · admin</span>}{(u.banned_at || u.disabled_at) && <span className="t-caption c-3"> · {u.banned_at ? 'banned' : 'disabled'}</span>}</td>
              <td>{u.badge ?? '—'}</td>
              <td>{u.rooms_count ?? 0}</td>
              <td>{u.goals_count ?? 0}</td>
              <td>{when(u.created_at)}</td>
              <td className="ad-row-acts">
                {u.badge !== 'tester' && u.badge !== 'founder' && <button type="button" className="ad-btn" onClick={() => badge(u, 'tester')}>Make tester</button>}
                {u.badge === 'tester' && <button type="button" className="ad-btn" onClick={() => badge(u, null)}>Remove badge</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

type R = { id: string; title: string; code: string; kind: string; owner_username: string; members_count: number; created_at: string };
function Rooms() {
  const { data, error, reload } = useRpc<R[]>('admin_list_rooms', { p_query: null, p_limit: 200, p_offset: 0 }, []);
  const [asking, setAsking] = useState<R | null>(null);
  const del = async () => {
    if (!asking) return;
    const { error: e } = await sb().rpc('admin_delete_room', { p_room_id: asking.id });
    setAsking(null);
    if (e) alertLine(e.message); else void reload();
  };
  return (
    <>
      <Head title="Rooms" sub={data ? `${data.length} rooms` : ''} />
      {error && <p className="ad-empty">{error}</p>}
      <table className="ad-table">
        <thead><tr><th>Room</th><th>Key</th><th>Owner</th><th>People</th><th>Made</th><th /></tr></thead>
        <tbody>
          {data?.map(r => (
            <tr key={r.id}>
              <td><strong>{r.title || 'Untitled'}</strong> <span className="t-caption c-3">{r.kind}</span></td>
              <td><code>{r.code}</code></td>
              <td>@{r.owner_username}</td>
              <td>{r.members_count}</td>
              <td>{when(r.created_at)}</td>
              <td className="ad-row-acts">{r.title !== 'Testers' && <button type="button" className="ad-btn is-danger" onClick={() => setAsking(r)}>Delete</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {asking && (
        <div className="ad-scrim" onClick={() => setAsking(null)}>
          <div className="ad-dialog" role="dialog" aria-label="Delete room" onClick={e => e.stopPropagation()}>
            <h2 className="ad-card-title">Delete {asking.title}?</h2>
            <p className="t-body-s c-2">This removes the room, its chats and its {asking.members_count} members for good. It can&rsquo;t be undone.</p>
            <div className="ad-acts"><button type="button" className="ad-btn" onClick={() => setAsking(null)}>Keep it</button><button type="button" className="ad-btn is-danger-fill" onClick={del}>Delete for good</button></div>
          </div>
        </div>
      )}
    </>
  );
}

type F = { ref: string; title: string; detail: string; status: string; votes: number; username: string | null; created_at: string };
function Requests() {
  const { data, error, reload } = useRpc<F[]>('admin_list_features', { p_status: 'all', p_limit: 200 }, []);
  const set = async (f: F, to: string) => { await sb().rpc('admin_set_feature_status', { p_ref: f.ref, p_status: to, p_note: null }); void reload(); };
  return (
    <>
      <Head title="Requests" sub="Feature requests from the app's request board." />
      {error && <p className="ad-empty">{error}</p>}
      {data?.length === 0 && <p className="ad-empty">No requests yet.</p>}
      <div className="ad-queue">
        {data?.map(f => (
          <article key={f.ref} className="ad-card">
            <div className="ad-card-top"><span className="ad-status">{f.status}</span><span className="t-caption c-2">{f.votes} want it · @{f.username ?? 'someone'} · {when(f.created_at)}</span></div>
            <h3 className="ad-card-title">{f.title}</h3>
            <p className="t-body-s c-2">{f.detail}</p>
            <div className="ad-acts">{['planned', 'building', 'shipped', 'declined'].map(s => <button key={s} type="button" className={`ad-btn${s === 'shipped' ? ' is-ink' : ''}`} onClick={() => set(f, s)}>{s === 'declined' ? 'Not planned' : s[0].toUpperCase() + s.slice(1)}</button>)}</div>
          </article>
        ))}
      </div>
    </>
  );
}

type W = { email: string; created_at: string; referrals: number; referrer: string | null; source: string | null };
function Waitlist() {
  const { data, error } = useRpc<W[]>('admin_list_waitlist', { p_limit: 5000 }, []);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <Head title="Waitlist" sub={data ? `${data.length} people from staymylo.com` : ''}
            right={data && data.length > 0 ? <button type="button" className="ad-btn" onClick={() => { void navigator.clipboard?.writeText(data.map(w => w.email).join('\n')); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? 'Copied' : 'Copy emails'}</button> : null} />
      {error && <p className="ad-empty">{error}</p>}
      <table className="ad-table">
        <thead><tr><th>Email</th><th>Joined</th><th>Referrals</th><th>From</th></tr></thead>
        <tbody>{data?.map(w => <tr key={w.email}><td>{w.email}</td><td>{when(w.created_at)}</td><td>{w.referrals ?? 0}</td><td>{w.referrer || w.source || '—'}</td></tr>)}</tbody>
      </table>
    </>
  );
}

function alertLine(msg: string) {
  if (typeof window !== 'undefined') window.alert(msg);
}
