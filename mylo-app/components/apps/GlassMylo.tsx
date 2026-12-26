import { useId } from 'react';

/* Mylo AI's icon: Mylo in frosted glass, hands and all, peeking over the
   bottom edge. A small disc in the accent sits behind him; where he covers it
   you see it blurred through the glass. The body is the real Mylo outline from Figma. */
const BODY = 'M200.6 50C209.6 54.7 205.6 63 201.4 71.8C196.9 81.5 192.1 91.6 203.9 98C217 105.1 228.7 114.6 238.4 126.1C240.9 125.7 243.5 124.7 246 123.7C251.5 121.5 256.8 119.4 259.9 123.6C259.8 124.9 259.6 126.2 259.4 127.5C258.2 134.8 256 141.6 253.1 148C253.2 148 253.2 148 253.2 148.1C264.5 169.5 269.5 194 267.6 218.4C265.6 242.8 256.8 266.1 242.2 285.3C241.1 286.6 240 288 238.9 289.3C235.6 300.4 232.4 311.6 229.2 322.8C227.2 329.8 224.6 338.9 220.7 344.7C211 359.1 193.6 340.4 185.4 332.9C181.9 332.6 176.5 332.7 172.9 332.7L150.7 332.6L137.5 332.5C133.6 338.5 130.5 343.2 124.5 347C111.4 355.2 99.5 335.9 97 323.2C93.9 327.5 84.5 336.2 79.2 333.2C73.4 329.8 68.7 321.1 66.3 314.3C63.4 306.1 61.2 297.6 59.5 288.9H59.7C59.5 288.6 59.2 288.3 59 288C43.9 269.3 34.4 246.3 31.7 222C29.1 197.6 33.5 173 44.2 151.2C62 115.2 112.4 63.3 192.3 51.1C195.1 50.7 197.8 50.3 200.6 50Z';
const HAND_L = 'M16.82 82.37C14.62 105.05 0.55 97.84 11.41 71.43C13.31 76.29 13.97 82.03 16.82 82.37Z';
const HAND_R = 'M83.36 84.9C87.34 107.33 100.8 99.04 87.89 73.57C86.38 78.56 86.17 84.33 83.36 84.9Z';

export default function GlassMylo() {
  const u = `gm${useId().replace(/\W/g, '')}`;   // two can be on screen while one is dragged
  return (
    <svg viewBox="0 0 300 300" width="100%" height="100%" className="gi-mylo" aria-hidden>
      <defs>
        <clipPath id={`${u}-body`}><path d={BODY} /></clipPath>
        <filter id={`${u}-frost`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="17" /></filter>
        <filter id={`${u}-soft`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="7" /></filter>
        <linearGradient id={`${u}-glass`} x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".78" /><stop offset=".55" stopColor="#fff" stopOpacity=".4" /><stop offset="1" stopColor="#fff" stopOpacity=".22" /></linearGradient>
        <linearGradient id={`${u}-rim`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".5" stopColor="#fff" stopOpacity=".45" /><stop offset="1" stopColor="#fff" stopOpacity=".85" /></linearGradient>
      </defs>
      <circle className="gm-disc" cx="214" cy="100" r="54" />
      <g transform="translate(33 60) scale(.78)">
        <g transform="scale(3)" fill={`url(#${u}-glass)`} stroke={`url(#${u}-rim)`} strokeWidth="1"><path d={HAND_L} /><path d={HAND_R} /></g>
        <path className="gm-back" d={BODY} />
        <g clipPath={`url(#${u}-body)`}>
          <circle className="gm-disc" cx="232" cy="51" r="84" filter={`url(#${u}-frost)`} />
          <ellipse className="gm-disc" cx="230" cy="330" rx="120" ry="50" opacity=".5" filter={`url(#${u}-frost)`} />
          <path d={BODY} fill={`url(#${u}-glass)`} />
          <ellipse cx="108" cy="128" rx="46" ry="22" transform="rotate(-38 108 128)" fill="#fff" opacity=".75" filter={`url(#${u}-soft)`} />
          <path d={BODY} fill="none" stroke={`url(#${u}-rim)`} strokeWidth="9" />
        </g>
        <g fill="#15151B"><rect x="92" y="196" width="27" height="38" rx="12" /><rect x="183" y="196" width="27" height="38" rx="12" /><rect x="116" y="212" width="70" height="5" /><path d="M132 250c8 13 28 13 36 0" fill="none" stroke="#15151B" strokeWidth="8" strokeLinecap="round" /></g>
      </g>
    </svg>
  );
}
