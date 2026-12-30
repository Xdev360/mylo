// Builds the Mylo email templates from the "03 · Emails" design in Figma.
// Run: node supabase/email-templates/build.mjs
// Supabase ones (magic-link, confirm-signup, change-email, reset-password,
// reauthentication) go into Supabase > Authentication > Email Templates.
// welcome and launch are sent by Mylo itself: replace {{name}} and {{username}}.
// thanks is the launch letter to testers, sent from Brevo (contact fields).
import { writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const here = dirname(fileURLToPath(import.meta.url));
const APP = 'https://app.staymylo.com';
const FONT = "Figtree,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
// The Instagram people can write to and follow. Empty leaves the line out.
const IG = '';
const INK = '#0F0F12', MUTED = '#5E5E69', SOFT = '#8A8A94';

// The hero picture: the reader's own Mylo when we know their username.
const heroSupabase = kind =>
  `{{ if .Data.username }}${APP}/mail/hero/${kind}.gif?u={{ .Data.username }}{{ else }}${APP}/mail/hero/${kind}.gif{{ end }}`;
const heroOwn = kind => `${APP}/mail/hero/${kind}.gif?u={{username}}`;

const row = (inner, pad = '0 48px 28px 48px') => `<tr><td style="padding:${pad};">${inner}</td></tr>`;

const topBar = () => row(`<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle;"><img src="${APP}/icon-192.png" width="28" height="28" alt="" style="display:block;border-radius:9px;border:0;"></td>
<td style="vertical-align:middle;padding-left:8px;font-family:${FONT};font-size:17px;line-height:20px;font-weight:600;color:${INK};">Mylo</td>
</tr></table>`, '40px 48px 24px 48px');

const hero = (src, h, alt) => row(`<img src="${src}" width="504" height="${h}" alt="${alt}" style="display:block;width:100%;max-width:504px;height:auto;border:0;border-radius:28px;">`);

const copy = (eyebrow, head, body) => row(`${eyebrow ? `<p style="margin:0 0 12px 0;font-family:${FONT};font-size:12px;line-height:16px;letter-spacing:.12em;font-weight:600;color:${SOFT};">${eyebrow}</p>` : ''}
<h1 style="margin:0 0 12px 0;font-family:${FONT};font-size:30px;line-height:37px;font-weight:600;color:${INK};">${head}</h1>
<p style="margin:0;font-family:${FONT};font-size:16px;line-height:25px;font-weight:500;color:${MUTED};">${body}</p>`);

const features = items => row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items.map(([icon, t, b], i) => `<tr>
<td width="48" style="width:48px;vertical-align:middle;padding:${i ? '18px' : '0'} 0 0 0;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="48" height="48" align="center" style="width:48px;height:48px;background:#F2F3F7;border-radius:16px;"><img src="${APP}/email/i/${icon}.png" width="22" height="22" alt="" style="display:block;border:0;"></td></tr></table></td>
<td style="vertical-align:middle;padding:${i ? '18px' : '0'} 0 0 16px;font-family:${FONT};"><p style="margin:0;font-size:16px;line-height:22px;font-weight:600;color:${INK};">${t}</p><p style="margin:2px 0 0 0;font-size:14px;line-height:20px;font-weight:500;color:#6B6B76;">${b}</p></td>
</tr>`).join('')}</table>`);

const letter = paras => row(paras.map(p => `<p style="margin:0 0 16px 0;font-family:${FONT};font-size:17px;line-height:27px;font-weight:500;color:#33323F;">${p}</p>`).join('\n'), '0 48px 12px 48px');

const button = (href, label) => row(`<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:${INK};background-image:linear-gradient(180deg,#34343D,${INK});box-shadow:0 10px 24px rgba(15,15,31,.24);">
<a href="${href}" style="display:inline-block;padding:17px 26px 17px 30px;font-family:${FONT};font-size:16px;line-height:20px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:999px;">${label}&nbsp;&nbsp;<img src="${APP}/email/i/arrow.png" width="18" height="18" alt="" style="display:inline-block;vertical-align:-3px;border:0;"></a>
</td></tr></table>`);

const RX = [['heart', '#FFF1F1', 'Send love'], ['fire', '#FFF4EA', 'Fired up'], ['clap', '#F3F0FF', 'Clap'], ['party', '#FFF8E2', 'Celebrate']];
const reactions = () => row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:#F6F7FA;border:1px solid #EEEFF3;border-radius:26px;padding:24px 16px;">
<p style="margin:0 0 16px 0;font-family:${FONT};font-size:15px;line-height:20px;font-weight:600;color:${INK};">Say hi back to Mylo</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr>${RX.map(([k, bg, alt]) => `<td style="padding:0 7px;"><a href="${APP}/today?react=${k}&amp;from=email" style="text-decoration:none;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="54" height="54" align="center" style="width:54px;height:54px;background:${bg};border:3px solid #FFFFFF;border-radius:30px;box-shadow:0 6px 16px rgba(15,15,31,.08);"><img src="${APP}/email/i/rx-${k}.png" width="26" height="26" alt="${alt}" style="display:block;border:0;"></td></tr></table></a></td>`).join('')}</tr></table>
<p style="margin:16px 0 0 0;font-family:${FONT};font-size:13px;line-height:18px;font-weight:500;color:${SOFT};">Tap one and it opens Mylo with your hello.</p>
</td></tr></table>`);

const code = (kind = 'copy') => row(`<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#FFFFFF;border:1px solid #E7E8EE;border-radius:20px;box-shadow:0 8px 22px rgba(15,15,31,.08);padding:16px 22px 16px 32px;font-family:${FONT};font-size:38px;line-height:44px;letter-spacing:14px;font-weight:600;color:${INK};">{{ .Token }}</td></tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:16px;"><tr>${kind === 'signin' ? `<td style="border-radius:999px;background:${INK};background-image:linear-gradient(180deg,#34343D,${INK});box-shadow:0 10px 24px rgba(15,15,31,.24);"><a href="${APP}/c?c={{ .Token }}&amp;e={{ .Email }}&amp;k=signin" style="display:inline-block;padding:15px 24px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:999px;">Sign in with one tap</a></td><td style="padding-left:10px;">` : '<td>'}<a href="${APP}/c?c={{ .Token }}&amp;k=copy" style="display:inline-block;padding:14px 22px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:600;color:${INK};text-decoration:none;border-radius:999px;background:#F2F3F7;border:1px solid #E7E8EE;"><img src="${APP}/email/i/copy.png" width="16" height="16" alt="" style="display:inline-block;vertical-align:-3px;border:0;">&nbsp;&nbsp;Copy code</a></td></tr></table>`);

const note = (icon, bg, head, body) => row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:${bg};border-radius:20px;padding:16px 18px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="36" style="width:36px;vertical-align:top;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="36" height="36" align="center" style="width:36px;height:36px;background:#FFFFFF;border-radius:12px;"><img src="${APP}/email/i/${icon}.png" width="18" height="18" alt="" style="display:block;border:0;"></td></tr></table></td>
<td style="vertical-align:top;padding-left:14px;font-family:${FONT};"><p style="margin:0;font-size:14px;line-height:20px;font-weight:600;color:${INK};">${head}</p><p style="margin:2px 0 0 0;font-size:13px;line-height:19px;font-weight:500;color:${MUTED};">${body}</p></td>
</tr></table></td></tr></table>`);

const footer = () => row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="font-family:${FONT};">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="vertical-align:middle;"><img src="${APP}/icon-192.png" width="22" height="22" alt="" style="display:block;border-radius:7px;border:0;"></td><td style="vertical-align:middle;padding-left:8px;font-size:14px;line-height:18px;font-weight:600;color:${INK};">Mylo</td></tr></table>
<p style="margin:10px 0 0 0;font-size:12px;line-height:18px;font-weight:500;color:${SOFT};"><a href="${APP}/report-a-bug" style="color:${SOFT};text-decoration:none;">Help</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="${APP}/settings" style="color:${SOFT};text-decoration:none;">Settings</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="https://www.staymylo.com" style="color:${SOFT};text-decoration:none;">staymylo.com</a></p>
<p style="margin:8px 0 0 0;font-size:12px;line-height:18px;font-weight:500;color:#A3A3AD;">You are getting this because you have a Mylo account. Mylo by Wintech Studio, Lagos.</p>
</td></tr></table>`, '8px 48px 44px 48px');

