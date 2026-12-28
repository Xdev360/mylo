import { parse } from './parse';

/* Reading a routine out of plain words, on the phone. Mylo's model does the
   real listening; this makes sure that when someone lists their steps, those
   steps are kept, in their order and their words, whatever comes back. */

export type Heard = { title: string; steps: string[]; time?: string; repeat: 'daily' | 'days'; days: number[] };

const ROUTINE = /\b(routine|ritual|system|habit|regimen)\b/i;
const VERB: Record<string, string> = {
  waking: 'wake', praying: 'pray', reading: 'read', making: 'make', taking: 'take', drinking: 'drink', eating: 'eat', going: 'go', doing: 'do', having: 'have',
  brushing: 'brush', bathing: 'bathe', showering: 'shower', stretching: 'stretch', writing: 'write', journaling: 'journal', journalling: 'journal', walking: 'walk', running: 'run',
  cooking: 'cook', cleaning: 'clean', planning: 'plan', checking: 'check', studying: 'study', meditating: 'meditate', sleeping: 'sleep', getting: 'get', putting: 'put', turning: 'turn',
  washing: 'wash', working: 'work', listening: 'listen', calling: 'call', reciting: 'recite', observing: 'observe', dressing: 'dress', tidying: 'tidy', reviewing: 'review', setting: 'set', packing: 'pack', learning: 'learn', memorising: 'memorise', memorizing: 'memorize', warming: 'warm', lifting: 'lift', ironing: 'iron', laying: 'lay'
};
const VERBS = Object.values(VERB).join('|');
const cap = (s: string) => s.replace(/^\w/, c => c.toUpperCase());

