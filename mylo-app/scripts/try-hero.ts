import { writeFileSync } from 'fs';
import { heroGif, heroPng, type HeroKind } from '../lib/email-hero';
for (const k of ['welcome','launch','code','password'] as HeroKind[]) {
  const t = Date.now();
  writeFileSync(`/tmp/hero-${k}.png`, heroPng(k, 'Oladele', null, {}));
  const g = heroGif(k, 'Oladele', null, {});
  writeFileSync(`/tmp/hero-${k}.gif`, g);
  console.log(k, g.length, Date.now()-t, 'ms');
}
