# Fortis website

Marketing site for **Fortis**: security testing on every release, between your annual pentests, for African fintech.

A static site (HTML, CSS and vanilla JavaScript) with no dependencies. The built pages are committed, so any static host serves the repo as is.

## Run locally

```bash
npx serve .
```

Or open `index.html` directly in a browser.

## Deploy

The site works on any static host. For Vercel or Netlify, import the repo with no build command and an output directory of `/`. For GitHub Pages, go to Settings → Pages and deploy from the `main` branch at the root.

## Contact forms

The forms post to `api/contact.mjs`, a Vercel function that emails each message through [Resend](https://resend.com).
Set these in Vercel (Settings → Environment Variables), then redeploy:

| Name | Value |
|---|---|
| `RESEND_API_KEY` | A sending key from Resend |
| `CONTACT_TO` | The inbox that receives messages |
| `CONTACT_FROM` | Optional sender, such as `Fortis <hello@your-domain>`. The domain must be verified in Resend. Without it, Resend only delivers to the address that owns the Resend account |

Until they are set, the forms tell visitors the message wasn't sent. On hosts other than Vercel and Cloudflare Workers, `/api/contact` needs its own backend.

## Cloudflare Workers

The live site runs here, at `https://www.fortiswatchdog.com`. It is connected to `main` on GitHub.

| Setting | Value |
|---|---|
| Project name | `fortis-website` (the same as in `wrangler.jsonc`) |
| Build command | `node build.mjs && node build-cloudflare.mjs` |
| Deploy command | `npx wrangler deploy` |

Add `RESEND_API_KEY` (as a secret), `CONTACT_TO` and `CONTACT_FROM` under the Worker's Settings → Variables and Secrets. The form runs from `worker.mjs`, which shares its code with the Vercel one. Page addresses there have no `.html`; the old ones redirect.

Run the tests with `node --test tests/*.test.mjs`.

## Pages

| Page | What's on it |
|---|---|
| `index.html` | Home: hero, problem, how it works, showcase, comparison, pricing, trust, FAQ, early access |
| `product.html` | Guard CLI, fintech rule pack, staging checks, evidence pack, dashboard, pentest partners, integrations |
| `solutions.html` | Developers, security leads, compliance, partner banks, who we serve |
| `compare.html` | Regular tests vs vulnerability assessment vs pentest vs Fortis, release-year view, landscape |
| `pricing.html` | Plans, full feature table, pentest-gap calculator, add-ons, billing FAQ |
| `trust.html` | Principles, data flow, safe active checks, compliance mapping, documents, sub-processors |
| `about.html` | Mission, values, roadmap, careers |
| `faq.html` | Searchable, filterable FAQ |
| `contact.html` | Early-access / contact form (supports `?plan=` and `?topic=`) |
| `privacy.html`, `terms.html`, `disclosure.html` | Legal pages (privacy and terms are drafts for counsel review) |
| `404.html` | Not-found page (GitHub Pages and Netlify pick it up automatically) |

## Editing pages

Edit the source files, not the built pages in the root:

```
src/layout.html       shared <head>, icon sprite, nav, drawer, footer
src/pages/*.html      each page's content, with a <!--meta {...} --> header
build.mjs             inserts each page into the layout and writes it to the root
```

After editing, rebuild:

```bash
node build.mjs
```

The meta header sets the page `title`, `description`, which top-nav item is highlighted (`nav`), and whether the green call-to-action band appears above the footer (`cta`).

## Search engines (SEO)

`node build.mjs` also writes `sitemap.xml` and `robots.txt`, and gives every page a canonical link, a robots tag,
Open Graph and Twitter tags (with `assets/img/og-image.png` as the share image) and schema.org structured data
(Organization, WebSite, plus SoftwareApplication with naira offers on the home page and breadcrumbs elsewhere).

- **Site address:** `SITE` at the top of `build.mjs` (default `https://www.fortiswatchdog.com`). If the site moves,
  change it there or build with `SITE_URL=https://example.com node build.mjs`.
- **Google Search Console:** add the site as a URL-prefix property, choose the "HTML tag" method, put the code in
  `GOOGLE_SITE_VERIFICATION` in `build.mjs` (or the env var of that name), rebuild and deploy, then verify and submit
  `sitemap.xml`. A page that shouldn't be indexed gets `"noindex": true` in its meta header.

## Assets

```
assets/css/styles.css design tokens, layout, components, animations (inner pages at the end)
assets/js/main.js     reveals, mega menus, tabs, terminals, pricing toggle and calculator, FAQ search, scroll-spy, forms
assets/js/globe.js    hero Earth: WebGL shader with lighting, clouds, city lights and city links (falls back to a static image)
assets/img/           photos, avatars, favicon, earth/ globe textures
.well-known/security.txt  security contact for researchers
```

- **Colours, fonts and spacing:** the `:root` tokens at the top of `styles.css`.
- **Pricing:** the `.plan` cards in `src/pages/pricing.html` and `src/pages/index.html`. Annual figures live in `data-m` / `data-y`.
- **Forms:** `main.js` shows a success state but doesn't send data yet. Connect it to Formspree, a serverless function or your CRM where the code says `Placeholder`.
- **Email addresses:** `hello@`, `security@`, `press@` and `privacy@fortiswatchdog.com` must be able to receive mail. They also appear in `.well-known/security.txt`.

## Notes

- Globe textures are NASA Blue Marble and Black Marble imagery (public domain), via the three-globe package. `earth-aux.jpg` packs clouds (red), city lights (green) and the water mask (blue) into one file.

- Photos are AI-generated placeholders. Replace them with real team and customer photos before launch.
- The characters and company in the examples (Tunde, Amaka, PayWave) are illustrative.
- All motion respects `prefers-reduced-motion`.
