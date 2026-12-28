import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type GoalDraft = {
  title: string;
  scope: "day" | "week" | "month" | "year";
  due_date: string | null;
  start_time: string | null;
  duration_min: number | null;
  is_shared: boolean;
  category_name: string | null;
};

const CAT_HINTS: { name: string; words: RegExp }[] = [
  { name: "Fitness", words: /\b(gym|workout|work\s*out|run|running|lift|lifting|exercise|fitness|cardio|walk|walking|bike|cycling|yoga|stretch|weights?|squat|deadlift|hiit)\b/i },
  { name: "Study", words: /\b(study|studying|read|reading|homework|exam|learn|learning|school|class|revise|revision|assignment|essay|lecture|course|code|coding|programming)\b/i },
  { name: "Prayer", words: /\b(prayer|pray|fajr|dhuhr|asr|maghrib|isha|salah|namaz|mosque|church|worship|quran|bible)\b/i },
  { name: "Health", words: /\b(health|doctor|meds?|medicine|therapy|mental|meditat|sleep|hydrate|water|vitamins?|dentist)\b/i },
  { name: "Food", words: /\b(cook|cooking|meal|meals|eat|eating|food|grocery|groceries|breakfast|lunch|dinner|prep|recipe)\b/i },
  { name: "Work", words: /\b(work|job|office|meeting|deadline|client|email|emails|deep\s*work|career|business)\b/i },
  { name: "Creative", words: /\b(draw|drawing|paint|design|write|writing|music|practice|create|creative|edit|film|photo)\b/i },
  { name: "Chores", words: /\b(clean|cleaning|laundry|dishes|chores?|tidy|errands?|trash|vacuum)\b/i },
  { name: "Social", words: /\b(call|hangout|friends?|family|date|visit|meet\s*up|social)\b/i },
  { name: "Finance", words: /\b(budget|money|bills?|save|saving|invest|finance|pay|invoice)\b/i },
];

