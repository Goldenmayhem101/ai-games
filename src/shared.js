export function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
export function imgSrc(g, cfg) { return g.img && g.img.indexOf('/api/') === 0 ? cfg.api + g.img : g.img || ''; }
export function gameLink(g, cfg) { return (cfg.hub ? '/g/' : '/game/?g=') + encodeURIComponent(g.slug); }
export function toolTags(g) { return (g.tools || []).map(function (t) { return '<span class="tag">' + esc(t === 'Other' ? 'Other AI' : t) + '</span>'; }).join(''); }
export function likeButton(g) { return '<button class="like" type="button" data-like="' + esc(g.slug) + '" aria-label="Like ' + esc(g.title) + '"><span aria-hidden="true">&#9829;</span> <b>' + (g.likes | 0) + '</b></button>'; }
export function actionLabel(store) { return store === 'Web browser' ? 'Play now' : store === 'Other' ? 'Get the game' : 'Get it on ' + store; }
export function cardHTML(g, cfg) {
  var href = esc(gameLink(g, cfg));
  return '<article class="card"><a class="shot" href="' + href + '" tabindex="-1" aria-hidden="true"><img src="' + esc(imgSrc(g, cfg)) + '" alt="" loading="lazy" width="1024" height="500"><span class="pill">' + esc(g.store) + '</span></a>' +
    '<div class="body"><h3><a href="' + href + '">' + esc(g.title) + '</a></h3><p class="by">' + esc(g.maker) + ' &middot; ' + esc(g.genre) + '</p><p class="desc">' + esc(g.description) + '</p><div class="foot"><div>' + toolTags(g) + '</div>' + likeButton(g) + '</div></div></article>';
}
export function heroHTML(g, cfg) {
  return '<a class="heroshot" href="' + esc(gameLink(g, cfg)) + '"><img src="' + esc(imgSrc(g, cfg)) + '" alt="' + esc(g.title) + '" width="1024" height="500" fetchpriority="high"></a>' +
    '<div class="heroinfo"><span class="kicker">Featured game</span><h2>' + esc(g.title) + '</h2><p class="by">by ' + esc(g.maker) + '</p><p>' + esc(g.description) + '</p>' +
    '<div class="row"><a class="btn" href="' + esc(g.url) + '" target="_blank" rel="noopener nofollow ugc">' + esc(actionLabel(g.store)) + '</a><a class="btn ghost" href="' + esc(gameLink(g, cfg)) + '">Details</a></div></div>';
}
