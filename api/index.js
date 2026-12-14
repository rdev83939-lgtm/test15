'use strict';

/**
 * Minimal Vercel serverless Stremio addon.
 * No Express — pure Node handler (most reliable on Vercel).
 *
 * Install URL: https://<project>.vercel.app/manifest.json
 */

const MANIFEST = {
  id: 'com.vegamovies.stremio',
  version: '1.0.2',
  name: 'VegaMovies',
  description: 'Stream movies & series from VegaMovies (V-Cloud / Nexdrive)',
  logo: 'https://www.google.com/s2/favicons?domain=vegamovies.market&sz=128',
  resources: ['stream'],
  types: ['movie', 'series'],
  idPrefixes: ['tt', 'tmdb:'],
  catalogs: [],
  behaviorHints: {
    adult: false,
    p2p: false,
    configurable: false,
  },
};

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,OPTIONS');
}

function json(res, status, body) {
  cors(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function html(res, status, body) {
  cors(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(body);
}

function parseId(type, id) {
  let mediaId = id;
  let season = null;
  let episode = null;

  // strip .json if present
  if (mediaId.endsWith('.json')) mediaId = mediaId.slice(0, -5);

  if (type === 'series' && mediaId.includes(':')) {
    const parts = mediaId.split(':');
    if (parts[0] === 'tmdb') {
      mediaId = parts[1];
      season = parts[2] ? parseInt(parts[2], 10) : null;
      episode = parts[3] ? parseInt(parts[3], 10) : null;
    } else {
      mediaId = parts[0];
      season = parts[1] ? parseInt(parts[1], 10) : null;
      episode = parts[2] ? parseInt(parts[2], 10) : null;
    }
  } else if (mediaId.startsWith('tmdb:')) {
    mediaId = mediaId.slice(5);
  }

  return { pureId: mediaId, season, episode };
}

async function handleStream(type, id) {
  if (type !== 'movie' && type !== 'series') return { streams: [] };

  let getStreams;
  try {
    getStreams = require('../lib/vegamovies').getStreams;
  } catch (e) {
    console.error('[VegaMovies] failed to load provider:', e.message);
    return { streams: [] };
  }

  const { pureId, season, episode } = parseId(type, id);
  const mediaType = type === 'series' ? 'tv' : 'movie';

  try {
    const streams = await getStreams(pureId, mediaType, season, episode);
    const mapped = (streams || []).map((s) => ({
      name: s.name || 'VegaMovies',
      title: s.title || s.name || 'Stream',
      url: s.url,
      behaviorHints: {
        notWebReady: false,
        bingeGroup: 'vegamovies-' + (s.quality || 'HD'),
      },
      ...(s.headers ? { headers: s.headers } : {}),
    }));
    return { streams: mapped };
  } catch (e) {
    console.error('[VegaMovies] stream error:', e.message);
    return { streams: [] };
  }
}

module.exports = async function handler(req, res) {
  try {
    // Normalize URL (strip query, handle /api rewrite prefix)
    let path = (req.url || '/').split('?')[0];
    if (path === '/api' || path === '/api/') path = '/';
    else if (path.startsWith('/api/')) path = path.slice(4) || '/';

    if (req.method === 'OPTIONS') {
      cors(res);
      res.statusCode = 204;
      return res.end();
    }

    // Manifest — required for Stremio install
    if (path === '/manifest.json' || path === '/manifest.json/') {
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return json(res, 200, MANIFEST);
    }

    // Health
    if (path === '/health') {
      return json(res, 200, { ok: true, name: MANIFEST.name, version: MANIFEST.version });
    }

    // Stream: /stream/movie/tt123.json  or  /stream/series/tt123:1:2.json
    const streamMatch = path.match(/^\/stream\/(movie|series)\/(.+)$/);
    if (streamMatch) {
      const type = streamMatch[1];
      const id = streamMatch[2];
      const result = await handleStream(type, id);
      return json(res, 200, result);
    }

    // Landing page
    if (path === '/' || path === '') {
      const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
      const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
      const manifestUrl = proto + '://' + host + '/manifest.json';
      const stremioUrl = 'stremio://' + host + '/manifest.json';
      return html(res, 200, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>VegaMovies – Stremio Addon</title>
<style>
body{font-family:system-ui,sans-serif;background:#0f0f12;color:#e8e8ed;max-width:560px;margin:0 auto;padding:2.5rem 1.25rem;line-height:1.5}
h1{margin:0 0 .35rem}.btn{display:inline-block;padding:.75rem 1.25rem;background:#7b5cff;color:#fff;text-decoration:none;border-radius:10px;font-weight:600;margin:.35rem .35rem .35rem 0}
.btn2{background:#2a2a32}.url{display:block;background:#1a1a22;padding:.75rem 1rem;border-radius:8px;word-break:break-all;margin:.75rem 0;border:1px solid #2e2e38}
p{color:#a0a0ab}small{color:#6e6e7a}
</style></head><body>
<h1>VegaMovies</h1>
<p>Stremio stream addon. Paste the URL below into Stremio → Addons → Add Addon.</p>
<a class="btn" href="${stremioUrl}">Install in Stremio</a>
<a class="btn btn2" href="${manifestUrl}">Open manifest.json</a>
<p><strong>Manifest URL</strong></p>
<div class="url">${manifestUrl}</div>
<p><small>If install fails, open the manifest link in a browser first — it must show JSON.</small></p>
</body></html>`);
    }

    return json(res, 404, { error: 'Not Found', path });
  } catch (err) {
    console.error('[VegaMovies] handler fatal:', err);
    cors(res);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: String(err && err.message ? err.message : err) }));
  }
};
