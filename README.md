# AI games directory (5 sites)
`node build.mjs` builds dist/<site> and wrangler.<site>.jsonc. Cloudflare deploy command per Worker:
`npx wrangler deploy -c wrangler.<hub|claude|gemini|chatgpt|tools>.jsonc`
The hub Worker holds the submissions database (D1) and the API. Review page: /admin/ (needs the ADMIN_KEY secret set in Cloudflare).
Edit site names and starter listings in src/config.mjs, then rebuild and push.
