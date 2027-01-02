import { z } from 'zod';
import { sendMail } from './_lib/mail.js';

/* POST /api/inquiry  { name, contact, need, more? }
   "Want one like this?" in the Wintech Studio room. Goes to Wintech's inbox,
   and a reply to it goes straight to the person when they left an email.
   If the mail is not accepted this says so, and the page offers WhatsApp
   with their words already typed, so nobody is told it was sent when it wasn't. */
const TO = process.env.INQUIRY_EMAIL || 'hello@wintechstudio.com';
const Body = z.object({
  name: z.string().trim().min(1).max(120),
  contact: z.string().trim().min(5).max(200),
  need: z.string().trim().max(60).optional(),
  more: z.string().trim().max(3000).optional(),
  company: z.string().optional()                // the honeypot
});
const hits = new Map();
function overLimit(ip) {
  const now = Date.now(), recent = (hits.get(ip) || []).filter(t => now - t < 36e5);
  recent.push(now); hits.set(ip, recent); if (hits.size > 5000) hits.clear();
  return recent.length > 5;
}
const line = s => s.replace(/[\r\n]+/g, ' ');

export async function POST(req) {
  let raw;
  try { raw = await req.json(); } catch { return Response.json({ error: 'bad request' }, { status: 400 }); }
  if (typeof raw?.company === 'string' && raw.company.trim()) return Response.json({ status: 'ok' });
  const p = Body.safeParse(raw);
  if (!p.success) return Response.json({ error: 'invalid' }, { status: 400 });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (overLimit(ip)) return Response.json({ error: 'slow down' }, { status: 429 });
  const { name, contact, need, more } = p.data;
  const email = z.string().email().safeParse(contact).success ? contact : undefined;
  const sent = await sendMail({
    to: TO, replyTo: email,
    subject: `New inquiry from the Mylo site: ${line(name)}`,
    text: [`Name: ${name}`, `Contact: ${contact}`, `Needs: ${need || 'Not said'}`, '', more || 'No details given.'].join('\n')
  });
  return sent ? Response.json({ status: 'ok' }) : Response.json({ error: 'not sent' }, { status: 502 });
}
