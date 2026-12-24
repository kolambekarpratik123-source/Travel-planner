// Small extras on top of pages that already work without JavaScript.
(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(pointer: fine)').matches;

  // 3D tilt: cards lean towards the pointer. data-tilt is the most it leans, in degrees.
  if (!calm && finePointer) {
    document.querySelectorAll('[data-tilt]').forEach(function (el) {
      var max = Number(el.getAttribute('data-tilt')) || 4;
      var layers = el.querySelectorAll('[data-depth]');
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        el.classList.add('is-tilting');
        el.style.setProperty('--ry', (x * max * 2).toFixed(2) + 'deg');
        el.style.setProperty('--rx', (-y * max * 2).toFixed(2) + 'deg');
        el.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(0) + '%');
        el.style.setProperty('--gy', ((y + 0.5) * 100).toFixed(0) + '%');
        // Layers of the illustration move by their depth, so near things move more.
        layers.forEach(function (layer) {
          var d = Number(layer.getAttribute('data-depth'));
          layer.style.transform = 'translate(' + (-x * d).toFixed(1) + 'px,' + (-y * d * 0.6).toFixed(1) + 'px)';
        });
      });
      el.addEventListener('pointerleave', function () {
        el.classList.remove('is-tilting');
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
        layers.forEach(function (layer) { layer.style.transform = ''; });
      });
    });
  }

  // Slide things in as they scroll into view, one after another.
  var reveal = document.querySelectorAll('[data-reveal]');
  if (calm || !('IntersectionObserver' in window)) {
    reveal.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var seen = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.style.setProperty('--delay', (n++ * 0.08) + 's');
        entry.target.classList.add('is-in');
        seen.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -40px 0px' });
    reveal.forEach(function (el) { seen.observe(el); });
  }

  // Place cards: a tap turns them over on touch screens.
  document.querySelectorAll('.place').forEach(function (card) {
    card.addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      card.classList.toggle('is-flipped');
    });
  });

  // Home: a ready-made city fills the destination box instead of reloading the page,
  // so the other choices stay as they are.
  var dest = document.getElementById('destination-input');
  document.querySelectorAll('.preset').forEach(function (link) {
    link.addEventListener('click', function (e) {
      if (!dest) return;
      e.preventDefault();
      dest.value = link.textContent.trim();
      document.querySelectorAll('.preset.is-picked').forEach(function (p) { p.classList.remove('is-picked'); });
      link.classList.add('is-picked');
      dest.focus();
    });
  });

  // Any form with a submit button: show that it is working and stop double clicks.
  document.querySelectorAll('form[data-busy]').forEach(function (form) {
    form.addEventListener('submit', function () {
      var btn = form.querySelector('button[type=submit]');
      if (!btn) return;
      setTimeout(function () { btn.disabled = true; }, 0);
      btn.classList.add('is-busy');
      btn.lastChild.textContent = ' ' + form.getAttribute('data-busy');
    });
  });

  // Plan page: keep ?day= in the address bar so a copied link opens the same day.
  document.querySelectorAll('.day-radio').forEach(function (radio) {
    radio.addEventListener('change', function () {
      var url = new URL(location.href);
      url.searchParams.set('day', radio.id.replace('day-', ''));
      url.hash = '';
      history.replaceState(null, '', url);
      var panel = document.querySelector('.stops[data-day="' + radio.id.replace('day-', '') + '"]');
      if (panel && !calm) panel.querySelectorAll('[data-reveal]').forEach(function (el, i) {
        el.classList.remove('is-in');
        el.style.setProperty('--delay', (i * 0.07) + 's');
        requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('is-in'); }); });
      });
    });
  });

  // Loading page: move the plane and the steps smoothly, and ask the server
  // whether the plan is ready instead of reloading the whole page.
  var loading = document.querySelector('.loading[data-status-url]');
  if (loading) {
    var started = Date.now() - Number(loading.getAttribute('data-elapsed')) * 1000;
    var plane = loading.querySelector('.journey-plane');
    var steps = loading.querySelectorAll('.steps li');
    var clock = loading.querySelector('.elapsed');
    if (plane) plane.style.animation = 'none';

    var tick = function () {
      var secs = (Date.now() - started) / 1000;
      var pct = Math.min(96, 100 * (1 - Math.pow(0.5, secs / 6)));
      if (plane) plane.style.offsetDistance = pct + '%';
      if (clock) clock.textContent = Math.floor(secs) + ' s';
      var current = -1;
      steps.forEach(function (li, i) { if (secs >= Number(li.getAttribute('data-start'))) current = i; });
      steps.forEach(function (li, i) {
        li.classList.toggle('done', i < current);
        li.classList.toggle('now', i === current);
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    var poll = function () {
      fetch(loading.getAttribute('data-status-url'), { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data.status === 'pending') setTimeout(poll, 1200);
          else location.replace(loading.getAttribute('data-plan-url'));
        })
        .catch(function () { setTimeout(poll, 3000); });
    };
    setTimeout(poll, 1200);
  }
})();
