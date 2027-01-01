// Inject Instagram embed iframes.
// Desktop (>860px): scrolling="no" stops the iframe from internally scrolling,
//   which would reveal the chrome above/below that our CSS hides.
// Mobile (<=860px): omit scrolling="no" so iOS touch events reach the video player.
//   scrolling="no" is the confirmed cause of tap-to-play being blocked on iOS Safari.
var isMobile = window.innerWidth <= 860;

document.querySelectorAll('.ig-clip[data-src]').forEach(function(clip) {
  var iframe = document.createElement('iframe');
  iframe.src = clip.dataset.src;
  iframe.setAttribute('allowfullscreen', '');
  iframe.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media');
  iframe.setAttribute('frameborder', '0');
  if (!isMobile) {
    iframe.setAttribute('scrolling', 'no');
  }
  clip.appendChild(iframe);
});

// Voice-over reel players: play button, clickable waveform and time.
// If this script doesn't run, the browser's own audio controls stay visible.
(function() {
  function fmt(s) {
    s = Math.max(0, Math.floor(s || 0));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  var players = [];

  document.querySelectorAll('.reel-card[data-peaks]').forEach(function(card) {
    var audio = card.querySelector('audio');
    var title = card.querySelector('h2');
    var name = title.textContent.trim();
    var length = parseFloat(card.dataset.duration) || 0;
    var peaks = card.dataset.peaks.split(',');

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'reel-play';
    btn.innerHTML = '<svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/></svg>' +
      '<svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.2"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2"/></svg>';

    var body = document.createElement('div');
    body.className = 'reel-body';
    var top = document.createElement('div');
    top.className = 'reel-top';
    var time = document.createElement('span');
    time.className = 'reel-time';
    var wave = document.createElement('div');
    wave.className = 'reel-wave';
    var bars = peaks.map(function(p) {
      var b = document.createElement('i');
      b.style.height = p + '%';
      wave.appendChild(b);
      return b;
    });
    var seek = document.createElement('input');
    seek.type = 'range';
    seek.min = 0;
    seek.max = length;
    seek.step = 0.1;
    seek.value = 0;
    seek.setAttribute('aria-label', 'Seek in ' + name);
    wave.appendChild(seek);

    audio.removeAttribute('controls');
    top.appendChild(title);
    top.appendChild(time);
    body.appendChild(top);
    body.appendChild(wave);
    card.insertBefore(btn, audio);
    card.insertBefore(body, audio);

    var pending = null; // position chosen before the file has loaded

    function total() { return isFinite(audio.duration) && audio.duration ? audio.duration : length; }

    function draw(t) {
      var d = total();
      bars.forEach(function(b, i) { b.classList.toggle('on', t > 0 && i / bars.length < t / d); });
      time.textContent = (t > 0 ? fmt(t) + ' / ' : '') + fmt(d);
      seek.value = t;
      seek.setAttribute('aria-valuetext', fmt(t) + ' of ' + fmt(d));
    }

    function state() {
      card.classList.toggle('is-playing', !audio.paused);
      btn.setAttribute('aria-label', (audio.paused ? 'Play ' : 'Pause ') + name);
    }

    btn.addEventListener('click', function() {
      if (audio.paused) { audio.play().catch(state); } else { audio.pause(); }
    });

    seek.addEventListener('input', function() {
      var t = parseFloat(seek.value);
      if (audio.readyState > 0) { audio.currentTime = t; } else { pending = t; audio.preload = 'metadata'; audio.load(); }
      draw(t);
    });

    audio.addEventListener('loadedmetadata', function() {
      seek.max = total();
      if (pending !== null) { audio.currentTime = pending; pending = null; }
    });
    audio.addEventListener('timeupdate', function() { if (pending === null) { draw(audio.currentTime); } });
    audio.addEventListener('play', function() {
      players.forEach(function(a) { if (a !== audio) { a.pause(); } });
      state();
    });
    audio.addEventListener('pause', state);
    audio.addEventListener('ended', function() { audio.currentTime = 0; draw(0); state(); });

    players.push(audio);
    draw(0);
    state();
  });
})();

// Upcoming shows, read from /shows.json. A show drops off 3 hours after it starts.
// With nothing upcoming (or if the file can't load), the Instagram message in the page stays.
(function() {
  var boxes = document.querySelectorAll('[data-shows]');
  if (!boxes.length || !window.fetch) { return; }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text) { e.textContent = text; }
    return e;
  }

  function link(cls, href, text) {
    var a = el('a', cls, text);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }

  // Dates and times are read straight from the text, so they always show in the venue's local time.
  function parts(starts) {
    var m = starts.match(/^(\d+)-(\d+)-(\d+)T(\d+):(\d+)/).map(Number);
    var d = new Date(Date.UTC(m[1], m[2] - 1, m[3]));
    return {
      day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()],
      month: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m[2] - 1],
      date: m[3],
      time: (m[4] % 12 || 12) + ':' + ('0' + m[5]).slice(-2) + (m[4] < 12 ? ' AM' : ' PM')
    };
  }

  function row(s, full) {
    var p = parts(s.starts);
    var li = el('li', 'show');
    var when = el('time', 'show-date');
    when.dateTime = s.starts;
    when.appendChild(el('span', 'show-month', p.month));
    when.appendChild(el('span', 'show-day', String(p.date)));
    li.appendChild(when);

    var info = el('div', 'show-info');
    info.appendChild(el('p', 'show-when', p.day + ' · ' + p.time));
    info.appendChild(el(full ? 'h2' : 'h3', 'show-name', s.show));
    info.appendChild(el('p', 'show-venue', s.venue + ', ' + s.city));
    if (full && s.address) {
      info.appendChild(link('show-address', 'https://www.google.com/maps/search/?api=1&query=' +
        encodeURIComponent(s.venue + ', ' + s.address), s.address));
    }
    if (s.entry) { info.appendChild(el('p', 'show-entry', s.entry)); }
    li.appendChild(info);
    if (!full && s.link && s.linkLabel === 'Tickets') { info.appendChild(link('show-tickets', s.link, 'Tickets')); }
    if (full && s.link) { li.appendChild(link('show-link', s.link, s.linkLabel || 'Details')); }
    return li;
  }

  function done() { boxes.forEach(function(b) { b.classList.remove('is-loading'); }); }

  boxes.forEach(function(b) { b.classList.add('is-loading'); });
  setTimeout(done, 2500);

  fetch('/shows.json', { cache: 'no-cache' }).then(function(r) { return r.json(); }).then(function(all) {
    var now = Date.now();
    var next = all.filter(function(s) { return Date.parse(s.starts) + 3 * 3600000 > now; })
      .sort(function(a, b) { return Date.parse(a.starts) - Date.parse(b.starts); });
    if (!next.length) { return; }
    boxes.forEach(function(box) {
      var limit = parseInt(box.dataset.shows, 10) || next.length;
      var ul = el('ul', 'show-list');
      next.slice(0, limit).forEach(function(s) { ul.appendChild(row(s, !box.dataset.shows)); });
      var old = box.querySelector('.shows-fallback');
      old.parentNode.replaceChild(ul, old);
      var feature = box.closest('.standup-feature');
      if (feature && ul.children.length > 1) { feature.classList.add('many-shows'); }
      if (next.length > limit) {
        var a = el('a', 'all-shows', 'See all shows');
        a.href = '/shows';
        ul.parentNode.insertBefore(a, ul.nextSibling);
      }
    });
  }).catch(function() {}).then(done);
})();
