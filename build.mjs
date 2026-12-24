import fs from 'node:fs';
import { API, SITES, TOOLS, SEED } from './src/config.mjs';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STORES = ['Google Play', 'App Store', 'Steam', 'Web browser', 'itch.io', 'Other'];
const hub = SITES[0];
fs.rmSync('dist', { recursive: true, force: true });
for (const s of SITES) {
  const dir = `dist/${s.key}`; fs.mkdirSync(dir, { recursive: true });
  const nav = SITES.map(x => `<a href="${x.url}/">${x.key === 'hub' ? 'All games' : esc(x.tool === 'Other' ? 'Other AI' : x.tool)}</a>`).join('');
  const note = `${esc(s.name)} is an independent fan directory. It is not made or endorsed by Anthropic, Google, OpenAI or any other AI company. Product names belong to their owners. Listings are sent in by their makers.`;
  const page = (path, title, desc, body, cfg = false) => {
    const d = `${dir}${path}`; fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(`${d}index.html`, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${s.url}${path}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<link rel="stylesheet" href="/app.css"><style>:root{--acc:${s.color}}</style></head><body><div class="wrap">
<nav><b><a href="/">${esc(s.name)}</a></b>${nav}</nav>
<main>${body}</main>
<footer><p>${note}</p><p><a href="/submit/">Submit a game</a> · <a href="/report/">Report a listing</a> · <a href="/rules/">Rules and privacy</a></p></footer>
</div>${cfg ? `<script>window.CFG=${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script><script src="/client.js" defer></script>` : ''}</body></html>`);
  };
  const seed = SEED.filter(g => !s.tool || g.tools.includes(s.tool));
  const cfg = { api: API, tool: s.tool, seed };
  page('/', `${s.h1} - play and submit | ${s.name}`, s.intro, `
<section class="hero"><h1>${esc(s.h1)}</h1><p>${esc(s.intro)}</p><a class="btn" href="/submit/">Submit your game</a></section>
<div class="filters"><input id="q" type="search" placeholder="Search games or makers" aria-label="Search"><select id="store" aria-label="Where to play"><option value="">All platforms</option>${STORES.map(x => `<option>${x}</option>`).join('')}</select></div>
<div class="grid" id="grid"></div>
<p id="empty" hidden>No games here yet. <a href="/submit/">Be the first to submit one.</a></p>
<noscript>${seed.map(g => `<p><a href="${g.url}">${esc(g.title)}</a> by ${esc(g.maker)}</p>`).join('')}</noscript>`, cfg);
  page('/submit/', `Submit your game | ${s.name}`, 'Add your original game so players can find it. Free.', `
<h1>Submit your game</h1><p>Free. Paste the link where people can play or download it. A person checks every game before it appears.</p>
<form id="submit" class="card">
<label for="t">Game name</label><input id="t" name="title" maxlength="80" required>
<label for="m">Your name or studio</label><input id="m" name="maker" maxlength="60" required>
<label for="u">Link to the game (https)</label><input id="u" name="url" type="url" maxlength="300" placeholder="https://" required>
<label for="st">Where is it?</label><select id="st" name="store">${STORES.map(x => `<option>${x}</option>`).join('')}</select>
<label>AI tools you built it with</label><div class="checks">${TOOLS.map(x => `<label><input type="checkbox" name="tools" value="${x}"${x === s.tool ? ' checked' : ''}> ${x === 'Other' ? 'Other AI tool' : x}</label>`).join('')}</div>
<label for="d">Short description</label><textarea id="d" name="description" rows="3" maxlength="300" required></textarea>
<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<label><input type="checkbox" name="own" value="1" required style="width:auto"> This is my own original game and I agree to the <a href="/rules/">rules</a>.</label>
<p><button type="submit">Send for review</button></p><p id="msg" role="status"></p></form>`, { ...cfg, seed: [] });
  page('/report/', `Report a listing | ${s.name}`, 'Report a copied, broken or unsafe listing.', `
<h1>Report a listing</h1><p>Copied game, your work used without permission, broken or unsafe link: tell us here.</p>
<form id="report" class="card"><label for="u">Link of the listed game</label><input id="u" name="url" type="url" required>
<label for="r">What is wrong?</label><textarea id="r" name="reason" rows="4" maxlength="500" required></textarea>
<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><p><button type="submit">Send report</button></p><p id="msg" role="status"></p></form>`, { ...cfg, seed: [] });
  page('/rules/', `Rules and privacy | ${s.name}`, 'Submission rules and privacy.', `
<h1>Rules</h1><ul><li>Only your own original game. No clones, stolen art or other people's characters.</li><li>No adult, hateful, gambling, scam or harmful content.</li><li>The link must go to the game or its official store page.</li><li>We may decline or remove any listing.</li><li>Games are hosted elsewhere. Download only from places you trust.</li></ul>
<h2>Privacy</h2><p>No account or email is needed. We store what you type in the forms. To limit spam we keep a scrambled code made from your internet address and the date, deleted after that day. Listing details you submit become public once approved. Use the report page to ask for removal.</p>`);
  if (s.key === 'hub') {
    page('/admin/', 'Review games', 'Owner review page.', `<meta name="robots" content="noindex">
<h1>Review games</h1><div class="card"><label for="k">Owner key</label><input id="k" type="password" autocomplete="current-password"><p><button id="load">Show submissions</button></p><p id="am"></p></div><div id="list" class="grid"></div>
<script>(function(){var $=function(i){return document.getElementById(i)};
function call(p,o){o.key=$('k').value;return fetch('/api/admin/'+p,{method:'POST',body:JSON.stringify(o)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error);return j})})}
function el(t,x){var e=document.createElement(t);if(x)e.textContent=x;return e}
function load(){call('list',{}).then(function(d){$('list').textContent='';$('am').textContent=d.games.length+' games, '+d.reports.length+' reports';
d.games.forEach(function(g){var c=el('article');c.className='card';c.appendChild(el('h3',g.title+' ('+g.status+')'));c.appendChild(el('p',g.maker+' | '+g.store+' | '+g.tools));c.appendChild(el('p',g.description));c.appendChild(el('p',g.url));
var a=el('a','Open link');a.href=g.url;a.target='_blank';a.rel='noopener noreferrer';c.appendChild(a);
[['approved','Approve'],['removed','Remove']].forEach(function(x){var b=el('button',x[1]);b.onclick=function(){call('set',{id:g.id,status:x[0]}).then(load)};c.appendChild(b)});$('list').appendChild(c)});
d.reports.forEach(function(r){var c=el('article');c.className='card';c.appendChild(el('h3','Report'));c.appendChild(el('p',r.url));c.appendChild(el('p',r.reason));$('list').appendChild(c)})}).catch(function(e){$('am').textContent=e.message})}
$('load').onclick=load})()</script>`);
  }
  fs.copyFileSync('src/app.css', `${dir}/app.css`); fs.copyFileSync('src/client.js', `${dir}/client.js`);
  fs.writeFileSync(`${dir}/robots.txt`, `User-agent: *\nAllow: /\nSitemap: ${s.url}/sitemap.xml\n`);
  fs.writeFileSync(`${dir}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/submit/', '/rules/'].map(p => `<url><loc>${s.url}${p}</loc></url>`).join('')}</urlset>`);
  const conf = { name: s.worker, compatibility_date: '2026-12-01', workers_dev: true, assets: { directory: `./dist/${s.key}` } };
  if (s.key === 'hub') Object.assign(conf, { main: 'src/worker.js', keep_vars: true, assets: { ...conf.assets, binding: 'ASSETS' }, d1_databases: [{ binding: 'DB', database_name: 'playmadewithai' }] });
  fs.writeFileSync(`wrangler.${s.key}.jsonc`, JSON.stringify(conf, null, 2) + '\n');
}
console.log('built', SITES.length, 'sites');
