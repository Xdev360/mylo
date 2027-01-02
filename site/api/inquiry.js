import { z } from 'zod';
import { sendMail } from './_lib/mail.js';
import { ANON_KEY, SUPABASE_URL } from './_lib/supabase.js';

/* POST /api/inquiry  { name, contact, need, more? }
   "Want one like this?" in the Wintech Studio room. Saved first, in
   the admin's reports list (bug_reports, kind "inquiry"), then emailed to
   Wintech once a mail key is set; a reply goes straight to the person.
   If it was neither saved nor sent this says so, and the page offers WhatsApp
   with their words already typed, so nobody is told it arrived when it didn't. */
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
async function save(detail) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/file_bug_report`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: ANON_KEY, authorization: `Bearer ${ANON_KEY}` },
      body: JSON.stringify({ p_username: null, p_area: 'Wintech inquiry', p_kind: 'inquiry', p_detail: detail.slice(0, 2000), p_agent: null })
    });
    if (!res.ok) console.error('inquiry not saved', res.status, await res.text().catch(() => ''));
    return res.ok;
  } catch (err) { console.error('inquiry not saved', err); return false; }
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
  const text = [`Name: ${name}`, `Contact: ${contact}`, `Needs: ${need || 'Not said'}`, '', more || 'No details given.'].join('\n');
  const [saved, sent] = await Promise.all([
    save(text),
    sendMail({ to: TO, replyTo: email, subject: `New inquiry from the Mylo site: ${line(name)}`, text })
  ]);
  return saved || sent ? Response.json({ status: 'ok' }) : Response.json({ error: 'not sent' }, { status: 502 });
}
