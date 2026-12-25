// Hub API and share pages. Visitors submit games; nothing shows until approved.
import { SEED, TOOLS, STORES, GENRES } from './config.mjs';

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors } });
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const link = v => { try { const u = new URL(String(v).trim()); return u.protocol === 'https:' && u.hostname.includes('.') && u.href.length <= 300 && !u.username ? u.href : ''; } catch { return ''; } };
const attr = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Pictures are re-made in the visitor's browser; only small real JPEG or WebP data is accepted.
const picture = v => {
  const m = /^data:image\/(jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(v || ''));
  if (!m || v.length > 220000) return '';
  try {
    const head = atob(m[2].slice(0, 16));
    return head.startsWith('\xFF\xD8\xFF') || (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') ? v : '';
  } catch { return ''; }
};

const COLS = "slug,title,maker,description,url,store,genre,tools,likes,substr(image,1,5)='/img/' AS local";
const shape = g => ({
  slug: g.slug, title: g.title, maker: g.maker, description: g.description, url: g.url, store: g.store, genre: g.genre,
  tools: g.tools ? g.tools.split(',') : [], likes: g.likes, img: g.local ? `/img/${g.slug}.jpg` : `/api/img/${g.slug}`
});

let ready;
const setup = db => ready ||= db.batch([
  db.prepare("CREATE TABLE IF NOT EXISTS games(id INTEGER PRIMARY KEY, slug TEXT UNIQUE, title TEXT, maker TEXT, description TEXT, url TEXT UNIQUE, store TEXT, genre TEXT, tools TEXT, image TEXT, likes INTEGER DEFAULT 0, status TEXT DEFAULT 'pending', created TEXT DEFAULT CURRENT_TIMESTAMP)"),
  db.prepare('CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, url TEXT, reason TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP)'),
  db.prepare('CREATE TABLE IF NOT EXISTS hits(who TEXT, day TEXT, n INTEGER, PRIMARY KEY(who, day))'),
  db.prepare('CREATE TABLE IF NOT EXISTS likes(slug TEXT, who TEXT, day TEXT, PRIMARY KEY(slug, who))'),
  // Starter listings, inserted oldest first so the first one in the list shows first.
  ...[...SEED].reverse().map(g => db.prepare("INSERT OR IGNORE INTO games(slug,title,maker,description,url,store,genre,tools,image,status) VALUES(?,?,?,?,?,?,?,?,?,'approved')")
    .bind(g.slug, g.title, g.maker, g.description, g.url, g.store, g.genre, g.tools.join(','), g.img))
]).catch(e => { ready = null; throw e; });

const today = () => new Date().toISOString().slice(0, 10);
async function visitor(req) {
  const raw = new TextEncoder().encode(today() + (req.headers.get('cf-connecting-ip') || ''));
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function limited(db, req, bucket, max) {
  const day = today(), who = bucket + (await visitor(req));
  await db.prepare('DELETE FROM hits WHERE day < ?').bind(day).run();
  const r = await db.prepare('INSERT INTO hits VALUES(?,?,1) ON CONFLICT(who,day) DO UPDATE SET n=n+1 RETURNING n').bind(who, day).first();
  return r.n > max;
}
async function sameKey(a, b) {
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0;
}

// /g/<slug>: the game page with its own title and picture, so shared links look right.
async function gamePage(env, url, slug) {
  let g;
  try {
    await setup(env.DB);
    const row = await env.DB.prepare(`SELECT ${COLS} FROM games WHERE slug=? AND status='approved'`).bind(slug).first();
    g = row && shape(row);
  } catch (e) { console.error(e); g = SEED.find(x => x.slug === slug); }
  const page = await env.ASSETS.fetch(new URL('/game/', url));
  let html = await page.text();
  if (g) {
    const img = url.origin + g.img, me = `${url.origin}/g/${g.slug}`;
    html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${attr(g.title)} | Play Made With AI</title>`)
      .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${attr(g.description)}">`)
      .replace(/<link rel="canonical"[^>]*>/, () => `<link rel="canonical" href="${attr(me)}">`)
      .replace(/<meta property="og:[^>]*>/g, '')
      .replace('</head>', () => `<meta property="og:title" content="${attr(g.title)}"><meta property="og:description" content="${attr(g.description)}"><meta property="og:image" content="${attr(img)}"></head>`);
  }
  html = html.replace('</head>', () => `<script>window.SLUG=${JSON.stringify(slug).replace(/</g, '\\u003c')}</script></head>`);
  return new Response(html, { status: g ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

async function sitemap(env, url) {
  let slugs = SEED.map(g => g.slug);
  try {
    await setup(env.DB);
    slugs = (await env.DB.prepare("SELECT slug FROM games WHERE status='approved' LIMIT 5000").all()).results.map(r => r.slug);
  } catch (e) { console.error(e); }
  const locs = ['/', '/submit/', '/rules/', ...slugs.map(s => `/g/${s}`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${locs.map(l => `<url><loc>${url.origin}${l}</loc></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml' } });
}

async function read(db, p) {
  if (p === '/api/games') {
    const { results } = await db.prepare(`SELECT ${COLS} FROM games WHERE status='approved' ORDER BY id DESC LIMIT 500`).all();
    return json({ games: results.map(shape) });
  }
  const im = /^\/api\/img\/([a-z0-9-]{1,80})$/.exec(p);
  if (!im) return json({ error: 'Not found' }, 404);
  const r = await db.prepare("SELECT image FROM games WHERE slug=? AND status='approved'").bind(im[1]).first();
  const m = r && /^data:(image\/\w+);base64,(.+)$/.exec(r.image);
  if (!m) return new Response('Not found', { status: 404 });
  return new Response(Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)), { headers: { 'content-type': m[1], 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' } });
}

async function admin(db, env, req, p, b) {
  if (!env.ADMIN_KEY || await limited(db, req, 'a', 200) || !await sameKey(String(b.key || ''), env.ADMIN_KEY)) return json({ error: 'Not allowed.' }, 403);
  if (p === '/api/admin/list') {
    const [g, r] = await db.batch([
      db.prepare("SELECT * FROM games WHERE status!='removed' ORDER BY status='pending' DESC, id DESC LIMIT 60"),
      db.prepare('SELECT * FROM reports ORDER BY id DESC LIMIT 100')
    ]);
    return json({ games: g.results, reports: r.results });
  }
  if (p === '/api/admin/set' && ['approved', 'removed'].includes(b.status)) {
    await db.prepare('UPDATE games SET status=? WHERE id=?').bind(b.status, Number(b.id)).run();
    return json({ ok: true });
  }
  return json({ error: 'Not found' }, 404);
}

async function like(db, req, b) {
  const slug = clean(b.slug, 80);
  if (await limited(db, req, 'l', 100)) return json({ error: 'Daily limit reached.' }, 429);
  const day = today(), who = await visitor(req);
  await db.prepare('DELETE FROM likes WHERE day < ?').bind(day).run();
  const added = await db.prepare("INSERT OR IGNORE INTO likes(slug,who,day) SELECT slug,?,? FROM games WHERE slug=? AND status='approved'").bind(who, day, slug).run();
  if (added.meta.changes) await db.prepare('UPDATE games SET likes=likes+1 WHERE slug=?').bind(slug).run();
  const g = await db.prepare('SELECT likes FROM games WHERE slug=?').bind(slug).first();
  return g ? json({ likes: g.likes }) : json({ error: 'Not found' }, 404);
}

async function report(db, req, b) {
  const u = link(b.url), reason = clean(b.reason, 500);
  if (!u || !reason) return json({ error: 'Add the https link and the reason.' }, 400);
  if (await limited(db, req, 'r', 5)) return json({ error: 'Daily limit reached. Try again tomorrow.' }, 429);
  await db.prepare('INSERT INTO reports(url,reason) VALUES(?,?)').bind(u, reason).run();
  return json({ ok: true });
}

async function submit(db, req, b) {
  const title = clean(b.title, 80), maker = clean(b.maker, 60), description = clean(b.description, 300), u = link(b.url), image = picture(b.image);
  const tools = TOOLS.filter(t => Array.isArray(b.tools) && b.tools.includes(t));
  if (!title || !maker || !description || !u || !tools.length || !STORES.includes(b.store) || !GENRES.includes(b.genre) || !b.own)
    return json({ error: 'Fill in every box, use an https link, and tick the ownership box.' }, 400);
  if (!image) return json({ error: 'Add a screenshot or cover picture.' }, 400);
  if (await limited(db, req, 's', 5)) return json({ error: 'Daily limit reached. Try again tomorrow.' }, 429);
  const waiting = await db.prepare("SELECT COUNT(*) n FROM games WHERE status='pending'").first();
  if (waiting.n >= 300) return json({ error: 'The review queue is full. Try again later.' }, 503);
  const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'game'}-${crypto.randomUUID().slice(0, 6)}`;
  const r = await db.prepare('INSERT OR IGNORE INTO games(slug,title,maker,description,url,store,genre,tools,image) VALUES(?,?,?,?,?,?,?,?,?)')
    .bind(slug, title, maker, description, u, b.store, b.genre, tools.join(','), image).run();
  return r.meta.changes ? json({ ok: true }) : json({ error: 'That link has already been submitted.' }, 409);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    const share = /^\/g\/([a-z0-9-]{1,80})\/?$/.exec(p);
    if (share) return gamePage(env, url, share[1]);
    if (p === '/sitemap.xml') return sitemap(env, url);
    if (!p.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    try {
      const db = env.DB;
      await setup(db);
      if (req.method === 'GET') return await read(db, p);
      if (req.method !== 'POST') return json({ error: 'Not found' }, 404);
      if (+req.headers.get('content-length') > 250000) return json({ error: 'Too big.' }, 413);
      const text = await req.text();
      if (text.length > 250000) return json({ error: 'Too big.' }, 413);
      let b;
      try { b = JSON.parse(text) || {}; } catch { return json({ error: 'Bad request.' }, 400); }
      if (p.startsWith('/api/admin/')) return await admin(db, env, req, p, b);
      if (p === '/api/like') return await like(db, req, b);
      if (b.website) return json({ ok: true }); // spam trap
      if (p === '/api/report') return await report(db, req, b);
      if (p === '/api/submit') return await submit(db, req, b);
      return json({ error: 'Not found' }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: 'Server problem. Try again later.' }, 500);
    }
  }
};
