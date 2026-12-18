import { writeFileSync } from 'fs';
import { myloWaveGif, myloPng } from '../lib/mylo-picture';
// The waving Mylo used in every Supabase email (same for everyone).
writeFileSync('public/email/mylo-wave.gif', Buffer.from(myloWaveGif(null, {}, 240, '#ECEEF4')));
writeFileSync('/tmp/mylo-still.png', myloPng(null, {}, 400, { wave: 20, face: 'happy' }));
console.log('ok');
