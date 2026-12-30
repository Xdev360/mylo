'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { SIcon } from './ui';
import { fileToDataUrl, QUOTE_TONES, type QuoteTone } from '@/lib/social';
import { addStory } from '@/lib/social/stories';
import { canGoBack, goBack } from '@/components/shell/NavMotion';

/* Add to your story: a line on a colour, or a photo with a caption. It stays
   up for a day, for your friends and the people in your rooms. */
export default function NewStory() {
  const router = useRouter();
  const [mode, setMode] = useState<'text' | 'photo'>('text');
  const [text, setText] = useState('');
  const [tone, setTone] = useState<QuoteTone>('amber');
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = useRef<HTMLInputElement>(null);
  const toneNow = QUOTE_TONES.find(t => t.key === tone)!;
  const close = () => (canGoBack() ? goBack(router) : router.replace('/feed'));
  const ready = mode === 'text' ? !!text.trim() : !!photo;

  const share = async () => {
    if (!ready || busy) return;
    setBusy(true); setError('');
    const ok = mode === 'text'
      ? await addStory('text', { text: text.trim(), tone })
      : await addStory('photo', { photo: photo!, text: text.trim() || undefined });
    setBusy(false);
    if (!ok) { setError('Your story did not go up. Check you are signed in and online, then try again.'); return; }
    close();
  };

  return (
    <main className="screen on-desk sx-full st-new">
      <header className="sx-new-head">
        <button type="button" className="sx-nav" aria-label="Close" onClick={close}><SIcon name="close" size={20} /></button>
        <h1 className="sx-new-title">Your story</h1>
        <button type="button" className="sx-post-btn" disabled={!ready || busy} onClick={share}>{busy ? 'Sharing' : 'Share'}</button>
      </header>

      <div className="sx-tabs is-slide" role="tablist" aria-label="Story type" style={{ '--i': mode === 'text' ? 0 : 1, '--n': 2 } as React.CSSProperties}>
        <button type="button" role="tab" aria-selected={mode === 'text'} className="sx-tab" onClick={() => setMode('text')}>Text</button>
        <button type="button" role="tab" aria-selected={mode === 'photo'} className="sx-tab" onClick={() => setMode('photo')}>Photo</button>
      </div>

      {mode === 'text' ? (
        <>
          <div className="st-new-card" style={{ background: toneNow.bg, color: toneNow.ink }}>
            <label className="st-new-input">
              <span className="sr-only">What is on your mind</span>
              <textarea autoFocus value={text} maxLength={160} rows={4} placeholder="Say something" onChange={e => setText(e.target.value)} />
            </label>
          </div>
          <div className="sx-swatches" role="radiogroup" aria-label="Colour">
            {QUOTE_TONES.map(t => (
              <button key={t.key} type="button" role="radio" aria-checked={tone === t.key} aria-label={t.key} className="sx-swatch"
                      style={{ background: t.bg }} onClick={() => setTone(t.key)} />
            ))}
          </div>
        </>
      ) : (
        <>
          <button type="button" className="st-new-card is-photo" onClick={() => pick.current?.click()} aria-label={photo ? 'Change photo' : 'Pick a photo'}>
            {photo ? <img src={photo} alt="" /> : <span className="st-new-empty"><SIcon name="photo" size={32} /><span>Pick a photo</span></span>}
          </button>
          <input ref={pick} type="file" accept="image/*" hidden onChange={async e => {
            const f = e.target.files?.[0]; if (!f) return;
            setPhoto(await fileToDataUrl(f, 1920, .9));
          }} />
          <label className="sx-field">
            <span className="t-body-s c-2">Caption</span>
            <input value={text} maxLength={120} onChange={e => setText(e.target.value)} />
          </label>
        </>
      )}
      <p className="t-body-s c-3">Stays up for 24 hours. Your friends and the people in your rooms can see it.</p>
      {error && <p className="sx-error" role="alert">{error}</p>}
    </main>
  );
}
