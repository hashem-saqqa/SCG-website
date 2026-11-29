/* ==========================================================================
   Superior Construct Group — site behaviour
   Plain ES5-compatible JS. No dependencies, no build step.
   ========================================================================== */
(function () {
  'use strict';

  var PAGES = ['home', 'services', 'markets', 'projects', 'qualifications', 'about', 'contact'];
  var TITLES = {
    home:           'Superior Construct Group, LLC — General Contracting, MEP Design & Commissioning',
    services:       'Services — Construction & Engineering | Superior Construct Group',
    markets:        'Markets — Superior Construct Group',
    projects:       'Our Work — Superior Construct Group',
    qualifications: 'Qualifications — Superior Construct Group',
    about:          'About — Superior Construct Group',
    contact:        'Contact Us — Superior Construct Group'
  };

  var prefersReduced = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------- router */

  // "#/projects/egypt" -> ['projects', 'egypt']
  function hashParts() {
    return (location.hash || '').replace(/^#\/?/, '').split(/[?#]/)[0].toLowerCase().split('/');
  }

  function pageFromHash() {
    var raw = hashParts()[0];
    if (!raw) return 'home';
    return PAGES.indexOf(raw) > -1 ? raw : 'home';
  }

  function branchFromHash() {
    return hashParts()[1] === 'egypt' ? 'egypt' : 'usa';
  }

  function showPage(id, scroll) {
    var sections = document.querySelectorAll('[data-page]');
    for (var i = 0; i < sections.length; i++) {
      sections[i].hidden = sections[i].getAttribute('data-page') !== id;
    }
    var hero = document.querySelector('[data-page]:not([hidden]) .hero__media');
    if (hero) hero.style.transform = '';

    var links = document.querySelectorAll('.nav__link');
    for (var j = 0; j < links.length; j++) {
      if (links[j].getAttribute('data-nav') === id) {
        links[j].setAttribute('aria-current', 'page');
      } else {
        links[j].removeAttribute('aria-current');
      }
    }

    document.title = TITLES[id] || TITLES.home;

    var main = document.getElementById('main');
    if (main && !prefersReduced) {
      main.style.animation = 'none';
      void main.offsetWidth;
      main.style.animation = 'pageIn .5s cubic-bezier(.2,.7,.2,1) both';
    }

    if (scroll !== false) window.scrollTo(0, 0);

    currentPage = id;
    closeNav();
    if (id === 'projects') selectBranch(branchFromHash());
    setupReveal();
    if (id === 'home') startCounters();
  }

  /* On navigation the current page lifts out before the next one fades in.
     `pending` keeps rapid clicks from stacking half-finished transitions. */
  var LEAVE_MS = 180;
  var pending = null;
  var booted = false;
  var currentPage = null;

  function route() {
    var next = pageFromHash();
    var main = document.getElementById('main');

    // Switching branch inside Our Work swaps the panel in place: no page
    // transition and no jump back to the top.
    if (booted && next === 'projects' && currentPage === 'projects') {
      window.clearTimeout(pending);
      if (main) main.classList.remove('is-leaving');
      selectBranch(branchFromHash());
      setupReveal();
      return;
    }

    if (!booted || prefersReduced || !main) {
      booted = true;
      showPage(next);
      return;
    }

    window.clearTimeout(pending);
    main.classList.add('is-leaving');
    pending = window.setTimeout(function () {
      main.classList.remove('is-leaving');
      showPage(next);
    }, LEAVE_MS);
  }

  window.addEventListener('hashchange', route);

  /* ------------------------------------------------------------ mobile nav */

  var nav = document.getElementById('primary-nav');
  var navToggle = document.querySelector('.nav-toggle');

  function closeNav() {
    if (!nav || !navToggle) return;
    nav.classList.remove('is-open');
    navToggle.setAttribute('aria-expanded', 'false');
  }

  if (navToggle && nav) {
    navToggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('.nav__link')) closeNav();
    });
  }

  /* -------------------------------------------------------- reveal on view */

  var observer = null;

  function showAll(nodes) {
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.add('is-visible');
  }

  /* Items sharing a parent animate as a group, each one a beat behind the
     last, so a row of cards cascades instead of all landing at once. */
  function staggerDelay(node, seen) {
    var key = node.parentNode;
    var index = seen.get(key) || 0;
    seen.set(key, index + 1);
    return Math.min(index, 5) * 80;
  }

  function setupReveal() {
    var nodes = document.querySelectorAll('[data-page]:not([hidden]) [data-reveal]');
    if (observer) observer.disconnect();

    if (prefersReduced || !('IntersectionObserver' in window)) {
      showAll(nodes);
      return;
    }

    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });

    var seen = new Map();
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      node.classList.remove('is-visible');
      node.style.setProperty('--reveal-delay', staggerDelay(node, seen) + 'ms');

      if (node.getBoundingClientRect().top < window.innerHeight * 0.94) {
        node.classList.add('is-visible');
      } else {
        observer.observe(node);
      }
    }

    // Safety net: never leave content invisible if the observer misfires.
    window.clearTimeout(setupReveal.safety);
    setupReveal.safety = window.setTimeout(function () { showAll(nodes); }, 4000);
  }

  /* -------------------------------------------------------- scroll effects */

  /* One passive listener drives the progress bar, the header state and the
     hero parallax, with the reads batched into a single frame. */
  function initScrollEffects() {
    var header = document.querySelector('.site-header');
    var bar = document.createElement('div');
    bar.className = 'scroll-progress';
    document.body.appendChild(bar);

    var ticking = false;
    /* Two thresholds, not one: the state only flips after 140px down and only
       flips back under 60px. A single 40px line let any small scroll
       correction bounce the header in and out on every frame. */
    var shrunk = false;

    function paint() {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop;

      var scrollable = document.documentElement.scrollHeight - window.innerHeight;
      var progress = scrollable > 0 ? Math.min(1, y / scrollable) : 0;
      bar.style.transform = 'scaleX(' + progress + ')';

      if (y > 140) shrunk = true;
      else if (y < 60) shrunk = false;
      header.classList.toggle('is-scrolled', shrunk);

      if (prefersReduced) return;
      var media = document.querySelector('[data-page]:not([hidden]) .hero__media');
      if (media && y < window.innerHeight * 1.5) {
        media.style.transform = 'translate3d(0,' + (y * 0.18) + 'px,0)';
      }
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(paint);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    paint();
  }

  /* ------------------------------------------------------------- counters */

  var rafId = null;

  function startCounters() {
    var els = document.querySelectorAll('[data-count]');
    if (!els.length) return;

    if (prefersReduced) {
      for (var i = 0; i < els.length; i++) els[i].textContent = format(els[i], parseFloat(els[i].getAttribute('data-count')));
      return;
    }

    if (rafId) cancelAnimationFrame(rafId);
    var start = null;
    var duration = 1500;

    function tick(now) {
      if (start === null) start = now;
      var p = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      for (var j = 0; j < els.length; j++) {
        els[j].textContent = format(els[j], parseFloat(els[j].getAttribute('data-count')) * eased);
      }
      if (p < 1) rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);
  }

  function format(el, value) {
    var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
    var prefix = el.getAttribute('data-prefix') || '';
    var suffix = el.getAttribute('data-suffix') || '';
    var num = decimals ? value.toFixed(decimals) : String(Math.round(value));
    return prefix + num + suffix;
  }

  /* --------------------------------------------------------- testimonials */

  var QUOTES = [
    {
      text: '“I recently worked with SCG on a remodel project. From start to finish their professionalism was evident. The team was punctual, skilled, and attentive to detail, as well as extremely communicative and responsive. They exceeded my expectations in every way and I highly recommend them.”',
      author: 'Amy'
    },
    {
      text: '“When I saw what SCG was doing with my neighbor’s bathroom renovation, I decided to have my own done using them. Their bid was very reasonable, so I hired them. They ended up doing three of my bathrooms as well as my TV room and kitchen. Their work is amazing. They were very receptive to customer requests on ongoing projects, as well as being clean, cooperative and conscientious — not to mention a great team to work with. They are still doing work for me. Five stars.”',
      author: 'Mark Green'
    },
    {
      text: '“I recently had the pleasure of working with SCG for a complete renovation of my house, and I couldn’t be happier with the results. SCG demonstrated the utmost professionalism, attention to detail, and dedication to quality. They were always available to answer questions, provide updates, and offer expert advice, and transparent about timelines and costs — there were no surprises. Every aspect of the renovation, from the structural changes to the finishing touches, was executed with precision and care.”',
      author: 'Hajar'
    }
  ];

  var quoteIndex = 0;
  var quoteText = document.getElementById('quote-text');
  var quoteAuthor = document.getElementById('quote-author');
  var quoteDots = document.getElementById('quote-dots');
  var quoteTimer = null;

  function renderQuote() {
    if (!quoteText) return;
    quoteText.textContent = QUOTES[quoteIndex].text;
    quoteAuthor.textContent = '— ' + QUOTES[quoteIndex].author;
    var dots = quoteDots.querySelectorAll('.dot');
    for (var i = 0; i < dots.length; i++) {
      dots[i].setAttribute('aria-selected', i === quoteIndex ? 'true' : 'false');
    }
  }

  function stepQuote(delta) {
    quoteIndex = (quoteIndex + delta + QUOTES.length) % QUOTES.length;
    renderQuote();
  }

  if (quoteDots) {
    for (var q = 0; q < QUOTES.length; q++) {
      (function (index) {
        var dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'dot';
        dot.setAttribute('role', 'tab');
        dot.setAttribute('aria-label', 'Testimonial ' + (index + 1));
        dot.addEventListener('click', function () { quoteIndex = index; renderQuote(); });
        quoteDots.appendChild(dot);
      })(q);
    }
    renderQuote();

    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-quote]');
      if (!btn) return;
      stepQuote(btn.getAttribute('data-quote') === 'next' ? 1 : -1);
    });

    if (!prefersReduced) {
      quoteTimer = window.setInterval(function () { stepQuote(1); }, 9000);
    }
  }

  /* ------------------------------------------------- before/after sliders */

  /* Each project is one "before" photo compared against any number of
     "after" photos. To add more, drop filenames into the `after` array —
     the thumbnail strip and the slider pick them up automatically. */
  var PROJECTS = [
    {
      label: 'Kitchen renovation',
      before: 'img/before1.webp',
      after: ['img/after1_1.jpeg']
    },
    {
      label: 'Bathroom renovation',
      before: 'img/before2.jpeg',
      after: ['img/after2_1.jpeg']
    },
    {
      label: 'Garage conversion',
      before: 'img/before3.webp',
      after: ['img/after3_1.webp']
    },
    {
      label: 'Deck rebuild',
      before: 'img/before4.webp',
      after: ['img/after4.jpeg']
    }
  ];

  /* Finished work with no matching "before" shot. Shown as cards, no wipe.
     Add an entry to put another photo on the page. */
  var SHOWCASE = [
    { src: 'img/after8.webp', title: 'Custom home exterior',    tag: 'New construction' },
    { src: 'img/after4.webp', title: 'Circular paver patio',    tag: 'Hardscaping' },
    { src: 'img/after5.webp', title: 'Poolside paver terrace',  tag: 'Hardscaping' },
    { src: 'img/after6.webp', title: 'Front entry and walkway', tag: 'Exterior' },
    { src: 'img/after7.webp', title: 'Flagstone walkway',       tag: 'Exterior' }
  ];

  function buildProject(project, index) {
    var block = document.createElement('div');
    block.className = 'project-block';
    block.setAttribute('data-reveal', '');

    var thumbs = project.after.map(function (src, i) {
      return '<button type="button" class="compare-thumb" data-after="' + src + '" ' +
             'aria-pressed="' + (i === 0) + '" ' +
             'aria-label="' + project.label + ' after photo ' + (i + 1) + '">' +
             '<img src="' + src + '" alt="" loading="lazy"></button>';
    }).join('');

    block.innerHTML =
      '<div class="compare-shell">' +
        '<div class="compare" data-compare>' +
          '<img data-compare-after src="' + project.after[0] + '" ' +
               'alt="' + project.label + ' after renovation" draggable="false">' +
          '<div class="compare__before" data-compare-clip>' +
            '<img src="' + project.before + '" alt="' + project.label +
                 ' before renovation" draggable="false">' +
            '<div class="compare__tag compare__tag--before">Before</div>' +
          '</div>' +
          '<div class="compare__tag compare__tag--after">After</div>' +
          '<div class="compare__bar" data-compare-bar></div>' +
          '<div class="compare__knob" data-compare-knob role="slider" tabindex="0" ' +
               'aria-label="' + project.label + ' before and after wipe" ' +
               'aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">↔</div>' +
        '</div>' +
      '</div>' +
      (project.after.length > 1
        ? '<div class="compare-thumbs" role="group" aria-label="' + project.label +
          ' after photos">' + thumbs + '</div>'
        : '');

    // Swap which "after" photo the slider reveals.
    var main = block.querySelector('[data-compare-after]');
    block.addEventListener('click', function (e) {
      var thumb = e.target.closest('.compare-thumb');
      if (!thumb) return;
      main.src = thumb.getAttribute('data-after');
      block.querySelectorAll('.compare-thumb').forEach(function (t) {
        t.setAttribute('aria-pressed', String(t === thumb));
      });
    });

    initCompare(block.querySelector('[data-compare]'));
    return block;
  }

  function renderProjects(list, rootId) {
    var root = document.getElementById(rootId);
    if (!root || root.childElementCount) return;
    list.forEach(function (p, i) { root.appendChild(buildProject(p, i)); });
  }

  function renderShowcase(list, rootId) {
    var root = document.getElementById(rootId);
    if (!root || root.childElementCount) return;

    list.forEach(function (item) {
      var card = document.createElement('figure');
      card.className = 'work-card';
      card.setAttribute('data-reveal', 'zoom');
      card.innerHTML =
        '<div class="work-card__media">' +
          '<img src="' + item.src + '" alt="' + item.title + '" loading="lazy">' +
        '</div>' +
        '<figcaption class="work-card__body">' +
          '<span class="work-card__tag">' + item.tag + '</span>' +
          '<h3>' + item.title + '</h3>' +
        '</figcaption>';
      root.appendChild(card);
    });
  }

  /* ------------------------------------------------------- Egypt branch */

  /* Before/after pairs. Source photos are "img/Egypt N before.jpeg" and
     "img/Egypt N.jpeg"; both were exported to the same 1200x900 canvas
     (img/egypt/egypt-NN-before.webp / -after.webp) so the wipe lines up. */
  var EGYPT_PROJECTS = [
    { label: 'Kitchen renovation',         before: 'img/egypt/egypt-01-before.webp', after: ['img/egypt/egypt-01-after.webp'] },
    { label: 'Bathroom renovation',        before: 'img/egypt/egypt-02-before.webp', after: ['img/egypt/egypt-02-after.webp'] },
    { label: 'Living room fit-out',        before: 'img/egypt/egypt-03-before.webp', after: ['img/egypt/egypt-03-after.webp'] },
    { label: 'Living room fit-out',        before: 'img/egypt/egypt-05-before.webp', after: ['img/egypt/egypt-05-after.webp'] },
    { label: 'Reception hall finishing',   before: 'img/egypt/egypt-10-before.webp', after: ['img/egypt/egypt-10-after.webp'] },
    { label: 'Vaulted dining room',        before: 'img/egypt/egypt-18-before.webp', after: ['img/egypt/egypt-18-after.webp'] }
  ];

  /* Egypt photos with no "before" shot: [photo number, caption]. */
  var EGYPT_SHOWCASE = [
    [4,  'Classic Reception Hall'],
    [6,  'Contemporary Media Lounge'],
    [7,  'Modern Reception Interior'],
    [8,  'Statement Ceiling Lounge'],
    [9,  'Elegant Formal Living Room'],
    [11, 'Refined Home Office'],
    [12, 'Modern Formal Dining Room'],
    [13, 'Decorative Flooring & Reception'],
    [14, 'Contemporary Bathroom Interior'],
    [15, 'Classic Paneled Living Room'],
    [16, 'Contemporary Reception Lounge'],
    [17, 'Glass Staircase & Living Space'],
    [19, 'Contemporary Bathroom Vanity'],
    [20, 'Traditional Reception Interior'],
    [21, 'Illuminated Domed Exterior'],
    [22, 'Decorative Entrance Hall'],
    [23, 'Elegant Interior Landing'],
    [24, 'Domed Poolside Exterior'],
    [25, 'Contemporary Living Lounge']
  ].map(function (row) {
    var n = row[0] < 10 ? '0' + row[0] : String(row[0]);
    return { src: 'img/egypt/egypt-' + n + '.webp', title: row[1], tag: 'Egypt project ' + n };
  });

  /* ----------------------------------------------------- branch switcher */

  var BRANCH_COUNTS = {
    usa:   PROJECTS.length + SHOWCASE.length,
    egypt: EGYPT_PROJECTS.length + EGYPT_SHOWCASE.length
  };

  function selectBranch(id) {
    var tabs = document.querySelectorAll('.branch-card[role="tab"]');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-branch') === id;
      tabs[i].setAttribute('aria-selected', String(on));
      tabs[i].tabIndex = on ? 0 : -1;
      var panel = document.getElementById(tabs[i].getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    }
    // Egypt is built on first view so its photos don't load with the US tab.
    if (id === 'egypt') {
      renderProjects(EGYPT_PROJECTS, 'egypt-comparisons');
      renderShowcase(EGYPT_SHOWCASE, 'egypt-showcase');
    }
  }

  (function initBranchTabs() {
    var counts = document.querySelectorAll('[data-branch-count]');
    for (var i = 0; i < counts.length; i++) {
      counts[i].textContent = BRANCH_COUNTS[counts[i].getAttribute('data-branch-count')] + ' projects';
    }

    // Arrow keys move between the two branch tabs.
    var list = document.querySelector('.branch-cards');
    if (!list) return;
    list.addEventListener('keydown', function (ev) {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      var tabs = [].slice.call(list.querySelectorAll('[role="tab"]'));
      var idx = tabs.indexOf(document.activeElement);
      if (idx < 0) return;
      ev.preventDefault();
      var next = tabs[(idx + (ev.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      next.focus();
      next.click();
    });
  })();

  // Keep the handle a sliver away from the edges so it stays grabbable.
  function clampPct(value) { return Math.max(2, Math.min(98, value)); }

  var WIPE_KEYS = { ArrowLeft: -4, ArrowRight: 4, Home: -100, End: 100 };
  function wipeStepFor(key) { return WIPE_KEYS[key] || 0; }

  function initCompare(root) {
    var clip = root.querySelector('[data-compare-clip]');
    var bar = root.querySelector('[data-compare-bar]');
    var knob = root.querySelector('[data-compare-knob]');
    var pct = 50;

    function paint() {
      clip.style.clipPath = 'inset(0 ' + (100 - pct) + '% 0 0)';
      bar.style.left = pct + '%';
      knob.style.left = pct + '%';
      knob.setAttribute('aria-valuenow', Math.round(pct));
    }

    function moveTo(clientX) {
      var rect = root.getBoundingClientRect();
      pct = clampPct(((clientX - rect.left) / rect.width) * 100);
      paint();
    }

    // Drag starts on the round handle only, so swiping over the photos still
    // scrolls the page on phones.
    knob.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      if (knob.setPointerCapture) { try { knob.setPointerCapture(ev.pointerId); } catch (e) {} }

      function onMove(e) { moveTo(e.clientX); }
      function onUp() {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      }
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });

    knob.addEventListener('keydown', function (ev) {
      var step = wipeStepFor(ev.key);
      if (!step) return;
      ev.preventDefault();
      pct = clampPct(pct + step);
      paint();
    });

    paint();
  }

  renderProjects(PROJECTS, 'project-comparisons');
  renderShowcase(SHOWCASE, 'project-showcase');

  /* ------------------------------------------------------------ the form */

  var form = document.getElementById('contact-form');
  var status = document.getElementById('form-status');

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();

      if (!form.checkValidity()) { form.reportValidity(); return; }
      // Honeypot: real people never see this field, bots fill it in.
      if (form.querySelector('[name="botcheck"]').checked) return;

      var to = form.getAttribute('data-mailto');
      var get = function (name) { return (form.querySelector('[name="' + name + '"]') || {}).value || ''; };

      var name = (get('first_name') + ' ' + get('last_name')).trim();
      var subject = 'Website enquiry from ' + name;
      var body =
        'Name: ' + name + '\n' +
        'Email: ' + get('email') + '\n\n' +
        get('message') + '\n';

      window.location.href = 'mailto:' + to +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(body);

      status.className = 'form__status';
      status.innerHTML = 'Opening your email app… if nothing happens, write to ' +
        '<a href="mailto:' + to + '">' + to + '</a>.';
      status.hidden = false;
    });
  }

  /* --------------------------------------------------------------- boot */

  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  // Only hide reveal targets once we know the script is running.
  if (!prefersReduced) document.documentElement.classList.add('reveal-ready');

  initScrollEffects();
  route();
})();
