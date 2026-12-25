(function () {
  var C = window.CFG, $ = function (i) { return document.getElementById(i); };
  var games = C.seed.slice(), liked = {}, loaded = false;
  try { liked = JSON.parse(localStorage.getItem('liked') || '{}'); } catch (e) {}
  var mine = function (list) { return C.tool ? list.filter(function (g) { return (g.tools || []).indexOf(C.tool) > -1; }) : list; };
  var top = function (list) { return list.slice().sort(function (a, b) { return (b.likes | 0) - (a.likes | 0); }); };
  var uniq = function (l, k) { return l.map(function (g) { return g[k]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }); };
  var cards = function (l) { return l.map(function (g) { return cardHTML(g, C); }).join(''); };
  function marks() { document.querySelectorAll('[data-like]').forEach(function (b) { b.classList.toggle('on', !!liked[b.dataset.like]); }); }
  function post(path, body) {
    return fetch(C.api + '/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Something went wrong.'); return j; }); });
  }
  // Our own messages are plain Errors; anything else is the browser failing to connect.
  var friendly = function (x) { return x.name === 'Error' ? x.message : 'Could not reach the server. Try again later.'; };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-like]'); if (!b || liked[b.dataset.like]) return;
    var slug = b.dataset.like, n = b.querySelector('b'); liked[slug] = 1; n.textContent = +n.textContent + 1; marks();
    post('like', { slug: slug }).then(function (j) {
      games.forEach(function (g) { if (g.slug === slug) g.likes = j.likes; });
      n.textContent = j.likes; try { localStorage.setItem('liked', JSON.stringify(liked)); } catch (err) {}
    }).catch(function () { delete liked[slug]; n.textContent = +n.textContent - 1; marks(); });
  });

  var views = [];

  /* home */
  if ($('grid')) {
    var state = { q: new URLSearchParams(location.search).get('q') || '', store: '', genre: '', sort: C.sort || 'new' }, at = 0, timer;
    var q = $('q'); q.value = state.q; q.form.onsubmit = function (e) { e.preventDefault(); };
    var chips = function (box, key, values, all) {
      $(box).innerHTML = [''].concat(values).map(function (v) { return '<button class="chip" type="button" data-k="' + key + '" data-v="' + esc(v) + '" aria-pressed="' + (state[key] === v) + '">' + esc(v || all) + '</button>'; }).join('');
    };
    var hero = function () {
      var f = top(mine(games)).slice(0, 5); if (!f.length) return;
      at = at % f.length; $('hero').innerHTML = heroHTML(f[at], C);
      $('dots').innerHTML = f.length < 2 ? '' : f.map(function (g, i) { return '<button type="button" data-hero="' + i + '" aria-label="Show ' + esc(g.title) + '" aria-current="' + (i === at) + '"></button>'; }).join('');
    };
    var found = function (g) { return (g.title + ' ' + g.maker + ' ' + g.description + ' ' + g.genre).toLowerCase().indexOf(state.q.toLowerCase()) > -1; };
    var list = function () {
      var l = mine(games).filter(function (g) {
        return (!state.store || g.store === state.store) && (!state.genre || g.genre === state.genre) && found(g);
      });
      return state.sort === 'top' ? top(l) : l;
    };
    var draw = function () {
      var all = mine(games), l = list();
      $('featured').hidden = !all.length || !!state.q; $('first').hidden = !!all.length; $('browse').hidden = !all.length;
      $('more').hidden = !!all.length; $('moregrid').innerHTML = all.length ? '' : cards(games.filter(found)) || '<p class="panel">Nothing matches. Try another search.</p>';
      chips('stores', 'store', uniq(all, 'store'), 'All platforms'); chips('genres', 'genre', uniq(all, 'genre'), 'All types');
      $('grid').innerHTML = cards(l); $('none').hidden = !!l.length || !all.length;
      document.querySelectorAll('[data-sort]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.sort === state.sort); });
      marks();
    };
    q.oninput = function () { state.q = q.value; draw(); };
    document.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.k) { state[b.dataset.k] = b.dataset.v; draw(); }
      if (b.dataset.sort) { state.sort = b.dataset.sort; draw(); }
      if (b.dataset.hero) { at = +b.dataset.hero; hero(); clearInterval(timer); }
      if (b.id === 'surprise') { var l = list(); if (l.length) location.href = gameLink(l[Math.floor(Math.random() * l.length)], C); }
    });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(function () { if (!document.hidden && !$('featured').matches(':hover, :focus-within')) { at++; hero(); } }, 7000);
    views.push(function () { hero(); draw(); });
  }

  /* one game */
  if ($('game')) {
    var slug = window.SLUG || new URLSearchParams(location.search).get('g') || '', shown = '';
    views.push(function () {
      var g = games.filter(function (x) { return x.slug === slug; })[0];
      if (!g) {
        if (loaded) { $('game').innerHTML = '<div class="panel first"><h2>Game not found</h2><p>It may have been removed.</p><a class="btn" href="/">See all games</a></div>'; $('rel').hidden = true; }
        return;
      }
      var key = JSON.stringify(g); if (key === shown) return; shown = key;
      document.title = g.title + ' | ' + C.name;
      var canon = document.querySelector('link[rel=canonical]') || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'canonical' }));
      canon.href = (C.api || location.origin) + '/g/' + encodeURIComponent(g.slug);
      $('game').innerHTML = '<p class="hint"><a href="/">All games</a> / ' + esc(g.genre) + '</p><div class="detail"><img src="' + esc(imgSrc(g, C)) + '" alt="' + esc(g.title) + '" width="1024" height="500"><div class="panel"><h1>' + esc(g.title) + '</h1><p class="by">by ' + esc(g.maker) + '</p><p>' + esc(g.description) + '</p>' +
        '<div class="row"><a class="btn" href="' + esc(g.url) + '" target="_blank" rel="noopener nofollow ugc">' + esc(actionLabel(g.store)) + '</a>' + likeButton(g) + '<button class="btn ghost" type="button" id="share">Share</button></div>' +
        '<dl><dt>Platform</dt><dd>' + esc(g.store) + '</dd><dt>Type</dt><dd>' + esc(g.genre) + '</dd><dt>Made with</dt><dd>' + (toolTags(g) || 'Not stated') + '</dd></dl>' +
        '<p class="hint"><a href="/report/?u=' + encodeURIComponent(g.url) + '">Report this listing</a></p></div></div>' +
        (g.store === 'Web browser' ? '<div class="frame" id="frame"><button class="btn" type="button" id="here">Play it on this page</button><p class="hint">Some games do not allow this. If it stays blank, use "Play now".</p></div>' : '');
      $('share').onclick = function () {
        var url = (C.api || location.origin) + '/g/' + encodeURIComponent(g.slug), b = this;
        if (navigator.share) navigator.share({ title: g.title, url: url }).catch(function () {});
        else navigator.clipboard.writeText(url).then(function () { b.textContent = 'Link copied'; });
      };
      if ($('here')) $('here').onclick = function () {
        var f = document.createElement('iframe'); f.title = g.title; f.src = g.url; f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock'); f.allow = 'fullscreen; autoplay; gamepad'; f.referrerPolicy = 'no-referrer';
        $('frame').innerHTML = ''; $('frame').appendChild(f);
      };
      var rel = games.filter(function (x) { return x.slug !== slug; }).sort(function (a, b) { return (b.genre === g.genre) - (a.genre === g.genre); }).slice(0, 6);
      $('rel').hidden = !rel.length; $('relgrid').innerHTML = cards(rel); marks();
    });
  }

  /* submit */
  if ($('submit')) {
    var f = $('submit'), picture = '';
    var preview = function () {
      var d = new FormData(f);
      $('preview').innerHTML = cardHTML({ slug: 'preview', title: d.get('title') || 'Your game name', maker: d.get('maker') || 'Your studio', genre: d.get('genre'), description: d.get('description') || 'Your short description appears here.', store: d.get('store'), tools: d.getAll('tools'), img: picture || '/img/placeholder.svg', likes: 0 }, C);
      $('preview').querySelectorAll('a').forEach(function (a) { a.removeAttribute('href'); });
      $('preview').querySelectorAll('button').forEach(function (b) { b.removeAttribute('data-like'); });
    };
    f.addEventListener('input', preview); preview();
    $('pic').onchange = function () {
      var file = this.files[0], m = $('picmsg'); picture = ''; if (!file) return preview();
      createImageBitmap(file).then(function (im) {
        var c = document.createElement('canvas'); c.width = 768; c.height = 375; var x = c.getContext('2d'), r = Math.max(768 / im.width, 375 / im.height);
        x.fillStyle = '#000'; x.fillRect(0, 0, 768, 375); x.drawImage(im, (768 - im.width * r) / 2, (375 - im.height * r) / 2, im.width * r, im.height * r);
        var q = 0.85; do { picture = c.toDataURL('image/jpeg', q); q -= 0.1; } while (picture.length > 200000 && q > 0.3);
        m.textContent = 'Picture ready. Check the preview.'; preview();
      }).catch(function () { m.textContent = 'That picture could not be read. Try a JPG or PNG.'; preview(); });
    };
    f.onsubmit = function (e) {
      e.preventDefault(); var d = new FormData(f), body = {}, m = $('msg'), b = f.querySelector('[type=submit]');
      d.forEach(function (v, k) { if (k !== 'tools') body[k] = v; }); body.tools = d.getAll('tools'); body.image = picture;
      if (!body.tools.length) { m.textContent = 'Pick at least one AI tool.'; return; }
      if (!picture) { m.textContent = 'Add a screenshot or cover picture.'; return; }
      b.disabled = true; m.textContent = 'Sending...';
      post('submit', body).then(function () { f.reset(); picture = ''; $('picmsg').textContent = ''; preview(); m.textContent = 'Thank you. Your game is waiting for review and appears once approved.'; })
        .catch(function (x) { m.textContent = friendly(x); }).then(function () { b.disabled = false; });
    };
  }

  /* report */
  if ($('report')) {
    var rf = $('report'); rf.elements.url.value = new URLSearchParams(location.search).get('u') || '';
    rf.onsubmit = function (e) {
      e.preventDefault(); var d = new FormData(rf), body = {}, b = rf.querySelector('[type=submit]'); d.forEach(function (v, k) { body[k] = v; }); b.disabled = true;
      post('report', body).then(function () { rf.reset(); $('msg').textContent = 'Thank you. We will check it.'; })
        .catch(function (x) { $('msg').textContent = friendly(x); }).then(function () { b.disabled = false; });
    };
  }

  var render = function () { views.forEach(function (v) { v(); }); marks(); };
  render();
  if (views.length) fetch(C.api + '/api/games').then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(function (d) { games = d.games; loaded = true; render(); }).catch(function () { loaded = true; render(); });
})();
