// Runs on Cloudflare for /api/* and addresses ending in .html. See wrangler.jsonc.
import { handle } from './api/contact.mjs';

// Google Search Console checks this exact address, so it must not redirect.
const GOOGLE = 'googleeb79a49d1a287dbe.html';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/contact') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
      // Cloudflare sets CF-Connecting-IP itself, so a visitor can't choose it.
      return handle(request, env, request.headers.get('cf-connecting-ip'));
    }
    if (url.pathname === `/${GOOGLE}`) return new Response(`google-site-verification: ${GOOGLE}`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    // Pages are served without .html here. Links people already have keep working.
    if (/^\/[a-z0-9-]+\.html$/.test(url.pathname)) {
      const page = url.pathname.slice(0, -'.html'.length);
      return new Response(null, { status: 308, headers: { location: (page === '/index' ? '/' : page) + url.search } });
    }
    return env.ASSETS.fetch(request);
  },
};
