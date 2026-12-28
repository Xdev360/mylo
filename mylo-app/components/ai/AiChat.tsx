'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Icon from '../Icon';
import { useLocal, useHydrated } from '@/lib/local';
import { onDay, useStore } from '@/lib/store';
import { iso, todayIso } from '@/lib/dates';
import {
  AiError, CHATS_KEY, DAILY, SLIPS_KEY, USAGE_KEY, ago, askMylo, fromAdd, fromGoal, readWeek, slipId, useAddDrafts, useNow, usedToday,
  type Chat, type Draft, type Msg, type Slip, type SlipNote, type Usage
} from '@/lib/ai';
import { realIds, templateSteps, useAct, useAppState, useSay, type Act } from '@/lib/acts';
import { readRoutine } from '@/lib/understand';
import { merge, useMeta } from '@/lib/goals';
import { useMarkDone } from '../goals/TaskSheet';
import { go } from '@/lib/system';
import Wave from './Wave';
import ActCard from './ActCard';
import { useDictation, useDictationSupported, type DictFail } from './useDictation';
import { VoiceNote, audioFor } from './VoiceBits';
import { DraftReview, EditDraft, PlanCards } from './Drafts';
import { NoticedCard, NoticedSheet } from './Noticed';
import Limit from './Limit';
import { useAnnounce } from '../goals/Tick';
import { canGoBack, goBack } from '@/components/NavMotion';

/* Mylo AI. On a phone, the chat from AI2 to AI6 with the review (AI1), the
   edit sheet (AI7) and the daily limit (AI8); from 1024 wide, DT6: the chat in
   the middle and Recent at the right. Chats stay on this device. */

type MeMsg = Extract<Msg, { role: 'me' }>;
type MyloMsg = Extract<Msg, { role: 'mylo' }>;
type View = 'chat' | 'limit' | { review: string };

const deskQuery = '(min-width:1024px)';
const subDesk = (cb: () => void) => { const m = window.matchMedia(deskQuery); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };
const useDesk = () => useSyncExternalStore(subDesk, () => window.matchMedia(deskQuery).matches, () => false);

const VOICE_HINT: Record<DictFail, string> = {
  blocked: 'Allow the mic to talk to Mylo.',
  nomic: 'No mic found.',
  network: 'Could not write that down. Try again.',
  empty: 'Didn\'t catch that. Try again.'
};

const STARTERS = ['Set up my morning routine', 'Plan my evening', 'What\u2019s left today?', 'Switch to dark mode'];

/* The server's fallback reply lists the drafts as bullets; the cards show them. */
const tidy = (reply: string) => reply.split('\n').filter(l => !/^\s*[•\-*]\s/.test(l)).join('\n').replace(/\n{2,}/g, '\n').trim();
const planText = (d: Draft) => `${d.title}${d.time ? ` at ${d.time}` : ''}${d.minutes ? ` for ${d.minutes} min` : ''}`;

