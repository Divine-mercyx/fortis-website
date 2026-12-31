import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../api/contact.mjs';
import { onRequestPost } from '../functions/api/contact.js';

const good = { name: 'Ada Test', email: 'ada@example.com', company: 'Example Ltd', role: 'Developer', topic: 'demo', message: 'Hello\nthere' };
const realFetch = globalThis.fetch;
let calls; let ip = 0;
const send = (body, headers = {}) => POST(new Request('https://site.example/api/contact', {
  method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body),
  headers: { 'content-type': 'application/json', host: 'site.example', origin: 'https://site.example', 'x-real-ip': `ip${ip++}`, ...headers },
}));

beforeEach(() => {
  calls = [];
  process.env.RESEND_API_KEY = 'test-key'; process.env.CONTACT_TO = 'inbox@example.com'; delete process.env.CONTACT_FROM;
  console.error = () => {};
  globalThis.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return new Response('{}', { status: 200 }); };
});
afterEach(() => { globalThis.fetch = realFetch; });

test('emails the message, with replies going to the sender', async () => {
  const res = await send(good);
  assert.equal(res.status, 200);
  assert.deepEqual(calls[0].body.to, ['inbox@example.com']);
  assert.equal(calls[0].body.reply_to, 'ada@example.com');
  assert.equal(calls[0].body.subject, 'A demo: Ada Test, Example Ltd');
  assert.match(calls[0].body.text, /Hello\nthere/);
});
test('a line break in a name cannot add email headers', async () => {
  await send({ ...good, name: 'Ada\r\nBcc: x@example.com' });
  assert.doesNotMatch(calls[0].body.subject, /[\r\n]/);
});
test('refuses bad input without sending', async () => {
  for (const body of [{ ...good, email: 'nope' }, { ...good, email: 'a@b.co,c@d.co' }, { ...good, company: '' }, { ...good, fax: '1' }, { ...good, message: 'x'.repeat(4001) }, { ...good, name: 5 }, '{', 'null']) {
    assert.equal((await send(body)).status, 400);
  }
  assert.equal((await send('x'.repeat(20_001))).status, 413);
  assert.equal((await send(good, { origin: 'https://other.example' })).status, 403);
  assert.equal((await send(good, { origin: 'null' })).status, 403);
  assert.equal((await send(good, { 'content-type': 'text/plain' })).status, 415);
  assert.equal(calls.length, 0);
});
test('never says sent when it was not', async () => {
  globalThis.fetch = async () => new Response('{}', { status: 403 });
  assert.equal((await send(good)).status, 502);
  globalThis.fetch = async () => { throw new TypeError('down'); };
  assert.equal((await send(good)).status, 502);
  delete process.env.CONTACT_TO;
  assert.equal((await send(good)).status, 503);
});
test('slows down one sender', async () => {
  const from = { 'x-real-ip': 'same' };
  for (let i = 0; i < 5; i++) assert.equal((await send(good, from)).status, 200);
  assert.equal((await send(good, from)).status, 429);
});
test('works on Cloudflare Pages, with its settings and visitor address', async () => {
  delete process.env.RESEND_API_KEY; delete process.env.CONTACT_TO;
  const env = { RESEND_API_KEY: 'cf-key', CONTACT_TO: 'cf@example.com', CONTACT_FROM: 'Site <site@example.com>' };
  const post = (fake) => onRequestPost({ env, request: new Request('https://site.example/api/contact', {
    method: 'POST', body: JSON.stringify(good),
    headers: { 'content-type': 'application/json', host: 'site.example', origin: 'https://site.example', 'cf-connecting-ip': '203.0.113.9', 'x-real-ip': fake },
  }) });
  // A made-up x-real-ip must not get a sender round the limit.
  for (let i = 0; i < 5; i++) assert.equal((await post(`fake${i}`)).status, 200);
  assert.equal((await post('fake9')).status, 429);
  assert.deepEqual(calls[0].body.to, ['cf@example.com']);
  assert.equal(calls[0].body.from, 'Site <site@example.com>');
});