const page = (title, preview, rows) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>${title}</title>
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@500;600&display=swap" rel="stylesheet">
<style>@media (max-width:620px){.card td{padding-left:24px!important;padding-right:24px!important}.card h1{font-size:26px!important;line-height:32px!important}}</style>
</head>
<body style="margin:0;padding:0;background:#FFFFFF;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF;"><tr><td align="center" style="padding:28px 10px;">
<table role="presentation" class="card" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border:1px solid #EEEFF3;border-radius:36px;box-shadow:0 24px 64px rgba(15,15,31,.08),0 2px 6px rgba(15,15,31,.04);">
${rows.join('\n')}
</table>
</td></tr></table>
</body></html>
`;

const T = {
  'magic-link': page('Your Mylo sign-in code', '{{ .Token }} is your Mylo sign-in code.', [
    topBar(), hero(heroSupabase('code'), 210, 'Mylo waving'),
    copy(null, 'Here is your sign-in code', 'Tap the button to sign in to {{ .Email }}, or copy the code into Mylo. It only works once.'),
    code('signin'),
    note('shield-green', '#F2FBF6', 'Did not try to sign in?', 'You can ignore this email. Nobody gets into your account without this code, so never share it, not even with someone saying they are from Mylo.'),
    footer()
  ]),
  'confirm-signup': page('Confirm your email for Mylo', 'Your code to finish making your Mylo account.', [
    topBar(), hero(heroSupabase('confirm'), 210, 'Mylo waving'),
    copy('WELCOME', 'One code and you are in', 'Type this code into Mylo to confirm {{ .Email }} and finish making your account.'),
    code(),
    note('shield-green', '#F2FBF6', 'Did not sign up?', 'You can ignore this email. No account is made without this code.'),
    footer()
  ]),
  'change-email': page('Confirm your new email', 'Your code to move your Mylo account to a new email.', [
    topBar(), hero(heroSupabase('email'), 210, 'Mylo waving'),
    copy(null, 'Confirm your new email', 'Type this code into Mylo to move your account to {{ .NewEmail }}.'),
    code(),
    note('shield-amber', '#FFF9EC', 'Not you?', 'Ignore this email and your account stays on the email it uses now.'),
    footer()
  ]),
  'reauthentication': page('Confirm it is you', '{{ .Token }} is your code to change your Mylo password.', [
    topBar(), hero(heroSupabase('password'), 210, 'Mylo waving'),
    copy(null, 'Confirm it is you', 'You asked to change your Mylo password. Copy this code into Mylo to finish.'),
    code(),
    note('shield-amber', '#FFF9EC', 'Not you?', 'Ignore this email and your password stays the same. Do not share this code with anyone.'),
    footer()
  ]),
  'reset-password': page('Reset your Mylo password', 'Pick a new password for Mylo.', [
    topBar(), hero(heroSupabase('password'), 210, 'Mylo waving'),
    copy(null, 'Reset your password', 'Tap the button to pick a new password for {{ .Email }}.'),
    button('{{ .ConfirmationURL }}', 'Pick a new password'),
    note('shield-amber', '#FFF9EC', 'Not you?', 'Ignore this email and your password stays the same.'),
    footer()
  ]),
  welcome: page('Welcome to Mylo, {{name}}', 'You are in. Welcome to Mylo.', [
    topBar(), hero(heroOwn('welcome'), 260, 'Your Mylo waving hello'),
    copy('WELCOME', 'Welcome to Mylo, {{name}}', 'Mylo is where your goals live, with the people who keep you going. Here is how to start.'),
    features([['target', 'Set a goal that sticks', 'Daily tasks, streaks and a photo when you tick one off.'], ['users', 'Open a room', 'Bring your people in. Everyone sees the progress.'], ['camera', 'Share a check-in', 'Your proof photos show up for your room to react to.']]),
    button(`${APP}/today`, 'Open Mylo'), reactions(), footer()
  ]),
  thanks: page('Mylo is live, and you helped build it', 'A thank you from all of us at Mylo.', [
    topBar(), hero(`${APP}/mail/hero/thanks.gif?u={{ contact.USERNAME }}`, 300, 'Your own Mylo waving, with the words thank you'),
    copy(null, 'Dear {{ contact.FIRSTNAME }},', 'Mylo is live, and you are a big part of why.'),
    letter([
      'You came in when things were still breaking. You tried it anyway, and you stayed. We are so happy to finally launch this, and we did not get here alone.',
      'We are past the testing phase now, but your voice still comes first. If anything bothers you, tell us and it goes to the top of our list. The people who helped, in big ways and small ones, will get a reward as Mylo grows. We will not forget you.',
      'There is a letter waiting for you inside Mylo. It has a stamp with your own Mylo on it, yours to save and post.'
    ]),
    button(`${APP}/letter`, 'Open your letter'),
    letter(['And if you know someone who keeps saying they will start in January, bring them in. Mylo is better with your people.',
      `Something not working? <a href="${APP}/report-a-bug" style="color:${INK};">Tell us here</a> and it goes to the top of our list.${IG ? ` You can message us on Instagram too, <a href="https://www.instagram.com/${IG}/" style="color:${INK};">@${IG}</a>.` : ''}`,
      `Thank you for believing in us early.<br><br>With love,<br><b style="font-weight:600;color:${INK};">Mylo and everyone at Wintech Studio</b>`]),
    footer()
  ]),
  launch: page('Mylo is live', 'Mylo is live. Your room is waiting.', [
    topBar(), hero(heroOwn('launch'), 300, 'Your Mylo waving hello'),
    copy('IT IS HERE', 'Mylo is live. Your room is waiting, {{name}}.', 'Thanks for waiting with us. Everything you signed up for is open now, so jump in and bring your people.'),
    features([['users', 'Rooms with your people', 'Group goals, chats and nicknames.'], ['camera', 'Check-ins', 'See the proof photos from every ticked task.'], ['gamepad', 'Games and replays', 'Chess, Scrabble and Colour Rush, with replays.']]),
    button(`${APP}/today`, 'Open Mylo'), reactions(), footer()
  ])
};

for (const [name, html] of Object.entries(T)) writeFileSync(join(here, `${name}.html`), html);
console.log(Object.keys(T).join(', '));
