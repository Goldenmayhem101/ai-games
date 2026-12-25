import fs from 'node:fs';
import { API, SITES, TOOLS, STORES, GENRES, SEED } from './src/config.mjs';
import { esc, cardHTML, heroHTML } from './src/shared.js';

const read = f => fs.readFileSync(f, 'utf8');
const client = read('src/shared.js').replace(/^export /gm, '') + read('src/client.js');
const opts = l => l.map(x => `<option>${esc(x)}</option>`).join('');

fs.rmSync('dist', { recursive: true, force: true });
for (const s of SITES) {
  const dir = `dist/${s.key}`;
  fs.mkdirSync(`${dir}/img`, { recursive: true });
  const isHub = s.key === 'hub';
  const seed = SEED.filter(g => !s.tool || g.tools.includes(s.tool));
  // Every site keeps all starter games, so an empty tool site can still show "more AI-made games".
  const cfg = { api: isHub ? '' : process.env.API || API, tool: s.tool, hub: isHub, name: s.name, sort: s.sort, seed: SEED };
  const icon = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${s.color}"/><path d="M24 18l22 14-22 14z" fill="#0b0d15"/></svg>`)}`;
  const chips = SITES.map(x => `<a class="chip" href="${x.url}/"${x.key === s.key ? ' aria-current="page"' : ''}>${esc(x.chip)}</a>`).join('');
  const note = `${esc(s.name)} is an independent fan directory. It is not made or endorsed by Anthropic, Google, OpenAI or any other AI company. Product names belong to their owners. Listings are sent in by their makers.`;

  const page = (path, title, desc, body, { script = true, head = '', canonical = true } = {}) => {
    fs.mkdirSync(`${dir}${path}`, { recursive: true });
    fs.writeFileSync(`${dir}${path}index.html`, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="${s.bg}">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${canonical ? `<link rel="canonical" href="${s.url}${path}">` : ''}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${s.url}/img/og.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${icon}"><link rel="stylesheet" href="/app.css"><style>:root{--acc:${s.color}}</style>${head}</head><body class="t-${s.key}"><div class="wrap">
<header><a class="logo" href="/"><i><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1l12 7-12 7z" fill="#0b0d15"/></svg></i>${esc(s.name)}</a>
<form class="search" action="/" role="search"><input id="q" name="q" type="search" placeholder="Search games or makers" aria-label="Search games"></form><a class="btn" href="/submit/">Submit a game</a></header>
<nav class="chips" aria-label="Our game sites">${chips}</nav>
<main>${body}</main>
<footer><p>${note}</p><p><a href="/submit/">Submit a game</a> &middot; <a href="/report/">Report a listing</a> &middot; <a href="/rules/">Rules and privacy</a></p></footer>
</div>${script ? `<script>window.CFG=${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script><script src="/client.js" defer></script>` : ''}</body></html>`);
  };

  const faq = [
    ['Is it free?', 'Yes. Browsing and submitting are free.'],
    ['Which games can I submit?', 'Your own original game that people can already play or download: a web link, Google Play, the App Store, Steam or itch.io.'],
    ['Do you host my game?', 'No. You send a link and a picture, and players go to your game or store page.'],
    ['Why is my game not showing yet?', 'A person checks every submission before it appears.'],
    ['Do I need an account?', 'No. There is nothing to sign up for.']
  ];

  page('/', `${s.h1} - discover and submit | ${s.name}`, s.intro, `
<section class="title"><h1>${esc(s.h1)}</h1><p>${esc(s.intro)}</p></section>
<div id="featured"${seed.length ? '' : ' hidden'}><section class="hero" id="hero" aria-label="Featured game">${seed.length ? heroHTML(seed[0], cfg) : ''}</section><div class="dots" id="dots"></div></div>
<section class="panel first" id="first"${seed.length ? ' hidden' : ''}><h2>Be the first ${esc(s.chip)} game here</h2><p>No one has listed one yet. The first game gets the featured spot at the top of this page.</p><a class="btn" href="/submit/">Submit your game</a></section>
<section id="browse"${seed.length ? '' : ' hidden'}><div class="bar"><h2>${esc(s.list)}</h2><div class="row"><button class="chip" type="button" data-sort="new" aria-pressed="true">Newest</button><button class="chip" type="button" data-sort="top" aria-pressed="false">Most liked</button><button class="chip" type="button" id="surprise">Surprise me</button></div></div>
<div class="chips" id="stores"></div><div class="chips" id="genres"></div>
<div class="grid" id="grid">${seed.map(g => cardHTML(g, cfg)).join('')}</div><p class="panel" id="none" hidden>Nothing matches. Try another search or filter.</p></section>
<section id="more"${seed.length ? ' hidden' : ''}><h2 class="sec">More AI-made games</h2><div class="grid" id="moregrid">${seed.length ? '' : SEED.map(g => cardHTML(g, cfg)).join('')}</div></section>
<h2 class="sec">Get your game seen</h2><div class="steps"><div><b>1</b><strong>Send it in</strong><p>Your game link, a screenshot and a short description. No account needed.</p></div><div><b>2</b><strong>We check it</strong><p>A person looks at every game, so the list stays clean.</p></div><div><b>3</b><strong>Players find it</strong><p>Your game gets its own page you can share anywhere.</p></div></div>
<div class="cta"><div><h2>Made a game with AI?</h2><p>Phone, PC or browser: put it in front of new players.</p></div><a class="btn" href="/submit/">Submit your game</a></div>
<h2 class="sec">Questions</h2>${faq.map(([a, b]) => `<details><summary>${esc(a)}</summary><p>${esc(b)}</p></details>`).join('')}`);

  page('/game/', `Game | ${s.name}`, s.intro, `<div id="game"><p class="hint">Loading...</p></div><section id="rel" hidden><h2 class="sec">More games</h2><div class="grid" id="relgrid"></div></section>`, { canonical: isHub });

  page('/submit/', `Submit your game | ${s.name}`, 'Add your original AI-made game so players can find it. Free, no account.', `
<section class="title"><h1>Submit your game</h1><p>Free and without an account. A person checks every game before it appears.</p></section>
<div class="formwrap"><form id="submit" class="panel">
<label for="t">Game name</label><input id="t" name="title" maxlength="80" required>
<label for="m">Your name or studio</label><input id="m" name="maker" maxlength="60" required>
<label for="u">Link to the game (https)</label><input id="u" name="url" type="url" maxlength="300" placeholder="https://" required>
<label for="st">Where is it?</label><select id="st" name="store">${opts(STORES)}</select>
<label for="ge">Type of game</label><select id="ge" name="genre">${opts(GENRES)}</select>
<label>AI tools you built it with</label><div class="checks">${TOOLS.map(x => `<label><input type="checkbox" name="tools" value="${x}"${x === s.tool ? ' checked' : ''}> ${x === 'Other' ? 'Other AI tool' : x}</label>`).join('')}</div>
<label for="d">Short description</label><textarea id="d" name="description" rows="3" maxlength="300" required></textarea>
<label for="pic">Screenshot or cover picture</label><input id="pic" type="file" accept="image/png,image/jpeg,image/webp"><p class="hint" id="picmsg">A wide picture works best, such as your 1024 x 500 store graphic.</p>
<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<label class="agree"><input type="checkbox" name="own" value="1" required> This is my own original game and picture, and I agree to the <a href="/rules/">rules</a>.</label>
<div class="row"><button class="btn" type="submit">Send for review</button></div><p id="msg" role="status"></p></form>
<aside class="sticky"><p class="hint">How your game will look</p><div id="preview"></div></aside></div>`);

  page('/report/', `Report a listing | ${s.name}`, 'Report a copied, broken or unsafe listing.', `
<section class="title"><h1>Report a listing</h1><p>Copied game, your work used without permission, or a broken or unsafe link: tell us here.</p></section>
<form id="report" class="panel"><label for="u">Link of the listed game</label><input id="u" name="url" type="url" required>
<label for="r">What is wrong?</label><textarea id="r" name="reason" rows="4" maxlength="500" required></textarea>
<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="row"><button class="btn" type="submit">Send report</button></div><p id="msg" role="status"></p></form>`);

  page('/rules/', `Rules and privacy | ${s.name}`, 'Submission rules and privacy.', `
<section class="title"><h1>Rules and privacy</h1></section><div class="panel"><h2>Rules</h2><ul><li>Only your own original game and pictures. No clones, stolen art or other people's characters.</li><li>No adult, hateful, gambling, scam or harmful content.</li><li>The link must go to the game or its official store page.</li><li>We may decline or remove any listing.</li><li>Games are hosted elsewhere. Download only from places you trust.</li></ul>
<h2>Privacy</h2><p>No account or email is needed. We store what you type in the submit and report forms, and the picture you add. Submitted listings become public once approved. To limit spam and repeat likes we keep a scrambled code made from your internet address and the date. It is cleared on a later day and may stay in database backups for about a week. Your browser remembers which games you liked. Use the report page to ask for removal.</p></div>`, { script: false });

  if (isHub) {
    page('/admin/', 'Review games', 'Owner review page.', `
<section class="title"><h1>Review games</h1></section><div class="panel"><label for="k">Owner key</label><input id="k" type="password" autocomplete="current-password"><div class="row"><button class="btn" type="button" id="load">Show submissions</button></div><p id="am"></p></div><h2 class="sec">Submissions</h2><div class="grid" id="list"></div><script src="/admin.js"></script>`, { script: false, head: '<meta name="robots" content="noindex">' });
    fs.copyFileSync('src/admin.js', `${dir}/admin.js`);
  }

  fs.writeFileSync(`${dir}/app.css`, read('src/app.css') + read(`src/themes/${s.key}.css`));
  fs.writeFileSync(`${dir}/client.js`, client);
  for (const g of SEED) fs.copyFileSync(`src${g.img}`, `${dir}${g.img}`);
  fs.copyFileSync(`src/img/og-${s.key}.jpg`, `${dir}/img/og.jpg`);
  fs.writeFileSync(`${dir}/img/placeholder.svg`, '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500"><rect width="1024" height="500" fill="#121624"/><text x="512" y="262" fill="#9ca6c6" font-family="sans-serif" font-size="40" text-anchor="middle">Your picture</text></svg>');
  fs.writeFileSync(`${dir}/robots.txt`, `User-agent: *\nAllow: /\nSitemap: ${s.url}/sitemap.xml\n`);
  // The hub's sitemap is made live by the worker so approved games are included.
  if (!isHub) fs.writeFileSync(`${dir}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/submit/', '/rules/'].map(p => `<url><loc>${s.url}${p}</loc></url>`).join('')}</urlset>`);

  const conf = { name: s.worker, compatibility_date: '2026-12-01', workers_dev: true, assets: { directory: `./dist/${s.key}` } };
  if (isHub) Object.assign(conf, { main: 'src/worker.js', keep_vars: true, assets: { ...conf.assets, binding: 'ASSETS' }, d1_databases: [{ binding: 'DB', database_name: 'playmadewithai', database_id: '6b531dc6-3ad9-42ed-9425-1d761d500cc3' }] });
  fs.writeFileSync(`wrangler.${s.key}.jsonc`, JSON.stringify(conf, null, 2) + '\n');
}
console.log('built', SITES.length, 'sites');
