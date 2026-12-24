// Hub API: visitors submit games, nothing shows until approved.
const TOOLS = ['Claude', 'Gemini', 'ChatGPT', 'Other'];
const STORES = ['Google Play', 'App Store', 'Steam', 'Web browser', 'itch.io', 'Other'];
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors } });
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const link = v => { try { const u = new URL(String(v).trim()); return u.protocol === 'https:' && u.hostname.includes('.') && u.href.length <= 300 && !u.username ? u.href : ''; } catch { return ''; } };
let ready;
const setup = db => ready ||= db.batch([
  db.prepare("CREATE TABLE IF NOT EXISTS games(id INTEGER PRIMARY KEY, title TEXT, maker TEXT, description TEXT, url TEXT UNIQUE, store TEXT, tools TEXT, status TEXT DEFAULT 'pending', created TEXT DEFAULT CURRENT_TIMESTAMP)"),
  db.prepare("CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, url TEXT, reason TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP)"),
  db.prepare("CREATE TABLE IF NOT EXISTS hits(who TEXT, day TEXT, n INTEGER, PRIMARY KEY(who, day))")
]).catch(e => { ready = null; throw e; });

async function limited(db, req, max) {
  const day = new Date().toISOString().slice(0, 10);
  const raw = new TextEncoder().encode(day + (req.headers.get('cf-connecting-ip') || ''));
  const who = [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
  await db.prepare('DELETE FROM hits WHERE day < ?').bind(day).run();
  const r = await db.prepare('INSERT INTO hits VALUES(?,?,1) ON CONFLICT(who,day) DO UPDATE SET n=n+1 RETURNING n').bind(who, day).first();
  return r.n > max;
}
async function sameKey(a, b) {
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0;
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    if (!p.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    try {
      const db = env.DB; await setup(db);
      if (p === '/api/games' && req.method === 'GET') {
        const tool = url.searchParams.get('tool');
        const { results } = await db.prepare("SELECT title,maker,description,url,store,tools FROM games WHERE status='approved' ORDER BY id DESC LIMIT 500").all();
        const games = results.map(g => ({ ...g, tools: g.tools.split(',') })).filter(g => !tool || g.tools.includes(tool));
        return json({ games });
      }
      if (req.method !== 'POST') return json({ error: 'Not found' }, 404);
      const text = await req.text();
      if (text.length > 5000) return json({ error: 'Too long.' }, 413);
      let b; try { b = JSON.parse(text); } catch { return json({ error: 'Bad request.' }, 400); }
      if (p.startsWith('/api/admin')) {
        if (!env.ADMIN_KEY || await limited(db, req, 200) || !await sameKey(String(b.key || ''), env.ADMIN_KEY)) return json({ error: 'Not allowed.' }, 403);
        if (p === '/api/admin/list') {
          const [g, r] = await db.batch([db.prepare("SELECT * FROM games WHERE status!='removed' ORDER BY status='pending' DESC, id DESC LIMIT 200"), db.prepare('SELECT * FROM reports ORDER BY id DESC LIMIT 100')]);
          return json({ games: g.results, reports: r.results });
        }
        if (p === '/api/admin/set' && ['approved', 'removed'].includes(b.status)) {
          await db.prepare('UPDATE games SET status=? WHERE id=?').bind(b.status, Number(b.id)).run();
          return json({ ok: true });
        }
        return json({ error: 'Not found' }, 404);
      }
      if (b.website) return json({ ok: true }); // spam trap
      if (await limited(db, req, 5)) return json({ error: 'Daily limit reached. Try again tomorrow.' }, 429);
      if (p === '/api/report') {
        const u = link(b.url), reason = clean(b.reason, 500);
        if (!u || !reason) return json({ error: 'Add the https link and the reason.' }, 400);
        await db.prepare('INSERT INTO reports(url,reason) VALUES(?,?)').bind(u, reason).run();
        return json({ ok: true });
      }
      if (p === '/api/submit') {
        const title = clean(b.title, 80), maker = clean(b.maker, 60), description = clean(b.description, 300), u = link(b.url);
        const tools = (Array.isArray(b.tools) ? b.tools : []).filter(t => TOOLS.includes(t));
        if (!title || !maker || !description || !u || !tools.length || !STORES.includes(b.store) || !b.own)
          return json({ error: 'Fill in every box, use an https link, and tick the ownership box.' }, 400);
        const waiting = await db.prepare("SELECT COUNT(*) n FROM games WHERE status='pending'").first();
        if (waiting.n >= 500) return json({ error: 'The review queue is full. Try again later.' }, 503);
        const r = await db.prepare('INSERT OR IGNORE INTO games(title,maker,description,url,store,tools) VALUES(?,?,?,?,?,?)').bind(title, maker, description, u, b.store, tools.join(',')).run();
        return r.meta.changes ? json({ ok: true }) : json({ error: 'That link has already been submitted.' }, 409);
      }
      return json({ error: 'Not found' }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: 'Server problem. Try again later.' }, 500);
    }
  }
};
