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