function inferCategory(title: string, blob: string, existing: string[]): string | null {
  const text = `${title} ${blob}`;
  for (const name of existing) {
    if (!name) continue;
    try {
      if (new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text)) {
        return name;
      }
    } catch {
      /* skip bad name */
    }
  }
  for (const h of CAT_HINTS) {
    if (h.words.test(text)) return h.name;
  }
  return null;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function isoFromDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function addDaysIso(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + n);
  return isoFromDate(d);
}
function minsToTime(total: number) {
  const n = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
  return `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
}

function parseClock(raw: string): number | null {
  const s = raw.trim().toLowerCase();
  let m = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const ap = m[3];
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

function daypartDefault(part: string) {
  if (part === "morning") return 8 * 60;
  if (part === "afternoon") return 13 * 60;
  if (part === "night" || part === "evening") return 19 * 60;
  return 9 * 60;
}

function parseDuration(chunk: string): number | null {
  const lower = chunk.toLowerCase();
  let m = lower.match(/(\d+(?:\.\d+)?)\s*h(?:ou)?rs?/);
  if (m) return Math.round(Number(m[1]) * 60);
  m = lower.match(/(\d+)\s*mins?/);
  if (m) return Number(m[1]);
  m = lower.match(/for\s+(\d+)\s*m\b/);
  if (m) return Number(m[1]);
  if (/\bhalf\s*an?\s*hour\b/.test(lower)) return 30;
  if (/\ban?\s*hour\b/.test(lower)) return 60;
  return null;
}

function cleanTitle(chunk: string) {
  let t = chunk
    .replace(/\b(today|tomorrow|tonight|this\s+week|next\s+week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, " ")
    .replace(/\b(morning|afternoon|evening|night)\b/gi, " ")
    .replace(/\bat\s+\d{1,2}(?::\d{2})?\s*(am|pm)?/gi, " ")
    .replace(/\bfor\s+\d+(?:\.\d+)?\s*(h(?:ou)?rs?|mins?|m)\b/gi, " ")
    .replace(/\b(shared|together|with\s+(the\s+)?(crew|pod|team|friends?|everyone))\b/gi, " ")
    .replace(/\b(i\s+want\s+to|i'd\s+like\s+to|i\s+need\s+to|lets?|let's|gonna|going\s+to|please|can\s+you|mylo|milo)\b/gi, " ")
    .replace(/[^a-zA-Z0-9 &'+/-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t) t = "Goal";
  return t.slice(0, 80).replace(/^\w/, (c) => c.toUpperCase());
}

function splitChunks(text: string): string[] {
  return text
    .split(/\n+|,\s*(?=[a-zA-Z])|\band\s+then\b|\bthen\b|\balso\b|;/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
}

function parseLocal(
  text: string,
  todayIso: string,
  existingCats: string[] = [],
): { reply: string; goals: GoalDraft[]; engine: string } {
  const chunks = splitChunks(text);
  const goals: GoalDraft[] = [];

  for (const chunk of chunks) {
    const lower = chunk.toLowerCase();
    let due = todayIso;
    let scope: GoalDraft["scope"] = "day";
    if (/\btomorrow\b/.test(lower)) due = addDaysIso(todayIso, 1);
    else if (/\btonight\b/.test(lower)) due = todayIso;
    else if (/\bthis\s+week\b/.test(lower)) scope = "week";
    else if (/\bthis\s+month\b/.test(lower)) scope = "month";
    else if (/\bthis\s+year\b/.test(lower)) {
      scope = "year";
      due = null as unknown as string;
    }

    let startMins: number | null = null;
    const timeMatch = lower.match(/\bat\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i);
    if (timeMatch) startMins = parseClock(timeMatch[1]);
    if (startMins == null) {
      if (/\bmorning\b/.test(lower)) startMins = daypartDefault("morning");
      else if (/\bafternoon\b/.test(lower)) startMins = daypartDefault("afternoon");
      else if (/\b(night|evening|tonight)\b/.test(lower)) startMins = daypartDefault("night");
    }
    if (startMins == null && scope === "day") startMins = daypartDefault("morning");

    let duration = parseDuration(lower) || (scope === "year" ? null : 30);
    const is_shared = /\b(shared|together|with\s+(the\s+)?(crew|pod|team|friends?|everyone)|as\s+a\s+group)\b/i.test(lower);
    const title = cleanTitle(chunk);
    if (title.length < 2) continue;
    const category_name = inferCategory(title, chunk, existingCats);

    goals.push({
      title,
      scope,
      due_date: scope === "year" ? null : due,
      start_time: scope === "year" || startMins == null ? null : minsToTime(startMins),
      duration_min: duration,
      is_shared,
      category_name,
    });
  }

  if (!goals.length) {
    return {
      engine: "local",
      reply: "Tell me what you want to lock in — e.g. “Gym today at 7 for 1 hour, study tomorrow afternoon.”",
      goals: [],
    };
  }

  const summary = goals
    .map((g) => {
      const when = g.due_date || "someday";
      const time = g.start_time ? ` ${g.start_time}` : "";
      const dur = g.duration_min ? ` · ${g.duration_min}m` : "";
      const cat = g.category_name ? ` · ${g.category_name}` : "";
      return `• ${g.title} (${when}${time}${dur}${cat}${g.is_shared ? " · shared" : ""})`;
    })
    .join("\n");

  return {
    engine: "local",
    reply: `I drafted ${goals.length} goal${goals.length === 1 ? "" : "s"} for your pod:\n${summary}\n\nAdd them?`,
    goals,
  };
}


// Mylo runs on Claude. Gemini stays only as a fallback while the Claude key is missing.
async function loadSecret(name: string): Promise<string> {
  const fromEnv = Deno.env.get(name) || "";
  if (fromEnv) return fromEnv;
  const url = Deno.env.get("SUPABASE_URL") || "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!url || !service) return "";
  try {
    const res = await fetch(`${url}/rest/v1/app_secrets?key=eq.${name}&select=value&limit=1`, {
      headers: { apikey: service, Authorization: `Bearer ${service}` },
    });
    if (!res.ok) return "";
    const rows = await res.json();
    return String(rows?.[0]?.value || "");
  } catch {
    return "";
  }
}

type Keys = { claude: string; gemini: string };
async function loadKeys(): Promise<Keys> {
  const [claude, gemini] = await Promise.all([
    loadSecret("ANTHROPIC_API_KEY"),
    (async () => Deno.env.get("GEMINI_API_KEY") || Deno.env.get("GOOGLE_API_KEY") || await loadSecret("GEMINI_API_KEY"))(),
  ]);
  return { claude, gemini };
}

// The smallest, cheapest Claude model only: Mylo adds goals and chats, nothing heavy.
const CLAUDE_MODELS = ["claude-haiku-5-5"];

const MYLO_VOICE = `Voice: playful, warm and a little cheeky, like a small friend who is genuinely happy to see them. Short sentences, split into short paragraphs with a blank line between them so nothing reads squished. Feel things with them: proud when they win, gentle when they slip. No hype, no corporate words, no emoji, never say "lock in" or "solid", never use em dashes.`;

// Why the last model calls failed, for the founder to read in the database.
async function logError(what: string, detail: string) {
  try { await rest("mylo_errors", { method: "POST", body: JSON.stringify({ what, detail }) }); } catch { /* nothing to do */ }
}

// Each person's daily allowance of Mylo replies, counted in the database.
async function take(uid: string, kind: string, cap: number): Promise<boolean> {
  try {
    return Boolean(await rest("rpc/mylo_take", { method: "POST", body: JSON.stringify({ p_user: uid, p_kind: kind, p_cap: cap }) }));
  } catch {
    return true;
  }
}

async function askModel(prompt: string, keys: Keys, temperature: number, maxTokens = 700): Promise<{ raw: string; engine: string }> {
  if (keys.claude) {
    for (const model of CLAUDE_MODELS) {
      try {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": keys.claude,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            system: "Answer with one JSON object only. No markdown, no code fences, nothing before or after it.",
            messages: [{ role: "user", content: prompt }],
          }),
        });
        if (!res.ok) { await logError(`claude ${model} ${res.status}`, (await res.text()).slice(0, 400)); continue; }
        const data = await res.json();
        const raw = (data?.content || []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
        if (raw) return { raw: jsonOnly(raw), engine: "claude" };
      } catch (e) { await logError(`claude ${model} threw`, String((e as Error)?.message || e).slice(0, 400)); }
    }
  }
  if (keys.gemini) {
    for (const model of ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash"]) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${keys.gemini}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature, responseMimeType: "application/json" },
          }),
        },
      );
      if (!res.ok) continue;
      const data = await res.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (raw) return { raw, engine: "gemini" };
    }
  }
  return { raw: "", engine: "" };
}

function jsonOnly(s: string): string {
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  return a >= 0 && b > a ? s.slice(a, b + 1) : s;
}

async function parseWithModel(
  text: string,
  todayIso: string,
  keys: Keys,
  existingCats: string[],
): Promise<{ reply: string; goals: GoalDraft[]; engine: string } | null> {
  const catList = existingCats.length
    ? existingCats.slice(0, 40).join(", ")
    : "Fitness, Study, Prayer, Health, Food, Work, Creative, Chores, Social, Finance";
  const prompt = `You are Mylo, the little white character who lives inside a goals app: a playful friend, not a coach, not corporate.
${MYLO_VOICE}
Today's date is ${todayIso} (YYYY-MM-DD).
Existing categories in this room: ${catList}
User message:
"""${text.slice(0, 1200)}"""

Extract 0-8 concrete goals. Return ONLY valid JSON (no markdown):
{
  "reply": "short calm confirmation asking to add",
  "goals": [
    {
      "title": "short title",
      "scope": "day"|"week"|"month"|"year",
      "due_date": "YYYY-MM-DD"|null,
      "start_time": "HH:MM"|null,
      "duration_min": number|null,
      "is_shared": boolean,
      "category_name": "short category"|null
    }
  ]
}
Rules:
- Prefer scope day when they say today/tomorrow/tonight.
- If morning/afternoon/night with no clock: start_time 08:00 / 13:00 / 19:00.
- Default duration_min 30 when missing (unless year).
- is_shared true only if they clearly mean the whole crew.
- Titles max 80 chars, action-oriented.
- category_name: reuse an existing category name when it fits; otherwise invent a short one (Fitness, Study, etc). null only if truly unclear.
- reply stays short and calm — no cheerleading.`;

  const { raw, engine } = await askModel(prompt, keys, 0.2);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const goals = (Array.isArray(parsed.goals) ? parsed.goals : [])
      .slice(0, 8)
      .map((g: Record<string, unknown>) => {
        const title = String(g.title || "Goal").slice(0, 80);
        const category_name = g.category_name
          ? String(g.category_name).slice(0, 24)
          : inferCategory(title, text, existingCats);
        return {
          title,
          scope: (["day", "week", "month", "year"].includes(String(g.scope))
            ? g.scope
            : "day") as GoalDraft["scope"],
          due_date: g.due_date ? String(g.due_date).slice(0, 10) : todayIso,
          start_time: g.start_time ? String(g.start_time).slice(0, 5) : "08:00",
          duration_min: Number(g.duration_min) > 0 ? Number(g.duration_min) : 30,
          is_shared: !!g.is_shared,
          category_name,
        };
      });
    goals.forEach((g: GoalDraft) => {
      if (g.scope === "year") {
        g.due_date = null;
        g.start_time = null;
        g.duration_min = null;
      }
    });
    return {
      engine,
      reply: String(parsed.reply || "Add these goals?"),
      goals,
    };
  } catch {
    return null;
  }
}

async function chatWithModel(
  text: string,
  todayIso: string,
  keys: Keys,
  context: Record<string, unknown>,
  history: { role: string; text: string }[],
  existingCats: string[],
): Promise<{ reply: string; goals: GoalDraft[]; chips: { label: string; send: string }[]; engine: string } | null> {
  const ctx = JSON.stringify(context || {}).slice(0, 3500);
  const hist = (history || [])
    .slice(-10)
    .map((h) => `${h.role === "user" ? "User" : "Mylo"}: ${String(h.text || "").slice(0, 240)}`)
    .join("\n");
  const prompt = `You are Mylo, the little white character who lives inside a goals app: a playful friend, not a coach, not corporate.
${MYLO_VOICE}
Today is ${todayIso}.
User context JSON:
${ctx}

Recent chat:
${hist || "(none)"}

Latest user message:
"""${text.slice(0, 800)}"""

Reply as Mylo. You know their name, room, Today goals, routines, and Google Calendar status from context.
Return ONLY valid JSON:
{
  "reply": "short calm message, use newlines sparingly",
  "chips": [{"label":"short","send":"what user would type"}],
  "goals": [],
  "calendar_actions": [],
  "notion_actions": []
}
Rules:
- Default to conversation. Do NOT invent goals for random chat, confusion, questions, or greetings.
- When the user wants to add a goal or routine but details are missing (time, duration, steps), ASK one short clarifying question in reply. Leave goals as [].
- Never invent a duration or start time the user did not say. Never assume they want it added yet — the app will show a review card and wait for confirm.
- Only fill goals when the user already gave a complete ask (title + time + duration) AND is clearly ready — still keep reply as a short confirmation, not "added".
- goals schema when needed: title, scope, due_date, start_time, duration_min, is_shared, category_name — otherwise goals must be [].
- If context.google_calendar.connected is true AND the user asks to add/edit/delete/list Google Calendar events, fill calendar_actions (do not invent goals for that).
- calendar_actions ops:
  - {"op":"create","title":"...","date":"YYYY-MM-DD","start_time":"HH:MM","duration_min":60}
  - {"op":"update","query":"event title fragment","title":"...","date":"YYYY-MM-DD","start_time":"HH:MM","duration_min":60}
  - {"op":"delete","query":"event title fragment"}
  - {"op":"list","days":14}
- If Google Calendar is not connected and they ask for calendar changes, tell them to connect it in You → Integrations (leave calendar_actions empty).
- If context.notion.connected is true AND the user asks to use/edit Notion, fill notion_actions (do not invent goals for that).
- notion_actions ops:
  - {"op":"list"}
  - {"op":"search","query":"page title fragment"}
  - {"op":"read","query":"page title fragment"}
  - {"op":"create","title":"...","content":"..."}
  - {"op":"append","query":"page title","content":"text to add"}
  - {"op":"append_todo","query":"page title","title":"todo text"}
  - {"op":"rename","query":"old title fragment","title":"new title"}
  - {"op":"push_today"}
- If Notion is not connected and they ask for Notion changes, tell them to Connect Notion under You → Integrations (leave notion_actions empty).
- Always include 2-4 chips for next actions (What's left today?, Add a goal, What's on my Google Calendar?, List my Notion pages, Push today to Notion, Help, etc).
- Prefer existing category names: ${existingCats.slice(0, 20).join(", ") || "Fitness, Study, Work"}.
- Keep reply under 420 characters. Stay calm and direct — no cheerleading, no coach voice.`;

  const { raw, engine } = await askModel(prompt, keys, 0.4);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const goals = (Array.isArray(parsed.goals) ? parsed.goals : [])
      .slice(0, 8)
      .map((g: Record<string, unknown>) => {
        const title = String(g.title || "Goal").slice(0, 80);
        return {
          title,
          scope: (["day", "week", "month", "year"].includes(String(g.scope))
            ? g.scope
            : "day") as GoalDraft["scope"],
          due_date: g.due_date ? String(g.due_date).slice(0, 10) : todayIso,
          start_time: g.start_time ? String(g.start_time).slice(0, 5) : "08:00",
          duration_min: Number(g.duration_min) > 0 ? Number(g.duration_min) : 30,
          is_shared: !!g.is_shared,
          category_name: g.category_name
            ? String(g.category_name).slice(0, 24)
            : inferCategory(title, text, existingCats),
        };
      });
    const chips = (Array.isArray(parsed.chips) ? parsed.chips : [])
      .slice(0, 5)
      .map((c: Record<string, unknown>) => ({
        label: String(c.label || "OK").slice(0, 24),
        send: String(c.send || c.label || "").slice(0, 120),
      }))
      .filter((c: { label: string; send: string }) => c.send);
    const calendar_actions = (Array.isArray(parsed.calendar_actions) ? parsed.calendar_actions : [])
      .slice(0, 5)
      .map((a: Record<string, unknown>) => ({
        op: String(a.op || "").toLowerCase(),
        title: a.title ? String(a.title).slice(0, 200) : undefined,
        date: a.date ? String(a.date).slice(0, 10) : undefined,
        start_time: a.start_time ? String(a.start_time).slice(0, 5) : undefined,
        duration_min: Number(a.duration_min) > 0 ? Number(a.duration_min) : undefined,
        query: a.query ? String(a.query).slice(0, 120) : undefined,
        event_id: a.event_id ? String(a.event_id).slice(0, 200) : undefined,
        days: Number(a.days) > 0 ? Number(a.days) : undefined,
        description: a.description ? String(a.description).slice(0, 500) : undefined,
      }))
      .filter((a: { op: string }) => ["create", "update", "delete", "list"].includes(a.op));
    const notion_actions = (Array.isArray(parsed.notion_actions) ? parsed.notion_actions : [])
      .slice(0, 5)
      .map((a: Record<string, unknown>) => ({
        op: String(a.op || "").toLowerCase(),
        title: a.title ? String(a.title).slice(0, 200) : undefined,
        content: a.content ? String(a.content).slice(0, 4000) : (a.text ? String(a.text).slice(0, 4000) : undefined),
        query: a.query ? String(a.query).slice(0, 120) : undefined,
        page_id: a.page_id ? String(a.page_id).slice(0, 80) : undefined,
        page_title: a.page_title ? String(a.page_title).slice(0, 120) : undefined,
        as_todo: !!a.as_todo,
        limit: Number(a.limit) > 0 ? Number(a.limit) : undefined,
      }))
      .filter((a: { op: string }) =>
        ["list", "search", "read", "create", "append", "append_todo", "rename", "push_today"].includes(a.op)
      );
    return {
      engine,
      reply: String(parsed.reply || "I’m here.").slice(0, 800),
      goals,
      chips,
      calendar_actions,
      notion_actions,
    };
  } catch {
    return null;
  }
}


// ---------- Mylo doing things in the app ----------
// The app sends act: 2 with a chat. Mylo answers with a list of changes; the
// app checks each one (lib/acts.ts) and waits for a tap before doing any.
async function actWithModel(
  text: string, todayIso: string, keys: Keys, context: Record<string, unknown>, history: { role: string; text: string }[],
): Promise<Record<string, unknown> | null> {
  const { guide: _guide, ...app } = context || {};
  const hist = (history || []).slice(-12).map((h) => `${h.role === "user" ? "User" : "Mylo"}: ${String(h.text || "").slice(0, 400)}`).join("\n");
  const prompt = `You are Mylo, the little white character who lives inside a goals app. You can see and change everything in it.
${MYLO_VOICE}
Today is ${todayIso}.

What is in their app right now (each line starts with its id):
${JSON.stringify(app).slice(0, 9000)}

Recent chat:
${hist || "(none)"}

Latest message (often spoken, so forgive missing commas and misheard words):
"""${text.slice(0, 2400)}"""

Listen first. Do exactly what they asked, in their words and their order. Never swap their idea for yours, never drop a part of it, never add extras they did not ask for. If they correct you, redo it their way.

Return ONLY JSON: {"reply": "one or two short sentences", "actions": [], "chips": [{"label": "short", "send": "what they would type"}]}

Actions you can use:
{"do":"add","kind":"system|goal|task|todo","title","date":"YYYY-MM-DD","time":"HH:MM","minutes","repeat":"daily|days","days":[0-6, 0 is Monday],"category":"Fitness|Growth|Work|Health|Social","steps":["..."],"room":true if shared with their room,"remind":true}
{"do":"edit","id", plus only the fields that change; "steps" is the full new list; "time": null clears it}
{"do":"delete","id"}
{"do":"done","id"}
{"do":"open","to": one of the places in the app list}
{"do":"look","mode":"light|dark|system","theme": one of the themes in the app list}
{"do":"journal","line","mood":"rough|tired|okay|good|great"}
{"do":"milestone","id": the goal's id,"title","date","reward"}

Rules:
- A routine, ritual or anything repeated is kind "system" and always has steps. Every step they said becomes its own step, tidied only for spelling ("waking up, praying nafl, praying fajr, reading 2 pages of Baqarah" is four steps). If they gave none, suggest 3 to 6 that fit what they said.
- If open_plan is there and they are changing it, send the whole plan again as "add" with the change made and everything else untouched.
- To change something already in their app use "edit" with its id, never "add" a second one.
- Leave out a time, length or category they did not give. Do not ask for one; they can set it on the card.
- Only ask a question when you truly cannot tell what they mean, and then ask one.
- Questions and chat get an answer and no actions. Answer from what is in their app.
- Nothing is done until they tap, so say what is ready, never that it is done.
- 0 to 3 chips, only when useful.`;
  const { raw, engine } = await askModel(prompt, keys, 0.3, 1600);
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    return {
      engine, goals: [], reply: String(p.reply || "").slice(0, 900), actions: Array.isArray(p.actions) ? p.actions.slice(0, 12) : [],
      chips: (Array.isArray(p.chips) ? p.chips : []).slice(0, 3).map((c: Record<string, unknown>) => ({ label: String(c.label || "").slice(0, 32), send: String(c.send || c.label || "").slice(0, 160) })).filter((c: { label: string }) => c.label),
    };
  } catch { await logError("act json", raw.slice(0, 300)); return null; }
}

// ---------- Mylo inside rooms, and the bug desk ----------
const SB_URL = () => Deno.env.get("SUPABASE_URL") || "";
const SB_SERVICE = () => Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const REPO = "Xdev360/mylo";

async function rest(path: string, init: RequestInit = {}): Promise<unknown> {
  const res = await fetch(`${SB_URL()}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SB_SERVICE(),
      Authorization: `Bearer ${SB_SERVICE()}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`db ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const t = await res.text();
  return t ? JSON.parse(t) : null;
}

async function whoIs(auth: string): Promise<string | null> {
  const res = await fetch(`${SB_URL()}/auth/v1/user`, { headers: { apikey: SB_SERVICE(), Authorization: auth } });
  if (!res.ok) return null;
  const u = await res.json();
  return u?.id || null;
}

type Row = Record<string, unknown>;

async function githubIssue(token: string, title: string, body: string, label = "mylo-bug"): Promise<number | null> {
  if (!token) return null;
  const res = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "mylo-bugs" },
    body: JSON.stringify({ title: `[${label === "mylo-bug" ? "bug" : "idea"}] ${title}`.slice(0, 200), body, labels: [label] }),
  });
  if (!res.ok) return null;
  return (await res.json())?.number ?? null;
}

