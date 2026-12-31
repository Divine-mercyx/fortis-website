// Google Search Console checks this exact address. Cloudflare Pages would redirect it to one without .html.
export const onRequestGet = () => new Response('google-site-verification: googleeb79a49d1a287dbe.html', { headers: { 'content-type': 'text/html; charset=utf-8' } });
