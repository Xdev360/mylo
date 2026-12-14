// Mylo push: sends Web Push notifications to people's phones (RFC 8291 + VAPID).
//
//   { action: 'init' }   makes the VAPID key pair once and keeps it in
//                        push_config (no app user can read that table);
//                        answers the public key only.
//   { action: 'send', secret, users, title, body, url, tag }
//                        called by the database (push_send); the secret is the
//                        hook secret the database made, checked here.
//
// The function reads the table with the service role key Supabase gives every
// edge function; it is never written down anywhere.

const URL_ = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };

const enc = new TextEncoder();
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}
type Config = { vapid_public: string | null; vapid_private: JsonWebKey | null; hook_secret: string };
const config = async () => ((await db('push_config?id=eq.1&select=vapid_public,vapid_private,hook_secret')) as Config[])[0];

async function ensureKeys(c: Config) {
  if (c.vapid_public && c.vapid_private) return c;
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  const pub = b64u(await crypto.subtle.exportKey('raw', kp.publicKey));
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  await db('push_config?id=eq.1&vapid_public=is.null', { method: 'PATCH', body: JSON.stringify({ vapid_public: pub, vapid_private: priv }), headers: { Prefer: 'return=minimal' } });
  return await config();
}

async function vapidHeader(endpoint: string, c: Config) {
  const aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:hello@staymylo.com' })));
  const key = await crypto.subtle.importKey('jwk', c.vapid_private!, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${c.vapid_public}`;
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}

// RFC 8291: the message, encrypted for this one browser (aes128gcm).
async function encrypt(payload: Uint8Array, p256dh: string, auth: string) {
  const ua = unb64u(p256dh); const secret = unb64u(auth);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(secret, shared, cat(enc.encode('WebPush: info\0'), ua, as), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(payload, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return cat(salt, rs, new Uint8Array([as.length]), as, ct);
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const msg = await req.json();
    let c = await config();
    if (msg.action === 'init') {
      c = await ensureKeys(c);
      return Response.json({ publicKey: c.vapid_public }, { headers: CORS });
    }
    if (msg.action !== 'send') return new Response('unknown action', { status: 400, headers: CORS });
    if (!msg.secret || msg.secret !== c.hook_secret) return new Response('no', { status: 403, headers: CORS });
    c = await ensureKeys(c);
    const users = (msg.users as string[]).filter(u => /^[0-9a-f-]{36}$/i.test(u));
    if (!users.length) return Response.json({ sent: 0 });
    const all = await db(`push_subscriptions?user_id=in.(${users.join(',')})&select=endpoint,p256dh,auth,tz,prefs`) as { endpoint: string; p256dh: string; auth: string; tz: string; prefs: Record<string, boolean> }[];
    // Each phone's choices: task reminders on or off, and quiet hours 22:00 to 07:00 for everything else.
    const tag = String(msg.tag ?? '');
    const subs = all.filter(s => {
      const p = s.prefs ?? {};
      if (tag.startsWith('task-') && p.task === false) return false;
      // Quiet hours hold chats and friends, never a reminder the person timed themselves.
      if (p.quiet !== false && !tag.startsWith('task-')) {
        const h = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: s.tz || 'Africa/Lagos' }).format(new Date()));
        if (h >= 22 || h < 7) return false;
      }
      return true;
    });
    const payload = enc.encode(JSON.stringify({ title: msg.title, body: msg.body, url: msg.url, tag: msg.tag }));
    let sent = 0; const report: { host: string; status: number | string; why?: string }[] = [];
    await Promise.all(subs.map(async s => {
      try {
        const r = await fetch(s.endpoint, {
          method: 'POST',
          headers: { Authorization: await vapidHeader(s.endpoint, c), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal' },
          body: await encrypt(payload, s.p256dh, s.auth)
        });
        const why = r.ok ? '' : (await r.text()).slice(0, 200);
        // Gone, or made with an older server key: the phone makes a new one next time Mylo opens.
        if (r.status === 404 || r.status === 410 || (r.status === 403 && /VAPID/i.test(why))) await db(`push_subscriptions?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' });
        else if (r.ok) sent++;
        report.push({ host: new URL(s.endpoint).host, status: r.status, why: why || undefined });
      } catch (e) { report.push({ host: new URL(s.endpoint).host, status: 'error', why: String(e).slice(0, 200) }); }
    }));
    return Response.json({ sent, held: all.length - subs.length, report });
  } catch (e) {
    return new Response(String(e), { status: 500, headers: CORS });
  }
});
