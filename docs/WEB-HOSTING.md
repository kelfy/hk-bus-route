# Web hosting

The Web app is a static single-page export. A host serves files from `dist/`; it does not run the
transit API, persist user data or need Node.js at request time. The shared Cloudflare Worker remains
the production API and R2 snapshot origin described in `TASKS-BACKEND.md`.

## Build

Set the reviewed backend origin at build time, then create and validate a Web-only export:

```bash
EXPO_PUBLIC_BACKEND_URL=https://api.example.com npm run web:export
```

`EXPO_PUBLIC_BACKEND_URL` is embedded in the JavaScript bundle. Changing it requires a rebuild. Do
not publish a proxy-mode build until the Worker deployment passes B0.7. An intentionally direct beta
build may omit the variable, but production Web should use the shared backend so provider CORS and
fan-out are controlled in one place.

Upload the complete `dist/` directory. In addition to Expo assets it contains the MapLibre worker,
its licence and `_headers` for Cloudflare Pages/Netlify caching and basic browser protections. The
export verifier rejects missing hosting files, native Hermes bundles, absent Web entry assets and a
missing Netlify fallback.

## Cloudflare Pages or Netlify

- Build command: `npm run web:export`
- Output directory: `dist`
- Production environment variable: `EXPO_PUBLIC_BACKEND_URL=https://api.example.com`
- Preview environment variable: the separately tested preview Worker URL

Cloudflare Pages supplies an automatic SPA fallback when no top-level `404.html` exists; do not add
a Pages `_redirects` rewrite to `index.html`, because its clean-URL handling redirects nested routes
back to `/`. Netlify instead reads the committed root `netlify.toml` rewrite. Direct visits to
`/search`, `/route/...` and `/stop/...` therefore preserve their original URLs on both platforms.
The committed `_headers` revalidates HTML/metadata, caches hashed assets immutably and uses a shorter
cache for the un-hashed MapLibre worker files.

## Nginx or ordinary shared hosting

For Nginx, serve `dist/`, declare `.mjs` as JavaScript and fall back to `index.html`:

```nginx
server {
    listen 443 ssl http2;
    server_name www.example.com;
    root /var/www/hkbus-eta/dist;
    index index.html;

    include mime.types;
    types { application/javascript mjs; }

    location / { try_files $uri $uri/ /index.html; }
    location = /index.html { add_header Cache-Control "no-cache"; }
    location /_expo/static/ { expires 1y; add_header Cache-Control "public, immutable"; }
    location /assets/ { expires 1y; add_header Cache-Control "public, immutable"; }
    location /maplibre/ { expires 7d; }
}
```

Apache/cPanel needs equivalent rewrite rules and `AddType application/javascript .mjs`. HTTPS is
required for production. After deployment, verify a direct deep-link reload, both MapLibre `.mjs`
responses, the map, search and a live ETA request.

## Backend allow-list

Add the exact public and preview Web origins to the Worker `ALLOWED_ORIGINS` deployment variables.
Do not use `*`. Confirm successful preflight/GET responses from each origin before release.
