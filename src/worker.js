// Hub API and share pages. Visitors submit games; nothing shows until approved.
import { SEED, TOOLS, STORES, GENRES } from './config.mjs';

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const reply = (o, status, extra) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });
const json = (o, status = 200) => reply(o, status, cors);
const own = (o, status = 200) => reply(o, status); // owner replies: readable by this site only
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const link = v => { try { const u = new URL(String(v).trim()); return u.protocol === 'https:' && u.hostname.includes('.') && u.href.length <= 300 && !u.username ? u.href : ''; } catch { return ''; } };
const attr = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// A store button must lead to that store.
const HOSTS = { 'Google Play': 'play.google.com', 'App Store': 'apps.apple.com', Steam: 'store.steampowered.com', 'itch.io': 'itch.io' };
export const rightStore = (store, u) => {
  const want = HOSTS[store];
  if (!want) return true;
  const host = new URL(u).hostname;
  return host === want || (want === 'itch.io' && host.endsWith('.itch.io'));
};

// Pictures are re-made in the visitor's browser; only small real JPEG or WebP data is accepted.
const picture = v => {
  const m = /^data:image\/(jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(v || ''));
  if (!m || v.length > 220000) return '';
  try {
    const head = atob(m[2].slice(0, 16));
    return head.startsWith('\xFF\xD8\xFF') || (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') ? v : '';
  } catch { return ''; }
};
function pictureResponse(data, cache) {
  const m = /^data:(image\/\w+);base64,(.+)$/.exec(data || '');
  if (!m) return new Response('Not found', { status: 404 });
  const s = atob(m[2]), bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i); // a plain loop stays inside the free CPU limit
  return new Response(bytes, { headers: { 'content-type': m[1], 'cache-control': cache, 'x-content-type-options': 'nosniff' } });
}

const COLS = "slug,title,maker,description,url,store,genre,tools,likes,substr(image,1,5)='/img/' AS local";
const shape = g => ({
  slug: g.slug, title: g.title, maker: g.maker, description: g.description, url: g.url, store: g.store, genre: g.genre,
  tools: g.tools ? g.tools.split(',') : [], likes: g.likes, img: g.local ? `/img/${g.slug}.jpg` : `/api/img/${g.slug}`
});

async function prepare(db) {
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS games(id INTEGER PRIMARY KEY, slug TEXT UNIQUE, title TEXT, maker TEXT, description TEXT, url TEXT UNIQUE, store TEXT, genre TEXT, tools TEXT, image TEXT, likes INTEGER DEFAULT 0, status TEXT DEFAULT 'pending', created TEXT DEFAULT CURRENT_TIMESTAMP)"),
    db.prepare('CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, url TEXT, reason TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP)'),
    db.prepare('CREATE TABLE IF NOT EXISTS hits(who TEXT, day TEXT, n INTEGER, PRIMARY KEY(who, day))'),
    db.prepare('CREATE TABLE IF NOT EXISTS likes(slug TEXT, who TEXT, day TEXT, PRIMARY KEY(slug, who))'),
    db.prepare('CREATE INDEX IF NOT EXISTS hits_day ON hits(day)'),
    db.prepare('CREATE INDEX IF NOT EXISTS likes_day ON likes(day)'),
    db.prepare('CREATE INDEX IF NOT EXISTS games_status ON games(status, id)')
  ]);
  // Starter listings follow config.mjs (never their likes or status). Oldest first, so the first one shows first.
  for (const g of [...SEED].reverse()) {
    try {
      await db.prepare(`INSERT INTO games(slug,title,maker,description,url,store,genre,tools,image,status) VALUES(?,?,?,?,?,?,?,?,?,'approved')
        ON CONFLICT(slug) DO UPDATE SET title=excluded.title, maker=excluded.maker, description=excluded.description, url=excluded.url, store=excluded.store, genre=excluded.genre, tools=excluded.tools, image=excluded.image WHERE status!='removed'
        ON CONFLICT DO NOTHING`)
        .bind(g.slug, g.title, g.maker, g.description, g.url, g.store, g.genre, g.tools.join(','), g.img).run();
    } catch (e) { console.error(e); } // one bad starter entry must not stop the whole site
  }
}
// Remember only that setup finished, so one abandoned first visit cannot leave later visitors waiting.
let done;
const setup = async db => { if (!done) { await prepare(db); done = true; } };

const today = () => new Date().toISOString().slice(0, 10);
const utf8 = s => new TextEncoder().encode(s);
// One home IPv6 connection owns a whole /64 block, so limit by the block, not the single address.
export const network = ip => {
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::');
  const a = head ? head.split(':') : [], z = tail ? tail.split(':') : [];
  const full = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - z.length)).fill('0'), ...z];
  return full.slice(0, 4).map(h => (parseInt(h, 16) || 0).toString(16)).join(':');
};
// A daily visitor code. It is keyed with the owner's secret, so the database alone cannot be turned back into addresses.
async function visitor(req, env) {
  const key = await crypto.subtle.importKey('raw', utf8(env.ADMIN_KEY || 'no-key-yet'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, utf8(today() + network(req.headers.get('cf-connecting-ip') || '')));
  return [...new Uint8Array(mac)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}
// Adds one and returns the total. Once past the limit nothing more is written, so refused requests cost little.
async function count(db, who, max) {
  const day = today();
  await db.prepare('DELETE FROM hits WHERE day < ?').bind(day).run();
  const r = await db.prepare('INSERT INTO hits VALUES(?,?,1) ON CONFLICT(who,day) DO UPDATE SET n=n+1 WHERE n<=? RETURNING n').bind(who, day, max).first();
  return r ? r.n : max + 1;
}
const limited = async (db, env, req, bucket, max) => await count(db, bucket + await visitor(req, env), max) > max;
async function sameKey(a, b) {
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(s)));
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
  return pictureResponse(r && r.image, 'public, max-age=3600');
}

