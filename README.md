# VegaMovies Stremio Addon (Vercel)

Streams movies & series from VegaMovies via V-Cloud / Nexdrive direct links.

## Deploy to Vercel (recommended)

1. **Push this folder to a GitHub repo** (or import the folder directly).

2. Go to [vercel.com/new](https://vercel.com/new) → Import the repository.

3. Settings:
   - **Framework Preset:** Other
   - **Root Directory:** leave as-is (or point to this folder if nested)
   - No build command needed

4. Click **Deploy**.

5. After deploy, your addon URL will be:
   ```
   https://<your-project>.vercel.app/manifest.json
   ```

6. In Stremio: **Addons → Add Addon → paste the URL above**.

### Optional: raise timeout (already set)

`vercel.json` already sets `maxDuration: 60` (Hobby plan max). The provider does several HTTP hops, so 60s is safer than the default 10s.

## Local development

```bash
npm install
npm start
# → http://127.0.0.1:7000/manifest.json
```

Install in Stremio with that local URL (or use [localtunnel](https://localtunnel.github.io/www/) for a public HTTPS tunnel).

## How it works

| Request | What happens |
|---------|--------------|
| `/manifest.json` | Returns the addon manifest |
| `/stream/movie/tt…` or `/stream/movie/tmdb:…` | Calls `getStreams()` from `lib/vegamovies.js` |
| `/stream/series/tt…:S:E` | Same, with season & episode |

The provider resolves TMDB/IMDb → VegaMovies search → post content → Nexdrive / V-Cloud → final direct links (PixelDrain, FSL, r2.dev, etc.).

## Notes

- **No catalogs** – this is a pure stream provider. Use Cinemeta / TMDB / AIOMetadata for browsing.
- **Headers** – some hosts need a Referer; the provider already attaches them. Most modern Stremio clients pass them through.
- **Cold starts** – first request after idle can take a few extra seconds on the free tier.
- The site domain is refreshed from a public JSON; defaults fall back to `vegamovies.market`.

## Files

```
├── api/index.js          # Vercel serverless handler
├── lib/vegamovies.js     # Original provider (getStreams)
├── addon.js              # Stremio stream handler + manifest
├── server.js             # Local Express server
├── vercel.json           # Routes + 60s timeout
└── package.json
```
