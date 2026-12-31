/*
 * POST /api/contact: emails a message from the site's forms through Resend.
 *
 * Vercel calls POST() below. Cloudflare Pages calls functions/api/contact.js, which uses the same handle().
 *
 * Settings, kept with the host and never in this repo:
 *   RESEND_API_KEY  key from resend.com
 *   CONTACT_TO      the inbox that receives messages
 *   CONTACT_FROM    optional sender; its domain must be verified in Resend
 *
 * It only reports success once Resend has accepted the email, so the form never claims a lost message was sent.
 */
const LIMITS = { name: 100, email: 200, company: 150, role: 60, type: 60, plan: 40, topic: 40, message: 4000 };
const REQUIRED = ['name', 'email', 'company'];
const TOPICS = { partner: 'Design partnership', demo: 'A demo', enterprise: 'Enterprise', security: 'Security review', careers: 'Careers' };
const MAX_BODY = 20_000;
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 5;

// Kept per server instance: slows down one noisy sender, but isn't a hard limit.
const recent = new Map();

const reply = (status, error) => Response.json(error ? { ok: false, error } : { ok: true }, { status, headers: { 'cache-control': 'no-store' } });

const hostOf = (url) => { try { return new URL(url).host; } catch { return null; } };

function tooMany(ip, now = Date.now()) {
  for (const [key, times] of recent) if (times.at(-1) < now - WINDOW_MS) recent.delete(key);
  const times = (recent.get(ip) ?? []).filter((t) => t > now - WINDOW_MS);
  if (times.length >= MAX_PER_WINDOW) return true;
  recent.set(ip, [...times, now]);
  return false;
}

export const POST = (request) => handle(request, process.env, request.headers.get('x-real-ip'));

/** `ip` must come from a header the host sets itself, not one a visitor can choose. */
export async function handle(request, settings, ip) {
  const origin = request.headers.get('origin');
  if (origin && hostOf(origin) !== (request.headers.get('x-forwarded-host') ?? request.headers.get('host'))) return reply(403, 'not_allowed');
  if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) return reply(415, 'json_only');

  const raw = await request.text();
  if (raw.length > MAX_BODY) return reply(413, 'too_long');
  let body;
  try { body = JSON.parse(raw); } catch { return reply(400, 'invalid'); }
  if (!body || typeof body !== 'object') return reply(400, 'invalid');

  // A field people can't see. Only a bot fills it in.
  if (body.fax) return reply(400, 'invalid');

  const data = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    const value = typeof body[key] === 'string' ? body[key].trim() : '';
    if (value.length > max) return reply(400, 'too_long');
    data[key] = key === 'message' ? value : value.replace(/[\u0000-\u001f\u007f]+/g, ' ');
  }
  if (REQUIRED.some((key) => data[key].length < 2) || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(data.email)) return reply(400, 'invalid');

  const { RESEND_API_KEY, CONTACT_TO, CONTACT_FROM } = settings;
  if (!RESEND_API_KEY || !CONTACT_TO) {
    console.error('contact: RESEND_API_KEY or CONTACT_TO is not set');
    return reply(503, 'not_set_up');
  }
  if (tooMany(ip ?? 'unknown')) return reply(429, 'too_many');

  const topic = TOPICS[data.topic] ?? 'Early access';
  const lines = [
    ['About', topic], ['Name', data.name], ['Email', data.email], ['Company', data.company],
    ['Company type', data.type], ['Role', data.role], ['Plan', data.plan],
  ].filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`);

  try {
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: CONTACT_FROM || 'Fortis website <onboarding@resend.dev>',
        to: [CONTACT_TO],
        reply_to: data.email,
        subject: `${topic}: ${data.name}, ${data.company}`,
        text: `${lines.join('\n')}\n\n${data.message || '(No message)'}\n\nSent from the Fortis website. Reply to this email to answer ${data.name}.`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (sent.ok) return reply(200);
    console.error(`contact: Resend answered ${sent.status}`);
  } catch (err) {
    console.error(`contact: could not reach Resend (${err?.name})`);
  }
  return reply(502, 'not_sent');
}
