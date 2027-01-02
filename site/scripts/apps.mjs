/* Reads the Store from the Mylo app (../mylo-app) into src/site/apps.json before every build,
   so an app released there is released here. Keeps the last copy when the app is not beside us. */
import fs from 'node:fs';
const at = p => new URL(p, import.meta.url), cat = at('../../mylo-app/lib/apps/catalogue.ts'), un = at('../../mylo-app/lib/apps/unlocks.ts'), out = at('../src/site/apps.json');
try {
  const c = fs.readFileSync(cat, 'utf8'), u = fs.readFileSync(un, 'utf8');
  const states = Object.fromEntries([...u.match(/export const OUT[^=]*=\s*{([^}]*)}/)[1].matchAll(/(\w+):\s*'(\w+)'/g)].map(m => [m[1], m[2]]));
  const str = s => JSON.parse('"' + s.replace(/\\'/g, "'").replace(/"/g, '\\"') + '"');
  const apps = {};
  for (const row of c.split('\n').filter(l => /^\s*{ id: '/.test(l))) {
    const get = k => { const m = row.match(new RegExp(`\\b${k}: '((?:[^'\\\\]|\\\\.)*)'`)); return m ? str(m[1]) : ''; };
    const id = get('id'), state = states[id] ?? 'soon'; if (state !== 'hidden') apps[id] = { name: get('title'), state, about: get('about'), href: get('href') };
  }
  if (Object.keys(apps).length < 5) throw new Error('only ' + Object.keys(apps).length + ' apps read');
  fs.writeFileSync(out, JSON.stringify(apps, null, 1) + '\n'); console.log('apps:', Object.entries(apps).map(([k, a]) => k + ' ' + a.state).join(', '));
} catch (e) { if (!fs.existsSync(out)) throw e; console.warn('apps: kept the last list,', e.message); }
