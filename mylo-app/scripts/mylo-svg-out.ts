import { writeFileSync } from 'fs';
import { myloSvg } from '../lib/mylo-svg';
writeFileSync('/tmp/mylo-wave.svg', myloSvg(null, {}, { wave: 22, face: 'happy' }));
writeFileSync('/tmp/mylo-plain.svg', myloSvg(null, {}, { face: 'happy' }));