// Removing also drops the picture and frees the link, so the real maker can still submit it.
const remove = (db, where, value) => db.prepare(`UPDATE games SET status='removed', url=url||'#removed-'||id, image='' WHERE status!='removed' AND ${where}=?`).bind(value).run();

const LIST = 'id,title,maker,description,url,store,genre,tools,status';
async function admin(db, env, req, p, b) {
  if (!env.ADMIN_KEY) return own({ error: 'Not allowed.' }, 403);
  // The daily limit alone cannot stop guesses sent all at once, so the key itself has to be long.
  if (env.ADMIN_KEY.length < 20) return own({ error: 'The owner key saved in Cloudflare is too short. Use 20 or more characters.' }, 403);
  // Only wrong keys count against the daily limit, so reviewing never locks the owner out.
  const who = 'a' + await visitor(req, env);
  const wrong = await db.prepare('SELECT n FROM hits WHERE who=? AND day=?').bind(who, today()).first();
  if (wrong && wrong.n >= 20) return own({ error: 'Too many wrong tries today.' }, 403);
  if (!await sameKey(String(b.key || ''), env.ADMIN_KEY)) {
    await count(db, who, 20);
    return own({ error: 'Not allowed.' }, 403);
  }
  if (p === '/api/admin/list') {
    const [waiting, pending, live, reports] = await db.batch([
      db.prepare("SELECT COUNT(*) n FROM games WHERE status='pending'"),
      db.prepare(`SELECT ${LIST} FROM games WHERE status='pending' ORDER BY id LIMIT 30`),
      db.prepare(`SELECT ${LIST} FROM games WHERE status='approved' ORDER BY id DESC LIMIT 200`),
      db.prepare('SELECT id,url,reason FROM reports ORDER BY id DESC LIMIT 50')
    ]);
    return own({ waiting: waiting.results[0].n, pending: pending.results, live: live.results, reports: reports.results });
  }
  if (p === '/api/admin/image') {
    const r = await db.prepare('SELECT slug,image FROM games WHERE id=?').bind(Number(b.id)).first();
    if (r && r.image.startsWith('/img/')) return env.ASSETS.fetch(new URL(r.image, req.url));
    return pictureResponse(r && r.image, 'no-store');
  }
  if (p === '/api/admin/set' && b.status === 'approved') {
    await db.prepare("UPDATE games SET status='approved' WHERE id=? AND status='pending'").bind(Number(b.id)).run();
    return own({ ok: true });
  }
  if (p === '/api/admin/set' && b.status === 'removed') {
    await remove(db, 'id', Number(b.id));
    return own({ ok: true });
  }
  if (p === '/api/admin/remove-link') {
    const u = link(b.url);
    const done = u ? await remove(db, 'url', u) : null;
    return done && done.meta.changes ? own({ ok: true }) : own({ error: 'No listing uses that link.' }, 404);
  }
  if (p === '/api/admin/report-done') {
    await db.prepare('DELETE FROM reports WHERE id=?').bind(Number(b.id)).run();
    return own({ ok: true });
  }
  return own({ error: 'Not found' }, 404);
}

async function like(db, env, req, b) {
  const slug = clean(b.slug, 80);
  if (await limited(db, env, req, 'l', 100)) return json({ error: 'Daily limit reached.' }, 429);
  const day = today(), who = await visitor(req, env);
  await db.prepare('DELETE FROM likes WHERE day < ?').bind(day).run();
  const added = await db.prepare("INSERT OR IGNORE INTO likes(slug,who,day) SELECT slug,?,? FROM games WHERE slug=? AND status='approved'").bind(who, day, slug).run();
  if (added.meta.changes) await db.prepare('UPDATE games SET likes=likes+1 WHERE slug=?').bind(slug).run();
  const g = await db.prepare("SELECT likes FROM games WHERE slug=? AND status='approved'").bind(slug).first();
  return g ? json({ likes: g.likes }) : json({ error: 'Not found' }, 404);
}

async function report(db, env, req, b) {
  const u = link(b.url), reason = clean(b.reason, 500);
  if (!u || !reason) return json({ error: 'Add the https link and the reason.' }, 400);
  if (await limited(db, env, req, 'r', 5)) return json({ error: 'Daily limit reached. Try again tomorrow.' }, 429);
  await db.prepare('INSERT INTO reports(url,reason) VALUES(?,?)').bind(u, reason).run();
  return json({ ok: true });
}

async function submit(db, env, req, b) {
  const title = clean(b.title, 80), maker = clean(b.maker, 60), description = clean(b.description, 300), u = link(b.url), image = picture(b.image);
  const tools = TOOLS.filter(t => Array.isArray(b.tools) && b.tools.includes(t));
  if (!title || !maker || !description || !u || !tools.length || !STORES.includes(b.store) || !GENRES.includes(b.genre) || !b.own)
    return json({ error: 'Fill in every box, use an https link, and tick the ownership box.' }, 400);
  if (!rightStore(b.store, u)) return json({ error: `For ${b.store}, the link must be on ${HOSTS[b.store]}.` }, 400);
  if (!image) return json({ error: 'Add a screenshot or cover picture.' }, 400);
  if (await limited(db, env, req, 's', 5)) return json({ error: 'Daily limit reached. Try again tomorrow.' }, 429);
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
      if (p === '/api/like') return await like(db, env, req, b);
      if (b.website) return json({ ok: true }); // spam trap
      if (p === '/api/report') return await report(db, env, req, b);
      if (p === '/api/submit') return await submit(db, env, req, b);
      return json({ error: 'Not found' }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: 'Server problem. Try again later.' }, 500);
    }
  }
};