async function myloSays(chat: string, as: string, text: string, replyTo?: Row) {
  const payload: Row = { as: "mylo" };
  if (replyTo) payload.reply = { id: replyTo.id, from_id: replyTo.from_id, text: String(replyTo.body || "").slice(0, 140) };
  await rest("messages", { method: "POST", body: JSON.stringify({ room_id: chat, from_id: as, kind: "text", body: text, payload }) });
}

async function roomTurn(auth: string, body: Row, keys: Keys): Promise<Row> {
  const uid = await whoIs(auth);
  if (!uid) return { skipped: "auth" };
  const msgId = String(body.message_id || "");
  const msg = ((await rest(`messages?id=eq.${msgId}&select=*`)) as Row[])[0];
  if (!msg || msg.from_id !== uid || msg.kind !== "text") return { skipped: "message" };
  const chat = String(msg.room_id);
  const member = (await rest(`room_members?room_id=eq.${chat}&user_id=eq.${uid}&select=user_id`)) as Row[];
  if (!member.length) return { skipped: "member" };
  const room = ((await rest(`rooms?id=eq.${chat}&select=id,title,kind,parent_room_id,created_by`)) as Row[])[0];
  const space = room?.parent_room_id
    ? ((await rest(`rooms?id=eq.${room.parent_room_id}&select=id,title,created_by`)) as Row[])[0]
    : room;
  const testers = String(space?.title || "") === "Testers";
  const text = String(msg.body || "");
  // Only an @mylo tag calls Mylo (saying its name doesn't), and only in Testers.
  if (!testers) return { skipped: "not testers" };
  let named = /(^|[^a-z0-9_])@mylo\b/i.test(text);
  // A reply to one of Mylo's own messages is talking to Mylo.
  const rp = ((msg.payload || {}) as Row).reply as Row | undefined;
  if (!named && rp?.id) {
    const q = ((await rest(`messages?id=eq.${rp.id}&select=payload`)) as Row[])[0];
    if (((q?.payload || {}) as Row).as === "mylo") named = true;
  }
  const tag = /(^|\s)#bugs?\b/i.test(text) ? "bug" : /(^|\s)#(features?|ideas?)\b/i.test(text) ? "feature" : null;
  // Mylo only spends AI on messages meant for it: a #bug or #feature, or its name.
  if (!named && !(testers && tag)) return { skipped: "quiet" };
  const as = String(space?.created_by || room?.created_by);
  if (!(await take(uid, "room", 15))) {
    await myloSays(chat, as, "I've talked a lot today and need a little nap. Try me again tomorrow.", msg);
    return { skipped: "limit" };
  }

  const recent = ((await rest(
    `messages?room_id=eq.${chat}&payload->>msg_kind=is.null&select=from_id,body,payload,created_at&order=created_at.desc&limit=10`,
  )) as Row[]).reverse();
  const ids = [...new Set(recent.map((r) => String(r.from_id)))];
  const people = ids.length
    ? (await rest(`profiles?id=in.(${ids.join(",")})&select=id,username,display_name`)) as Row[]
    : [];
  const nameOf = (id: string, p: Row) =>
    (p as { as?: string }).as === "mylo" ? "Mylo"
      : String(people.find((x) => x.id === id)?.display_name || people.find((x) => x.id === id)?.username || "someone");
  const convo = recent.map((r) => `${nameOf(String(r.from_id), (r.payload || {}) as Row)}: ${String(r.body || "").slice(0, 240)}`).join("\n");
  const author = nameOf(uid, {});

  const prompt = `You are Mylo, the little white character who lives inside the Mylo goals app, chatting in a group room called "${space?.title || room?.title}".
${MYLO_VOICE}
${tag === "bug" ? `The newest message is tagged #bug. Decide if it is a real, specific bug report about the app (something broken, wrong or crashing). Vague complaints, jokes or feature ideas are not valid bugs.` : tag === "feature" ? `The newest message is tagged #feature. Decide if it is a real, specific suggestion for the app.` : `They called you by name. Answer what they asked in one to three short sentences.`}

Recent messages:
${convo}

The newest message is from ${author}:
"""${text.slice(0, 1000)}"""

Return JSON:
{
  "reply": "what Mylo says back",
  "log": {"title": "short title, max 80 chars", "detail": "what is wrong or what they want, where in the app, steps or device if given"} or null
}
Rules:
- ${tag ? `Fill "log" only if it is valid. If it is valid, the reply thanks them by first name and says it is logged for the team, playful and warm, and asks one short follow-up only if a key detail is missing (which screen, or phone and browser).` : `"log" must be null.`}
- ${tag ? `If it is not valid, "log" is null and the reply kindly asks for what is missing (what happened, on which screen).` : `Keep it short and kind.`}
- Never promise a time for a fix. Never say a bug is fixed.`;

  const { raw } = await askModel(prompt, keys, 0.4, 400);
  let out: { reply?: string | null; log?: { title?: string; detail?: string } | null } = {};
  if (raw) { try { out = JSON.parse(raw); } catch { await logError("room json", raw.slice(0, 300)); } }
  else await logError("room model", "no reply for " + msgId);
  let bugId: string | null = null;
  // Every #bug or #feature in Testers is logged, so nothing gets lost. Mylo's
  // read only shapes the title and detail; a thin report gets a follow-up question.
  if (tag) {
    const clean = text.replace(/(^|\s)#(bugs?|features?|ideas?)\b/gi, " ").replace(/@mylo\b/gi, "").replace(/\s+/g, " ").trim();
    const title = String(out.log?.title || clean || (tag === "bug" ? "Bug report" : "Feature idea")).slice(0, 80);
    const detail = String(out.log?.detail || clean).slice(0, 2000);
    try {
      const row = ((await rest("mylo_bugs", {
        method: "POST",
        body: JSON.stringify({ kind: tag, reporter: uid, chat_id: chat, message_id: msgId, title, detail, report: text.slice(0, 2000) }),
      })) as Row[])[0];
      bugId = String(row?.id || "");
    } catch (e) { await logError("bug insert", String(e).slice(0, 300)); }
    try {
      const gh = await loadSecret("GITHUB_TOKEN");
      const issue = await githubIssue(gh, title,
        `${tag === "bug" ? "Bug" : "Feature idea"} from @${people.find((x) => x.id === uid)?.username || "someone"} in ${space?.title} on Mylo.\n\n> ${text.slice(0, 1500).replace(/\n/g, "\n> ")}\n\n**Mylo's read:** ${detail}\n\n<!-- chat:${chat} message:${msgId} -->`,
        tag === "bug" ? "mylo-bug" : "mylo-feature");
      if (issue && bugId) await rest(`mylo_bugs?id=eq.${bugId}`, { method: "PATCH", body: JSON.stringify({ issue_number: issue }) });
    } catch (e) { await logError("bug issue", String(e).slice(0, 300)); }
    if (!out.reply) {
      const first = author.split(" ")[0];
      out.reply = tag === "bug"
        ? `Thanks ${first}! Logged it for the team.\n\nIf you can, tell me which screen and what you tapped, so they can find it fast.`
        : `Love it, ${first}. Logged your idea for the team.`;
    }
  }
  if (out.reply) await myloSays(chat, as, String(out.reply).slice(0, 700), msg);
  return { ok: true, bug: bugId };
}

