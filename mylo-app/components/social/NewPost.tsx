'use client';

import { VIBE_STYLES } from '@/lib/apps';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { Avatar, SIcon } from './ui';
import { Photos } from './PostCard';
import {
  CROPS, FILTERS, fileToDataUrl, QUOTE_TONES, REACTIONS, reactionArt, uid, useMe, usePosts,
  type Crop, type PhotoFilter, type Post, type QuoteSize, type QuoteTone, type ReactionKey
} from '@/lib/social';
import { useHydrated } from '@/lib/core/local';
import { canGoBack, goBack } from '@/components/shell/NavMotion';

/* New posts: a thought (VF6), a quote (VF7), or photos picked (VF8) and
   edited (VF9). Post hands over to the feed, which shows it going up (VF10a). */
type Kind = 'thought' | 'quote' | 'photo';
const MAX = 280;
const MOST = 10;

function Head({ title, onClose, action, disabled, onAction, dark = false }: {
  title: string; onClose: () => void; action: string; disabled: boolean; onAction: () => void; dark?: boolean;
}) {
  return (
    <header className={`sx-new-head${dark ? ' is-dark' : ''}`}>
      <button type="button" className="sx-nav" aria-label={dark ? 'Back' : 'Close'} onClick={onClose}>
        {dark ? <SIcon name="back" size={20} /> : <SIcon name="close" size={20} />}
      </button>
      {title && <h1 className="sx-new-title">{title}</h1>}
      <button type="button" className="sx-post-btn" disabled={disabled} onClick={onAction}>{action}</button>
    </header>
  );
}

