'use client';

import { useId } from 'react';
import { COLOURS, STYLES, WEAR, type Look } from '@/lib/world';
import { armShade, lightSvg, lookFace, skinOf } from '@/lib/mylo-parts';
import { ARM_PATHS, BODY_PATH } from '@/lib/mylo-shape';

/* Mylo, built from the Figma parts so the saved look is the one drawn
   everywhere: "Mylo/Base" in the body colour with its own shading, one of
   the twelve "Mylo" expressions, and "Mylo/Outfit" pieces on the same
   300 x 360 box. A Mylo style outfit (MS2) is a whole drawing of its own.
   Changes show as changes: the body colour blends to the new one, a new
   face fades in and a piece put on drops into place (styles/world.css). */
export const BODY = BODY_PATH;

export const ARMS = ARM_PATHS;

function Body({ colour, skin, shadow = true, tint }: { colour: string; skin?: string | null; shadow?: boolean; tint?: { body: string; shade: string } }) {
  const id = useId().replace(/:/g, '');
  const sk = tint ? null : skinOf(skin);
  const c = tint ? { ...COLOURS[0], ...tint } : sk ?? COLOURS.find(x => x.id === colour) ?? COLOURS[0];
  const arm = sk?.arm ?? c.body;
  return (
    <svg className="mylo-layer" viewBox="0 0 300 360" aria-hidden>
      <defs>
        <clipPath id={`b${id}`}><path d={BODY} /></clipPath>
        <g dangerouslySetInnerHTML={{ __html: armShade(id, arm, c.shade) }} />
      </defs>
      {shadow && <ellipse cx="150" cy="347" rx="95" ry="11" fill="#1D1D22" fillOpacity="0.1" />}
      {/* Mylo's two arms, behind the body, shaded top to bottom. */}
      {/* The right arm raised, for waving: the hanging arm flipped up from the shoulder. Hidden unless a wave is on. */}
      <g className="mylo-arm-up"><path d={ARMS[1]} transform="matrix(3 0 0 -3 0 480)" className="mylo-tint" style={{ fill: arm, stroke: arm }} strokeWidth=".5" /></g>
      <g transform="scale(3)">{ARMS.map((a, i) => <path key={a} d={a} className={`mylo-arm ${i ? 'is-r' : 'is-l'}`} fill={`url(#ag${id})`} stroke={arm} strokeWidth=".3" />)}</g>
      <path d={BODY} className="mylo-tint" style={{ fill: c.body }} />
      <g clipPath={`url(#b${id})`}>
        {sk && <g className="mylo-skin" dangerouslySetInnerHTML={{ __html: sk.pattern }} />}
        <g dangerouslySetInnerHTML={{ __html: lightSvg(id, c.shade) }} />
      </g>
    </svg>
  );
}

function Face({ look }: { look: Look }) {
  const key = look.eyes || look.mouth ? `${look.eyes}-${look.mouth}-${(look.bits ?? []).join('.')}` : look.face;
  return <svg key={key} className="mylo-layer mylo-face" viewBox="0 0 300 360" aria-hidden dangerouslySetInnerHTML={{ __html: lookFace(look) }} />;
}

function Wear({ id }: { id: string }) {
  const w = WEAR[id];
  if (!w) return null;
  return (
    <img className="mylo-layer mylo-wear" src={`/figma/world/mylo/wear-${id}.svg`} alt=""
         style={{ width: `${(w.w / 300) * 100}%`, height: `${(w.h / 360) * 100}%`, top: `${((360 - w.h) / 360) * 100}%` }} />
  );
}

export default function Mylo({ look, size, className = '', shadow = true, flip = false, label, tint }: {
  look: Look; size?: number; className?: string; shadow?: boolean; flip?: boolean; label?: string;
  /* A one-off body colour (a red angry sticker, a green queasy one). */
  tint?: { body: string; shade: string };
}) {
  const style = look.style ? STYLES.find(s => s.id === look.style) : null;
  return (
    <span role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}
          className={`mylo${look.shine ? ' is-shine' : ''}${flip ? ' is-flip' : ''} ${className}`}
          style={size ? { width: size } : undefined}>
      {style ? (
        <img key={style.id} className="mylo-layer mylo-style" src={`/figma/world/style/${style.art}.svg`} alt="" />
      ) : (
        <>
          <Body colour={look.colour} skin={look.skin} shadow={shadow} tint={tint} />
          <Face look={look} />
          {look.extras.filter(e => e !== look.outfit).map(e => <Wear key={e} id={e} />)}
          {look.outfit && <Wear id={look.outfit} />}
        </>
      )}
    </span>
  );
}