export default function AiChat() {
  const hydrated = useHydrated();
  const router = useRouter();
  const { items } = useStore();
  const addDrafts = useAddDrafts();
  const appState = useAppState();
  const act = useAct();
  const say = useSay();
  const { all: metas } = useMeta();
  const markDone = useMarkDone();
  const announce = useAnnounce();
  const [chats, setChats] = useLocal<Chat[]>(CHATS_KEY, []);
  const [currentId, setCurrentId] = useLocal<string | null>('mylo.ai.current.v1', null);
  const [usage, setUsage] = useLocal<Usage>(USAGE_KEY, { day: '', n: 0 });
  const [notes, setNotes] = useLocal<Record<string, SlipNote>>(SLIPS_KEY, {});
  const now = useNow();
  const desk = useDesk();
  const used = now ? usedToday(usage, iso(new Date(now))) : 0;
  const left = Math.max(0, DAILY - used);

  const chat = chats.find(c => c.id === currentId) ?? null;
  const msgs = useMemo(() => chat?.msgs ?? [], [chat]);
  const [pending, setPending] = useState<string | null>(null);
  // "Ask Mylo" from a chat message arrives as ?ask=…, ready to send.
  const [text, setText] = useState(() => {
    if (typeof window === 'undefined') return '';
    const q = new URLSearchParams(window.location.search).get('ask');
    return q ? `About this message: "${q.slice(0, 600)}"\n` : '';
  });
  // /ai?limit opens on AI8, for screens elsewhere that run out of messages.
  const [view, setView] = useState<View>(() => (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('limit') ? 'limit' : 'chat'));
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState<{ msg: string; draft: string } | null>(null);
  const [hint, setHint] = useState('');
  const [noticed, setNoticed] = useState<Slip | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const voiceOk = useDictationSupported();

  const week = useMemo(() => (now ? readWeek(items, new Date(now)) : null), [items, now]);
  const topSlip = week?.slips.find(s => s.missed >= 2) ?? null;

  const voice = useDictation({ text, setText, onFail: f => setHint(VOICE_HINT[f]) });
  const recording = voice.listening;

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [msgs.length, pending, voice.state, view]);

  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(''), 4000);
    return () => clearTimeout(t);
  }, [hint]);

  // The box grows with what you say or type, up to a few lines, then scrolls.
  useEffect(() => {
    const el = input.current; if (!el) return;
    el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, recording ? 164 : 132)}px`;
    if (recording) el.scrollTop = el.scrollHeight;
  }, [text, recording]);

  const patchChat = (id: string, fn: (c: Chat) => Chat) => setChats(all => all.map(c => (c.id === id ? fn(c) : c)));

  async function send(raw: string, vn?: MeMsg['voice'], retryId?: string, newId?: string) {
    const body = raw.trim();
    if (!body || pending) return;
    if (left <= 0) { setView('limit'); return; }
    const at = new Date().toISOString();
    const prev = (chat?.msgs ?? []).filter(m => m.id !== retryId);
    let cid = chat?.id ?? null;
    if (!cid) {
      cid = crypto.randomUUID();
      const fresh: Chat = { id: cid, title: body.slice(0, 60), at, msgs: [] };
      setChats(all => [fresh, ...all]);
      setCurrentId(cid);
    }
    const id = cid;
    const meId = retryId ?? newId ?? crypto.randomUUID();
    if (retryId) patchChat(id, c => ({ ...c, msgs: c.msgs.map(m => (m.id === retryId ? { ...m, status: 'sending', why: undefined } as MeMsg : m)) }));
    else patchChat(id, c => ({ ...c, at, msgs: [...c.msgs, { id: meId, role: 'me', text: body, at, voice: vn, status: 'sending' }] }));
    setPending(meId);
    if (!retryId) setText('');

    const lastPlan = [...prev].reverse().find((m): m is MyloMsg => m.role === 'mylo' && !!m.drafts?.length && !m.added && !m.replaced);
    const history = prev.filter(m => !(m.role === 'me' && m.status === 'failed')).slice(-10)
      .map(m => ({ role: m.role === 'me' ? 'user' : 'mylo', text: m.text }));
    const { ids, context } = appState();
    // The plan on the table goes with every message, so "make it 6am" or "take
    // out the stretch" changes that plan instead of starting another.
    const plan = lastPlan?.drafts?.map(d => ({ title: d.title, ...(d.repeat.length ? { repeat: d.repeat.length === 7 ? 'daily' : d.repeat } : {}), ...(d.time ? { time: d.time } : {}), ...(d.minutes ? { minutes: d.minutes } : {}), ...(d.steps ? { steps: d.steps } : {}) }));
    // Steps someone lists are kept as they said them, whatever comes back.
    const routine = readRoutine(body);
    const own = (): Draft | null => {
      if (!routine) return null;
      const steps = routine.steps.length ? routine.steps : templateSteps(routine.title);
      return steps?.length ? fromAdd({ do: 'add', kind: 'system', title: routine.title, time: routine.time, repeat: routine.repeat, days: routine.days, steps, category: 'Growth' }) : null;
    };
    const land = (text: string, drafts: Draft[], acts: Act[], chips?: MyloMsg['chips']) => {
      const reply: MyloMsg = { id: crypto.randomUUID(), role: 'mylo', at: new Date().toISOString(), text, drafts: drafts.length ? drafts : undefined, acts: acts.length ? acts : undefined, chips: chips?.length ? chips : undefined };
      patchChat(id, c => ({ ...c, at: reply.at, msgs: [...c.msgs.map(m => (m.id === meId ? { ...m, status: 'sent', why: undefined } as MeMsg : drafts.length && lastPlan && m.id === lastPlan.id ? { ...m, replaced: true } as MyloMsg : m)), reply] }));
    };
    try {
      const r = await askMylo({ text: body, history, context: { ...context, ...(plan ? { open_plan: plan } : {}) } });
      const acts = realIds(r.acts, ids);
      let drafts = [...acts.flatMap(a => (a.do === 'add' ? [fromAdd(a)] : [])), ...(acts.length ? [] : r.goals.map(fromGoal))];
      const mine = !lastPlan && !acts.some(a => a.do === 'edit') ? own() : null;
      if (mine) {
        const got = drafts.find(d => d.repeat.length && (d.steps?.length ?? 0) >= 2);
        // The model missed the steps, or dropped some: theirs win.
        if (!got) drafts = [mine];
        else if (routine!.steps.length > got.steps!.length) got.steps = routine!.steps;
      }
      const changes = acts.filter(a => a.do !== 'add');
      land(drafts.length ? tidy(r.reply) || 'Here it is. Change anything, then add it.' : r.reply, drafts, changes, r.chips);
      setUsage(u => { const d = todayIso(); return { day: d, n: (u.day === d ? u.n : 0) + 1 }; });
    } catch (e) {
      const mine = own();
      if (mine) land(`Here\u2019s your ${mine.title.toLowerCase()}. Change anything, then add it.`, [mine], []);
      else {
        const why = e instanceof AiError ? e.why : 'failed';
        patchChat(id, c => ({ ...c, msgs: c.msgs.map(m => (m.id === meId ? { ...m, status: 'failed', why } as MeMsg : m)) }));
      }
    } finally {
      setPending(null);
    }
  }

  function typeInstead(m: MeMsg) {
    if (chat) patchChat(chat.id, c => ({ ...c, msgs: c.msgs.filter(x => x.id !== m.id) }));
    setText(m.text);
    setTimeout(() => input.current?.focus(), 50);
  }
  function setDrafts(msgId: string, drafts: Draft[]) {
    if (chat) patchChat(chat.id, c => ({ ...c, msgs: c.msgs.map(m => (m.id === msgId && m.role === 'mylo' ? { ...m, drafts } : m)) }));
  }
  function addPlan(msgId: string) {
    const m = msgs.find((x): x is MyloMsg => x.id === msgId && x.role === 'mylo');
    if (!m?.drafts || m.added || !chat) return;
    const kept = m.drafts.filter(d => d.on);
    const { today, later } = addDrafts(kept);
    // Say where they went: Today when something is for today, Goals otherwise.
    announce(today
      ? { line: `Added ${kept.length} to ${later ? 'your plan' : 'Today'}`, sub: later ? `${today} today, ${later} in Goals` : undefined, href: '/today' }
      : { line: `Added ${kept.length} to Goals`, href: '/goals' });
    patchChat(chat.id, c => ({ ...c, msgs: c.msgs.map(x => (x.id === msgId && x.role === 'mylo' ? { ...x, added: true } : x)) }));
  }
  /* Tapped "Do it" on what Mylo offered to change. */
  async function doActs(m: MyloMsg, acts: Act[]) {
    if (!chat) return;
    const lines = acts.map(a => say(a)?.past).filter((t): t is string => !!t);
    act(acts);
    for (const a of acts) if (a.do === 'done') { const it = items.find(i => i.id === a.id); if (it) await markDone(merge(it, metas[it.id])); }
    patchChat(chat.id, c => ({ ...c, msgs: c.msgs.map(x => (x.id === m.id && x.role === 'mylo' ? { ...x, did: lines } : x)) }));
    const open = acts.find(a => a.do === 'open');
    if (open?.do === 'open') go(router, open.to);
  }
  const keep = (m: MyloMsg) => { if (chat) patchChat(chat.id, c => ({ ...c, msgs: c.msgs.map(x => (x.id === m.id && x.role === 'mylo' ? { ...x, did: [] } : x)) })); };
  function newChat() { setCurrentId(null); setView('chat'); setMenu(false); setText(''); }
  function openChat(id: string) { setCurrentId(id); setView('chat'); setMenu(false); }
  function back() { if (canGoBack()) goBack(router); else router.replace('/today'); }
  function spend() { setUsage(u => { const d = todayIso(); return { day: d, n: (u.day === d ? u.n : 0) + 1 }; }); }

  /* Tap the mic and talk: the words appear in the box; tap again to stop,
     then send when it reads right. */
  function mic() {
    if (pending) return;
    if (voice.state === 'idle') { if (left <= 0) { setView('limit'); return; } setHint(''); voice.start(); }
    else void voice.stop();
  }
  async function submit() {
    if (voice.state !== 'idle') await voice.stop();
    void send(input.current?.value ?? text);
  }

  if (!hydrated) return <div className="ai-page" aria-busy="true" />;

  const last = msgs[msgs.length - 1];
  const status = recording ? 'Listening' : pending ? 'Thinking'
    : last?.role === 'me' && last.status === 'failed' && last.why === 'offline' ? 'Offline' : 'Plans your day';
  const lastMylo = [...msgs].reverse().find((m): m is MyloMsg => m.role === 'mylo');
  const chips = !pending && last?.role === 'mylo' ? last.chips ?? [] : [];
  const sorted = [...chats].filter(c => c.msgs.length).sort((a, b) => b.at.localeCompare(a.at));
  const reviewing = typeof view === 'object' ? msgs.find((m): m is MyloMsg => m.id === view.review && m.role === 'mylo') : undefined;

  const rail = (
    <aside className="ai-rail" aria-label="Recent">
      <h2 className="ai-rail-title">Recent</h2>
      <div className="ai-rail-list">
        {sorted.map(c => (
          <button key={c.id} type="button" className={`ai-rail-item${c.id === currentId ? ' is-on' : ''}`} aria-current={c.id === currentId ? 'true' : undefined} onClick={() => openChat(c.id)}>
            <span className="ai-rail-name">{c.title}</span>
            <span className="ai-rail-when">{now ? ago(c.at, now) : ''}</span>
          </button>
        ))}
      </div>
      <span className="spacer" />
      <Link href="/ai/week" className="ai-rail-item ai-rail-week"><span className="ai-rail-name">Your week</span><span className="ai-rail-when">Read by Mylo</span></Link>
    </aside>
  );

  if (view === 'limit') {
    return <div className="ai-page"><section className="ai-col is-plain"><Limit used={used} onBack={() => setView('chat')} /></section>{rail}</div>;
  }
  if (reviewing?.drafts) {
    return (
      <div className="ai-page">
        <section className="ai-col is-plain">
          <DraftReview drafts={reviewing.drafts} onBack={() => setView('chat')} onChange={d => setDrafts(reviewing.id, d)}
                       onAdd={() => { addPlan(reviewing.id); setView('chat'); }} />
        </section>
        {rail}
      </div>
    );
  }

  const editingMsg = editing ? msgs.find((m): m is MyloMsg => m.id === editing.msg && m.role === 'mylo') : undefined;
  const lastFailed = last?.role === 'me' && last.status === 'failed' && !pending ? last : null;

  return (
    <div className="ai-page">
      <section className="ai-col">
        {/* Phone header, AI2 to AI6 */}
        <header className="ai-head">
          <button type="button" className="back-btn" aria-label="Back" onClick={back}><Icon name="chevron-right" size={20} className="flip" /></button>
          <span className="ai-avatar"><img src="/figma/ai/mylo-plain.svg" alt="" width={27} height={32} /></span>
          <span className="ai-head-text">
            <span className="ai-head-name">Mylo</span>
            <span className={`ai-head-status${status === 'Offline' ? ' is-off' : ''}`} aria-live="polite">{status}</span>
          </span>
          <button type="button" className="ai-more" aria-label="More" aria-expanded={menu} onClick={() => setMenu(m => !m)}><Icon name="ai/more" size={24} /></button>
          {menu && <>
            <button type="button" className="ai-menu-scrim" aria-label="Close menu" tabIndex={-1} onClick={() => setMenu(false)} />
            <div className="ai-menu" role="menu">
              <button type="button" role="menuitem" className="ai-menu-item" onClick={newChat}><Icon name="ai/new-chat" size={18} />New chat</button>
              <Link href="/ai/week" role="menuitem" className="ai-menu-item" onClick={() => setMenu(false)}><Icon name="ai/sparkle" size={18} />Your week</Link>
              {sorted.length > 0 && <p className="t-label c-3 ai-menu-label">Recent</p>}
              {sorted.slice(0, 6).map(c => (
                <button key={c.id} type="button" role="menuitem" className={`ai-menu-item ai-menu-chat${c.id === currentId ? ' is-on' : ''}`} onClick={() => openChat(c.id)}>
                  <span className="ai-rail-name">{c.title}</span><span className="ai-rail-when">{now ? ago(c.at, now) : ''}</span>
                </button>
              ))}
            </div>
          </>}
        </header>

        {/* Desktop header, DT6 */}
        <header className="ai-desk-head">
          <div>
            <p className="t-body-s c-2">{left} of {DAILY} messages left today</p>
            <h1 className="ai-desk-title">Mylo AI</h1>
          </div>
          <button type="button" className="ai-new" onClick={newChat}><Icon name="ai/new-chat" size={18} />New chat</button>
        </header>

        <div className="ai-scroll" ref={scroller}>
          <div className="ai-msgs" aria-live="polite">
            {!msgs.length && !recording && voice.state === 'idle' && topSlip && (
              <NoticedCard slip={topSlip} onOpen={() => setNoticed(topSlip)} />
            )}
            {/* A new chat opens with Mylo's own first line, as AI4 draws the
                exchange, and three ways in; nothing is sent until you pick. */}
            {!msgs.length && !recording && voice.state === 'idle' && !pending && (
              <div className="ai-mylo ai-intro">
                <div className="ai-say">
                  <span className="ai-mini"><img src="/figma/ai/mylo-plain.svg" alt="" width={20} height={24} /></span>
                  <img className="ai-mylo-desk" src="/figma/ai/mylo-desk.svg" alt="" width={33} height={40} />
                  <p className="ai-bubble">Hi. Tell me what you want, by voice or typing. I can set up routines with their steps, change anything on your list, and take you anywhere in Mylo.</p>
                </div>
                <div className="ai-chips ai-chips-inline">
                  {STARTERS.map(c => <button key={c} type="button" className="ai-chip" onClick={() => void send(c)}>{c}</button>)}
                </div>
              </div>
            )}
            {msgs.map(m => m.role === 'me' ? (
              <div key={m.id} className="ai-me">
                {m.voice
                  ? <>
                      <VoiceNote id={m.id} secs={m.voice.secs} bars={m.voice.bars} dim={m.status === 'failed'} />
                      {m.status === 'sending' && <p className="ai-heard-line">&ldquo;{m.text}&rdquo;</p>}
                    </>
                  : <p className={`ai-bubble-me${m.status === 'failed' ? ' is-dim' : ''}`}>{m.text}</p>}
                {m.status === 'failed' && (
                  <button type="button" className="ai-not-sent" onClick={() => void send(m.text, m.voice, m.id)} disabled={!!pending}>
                    <Icon name="ai/alert" size={18} />Not sent. Tap to retry
                  </button>
                )}
                {m.status === 'sending' && pending !== m.id && !pending && (
                  <button type="button" className="ai-not-sent" onClick={() => void send(m.text, m.voice, m.id)}>
                    <Icon name="ai/alert" size={18} />Not sent. Tap to retry
                  </button>
                )}
              </div>
            ) : (
              <div key={m.id} className="ai-mylo">
                <div className="ai-say">
                  <span className="ai-mini"><img src="/figma/ai/mylo-plain.svg" alt="" width={20} height={24} /></span>
                  <img className="ai-mylo-desk" src="/figma/ai/mylo-desk.svg" alt="" width={33} height={40} />
                  <p className="ai-bubble">{m.text || '\u2026'}</p>
                </div>
                {m.drafts && (
                  <div className="ai-indent">
                    <PlanCards drafts={m.drafts} added={m.added} replaced={m.replaced} onAdd={() => addPlan(m.id)} onEdit={d => d ? setEditing({ msg: m.id, draft: d }) : setView({ review: m.id })} />
                  </div>
                )}
                {m.acts && <div className="ai-indent"><ActCard acts={m.acts} say={say} did={m.did} onDo={a => void doActs(m, a)} onKeep={() => keep(m)} /></div>}
                {m.id === lastMylo?.id && chips.length > 0 && (
                  <div className="ai-chips ai-chips-inline">
                    {chips.map(c => <button key={c.label} type="button" className="ai-chip" onClick={() => void send(c.send)}>{c.label}</button>)}
                  </div>
                )}
              </div>
            ))}

            {lastFailed && (lastFailed.why === 'signin'
              ? (
                <div className="ai-error-card">
                  <span className="ai-error-mylo"><img src="/figma/ai/mylo-error.svg" alt="" width={30} height={36} /></span>
                  <div className="ai-error-text">
                    <p className="ai-error-title">Sign in to talk to Mylo</p>
                    <div className="ai-error-actions"><Link href="/signin" className="ai-btn-s is-dark">Sign in</Link></div>
                  </div>
                </div>
              ) : (
                <div className="ai-error-card" role="alert">
                  <span className="ai-error-mylo"><img src="/figma/ai/mylo-error.svg" alt="" width={30} height={36} /></span>
                  <div className="ai-error-text">
                    <p className="ai-error-title">Mylo lost the connection</p>
                    <p className="ai-error-body">
                      Your {lastFailed.voice ? 'voice note' : 'message'} is saved. {lastFailed.why === 'offline' ? 'Try again when you are back online.' : 'Try again in a moment.'}
                    </p>
                    <div className="ai-error-actions">
                      <button type="button" className="ai-btn-s is-dark" onClick={() => void send(lastFailed.text, lastFailed.voice, lastFailed.id)}>Try again</button>
                      <button type="button" className="ai-btn-s is-light" onClick={() => typeInstead(lastFailed)}>Type instead</button>
                    </div>
                  </div>
                </div>
              ))}

            {pending && (
              <div className="ai-thinking">
                <div className="ai-say">
                  <span className="ai-mini"><img src="/figma/ai/mylo-plain.svg" alt="" width={20} height={24} /></span>
                  <img className="ai-mylo-desk" src="/figma/ai/mylo-desk.svg" alt="" width={33} height={40} />
                  <span className="ai-dots-bubble" aria-label="Mylo is thinking"><span className="ai-dots"><i /><i /><i /></span></span>
                </div>
                <p className="ai-thinking-note">Mylo is on it</p>
              </div>
            )}

          </div>
        </div>

        {chips.length > 0 && (
          <div className="ai-chips ai-chips-desk">
            {chips.map(c => <button key={c.label} type="button" className="ai-chip" onClick={() => void send(c.send)}>{c.label}</button>)}
          </div>
        )}

        {hint && <p className="ai-hint" role="status">{hint}</p>}

        <form className={`ai-composer${recording ? ' is-dictating' : ''}`} onSubmit={e => { e.preventDefault(); void submit(); }}>
          <div className="ai-field-pill" data-mic="off">
            <Icon name="ai/sparkle" size={22} className="c-3" />
            <textarea ref={input} rows={1} className="ai-text" aria-label="Message Mylo" value={text} onChange={e => setText(e.target.value)} enterKeyHint="send" autoComplete="off"
                      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && desk) { e.preventDefault(); void submit(); } }}
                      placeholder={recording ? 'Listening. Say it your way' : desk ? 'Ask Mylo to plan, draft a goal or talk it through' : 'Ask Mylo to plan something'} />
            {voiceOk && (
              <span className="ai-dict-row">
                {(recording || voice.state === 'writing') && <Wave level={voice.level} on={recording} />}
                <button type="button" className={`ai-dict${recording ? ' is-on' : ''}`} aria-pressed={recording} aria-label={recording ? 'Stop listening' : 'Talk, and Mylo types it'}
                        disabled={!!pending || voice.state === 'writing'} onClick={mic}>
                  {recording ? <span className="ai-dict-stop" /> : voice.state === 'writing' ? <span className="ai-dict-spin" /> : <Icon name="ai/mic-s" size={20} />}
                </button>
              </span>
            )}
          </div>
          <button type="submit" className="ai-mic" aria-label="Send" disabled={!!pending || !text.trim()} aria-busy={!!pending}>
            <Icon name="ai/send" size={22} />
          </button>
        </form>
      </section>
      {rail}

      <EditDraft draft={editingMsg?.drafts?.find(d => d.id === editing?.draft) ?? null} onClose={() => setEditing(null)}
                 onSave={p => { if (editingMsg?.drafts && editing) setDrafts(editingMsg.id, editingMsg.drafts.map(d => d.id === editing.draft ? { ...d, ...p } : d)); setEditing(null); }} />
      <NoticedSheet slip={noticed} note={noticed && week ? notes[slipId(week.start, noticed.key)] : undefined}
                    onNote={n => { if (noticed && week) { const k = slipId(week.start, noticed.key); setNotes(all => ({ ...all, [k]: n })); } }}
                    left={left} onSpend={spend} onLimit={() => { setNoticed(null); setView('limit'); }} onClose={() => setNoticed(null)} />
    </div>
  );
}