// Closed GitHub issues become "fixed" reports; the database then has Mylo say so in the chat.
async function syncBugs(): Promise<Row> {
  const gh = await loadSecret("GITHUB_TOKEN");
  if (!gh) return { skipped: "no GITHUB_TOKEN" };
  const open = (await rest("mylo_bugs?status=in.(new,fixing)&kind=eq.bug&select=id,title,detail,report,issue_number,reporter&limit=50")) as Row[];
  let fixed = 0, filed = 0;
  for (const b of open) {
    if (!b.issue_number) {
      const n = await githubIssue(gh, String(b.title), `${b.report}\n\n**Mylo's read:** ${b.detail}`);
      if (n) { await rest(`mylo_bugs?id=eq.${b.id}`, { method: "PATCH", body: JSON.stringify({ issue_number: n }) }); filed++; }
      continue;
    }
    const res = await fetch(`https://api.github.com/repos/${REPO}/issues/${b.issue_number}`, {
      headers: { Authorization: `Bearer ${gh}`, Accept: "application/vnd.github+json", "User-Agent": "mylo-bugs" },
    });
    if (!res.ok) continue;
    const issue = await res.json();
    if (issue.state !== "closed") continue;
    if (issue.state_reason === "not_planned") {
      await rest(`mylo_bugs?id=eq.${b.id}`, { method: "PATCH", body: JSON.stringify({ status: "wontfix" }) });
      continue;
    }
    let note = "";
    if (issue.comments > 0) {
      const cs = await fetch(`https://api.github.com/repos/${REPO}/issues/${b.issue_number}/comments?per_page=100`, {
        headers: { Authorization: `Bearer ${gh}`, Accept: "application/vnd.github+json", "User-Agent": "mylo-bugs" },
      });
      if (cs.ok) { const all = await cs.json(); note = String(all?.[all.length - 1]?.body || ""); }
    }
    note = note.replace(/<!--[\s\S]*?-->/g, "").replace(/[`*#>]/g, "").trim().slice(0, 280);
    await rest(`mylo_bugs?id=eq.${b.id}`, { method: "PATCH", body: JSON.stringify({ status: "fixed", note, fixed_at: new Date().toISOString() }) });
    fixed++;
  }
  return { ok: true, fixed, filed };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const raw0 = await req.clone().json().catch(() => ({}));
    if (raw0?.mode === "ping") {
      const cfg = ((await rest("push_config?id=eq.1&select=hook_secret")) as Row[])[0];
      if (!raw0.secret || raw0.secret !== cfg?.hook_secret) return new Response("no", { status: 403, headers: cors });
      const keys = await loadKeys();
      const t0 = Date.now();
      const out = await askModel('Return {"ok": true, "hi": "one short playful hello from Mylo"}', keys, 0.2, 60);
      return new Response(JSON.stringify({ ...out, ms: Date.now() - t0, hasClaude: !!keys.claude }), { headers: { ...cors, "Content-Type": "application/json" } });
    }
    if (raw0?.mode === "sync_bugs") {
      const cfg = ((await rest("push_config?id=eq.1&select=hook_secret")) as Row[])[0];
      if (!raw0.secret || raw0.secret !== cfg?.hook_secret) return new Response("no", { status: 403, headers: cors });
      return new Response(JSON.stringify(await syncBugs()), { headers: { ...cors, "Content-Type": "application/json" } });
    }
    const auth = req.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    // JWT checks are off at the gateway (the database cron calls sync_bugs), so check the user here.
    const me = await whoIs(auth);
    if (!me) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }
    const body = await req.json().catch(() => ({}));
    const mode = String(body.mode || "goals");
    const text = String(body.text || "").trim();
    const todayIso = String(body.today || "").slice(0, 10) || isoFromDate(new Date());
    const existingCats = Array.isArray(body.categories)
      ? body.categories.map((c: unknown) => String(c || "").trim()).filter(Boolean).slice(0, 40)
      : [];
    if (mode === "transcribe") {
      // Talk to Mylo: the recording comes here and Gemini writes down what was said.
      const audio = String(body.audio || "");
      const mime = String(body.mime || "audio/webm").split(";")[0];
      const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
      if (!audio || audio.length > 8_000_000) return json({ error: "No recording, or it was too long." }, 400);
      // Words while they are still talking are many small asks for one recording.
      if (!(await (body.live ? take(me, "voice_live", 250) : take(me, "voice", 40)))) return json({ error: "limit", text: "" });
      const keys = await loadKeys();
      if (!keys.gemini) return json({ error: "no-key", text: "" });
      for (const model of ["gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-flash-latest"]) {
        try {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${keys.gemini}`, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [
                { inline_data: { mime_type: mime, data: audio } },
                { text: "Write down exactly what the speaker says, in the language they speak, with normal punctuation. Nigerian English and Pidgin are common: keep their words as said. Output only the words. If nothing is said, output nothing." },
              ] }],
              generationConfig: { temperature: 0, maxOutputTokens: 600, ...(model.includes("2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
            }),
          });
          if (!r.ok) { await logError("transcribe " + model, `${r.status} ${(await r.text()).slice(0, 300)}`); continue; }
          const d = await r.json();
          const text = String(d?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "").trim();
          return json({ text });
        } catch (e) { await logError("transcribe " + model, String(e).slice(0, 300)); }
      }
      return json({ error: "failed", text: "" }, 502);
    }
    if (mode === "room") {
      return new Response(JSON.stringify(await roomTurn(auth, body, await loadKeys())), {
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }
    if (!text) {
      return new Response(JSON.stringify({ error: "Say something." }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const keys = await loadKeys();
    const key = keys.claude || keys.gemini;

    if (mode === "chat") {
      const context = (body.context && typeof body.context === "object") ? body.context as Record<string, unknown> : {};
      const history = Array.isArray(body.history) ? body.history : [];
      // 30 chats a day each; after that Mylo rests until tomorrow.
      if (key && !(await take(me, "chat", 30))) {
        return new Response(JSON.stringify({
          engine: "limit",
          reply: "We've talked a lot today and I'm a bit sleepy. I'll be fresh tomorrow. You can still add goals with the + button.",
          goals: [], chips: [],
        }), { headers: { ...cors, "Content-Type": "application/json" } });
      }
      if (key && Number(body.act) >= 2) {
        const done = await actWithModel(text, todayIso, keys, context, history);
        if (done) return new Response(JSON.stringify(done), { headers: { ...cors, "Content-Type": "application/json" } });
      }
      let result = key
        ? await chatWithModel(text.slice(0, 800), todayIso, keys, context, history, existingCats)
        : null;
      if (!result) {
        result = {
          engine: "local",
          reply: "I’m with you — try “What’s left today?”, “How’s today?”, or lock in a goal like “Gym at 7 for 1 hour”.",
          goals: [],
          chips: [
            { label: "What’s left", send: "What's left today?" },
            { label: "Progress", send: "How's today?" },
            { label: "Add a goal", send: "I want to add a goal" },
            { label: "Help", send: "Help" },
          ],
        };
      }
      return new Response(JSON.stringify(result), {
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    // 20 AI goal drafts a day each; past that the simple parser still works.
    let result = key && (await take(me, "goals", 20)) ? await parseWithModel(text.slice(0, 800), todayIso, keys, existingCats) : null;
    if (!result) result = parseLocal(text, todayIso, existingCats);

    return new Response(JSON.stringify(result), {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error)?.message || e) }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
