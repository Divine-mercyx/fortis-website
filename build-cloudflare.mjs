// Prepares dist/ for Cloudflare Workers. Run after build.mjs.
// Usage: node build.mjs && node build-cloudflare.mjs
//
// Cloudflare serves pricing.html at /pricing and worker.mjs redirects the .html address there, so links, canonical
// addresses and the sitemap drop .html here. Only the files visitors need are copied: no src/, tests/ or README.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('.', import.meta.url).pathname;
const dist = join(root, 'dist');
const pages = readdirSync(root).filter((f) => f.endsWith('.html') && !f.startsWith('google'));
const names = pages.map((f) => f.replace(/\.html$/, '')).join('|');

/** A page name ending in .html, as a link or after the site's own address. */
const link = new RegExp(`((?:href|action)="|https://www\\.fortiswatchdog\\.com)/?(${names})\\.html(?=["?#<])`, 'g');
const clean = (text) => text.replace(link, (_, before, page) => `${before}/${page === 'index' ? '' : page}`);

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
for (const dir of ['assets', 'brand', '.well-known']) cpSync(join(root, dir), join(dist, dir), { recursive: true });
for (const file of ['sw.js', 'robots.txt']) cpSync(join(root, file), join(dist, file));
for (const file of [...pages, 'sitemap.xml']) writeFileSync(join(dist, file), clean(readFileSync(join(root, file), 'utf8')));

writeFileSync(join(dist, '_headers'), `/*
  Strict-Transport-Security: max-age=63072000
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
`);
console.log(`wrote dist/ (${pages.length} pages) for Cloudflare`);