export default function NewPost() {
  const router = useRouter();
  const params = useSearchParams();
  const hydrated = useHydrated();
  const me = useMe();
  const [, setPosts] = usePosts();
  const [kind, setKind] = useState<Kind>((['thought', 'quote', 'photo'] as const).find(k => k === params.get('kind')) ?? 'thought');
  const [text, setText] = useState('');
  const [sticker, setSticker] = useState<ReactionKey | undefined>();
  const [pattern, setPattern] = useState<string | undefined>(undefined);
  const [stickers, setStickers] = useState(false);
  const [error, setError] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);

  // Quote
  const [saidBy, setSaidBy] = useState('');
  const [tone, setTone] = useState<QuoteTone>('green');
  const [size, setSize] = useState<QuoteSize>('Large');

  // Photo
  const [library, setLibrary] = useState<string[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [focus, setFocus] = useState(0);
  const [step, setStep] = useState<'pick' | 'edit'>('pick');
  const [tool, setTool] = useState<'Crop' | 'Filter' | 'Text' | 'Sticker'>('Filter');
  const [filter, setFilter] = useState<PhotoFilter>('Normal');
  const [crop, setCrop] = useState<Crop>('Original');
  const [busy, setBusy] = useState(false);
  const pickInput = useRef<HTMLInputElement>(null);
  const camInput = useRef<HTMLInputElement>(null);

  const close = () => (canGoBack() ? goBack(router) : router.replace('/feed'));
  const publish = (p: Omit<Post, 'id' | 'by' | 'at' | 'audience' | 'reactions' | 'comments' | 'reposts'>) => {
    const id = uid();
    const ok = setPosts(all => [{ id, by: me, at: Date.now(), audience: 'Friends', reactions: {}, comments: [], reposts: [], ...p }, ...all]);
    if (!ok) { setError('There is no room left on this device for this post. Try fewer or smaller photos.'); return; }
    router.replace(`/feed?posting=${id}`);
  };

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const some = [...files].filter(f => f.type.startsWith('image/')).slice(0, MOST);
      // Many photos at once are kept a little smaller, so they all fit on the device until they are sent.
      const urls = await Promise.all(some.map(f => fileToDataUrl(f, some.length > 5 ? 1080 : some.length > 2 ? 1280 : 1600)));
      if (!urls.length) return;
      const n = urls.length;
      setLibrary(lib => [...urls, ...lib]);
      // In the order they were picked, after the ones already in.
      setPicked(p => [...p.map(i => i + n), ...urls.map((_, i) => i)].slice(0, MOST));
      setFocus(0);
    } catch { setError('That photo could not be opened.'); } finally { setBusy(false); }
  };
  const tapTile = (i: number) => {
    setFocus(i);
    setPicked(p => p.includes(i) ? p.filter(x => x !== i) : p.length >= MOST ? p : [...p, i]);
  };

  if (!hydrated) return <main className="screen on-desk sx-full" aria-busy="true" />;

  /* ── VF9 · Photo edit ─────────────────────────────────────────────────── */
  if (kind === 'photo' && step === 'edit') {
    const src = library[picked[0] ?? focus];
    const shots = picked.map(i => library[i]);
    return (
      <main className="screen on-desk sx-full sx-editor">
        <Head title="" dark onClose={() => setStep('pick')} action="Share" disabled={!shots.length}
              onAction={() => publish({ kind: 'photo', text: text.trim(), photos: shots, filter, crop, sticker })} />
        <div className="sx-edit-frame">
          <Photos key={picked.join()} post={{ photos: shots, filter, crop, sticker, text: '' }} />
          {text && <p className="sx-edit-text">{text}</p>}
        </div>
        <input ref={pickInput} type="file" accept="image/*" multiple hidden onChange={e => { void addFiles(e.target.files); e.target.value = ''; }} />
        {/* The order they go up in. Tap one to bring it to the front. */}
        <div className="sx-strip">
          {picked.map((i, k) => (
            <span key={i} className="sx-strip-t">
              <img src={library[i]} alt="" />
              <button type="button" className="sx-strip-move" aria-label={k ? `Move photo ${k + 1} to the front` : 'First photo'} onClick={() => setPicked(p => [i, ...p.filter(x => x !== i)])} />
              {picked.length > 1 && <button type="button" aria-label={`Remove photo ${k + 1}`} onClick={() => setPicked(p => p.filter(x => x !== i))}><SIcon name="close" size={12} /></button>}
            </span>
          ))}
          {picked.length < MOST && <button type="button" className="sx-strip-add" aria-label="Add more photos" onClick={() => pickInput.current?.click()}>+</button>}
        </div>
        <div className="sx-tools" role="tablist" aria-label="Edit">
          {([['Crop', 'scissors'], ['Filter', 'palette'], ['Text', 'pencil'], ['Sticker', 'sticker']] as const).map(([t, ic]) => (
            <button key={t} type="button" role="tab" aria-selected={tool === t} className="sx-tool" onClick={() => setTool(t)}>
              <SIcon name={ic} size={24} /><span>{t}</span>
            </button>
          ))}
        </div>
        <div className="sx-tool-panel">
          {tool === 'Filter' && (
            <div className="sx-filters">
              {(Object.keys(FILTERS) as PhotoFilter[]).map(f => (
                <button key={f} type="button" className="sx-filter" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  <span className="sx-filter-img">{src && <img src={src} alt="" style={{ filter: FILTERS[f] }} />}</span>
                  <span>{f}</span>
                </button>
              ))}
            </div>
          )}
          {tool === 'Crop' && (
            <div className="sx-crop">
              {(Object.keys(CROPS) as Crop[]).map(c => (
                <button key={c} type="button" className="sx-dark-chip" aria-pressed={crop === c} onClick={() => setCrop(c)}>{c === 'Portrait' ? '4:5' : c}</button>
              ))}
            </div>
          )}
          {tool === 'Text' && (
            <label className="sx-dark-field">
              <span className="sr-only">Caption</span>
              <input autoFocus value={text} maxLength={MAX} onChange={e => setText(e.target.value)} placeholder="Add a caption" />
            </label>
          )}
          {tool === 'Sticker' && (
            <div className="sx-stickers is-dark">
              <button type="button" className="sx-sticker-none" aria-pressed={!sticker} onClick={() => setSticker(undefined)} aria-label="No sticker"><SIcon name="ban" size={22} /></button>
              {REACTIONS.map(r => (
                <button key={r.key} type="button" className="sx-sticker" aria-pressed={sticker === r.key} aria-label={r.label} onClick={() => setSticker(r.key)}><img src={r.art} alt="" /></button>
              ))}
            </div>
          )}
          {error && <p className="sx-error" role="alert">{error}</p>}
        </div>
      </main>
    );
  }

  /* ── VF8 · New photo post ─────────────────────────────────────────────── */
  if (kind === 'photo') {
    const preview = library[focus];
    return (
      <main className="screen on-desk sx-full sx-pick">
        <Head title="Recents" onClose={close} action="Next" disabled={!picked.length} onAction={() => setStep('edit')} />
        <input ref={pickInput} type="file" accept="image/*" multiple hidden onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
        <input ref={camInput} type="file" accept="image/*" capture="environment" hidden onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
        <button type="button" className="sx-pick-preview" onClick={() => !preview && pickInput.current?.click()} aria-label={preview ? 'Selected photo' : 'Pick photos'}>
          {preview ? <img src={preview} alt="" /> : <span className="sx-pick-empty"><SIcon name="photo" size={40} />{busy && <span className="t-body-s">…</span>}</span>}
        </button>
        {library.length > 0 && <p className="sx-pick-tip">{picked.length > 1 ? `${picked.length} photos. People swipe through them in this order.` : 'Pick up to 10. People swipe through them.'}</p>}
        <div className="sx-pick-bar">
          <button type="button" className="sx-chip-plain" onClick={() => pickInput.current?.click()}>Recents</button>
          <span className="spacer" />
          <button type="button" className="sx-round" aria-label="Take a photo" onClick={() => camInput.current?.click()}><SIcon name="camera" /></button>
        </div>
        {library.length > 0 && (
          <div className="sx-pick-grid">
            {library.map((src, i) => {
              const n = picked.indexOf(i);
              return (
                <button key={i} type="button" className={`sx-pick-tile${focus === i ? ' is-focus' : ''}`} aria-pressed={n >= 0} aria-label={`Photo ${i + 1}`} onClick={() => tapTile(i)}>
                  <img src={src} alt="" />
                  <span className={`sx-pick-mark${n >= 0 ? ' is-on' : ''}`}>{n >= 0 ? n + 1 : null}</span>
                </button>
              );
            })}
          </div>
        )}
        {error && <p className="sx-error" role="alert">{error}</p>}
      </main>
    );
  }

  /* ── VF7 · New quote ──────────────────────────────────────────────────── */
  if (kind === 'quote') {
    const toneNow = QUOTE_TONES.find(t => t.key === tone)!;
    return (
      <main className="screen on-desk sx-full sx-newquote">
        <Head title="New quote" onClose={close} action="Post" disabled={!text.trim()}
              onAction={() => publish({ kind: 'quote', text: text.trim(), saidBy: saidBy.trim() || me.name, tone, size })} />
        <div className="sx-quote is-big" style={{ background: toneNow.bg, color: toneNow.ink }}>
          <SIcon name="quote" size={36} className="sx-quote-mark" />
          <label className="sx-quote-input">
            <span className="sr-only">Quote</span>
            <textarea autoFocus value={text} maxLength={140} onChange={e => setText(e.target.value)} rows={2}
                      style={{ fontSize: { Small: 20, Medium: 24, Large: 28 }[size] }} />
          </label>
          <p className="sx-quote-by" style={{ color: toneNow.sub }}>{saidBy || me.name}</p>
        </div>
        <label className="sx-field">
          <span className="t-body-s c-2">Who said it</span>
          <input value={saidBy} maxLength={40} onChange={e => setSaidBy(e.target.value)} />
        </label>
        <div className="sx-field">
          <span className="t-body-s c-2" id="sx-colour">Card colour</span>
          <div className="sx-swatches" role="radiogroup" aria-labelledby="sx-colour">
            {QUOTE_TONES.map(t => (
              <button key={t.key} type="button" role="radio" aria-checked={tone === t.key} aria-label={t.key} className="sx-swatch"
                      style={{ background: t.bg }} onClick={() => setTone(t.key)} />
            ))}
          </div>
        </div>
        <div className="sx-field">
          <span className="t-body-s c-2">Text size</span>
          <div className="sx-tabs is-slide" role="tablist" aria-label="Text size" style={{ '--i': ['Small', 'Medium', 'Large'].indexOf(size), '--n': 3 } as React.CSSProperties}>
            {(['Small', 'Medium', 'Large'] as const).map(s => <button key={s} type="button" role="tab" aria-selected={size === s} className="sx-tab" onClick={() => setSize(s)}>{s}</button>)}
          </div>
        </div>
        <p className="t-body-s c-3">Quotes are short. Keep it to what you would say out loud.</p>
        {error && <p className="sx-error" role="alert">{error}</p>}
      </main>
    );
  }

  /* ── VF6 · New thought ────────────────────────────────────────────────── */
  const insert = (s: string) => {
    const el = area.current; if (!el) { setText(t => (t + s).slice(0, MAX)); return; }
    const a = el.selectionStart, b = el.selectionEnd;
    const next = (text.slice(0, a) + s + text.slice(b)).slice(0, MAX);
    setText(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + s.length, a + s.length); });
  };
  return (
    <main className="screen on-desk sx-full sx-newthought">
      <Head title="New thought" onClose={close} action="Post" disabled={!text.trim()}
            onAction={() => publish({ kind: 'thought', text: text.trim(), sticker, pattern })} />
      <div className="sx-me">
        <Avatar name={me.name} size={40} me />
        <div className="sx-me-text">
          <span className="t-body sx-name">{me.name}</span>
          <span className="sx-audience">Friends</span>
        </div>
      </div>
      <label className={`sx-thought-field${pattern ? ` sx-pattern is-${pattern}` : ''}`}>
        {pattern && <img className="sx-pattern-art" src={`/figma/apps/vibe-${pattern}.svg`} alt="" />}
        <span className="sr-only">What is on your mind?</span>
        <textarea ref={area} autoFocus value={text} maxLength={MAX} onChange={e => setText(e.target.value)} placeholder="What is on your mind?" rows={5} />
      </label>
      {/* A patterned card behind the words, or none. */}
      <div className="sx-patterns" role="radiogroup" aria-label="Background">
        <button type="button" role="radio" aria-checked={!pattern} className={`sx-pattern-chip is-none${!pattern ? ' is-on' : ''}`} onClick={() => setPattern(undefined)} aria-label="No background" />
        {VIBE_STYLES.map(v => (
          <button key={v} type="button" role="radio" aria-checked={pattern === v} aria-label={`${v} background`}
                  className={`sx-pattern-chip sx-pattern is-${v}${pattern === v ? ' is-on' : ''}`} onClick={() => setPattern(v)}>
            <img className="sx-pattern-art" src={`/figma/apps/vibe-${v}.svg`} alt="" />
          </button>
        ))}
      </div>
      {sticker && (
        <button type="button" className="sx-thought-sticker is-edit" onClick={() => setSticker(undefined)} aria-label="Remove sticker">
          <img src={reactionArt(sticker)} alt="" />
        </button>
      )}
      {error && <p className="sx-error" role="alert">{error}</p>}
      <div className="sx-thought-tools">
        {stickers && (
          <div className="sx-stickers">
            {REACTIONS.map(r => (
              <button key={r.key} type="button" className="sx-sticker" aria-pressed={sticker === r.key} aria-label={r.label}
                      onClick={() => { setSticker(r.key); setStickers(false); }}><img src={r.art} alt="" /></button>
            ))}
          </div>
        )}
        <div className="sx-toolrow">
          <button type="button" className="sx-tool-btn" aria-label="Photo" onClick={() => setKind('photo')}><SIcon name="photo" /></button>
          <button type="button" className="sx-tool-btn" aria-label="Quote" onClick={() => setKind('quote')}><SIcon name="quote" /></button>
          <button type="button" className="sx-tool-btn" aria-label="Mylo sticker" aria-expanded={stickers} onClick={() => setStickers(s => !s)}><SIcon name="mylo-tool" /></button>
          <button type="button" className="sx-tool-btn" aria-label="Hashtag" onClick={() => insert('#')}><SIcon name="hash" /></button>
          <span className="spacer" />
          <span className="t-body-s c-3">{text.length} / {MAX}</span>
        </div>
      </div>
    </main>
  );
}
