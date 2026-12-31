// POST /api/contact on Cloudflare Pages. Cloudflare sets CF-Connecting-IP itself.
import { handle } from '../../api/contact.mjs';

export const onRequestPost = ({ request, env }) => handle(request, env, request.headers.get('cf-connecting-ip'));