export function cleanStep(raw: string) {
  let t = raw.trim().replace(/^[\s\-*•.,:]+/, '').replace(/^\d+[.)]\s*/, '');
  for (let i = 0; i < 4; i++) t = t.replace(/^(and|then|next|after that|afterwards|also|first(ly)?|second(ly)?|third(ly)?|finally|lastly|i|i'?ll|i will|i want to|i need to|i have to|i would|i'?d like to|to|by|of|with|like|maybe|please|just|so)\s+/i, '');
  t = t.replace(/\b(and then|and|then|after that|etc\.?|et cetera|and so on|and stuff( like that)?|things like that)\s*$/i, '').replace(/[.!?,;]+$/, '').trim();
  t = t.replace(/^(\w+ing)\b/i, m => VERB[m.toLowerCase()] ?? m);
  return cap(t).slice(0, 80);
}
export function splitSteps(s: string): string[] {
  const listed = /\n|,|;|\b\d+[.)]\s/.test(s);
  let parts = s.split(/\n+|;|,|(?:^|\s)\d+[.)]\s+|\band then\b|\bafter that\b|\bafterwards\b|\bthen\b|\bnext\b/i);
  // Spoken, with no commas: "I wake up I pray nafl I pray fajr".
  parts = parts.flatMap(p => p.split(/\bI(?:'ll| will)?\s+(?=[a-z])/));
  if (!listed || parts.length < 3) parts = parts.flatMap(p => p.split(new RegExp(`\\band\\s+(?=(?:i\\s+)?(?:${VERBS}|${Object.keys(VERB).join('|')})\\b)`, 'i')));
  // "waking up praying nafl praying fajr": a new doing word starts a new step.
  parts = parts.flatMap(p => { const n = (p.match(new RegExp(`\\b(${Object.keys(VERB).join('|')})\\b`, 'gi')) ?? []).length; return n > 1 ? p.split(new RegExp(`\\s+(?=(?:${Object.keys(VERB).join('|')})\\b)`, 'i')) : [p]; });
  parts = parts.flatMap(p => listed && /\band\b/i.test(p) && p === parts[parts.length - 1] ? p.split(/\band\b/i) : [p]);
  return parts.map(cleanStep).filter(t => t.length > 2 && !/^(set|create|make|add|a|the|my|for me|me)$/i.test(t)).slice(0, 20);
}

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
function daysIn(s: string): number[] {
  if (/\bweekdays?\b/i.test(s)) return [0, 1, 2, 3, 4];
  if (/\bweekends?\b/i.test(s)) return [5, 6];
  return DAYS.flatMap((d, i) => new RegExp(`\\b${d}[a-z]*\\b`, 'i').test(s) ? [i] : []);
}

/* "for 5:30", "at 6", "by 7 o'clock": a clock time with no am or pm. The part
   of the day comes from the words around it, or from the routine's name. */
const BARE = /\b(?:for|at|by|around|from|starting(?: at| from)?)\s+(\d{1,2})(?:[:.](\d{2}))?(?:\s*o'?\s?clock)?(?!\d|[:.]\d|\s*(?:am|pm|min|hour|hr|sec|page|km|mile|rep|set|day|week|month|time|minute|%))(\s+in the (?:morning|afternoon|evening)|\s+at night)?/i;
function clock(rest: string, all: string): { time: string; cut: string } | null {
  const m = rest.match(BARE); if (!m) return null;
  const h = +m[1], min = +(m[2] ?? 0);
  if (h > 23 || min > 59 || (!m[2] && (h === 0 || rest.slice(0, m.index).trim()))) return null; // "for 5" counts only straight after the name
  const near = `${m[3] ?? ''} ${m[3] ? '' : all}`;
  let H = h;
  if (h < 13 && h > 0) {
    const am = /\b(morning|fajr|dawn|sunrise|wak(e|ing))\b/i.test(near), night = /\bnight\b/i.test(near), pm = /\b(evening|afternoon)\b/i.test(near);
    if (am) H = h % 12; else if (night) H = h === 12 || h < 4 ? h % 12 : h + 12; else if (pm) H = h % 12 + 12; else H = h < 5 ? h + 12 : h;
  }
  return { time: `${String(H).padStart(2, '0')}:${String(min).padStart(2, '0')}`, cut: rest.replace(m[0], ' ') };
}

export function readRoutine(input: string): Heard | null {
  const text = input.trim().replace(/\b([ap])\.\s?m\b\.?/gi, '$1m');
  const every = text.match(/\bevery (day|morning|night|evening|afternoon)\b/i);
  if (!ROUTINE.test(text) && !every) return null;
  if (/^(how|what|why|when|who|where|which|is|are|do|does|did)\b/i.test(text)) return null;
  const named = text.match(/\b(?:my|a|an|the|new|this)?\s*((?:[a-z']+\s+){0,2}?[a-z']+)\s+(routine|ritual|system|regimen)\b/i);
  const word = named?.[1].replace(/\b(set|create|make|build|add|start|give|me|for|my|a|an|the|new|up|please|want|i|to|with|this|of|help|daily)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  const part = every && every[1] !== 'day' ? every[1] : null;
  const title = word ? cap(`${word.toLowerCase()} ${/system/i.test(named![2]) ? 'routine' : named![2].toLowerCase()}`) : part ? `${cap(part.toLowerCase())} routine` : 'Daily routine';
  // What comes after the name is the list.
  const at = named ? named.index! + named[0].length : every ? every.index! + every[0].length : 0;
  let rest = text.slice(at);
  const said = /\d\s*(am|pm)\b/i.test(rest) ? null : clock(rest, text);
  const time = said?.time ?? parse(rest).time ?? (at ? parse(text.slice(0, at)).time : undefined);
  if (said) rest = said.cut;
  rest = rest.replace(/^\s*(on|every)?\s*((mon|tue|wed|thu|fri|sat|sun)[a-z]*(\s*,?\s*(and)?\s*)|weekdays?|weekends?)+/i, ' ');
  rest = rest.replace(/\b((for|at|by|around|from|starting( at)?)\s+)?\d{1,2}([:.]\d{2})?\s*(am|pm)\b/i, ' ').replace(/\bat \d{1,2}:\d{2}\b/i, ' ')
    .replace(/^\s*(for me)?\s*(every (day|morning|night|evening)|on \w+days?|daily)?\s*(:|-|,|where(by)?|that (includes?|has|starts with|goes)|which (is|includes?|has)|with( the)? (steps|sub steps|sub-steps|substeps)( like| of)?|with|including|like|such as|of|steps?( are)?|is|should (be|have|include))?\s*:?\s*/i, '');
  const steps = splitSteps(rest).filter(s => !ROUTINE.test(s) || s.split(' ').length > 3);
  const days = daysIn(text);
  return { title, steps: steps.length >= 2 ? steps : [], time, repeat: days.length && days.length < 7 ? 'days' : 'daily', days: days.length < 7 ? days : [] };
}
