'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/ui/Icon';
import Mylo from '@/components/mylo/Mylo';
import { bodyMarkup, lookPicture, shareOrSave } from './compose';
import { BITS, EYES, MOUTHS, READY, SKINS, skinOf } from '@/lib/mylo/parts';
import { useTester } from '@/lib/apps';
import { bump } from '@/components/apps/motion';
import { useSlideDir } from '@/components/apps/ui';
import { Switch, Toast, WorldHeader, WorldPage, useBack, wi } from './ui';
import { EGGS, LEVELS, eggArt, petArt, petName, useRewards } from '@/lib/rewards';
import {
  BACKDROPS, COLOURS, EXTRAS, FACES, OUTFITS, RARITY, SCENES, STYLES, shuffleLook, useLook, type Look, type Rarity
} from '@/lib/mylo';

type SetDraft = (f: (l: Look) => Look) => void;

/* ── The panels both customisers share ─────────────────────────────────── */

function ColourPanel({ look, set }: { look: Look; set: SetDraft }) {
  const [tester] = useTester();
  const cur = COLOURS.find(c => c.id === look.colour) ?? COLOURS[0];
  return (
    <div className="w-panel">
      <div className="w-panel-head"><h2 className="t-title-s">Body colour</h2><span className="t-body-s c-2">{look.skin ? `${skinOf(look.skin)?.label} skin on` : cur.label}</span></div>
      <div className="w-swatches" role="radiogroup" aria-label="Body colour">
        {COLOURS.map(c => (
          <button key={c.id} type="button" role="radio" aria-checked={look.colour === c.id} aria-disabled={(!tester && c.locked) || undefined}
                  className={`w-swatch${look.colour === c.id ? ' is-on' : ''}${(!tester && c.locked) ? ' is-locked' : ''}`}
                  onClick={() => !(!tester && c.locked) && set(l => ({ ...l, colour: c.id, skin: null, style: null }))}>
            <span className="w-swatch-ring"><span className="w-swatch-dot" style={{ background: `linear-gradient(180deg, ${c.body}, ${c.shade})` }} />
              {(!tester && c.locked) && <span className="w-lock-badge"><Icon name={wi('lock')} size={12} /></span>}</span>
            <span className="t-caption">{c.label}</span>
          </button>
        ))}
      </div>
      <div className="w-shine">
        <Icon name={wi('sparkle')} size={22} className="w-amber" />
        <span className="t-caption c-2 w-grow">Soft shine around Mylo</span>
        <Switch on={look.shine} onChange={v => set(l => ({ ...l, shine: v }))} label="Soft shine around Mylo" />
      </div>
    </div>
  );
}

/* Who can use a skin or a face part: anyone once their level reaches it,
   and the founder's and testers' accounts always. */
function useOpen() {
  const r = useRewards();
  const [tester] = useTester();
  const at = r.ready ? r.level.index : 0;
  return (level: number) => tester || level <= at;
}
const levelName = (i: number) => LEVELS[i]?.name ?? 'a later level';

/* A small picture of Mylo for a tile: same parts, lighter shading. */
function MiniMylo({ look, crop }: { look: Pick<Look, 'colour' | 'skin' | 'eyes' | 'mouth' | 'bits'>; crop?: string }) {
  const id = useId().replace(/:/g, '');
  return <svg className={`w-thumb${crop ? ' is-crop' : ''}`} viewBox={crop ?? '-10 30 320 330'} aria-hidden dangerouslySetInnerHTML={{ __html: bodyMarkup(look, id, true) }} />;
}

function SkinPanel({ look, set }: { look: Look; set: SetDraft }) {
  const open = useOpen();
  const face = { eyes: look.eyes ?? 'happy', mouth: look.mouth ?? 'smile', bits: look.eyes || look.mouth ? look.bits : ['blush'] };
  const cur = skinOf(look.skin);
  return (
    <div className="w-panel">
      <div className="w-panel-head"><h2 className="t-title-s">Animal skins</h2><span className="t-body-s c-2">{cur ? cur.label : 'Plain'}</span></div>
      <p className="t-caption c-3">Soft patterns in one colour family. The face area stays clear on every skin.</p>
      <div className="w-tiles" role="radiogroup" aria-label="Skin">
        <button type="button" role="radio" aria-checked={!look.skin} aria-label="Plain"
                className={`w-tile-btn w-skin-tile${!look.skin ? ' is-on' : ''}`} onClick={() => set(l => ({ ...l, skin: null, style: null }))}>
          <MiniMylo look={{ colour: look.colour, skin: null, ...face }} />
          <span className="w-tile-name">Plain</span>
        </button>
        {SKINS.map(k => {
          const ok = open(k.level), on = look.skin === k.id;
          return (
            <button key={k.id} type="button" role="radio" aria-checked={on} aria-disabled={!ok || undefined}
                    aria-label={ok ? k.label : `${k.label}, opens at ${levelName(k.level)}`}
                    className={`w-tile-btn w-skin-tile${on ? ' is-on' : ''}${ok ? '' : ' is-locked'}`}
                    onClick={() => ok && set(l => ({ ...l, skin: k.id, style: null }))}>
              <MiniMylo look={{ colour: look.colour, skin: k.id, ...face }} />
              <span className="w-tile-name">{ok ? k.label : levelName(k.level)}</span>
              {!ok && <span className="w-lock-badge is-corner"><Icon name={wi('lock')} size={12} /></span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

type FTab = 'ready' | 'eyes' | 'mouth' | 'bits';
const F_TABS: { id: FTab; label: string }[] = [{ id: 'ready', label: 'Ready-made' }, { id: 'eyes', label: 'Eyes' }, { id: 'mouth', label: 'Mouth' }, { id: 'bits', label: 'Little extras' }];
const FACE_CROP = '62 150 176 140';

function FacePanel({ look, set }: { look: Look; set: SetDraft }) {
  const open = useOpen();
  const built = !!(look.eyes || look.mouth);
  const [ft, setFt] = useState<FTab>(built ? 'eyes' : 'ready');
  const base = { colour: look.colour, skin: look.skin };
  const eyes = look.eyes ?? 'happy', mouth = look.mouth ?? 'smile';
  const bits = built ? look.bits ?? [] : ['blush'];
  // Starting to build from a ready-made face keeps a smile and blush on.
  const build = (patch: Partial<Look>) => set(l => ({ ...l, eyes: l.eyes ?? 'happy', mouth: l.mouth ?? 'smile', bits: l.eyes || l.mouth ? l.bits ?? [] : ['blush'], style: null, ...patch }));
  const list = ft === 'eyes' ? EYES : ft === 'mouth' ? MOUTHS : BITS;
  return (
    <div className="w-panel">
      <div className="w-subtabs" role="tablist" aria-label="Face">
        {F_TABS.map(t => <button key={t.id} type="button" role="tab" aria-selected={ft === t.id} className={`w-subtab${ft === t.id ? ' is-on' : ''}`} onClick={() => setFt(t.id)}>{t.label}</button>)}
      </div>
      {ft === 'ready' ? (
        <div className="w-tiles" role="radiogroup" aria-label="Ready-made faces">
          {FACES.map(f => (
            <button key={f} type="button" role="radio" aria-checked={!built && look.face === f} aria-label={f}
                    className={`w-tile-btn w-part-tile${!built && look.face === f ? ' is-on' : ''}`}
                    onClick={() => set(l => ({ ...l, face: f, eyes: null, mouth: null, style: null }))}>
              <MiniMylo look={{ ...base, ...READY[f] }} crop={FACE_CROP} />
              <span className="w-tile-name">{f[0].toUpperCase() + f.slice(1)}</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          {ft === 'bits' && <p className="t-caption c-3">Pick as many as you like.</p>}
          <div className="w-tiles" role={ft === 'bits' ? 'group' : 'radiogroup'} aria-label={F_TABS.find(t => t.id === ft)!.label}>
            {list.map(p => {
              const ok = open(p.level);
              const on = ft === 'eyes' ? built && eyes === p.id : ft === 'mouth' ? built && mouth === p.id : built && bits.includes(p.id);
              const preview = ft === 'eyes' ? { eyes: p.id, mouth, bits } : ft === 'mouth' ? { eyes, mouth: p.id, bits } : { eyes, mouth, bits: bits.includes(p.id) ? bits : [...bits, p.id] };
              const pick = () => {
                if (!ok) return;
                if (ft === 'eyes') build({ eyes: p.id });
                else if (ft === 'mouth') build({ mouth: p.id });
                else build({ bits: on ? bits.filter(b => b !== p.id) : [...bits, p.id] });
              };
              return (
                <button key={p.id} type="button" role={ft === 'bits' ? 'checkbox' : 'radio'} aria-checked={on} aria-disabled={!ok || undefined}
                        aria-label={ok ? p.label : `${p.label}, opens at ${levelName(p.level)}`}
                        className={`w-tile-btn w-part-tile${on ? ' is-on' : ''}${ok ? '' : ' is-locked'}`} onClick={pick}>
                  <MiniMylo look={{ ...base, ...preview }} crop={ft === 'bits' ? '40 90 230 210' : FACE_CROP} />
                  <span className="w-tile-name">{ok ? p.label : levelName(p.level)}</span>
                  {!ok && <span className="w-lock-badge is-corner"><Icon name={wi('lock')} size={12} /></span>}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function WearPanel({ look, set, kind }: { look: Look; set: SetDraft; kind: 'outfit' | 'extras' }) {
  const [tester] = useTester();
  const list = kind === 'outfit' ? OUTFITS : EXTRAS;
  const on = (id: string | null) => (kind === 'outfit' ? look.outfit === id : id !== null && look.extras.includes(id));
  const pick = (id: string | null) => set(l => kind === 'outfit'
    ? { ...l, outfit: id, style: null }
    : { ...l, extras: l.extras.includes(id!) ? l.extras.filter(e => e !== id) : [...l.extras, id!], style: null });
  return (
    <div className="w-panel">
      {kind === 'extras' && <div className="w-panel-head"><h2 className="t-title-s">Glasses, scarves, flowers</h2><span className="t-body-s c-2">{look.extras.length} on</span></div>}
      <div className="w-tiles" role={kind === 'outfit' ? 'radiogroup' : 'group'} aria-label={kind === 'outfit' ? 'Outfit' : 'Extras'}>
        {list.map(p => {
          const id = p?.id ?? null;
          const sel = on(id);
          const piece: Look = { ...look, face: 'smile', shine: false, style: null, outfit: kind === 'outfit' ? id : null, extras: kind === 'extras' && id ? [id] : [] };
          return (
            <button key={id ?? 'none'} type="button" role={kind === 'outfit' ? 'radio' : 'checkbox'} aria-checked={sel}
                    aria-label={p?.label ?? 'Nothing on'} aria-disabled={(!tester && p?.locked) || undefined}
                    className={`w-tile-btn w-wear-tile${sel ? ' is-on' : ''}${(!tester && p?.locked) ? ' is-locked' : ''}`}
                    onClick={() => !(!tester && p?.locked) && pick(id)}>
              {sel && <span className="w-tile-disc" />}
              <Mylo look={piece} className="w-wear-mylo" />
              {(!tester && p?.locked) && <span className="w-lock-badge is-corner"><Icon name={wi('lock')} size={12} /></span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ScenePanel({ look, set }: { look: Look; set: SetDraft }) {
  const cur = SCENES.find(s => s.id === look.scene) ?? SCENES[0];
  const [busy, setBusy] = useState(false);
  const share = async () => {
    setBusy(true);
    try { await shareOrSave(await lookPicture(look, cur), `${look.name || 'Mylo'}.png`); } finally { setBusy(false); }
  };
  return (
    <div className="w-panel">
      <div className="w-panel-head"><h2 className="t-title-s">Background</h2><span className="t-body-s c-2">{cur.label}</span></div>
      <div className="w-scenes" role="radiogroup" aria-label="Background">
        {SCENES.map(s => (
          <button key={s.id} type="button" role="radio" aria-checked={look.scene === s.id} className={`w-scene-pick${look.scene === s.id ? ' is-on' : ''}`}
                  onClick={() => set(l => ({ ...l, scene: s.id }))}>
            <span style={{ background: `linear-gradient(180deg, ${s.from}, ${s.to})` }} />
            <span className="t-caption c-2">{s.label}</span>
          </button>
        ))}
      </div>
      <button type="button" className="w-soft-btn" onClick={share} disabled={busy}><Icon name={wi('share')} size={20} />Share my Mylo</button>
    </div>
  );
}

/* The ink passes from the old tab to the new one, in the direction you went,
   and a tab cut off at the edge scrolls into view. */
function Tabs<T extends string>({ tabs, value, onChange, className = '', dir, label }: {
  tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void; className?: string; dir?: string; label?: string;
}) {
  return (
    <div className={`w-chips ${className}`} role="tablist" aria-label={label} data-dir={dir?.endsWith('-l') ? 'l' : 'r'}>
      {tabs.map(t => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} className={`w-tab${value === t.id ? ' is-on' : ''}`}
                onClick={e => { e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' }); onChange(t.id); }}>{t.label}</button>
      ))}
    </div>
  );
}

/* ── M1 to M5 · Make your Mylo (454:99388 …) ───────────────────────────── */
type MTab = 'colour' | 'skin' | 'face' | 'outfit' | 'extras' | 'scene';
const M_TABS: { id: MTab; label: string }[] = [
  { id: 'colour', label: 'Colour' }, { id: 'skin', label: 'Skin' }, { id: 'face', label: 'Face' }, { id: 'outfit', label: 'Outfit' }, { id: 'extras', label: 'Extras' }, { id: 'scene', label: 'Scene' }
];

export function MakeMylo() {
  return <WorldPage className="w-make"><MakeBody /></WorldPage>;
}
function MakeBody() {
  const [saved, setSaved] = useLook();
  const [draft, setDraft] = useState<Look>(saved);
  const [tab, setTab] = useState<MTab>('colour');
  const [naming, setNaming] = useState(false);
  const [toast, setToast] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const slide = useSlideDir(M_TABS.map(t => t.id), tab, 'w');
  // Every change shows on the figure at once, with a little squash so it reads as a change.
  const set: SetDraft = f => { setDraft(f); bump(stage.current?.querySelector('.w-stage-mylo')); };
  const scene = SCENES.find(s => s.id === draft.scene) ?? SCENES[0];
  const save = () => { setSaved({ ...draft, name: draft.name.trim() || 'Mylo' }); setToast(true); };
  const hideToast = useCallback(() => setToast(false), []);
  return (
    <>
      <WorldHeader title="Make your Mylo" fallback="/apps"
                   actions={<button type="button" className="w-save" onClick={save}>Save</button>} />
      <div ref={stage} className={`w-stage${scene.id === 'night' ? ' is-night' : ''}`} style={{ background: `linear-gradient(180deg, ${scene.from}, ${scene.to})` }}>
        {naming ? (
          <input className="w-name w-name-input" autoFocus maxLength={16} value={draft.name} aria-label="Mylo’s name"
                 onChange={e => setDraft(l => ({ ...l, name: e.target.value }))}
                 onBlur={() => setNaming(false)} onKeyDown={e => { if (e.key === 'Enter') setNaming(false); }} />
        ) : (
          <button type="button" className="w-name" onClick={() => setNaming(true)} aria-label={`Rename ${draft.name}`}>
            {draft.name || 'Mylo'}<Icon name={wi('pencil')} size={16} className="c-2" />
          </button>
        )}
        <button type="button" className="w-shuffle" aria-label="Shuffle" onClick={() => set(l => shuffleLook(l))}><Icon name={wi('shuffle')} size={18} /></button>
        <span className="w-stage-floor" />
        <Mylo look={draft} className="w-stage-mylo" shadow={false} label={draft.name} />
      </div>
      <Tabs tabs={M_TABS} value={tab} onChange={setTab} className="w-mtabs" dir={slide} label="Make your Mylo" />
      <div key={tab} className={`w-pane ${slide}`} role="tabpanel">
        {tab === 'colour' && <ColourPanel look={draft} set={set} />}
        {tab === 'skin' && <SkinPanel look={draft} set={set} />}
        {tab === 'face' && <FacePanel look={draft} set={set} />}
        {tab === 'outfit' && <WearPanel look={draft} set={set} kind="outfit" />}
        {tab === 'extras' && <WearPanel look={draft} set={set} kind="extras" />}
        {tab === 'scene' && <ScenePanel look={draft} set={set} />}
      </div>
      <Toast text="Look saved. Friends see it now." show={toast} onDone={hideToast} />
    </>
  );
}

/* ── MS1, MS2, MS5 · Mylo style (879:181009, 877:121166, 877:122852) ───── */
export type STab = 'colour' | 'skin' | 'face' | 'outfit' | 'extras' | 'background';
const S_TABS: { id: STab; label: string }[] = [
  { id: 'colour', label: 'Colour' }, { id: 'skin', label: 'Skin' }, { id: 'face', label: 'Face' }, { id: 'outfit', label: 'Outfit' }, { id: 'extras', label: 'Extras' }, { id: 'background', label: 'Background' }
];

export function StyleStudio({ start = 'background' }: { start?: STab }) {
  return <WorldPage className="w-studio"><StudioBody start={start} /></WorldPage>;
}
function StudioBody({ start }: { start: STab }) {
  const [tester] = useTester();
  const back = useBack('/apps');
  const [saved, setSaved] = useLook();
  const [draft, setDraft] = useState<Look>(saved);
  const [tab, setTab] = useState<STab>(start);
  const [toast, setToast] = useState(false);
  const hideToast = useCallback(() => setToast(false), []);
  const hero = useRef<HTMLDivElement>(null);
  const slide = useSlideDir(S_TABS.map(t => t.id), tab, 'w');
  const set: SetDraft = f => { setDraft(f); bump(hero.current?.querySelector('.w-hero-mylo')); };
  const bd = BACKDROPS.find(b => b.id === draft.backdrop) ?? BACKDROPS[1];
  const owned = BACKDROPS.filter(b => tester || !b.from);
  const ownedStyles = STYLES.filter(s => tester || !s.from);
  return (
    <>
      <div ref={hero} className="w-hero" style={{ backgroundImage: `url(/figma/world/bg/${bd.hero ?? bd.id}.svg)` }}>
        <button type="button" className="back-btn w-hero-back" aria-label="Back" onClick={back}><Icon name={wi('back')} size={20} /></button>
        <button type="button" className="w-save is-raised" onClick={() => { setSaved(draft); setToast(true); }}>Save look</button>
        <Mylo look={draft} className="w-hero-mylo" label={draft.name} />
        <Toast text="Look saved. Friends see it now." show={toast} onDone={hideToast} />
      </div>
      <section className="w-style-panel">
        <span className="w-grabber" />
        <Tabs tabs={S_TABS} value={tab} onChange={setTab} className="w-stabs" dir={slide} label="Mylo style" />
        <div key={tab} className={`w-pane ${slide}`} role="tabpanel">
        {tab === 'colour' && <ColourPanel look={draft} set={set} />}
        {tab === 'skin' && <SkinPanel look={draft} set={set} />}
        {tab === 'face' && <FacePanel look={draft} set={set} />}
        {tab === 'extras' && <WearPanel look={draft} set={set} kind="extras" />}
        {tab === 'background' && (
          <div className="w-panel">
            <div><h2 className="w-title-xs">Backgrounds</h2>
              <p className="t-caption c-3">{owned.length} of {BACKDROPS.length} owned. Your background also shows behind Mylo in chats and stories.</p></div>
            <div className="w-cards">
              {BACKDROPS.map(b => {
                const on = draft.backdrop === b.id, locked = !tester && !!b.from;
                return (
                  <button key={b.id} type="button" className={`w-card${on ? ' is-on' : ''}${locked ? ' is-locked' : ''}`} aria-pressed={on} aria-disabled={locked || undefined}
                          aria-label={locked ? `${b.label}, ${b.from}` : b.label} onClick={() => !locked && set(l => ({ ...l, backdrop: b.id }))}>
                    <span className="w-card-art"><img src={`/figma/world/bg/${b.id}.svg`} alt="" />
                      {locked && <span className="w-lock-badge is-big"><Icon name={wi('lock')} size={14} /></span>}
                      {on && <span className="w-check-badge"><Icon name={wi('check')} size={14} /></span>}</span>
                    <span className="w-card-label"><span className={locked ? 'c-3 w-tiny' : ''}>{locked ? b.from : b.label}</span><span className="w-rarity" style={{ background: RARITY[b.rarity].color }} /></span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {tab === 'outfit' && (
          <div className="w-panel">
            <div><h2 className="w-title-xs">Outfits</h2>
              <p className="t-caption c-3">{ownedStyles.length} of {STYLES.length} owned. Locked cards say where they come from.</p></div>
            <div className="w-cards">
              {STYLES.map(s => {
                const on = draft.style === s.id, locked = !tester && !!s.from;
                return (
                  <button key={s.id} type="button" className={`w-card w-card-fit${on ? ' is-on' : ''}${locked ? ' is-locked' : ''}`} aria-pressed={on} aria-disabled={locked || undefined}
                          aria-label={locked ? `${s.label}, ${s.from}` : s.label} onClick={() => !locked && set(l => ({ ...l, style: l.style === s.id ? null : s.id }))}>
                    <span className="w-card-art"><img className="w-card-fig" src={`/figma/world/style/${s.art}.svg`} alt="" />
                      {locked && <span className="w-lock-badge is-big"><Icon name={wi('lock')} size={14} /></span>}</span>
                    <span className="w-card-label"><span className={locked ? 'c-3 w-tiny' : ''}>{locked ? s.from : s.label}</span><span className="w-rarity" style={{ background: RARITY[s.rarity].color }} /></span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        </div>
        <Link href="/style/collection" className="w-more t-body-s c-2">Collection<Icon name="chevron-right" size={16} /></Link>
      </section>
    </>
  );
}

/* ── MS4 · Collection · Backgrounds (879:181296) ───────────────────────── */
type CTab = 'outfits' | 'backgrounds' | 'pets' | 'eggs';
const C_TABS: { id: CTab; label: string }[] = [{ id: 'outfits', label: 'Outfits' }, { id: 'backgrounds', label: 'Backgrounds' }, { id: 'pets', label: 'Pets' }, { id: 'eggs', label: 'Eggs' }];
const TIERS: Rarity[] = ['legendary', 'epic', 'rare', 'common', 'special'];

export function Collection() {
  return <WorldPage className="w-collection" tabs><CollectionBody /></WorldPage>;
}
function CollectionBody() {
  const [tester] = useTester();
  const [tab, setTab] = useState<CTab>('backgrounds');
  const slide = useSlideDir(C_TABS.map(t => t.id), tab, 'w');
  const r = useRewards();
  const eggs = [...(r.state.nest ? [r.state.nest] : []), ...r.state.eggs];
  const shelves = tab === 'backgrounds'
    ? TIERS.map(t => ({ t, list: BACKDROPS.filter(b => b.rarity === t).map(b => ({ id: b.id, label: b.label, locked: !tester && !!b.from, src: `/figma/world/bg/${b.id}.svg`, href: `/style/card/${b.id}` })) }))
    : tab === 'outfits'
      ? TIERS.map(t => ({ t, list: STYLES.filter(s => s.rarity === t).map(s => ({ id: s.id, label: s.label, locked: !tester && !!s.from, src: `/figma/world/style/${s.art}.svg`, href: '/style/outfit' })) }))
      : [];
  return (
    <>
      <h1 className="w-h1 w-h1-l">Collection</h1>
      <Tabs tabs={C_TABS} value={tab} onChange={setTab} dir={slide} label="Collection" />
      <div key={tab} className={`w-pane w-coll-pane ${slide}`} role="tabpanel">
      {shelves.filter(s => s.list.length).map(s => (
        <section key={s.t} className="w-shelf" aria-label={RARITY[s.t].label}>
          <h2 className="w-tier"><span style={{ background: RARITY[s.t].color }} />{RARITY[s.t].label}</h2>
          <div className="w-shelf-row">
            {s.list.map(i => i.locked ? (
              <span key={i.id} className={`w-shelf-item is-locked${tab === 'outfits' ? ' is-fit' : ''}`} role="img" aria-label={`${i.label}, locked`}>
                <img src={i.src} alt="" /><span className="w-veil" /><Icon name={wi('lock')} size={24} className="w-shelf-lock" />
              </span>
            ) : (
              <Link key={i.id} href={i.href} className={`w-shelf-item${tab === 'outfits' ? ' is-fit' : ''}`} aria-label={i.label}><img src={i.src} alt="" /></Link>
            ))}
          </div>
        </section>
      ))}
      {tab === 'pets' && r.ready && (
        <div className="w-shelf-row">
          {r.state.pets.map(p => (
            <Link key={p.id} href="/pets" className="w-shelf-item is-fit" aria-label={petName(p)}><img src={petArt(p.kind)} alt="" /></Link>
          ))}
          {!r.state.pets.length && <Link href="/pets" className="w-shelf-item is-fit is-empty" aria-label="Hatch an egg"><Icon name="rewards/i-plus" size={22} /></Link>}
        </div>
      )}
      {tab === 'eggs' && r.ready && (
        <div className="w-shelf-row">
          {eggs.map(e => (
            <Link key={e.id} href="/pets" className="w-shelf-item is-fit" aria-label={EGGS[e.kind].name}>
              <img src={e.first ? '/figma/world/egg-warm.svg' : eggArt(e.kind)} alt="" />
            </Link>
          ))}
          {!eggs.length && <Link href={r.state.firstEgg ? '/pets' : '/pets'} className="w-shelf-item is-fit is-empty" aria-label="Your nest"><Icon name="rewards/i-egg" size={22} /></Link>}
        </div>
      )}
      </div>
    </>
  );
}

/* ── MS3 · Background card (879:181259) ────────────────────────────────── */
export function BackdropCard({ id }: { id: string }) {
  return <WorldPage className="w-reveal"><CardBody id={id} /></WorldPage>;
}
function CardBody({ id }: { id: string }) {
  const router = useRouter();
  const back = useBack('/style/collection');
  const [, setLook] = useLook();
  const [tester] = useTester();
  const b = BACKDROPS.find(x => x.id === id && (tester || !x.from));
  const once = useRef(false);
  useEffect(() => { if (!b && !once.current) { once.current = true; router.replace('/style/collection'); } }, [b, router]);
  if (!b) return null;
  const r = RARITY[b.rarity];
  return (
    <>
      <WorldHeader kind="close" onNav={back} />
      <div className="w-reveal-card" style={{ '--tier': r.color } as React.CSSProperties}>
        <div className="w-reveal-inner">
          <span className="w-reveal-art"><img src={`/figma/world/${b.id === 'space' ? 'card-space' : `bg/${b.id}`}.svg`} alt="" /></span>
          <span className="w-reveal-chip">{r.label}</span>
          <div className="w-reveal-text">
            <h1 className="w-title-l">{b.label}</h1>
            <p className="t-body-s c-2">Background for Mylo, your chats and your room window.</p>
          </div>
        </div>
      </div>
      <p className="w-reveal-title">New background!</p>
      <div className="spacer" />
      <button type="button" className="w-light-btn" onClick={() => { setLook(l => ({ ...l, backdrop: b.id })); router.push('/style'); }}>Use it now</button>
      <button type="button" className="w-ghost-btn" onClick={() => router.push('/style/collection')}>Add to collection</button>
    </>
  );
}

/* The look editor without a page around it: Mylo on its stage, then colour,
   face, outfit and extras. Used by onboarding right after sign-up. */
type LTab = 'colour' | 'face' | 'outfit' | 'extras';
const L_TABS: { id: LTab; label: string }[] = [
  { id: 'colour', label: 'Colour' }, { id: 'face', label: 'Face' }, { id: 'outfit', label: 'Outfit' }, { id: 'extras', label: 'Extras' }
];
export function LookEditor({ draft, setDraft }: { draft: Look; setDraft: (f: (l: Look) => Look) => void }) {
  const [tab, setTab] = useState<LTab>('colour');
  const stage = useRef<HTMLDivElement>(null);
  const slide = useSlideDir(L_TABS.map(t => t.id), tab, 'w');
  const set: SetDraft = f => { setDraft(f); bump(stage.current?.querySelector('.w-stage-mylo')); };
  return (
    <div className="w-look-editor">
      <div ref={stage} className="w-stage is-plain">
        <button type="button" className="w-shuffle" aria-label="Shuffle" onClick={() => set(l => shuffleLook(l))}><Icon name={wi('shuffle')} size={18} /></button>
        <span className="w-stage-floor" />
        <Mylo look={draft} className="w-stage-mylo" shadow={false} label={draft.name} />
      </div>
      <Tabs tabs={L_TABS} value={tab} onChange={setTab} className="w-mtabs" dir={slide} label="Your Mylo" />
      <div key={tab} className={`w-pane ${slide}`} role="tabpanel">
        {tab === 'colour' && <ColourPanel look={draft} set={set} />}
        {tab === 'face' && <FacePanel look={draft} set={set} />}
        {tab === 'outfit' && <WearPanel look={draft} set={set} kind="outfit" />}
        {tab === 'extras' && <WearPanel look={draft} set={set} kind="extras" />}
      </div>
    </div>
  );
}
