/* Bontgenoten Festival site.js v1.58.1: attribuutmodules. Bron: site.js in WEAREBORING/bontgenoten-festival. Elke module start alleen als zijn attribuut of class op de pagina staat. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var path = window.location.pathname;
  // De pagina met de loader (de oude homepage met split header) herken je aan een zichtbare .loader, niet aan de URL
  var loaderEl = document.querySelector('.loader');
  var hasLoader = !!loaderEl && window.getComputedStyle(loaderEl).display !== 'none';
  function each(sel, fn) { [].forEach.call(document.querySelectorAll(sel), fn); }
  function num(el, attr, fallback) { var v = parseFloat(el.getAttribute(attr)); return isNaN(v) ? fallback : v; }
  // gradient.js staat naast site.js (zelfde versie op jsDelivr, of lokaal in de test); alleen geladen waar data-bgf-gradient staat
  var gradientSrc = document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/site(\.min)?\.js/, 'gradient$1.js') : null;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  // plek op de pagina zonder transforms (offsetTop); de scheve kaarten (data-bgf-card) zouden getBoundingClientRect verschuiven
  function docTop(n) { var y = 0; for (; n; n = n.offsetParent) y += n.offsetTop; return y; }
  // een vastgezette sectie (pin vanaf docTop) met ronde hoeken bovenaan (radius uit Webflow): het masker scrollt door terwijl de
  // sectie stilstaat, tot de hoeken boven uit beeld zijn; onderaan knipt het niet (BORING 2026-11-27, video en quote). Met easePin
  // pas vanaf het landen (el.bgfLanded), anders zou de rechte bovenrand nog in beeld komen.
  // Aanroepen binnen gsap.matchMedia, dan gaat het bij een andere schermmaat terug.
  function scrollCorners(gsap, el) {
    var cs = getComputedStyle(el), r = parseFloat(cs.borderTopLeftRadius) || 0;
    if (!r) return;
    var corners = r + 'px ' + cs.borderTopRightRadius + ' ' + cs.borderBottomRightRadius + ' ' + cs.borderBottomLeftRadius;   // vóór de set hieronder lezen
    var clip = function (c) { return 'inset(' + -c + 'px 0px 0px 0px round ' + corners + ')'; };
    gsap.set(el, { borderTopLeftRadius: 0, borderTopRightRadius: 0, clipPath: clip(0) });
    var tw = gsap.fromTo(el, { clipPath: clip(0) }, { clipPath: clip(r + 1), ease: 'none', immediateRender: false,
      scrollTrigger: { trigger: el, start: function () { return el.bgfLanded || docTop(el); }, end: function () { return (el.bgfLanded || docTop(el)) + r + 1; },
        scrub: true, refreshPriority: -1 } });   // na easePin meten, die zet bgfLanded
    el.bgfCorners = tw.scrollTrigger;
  }
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  /* Zachte sticky (BORING 2026-11-27): sticky.js = @alpacka/sticky 0.2.1 uit de skill jesperlandberg/alpacka@sticky (.claude/skills/sticky),
     alleen de types eruit; staat naast site.js en wordt alleen geladen waar een sticky of pin is. Zonder muis of met reduced motion
     doet hij niets (gewone sticky). */
  var stickyMod = null;
  function loadSticky() {
    if (!stickyMod) stickyMod = gradientSrc ? import(gradientSrc.replace(/gradient(\.min)?\.js/, 'sticky$1.js')) : Promise.reject(new Error('geen pad naar sticky.js'));
    return stickyMod;
  }
  // Voor een pin van ScrollTrigger (geen echte sticky): dezelfde curve als de skill ("virtual scroll"), als losse translate op el.
  // start() = scrollstand waar de pin begint, travel() = hoe lang hij duurt; landOnly: alleen het afremmen, niet het vertrek.
  // Geeft een belofte met de ScrollTrigger (om op te ruimen).
  function easePin(el, start, travel, landOnly) {
    if (!finePointer.matches) return Promise.reject(new Error('touch: gewone pin'));   // zoals de skill: op touch loopt het niet gelijk op
    return loadSticky().then(function (m) {
      var c = null, s0 = 0, clear = function () { el.style.translate = ''; };
      var write = function (self) {
        var x = self.scroll() - s0, y = c && !(landOnly && x > c.into[1]) ? c.at(x) : 0;
        el.style.translate = Math.abs(y) < 0.05 ? '' : '0 ' + y.toFixed(2) + 'px';
      };
      window.ScrollTrigger.addEventListener('refreshInit', clear);
      var st = window.ScrollTrigger.create({ trigger: el,
        start: function () { s0 = start(); c = m.curve({ travel: travel(), span: window.innerHeight * 0.4, ease: 'power2', lead: s0 }); el.bgfLanded = s0 + c.into[1]; return s0 + c.into[0]; },
        end: function () { return s0 + (landOnly ? c.into[1] : c.outof[1]); },
        onUpdate: write, onRefresh: write, onLeave: clear, onLeaveBack: clear });
      if (el.bgfCorners) el.bgfCorners.refresh();   // scrollCorners mat zonder landing
      var kill = st.kill.bind(st);
      st.kill = function () { window.ScrollTrigger.removeEventListener('refreshInit', clear); clear(); el.bgfLanded = 0; kill(); };
      return st;
    });
  }

  /* Filterbalk (line-up dagen, FAQ-tabs; BORING 2026-11-27): een pil (.bgf-day-pill) schuift onder de knoppen naar de gekozen knop; de tekst
     van de twee knoppen die van kleur wisselen gaat zoals de link-hover: elk teken schuift in zijn masker opzij en een kopie in de nieuwe
     kleur (text-shadow, één tekenbreedte ernaast) schuift erin, in de richting van de pil. Tekens alleen met muis en zonder reduced motion
     (anders de kleurfade uit site.css). isOn(knop) = gekozen. change(oud, nieuw, zet) zet de stand (zet) en animeert; geeft de richting. */
  function pillBar(gsap, buttons, isOn) {
    var bar = buttons[0].parentNode, pill = document.createElement('span');
    pill.className = 'bgf-day-pill';
    pill.setAttribute('aria-hidden', 'true');
    bar.insertBefore(pill, bar.firstChild);
    bar.setAttribute('data-bgf-day-pill', '');
    if (finePointer.matches && !reduce.matches) document.fonts.ready.then(function () {
      buttons.forEach(function (b) {
        b.bgfChars = window.SplitText.create(b.querySelector('div') || b, { type: 'chars', mask: 'chars' }).chars;
        b.style.transition = 'none';
      });
    });
    function move(animate) {
      var on = buttons.filter(isOn)[0];
      if (!on) return;
      var to = { x: on.offsetLeft, y: on.offsetTop, width: on.offsetWidth, height: on.offsetHeight };
      if (animate && !reduce.matches) gsap.to(pill, Object.assign({ duration: 0.45, ease: 'power3.out', overwrite: true }, to));
      else gsap.set(pill, Object.assign({ overwrite: true }, to));
    }
    function change(was, now, apply) {
      var dir = buttons.indexOf(now) < buttons.indexOf(was) ? -1 : 1, pair = [was, now].filter(Boolean);
      var olds = pair.map(function (b) { return getComputedStyle(b).color; });
      apply();
      pair.forEach(function (b, i) {
        var chars = b.bgfChars, ink = getComputedStyle(b).color;
        if (!chars) return;
        // de vorige wissel stoppen via zijn eigen tween (killTweensOf liet de stagger-timeline met onComplete leven: tekst onzichtbaar bij snel klikken)
        if (b.bgfInk) b.bgfInk.kill();
        chars.forEach(function (c) { c.style.color = olds[i]; c.style.textShadow = (-dir * c.offsetWidth) + 'px 0 0 ' + ink; });
        b.bgfInk = gsap.fromTo(chars, { xPercent: 0 }, { xPercent: 100 * dir, duration: 0.7, ease: 'expo.out', stagger: Math.min(0.03, 0.3 / Math.max(1, chars.length - 1)),
          onComplete: function () { b.bgfInk = null; chars.forEach(function (c) { c.style.color = c.style.textShadow = ''; }); gsap.set(chars, { xPercent: 0 }); } });
      });
      move(true);
      return dir;
    }
    window.addEventListener('resize', function () { move(false); });
    move(false);
    return { move: move, change: change };
  }

  /* Tekst wisselen zoals de link-hover (BORING 2026-11-27: teller en genre van de line-up): de oude tekens schuiven in hun masker opzij weg, de
     nieuwe schuiven erin (dir 1 = naar links, nieuw komt van rechts). Ook op touch (BORING 2026-11-30); met reduced motion of de eerste keer: direct.
     edges: ook van of naar leeg animeren (alleen erin of alleen eruit), zoals de cursortekst bij binnenkomen en weggaan. */
  function swapText(el, html, dir, edges) {
    if (!el) return;
    var gsap = window.gsap;
    if (el.bgfSwap) el.bgfSwap.progress(1);
    if (!gsap || !window.SplitText || reduce.matches || (!edges && (!el.textContent.trim() || !html)) || (!el.textContent.trim() && !html)) { el.innerHTML = html; return; }
    var out = document.createElement('div'), inn = document.createElement('div'), cs = getComputedStyle(el);
    while (el.firstChild) out.appendChild(el.firstChild);
    inn.innerHTML = html;
    if (cs.position === 'static') el.style.position = 'relative';
    out.style.cssText = 'display:inline-block;white-space:nowrap';
    inn.style.cssText = 'display:inline-block;white-space:nowrap;position:absolute;top:0;' + (/right|end/.test(cs.textAlign) ? 'right:0' : 'left:0');
    el.appendChild(out);
    el.appendChild(inn);
    var a = window.SplitText.create(out, { type: 'chars', mask: 'chars' }).chars, b = window.SplitText.create(inn, { type: 'chars', mask: 'chars' }).chars;
    var st = function (n) { return { each: Math.min(0.03, 0.3 / Math.max(1, n - 1)), from: dir > 0 ? 'start' : 'end' }; };
    var tl = el.bgfSwap = gsap.timeline({ onComplete: function () { el.bgfSwap = null; el.innerHTML = html; } });
    if (a.length) tl.to(a, { xPercent: -100 * dir, duration: 0.5, ease: 'expo.out', stagger: st(a.length) }, 0);
    if (b.length) tl.fromTo(b, { xPercent: 100 * dir }, { xPercent: 0, duration: 0.7, ease: 'expo.out', stagger: st(b.length) }, 0);
  }

  /* data-bgf-year: zet het huidige jaar (bijvoorbeeld het copyright in de footer) */
  each('[data-bgf-year]', function (el) { el.textContent = new Date().getFullYear(); });

  /* data-bgf-form: eigen formuliernaam en redirect per instantie. Naam en redirect van een
     formulier in een component zijn niet aan props te koppelen; webflow.js leest data-name bij verzenden en
     data-redirect bij het starten, dus dit moet vóór Webflow.ready draaien (site.js staat in de footer). */
  each('[data-bgf-form-name], [data-bgf-form-redirect]', function (wrap) {
    var form = wrap.querySelector('form');
    if (!form) return;
    var name = (wrap.getAttribute('data-bgf-form-name') || '').trim();
    var redirect = (wrap.getAttribute('data-bgf-form-redirect') || '').trim();
    if (name) form.setAttribute('data-name', name);
    // Alleen paden op deze site ("/..."), geen externe of protocol-relatieve URL's ("//" of "/\", dat browsers als "//" lezen)
    if (/^\/(?![\/\\])/.test(redirect)) { form.setAttribute('data-redirect', redirect); form.setAttribute('redirect', redirect); }
  });

  /* Een Button (component) in een formulier verstuurt het formulier (Global - Footer, nieuwsbrief): een component kan in Webflow
     geen submitknop zijn. De eigen submitknop blijft verborgen in het formulier staan, zodat Enter in het veld ook werkt. */
  document.addEventListener('click', function (e) {
    var button = e.target instanceof Element && e.target.closest('form .button_wrapper');
    if (!button) return;
    e.preventDefault();
    var form = button.closest('form');
    if (form.requestSubmit) form.requestSubmit(); else form.submit();
  });

  /* GSAP: Webflow laadt de core zelf (GSAP-integratie, 3.15). withGsap(fn, ['ScrollTrigger', ...]) laadt ontbrekende
     plugins van het Webflow-CDN in dezelfde versie, registreert ze en roept fn(gsap) aan. Zonder core laden we die ook. */
  var loading = {};
  function load(src) {
    if (!loading[src]) loading[src] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('laden mislukt: ' + src)); };
      document.head.appendChild(s);
    });
    return loading[src];
  }
  function withGsap(fn, plugins) {
    plugins = plugins || [];
    (window.gsap ? Promise.resolve() : load('https://cdn.prod.website-files.com/gsap/3.15.0/gsap.min.js'))
      .then(function () {
        var base = 'https://cdn.prod.website-files.com/gsap/' + window.gsap.version + '/';
        return Promise.all(plugins.map(function (p) { return window[p] ? null : load(base + p + '.min.js'); }));
      })
      .then(function () {
        plugins.forEach(function (p) { window.gsap.registerPlugin(window[p]); });
        fn(window.gsap);
      })
      .catch(function (e) { console.error('site.js:', e); });
  }

  /* Ticketshop (Eventix via Slater-project 18724): de loader zelf laadt alleen iets op ticketpagina's */
  (function () {
    var s = document.createElement('script');
    s.type = 'module';
    s.src = window.location.host.indexOf('webflow.io') > -1 ? 'https://slater.app/18724.js' : 'https://assets.slater.app/slater/18724.js?v=1.0';
    document.body.appendChild(s);
  })();

  /* data-bgf-lenis (op body of page-wrapper): smooth scroll met Lenis. Niet bij touch (standaard van Lenis) en niet bij
     reduced motion. Loopt op de ticker van GSAP. De css staat in site.css. Een element met data-lenis-prevent scrolt zelf.
     [data-lenis-stop], [data-lenis-start] en [data-lenis-toggle] (in het menu) zetten het scrollen stil of weer aan. */
  if (document.querySelector('[data-bgf-lenis]') && !reduce.matches) withGsap(function (gsap) {
    load('https://cdn.jsdelivr.net/npm/lenis@1.3.26/dist/lenis.min.js').then(function () {
      if (!window.Lenis) return;
      var lenis = window.bgfLenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 0.7, anchors: true, autoRaf: false });
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
      document.addEventListener('click', function (e) {
        var el = e.target.closest('[data-lenis-start], [data-lenis-stop], [data-lenis-toggle]');
        if (!el) return;
        if (el.hasAttribute('data-lenis-start')) lenis.start();
        else if (el.hasAttribute('data-lenis-stop')) lenis.stop();
        else if (el.classList.toggle('stop-scroll')) lenis.stop();
        else lenis.start();
      });
    });
  });

  /* Paginaovergang (.transition met .transition_element, in het component transition): bij laden schuiven de balken weg,
     bij een klik op een interne link schuiven ze dicht en gaat de browser daarna naar de link. Niet op een pagina met een zichtbare
     loader (de oude homepage). Uitzonderingen: links met data-transition-prevent, in [data-tabs], target _blank, ankers op dezelfde pagina. */
  if (document.querySelector('.transition')) withGsap(function (gsap) {
    var stagger = { amount: 0.1, from: 'random' };
    if (hasLoader || reduce.matches) gsap.set('.transition', { display: 'none' });
    else gsap.to('.transition_element', { height: '0%', duration: 1, delay: 0.4, ease: 'expo.out', stagger: stagger,
      onComplete: function () { gsap.set('.transition', { display: 'none' }); } });
    document.addEventListener('click', function (e) {
      var link = e.target.closest('a[href]');
      if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (link.getAttribute('href').charAt(0) === '#' || link.target === '_blank' || link.hasAttribute('download') ||
        link.closest('[data-tabs]') || link.hasAttribute('data-transition-prevent')) return;
      var url = new URL(link.href, window.location.href);
      if (url.hostname !== window.location.hostname) return;
      if (url.pathname === path && url.search === window.location.search && url.hash) return;
      e.preventDefault();
      if (reduce.matches) { window.location.href = link.href; return; }
      gsap.set('.transition', { display: 'flex' });
      gsap.fromTo('.transition_element', { height: '0%' }, { height: '101%', duration: 1, ease: 'expo.out', stagger: stagger,
        onComplete: function () { window.location.href = link.href; } });
    });
    // Terug met de knop van de browser: de pagina uit de cache staat nog dicht
    window.addEventListener('pageshow', function (e) { if (e.persisted) window.location.reload(); });
  });

  /* .button_wrapper: de lijnen (.button_background-line) vullen de knop bij hover. Alleen desktop met muis.
     Zelfde hover voor andere knoppen met lijnen [data-bgf-fill-line] (twee niveaus diep, zoals de FAQ-tabs); niet op de actieve tab.
     Alles beweegt omhoog (BORING 2026-11-26): een lijn is altijd vol hoog en schuift door de knop (yPercent, de achtergrond knipt):
     erin = van onder naar het midden, eruit = van het midden naar boven; daarna staat hij weer onder klaar.
     Button "Creme hover-rand" andersom: daar zijn de lijnen in rust vol (ze vormen de achtergrond), bij hover gaan ze eruit
     (omhoog weg, de knop wordt doorzichtig met alleen de rand) en bij verlaten komen ze er van onder weer in.
     Snel in en uit of halverwege terug: een lijn die nog boven weg aan het gaan is, keert om; nooit een sprong.
     Tekst per teken (BORING 2026-11-27, zoals de link-hover): de tekst (.button_text) wordt in tekens gesplitst en elk teken
     schuift naar zijn kopie (de text-shadow 1em lager, die erft per teken), met een kleine stagger; het masker is de text-wrapper.
     Alleen met muis en zonder reduced motion; anders (en zonder JS) blijft de CSS-slide van de hele tekst. [data-bgf-chars] zet die
     CSS-transform uit (site.css). button.bgfChars = de tekens, ook voor de kleurwissel van Tickets in de nav. */
  if (document.querySelector('.button_background-line, [data-bgf-fill-line]')) withGsap(function (gsap) {
    var desktop = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 992px)');
    var hosts = [].slice.call(document.querySelectorAll('.button_wrapper'));
    each('[data-bgf-fill-line]', function (line) {
      var host = line.parentNode.parentNode;
      if (hosts.indexOf(host) < 0) hosts.push(host);
    });
    var stagger = { amount: 0.15, from: 'random' };
    // per knop één lijnen-tween (button.bgfLineTw), die de volgende stopt: overwrite liet de stagger-timeline van een fillOut leven en zijn
    // onComplete (lijnen onder klaarzetten) kwam dan midden in de volgende beweging
    function fillIn(button, lines) {
      if (button.bgfLineTw) button.bgfLineTw.kill();
      // wat boven weg is (of bijna), begint weer onder; wat nog onderweg is, keert vanaf waar het is
      [].forEach.call(lines, function (l) { if (gsap.getProperty(l, 'yPercent') <= -100) gsap.set(l, { yPercent: 101 }); });
      button.bgfLineTw = gsap.to(lines, { yPercent: 0, duration: 0.4, ease: 'expo.out', stagger: stagger });
    }
    function fillOut(button, lines) {
      if (button.bgfLineTw) button.bgfLineTw.kill();
      button.bgfLineTw = gsap.to(lines, { yPercent: -101, duration: 0.4, ease: 'expo.out', stagger: stagger,
        onComplete: function () { gsap.set(lines, { yPercent: 101 }); } });
    }
    // tekens naar y (-100 = de kopie in beeld, 0 = rust); de hele golf hoogstens 0.7 s
    function textTo(button, y) {
      var chars = button.bgfChars;
      if (chars) gsap.to(chars, { yPercent: y, duration: 0.5, ease: 'expo.out', stagger: Math.min(0.02, 0.2 / Math.max(1, chars.length - 1)), overwrite: true });
    }
    hosts.forEach(function (button) {
      var lines = button.querySelectorAll('.button_background-line, [data-bgf-fill-line]');
      if (!lines.length) return;
      var full = parseFloat(window.getComputedStyle(lines[0]).height) > 0;   // lijnen in rust vol = omgekeerde hover
      gsap.set(lines, { height: '101%', yPercent: full ? 0 : 101 });
      var text = button.querySelector('.button_text');
      if (text && finePointer.matches && !reduce.matches) document.fonts.ready.then(function () {
        button.bgfChars = window.SplitText.create(text, { type: 'chars' }).chars;   // SplitText zet aria-label op de tekst, de tekens aria-hidden
        text.setAttribute('data-bgf-chars', '');
      });
      var on = false;
      function enter() {
        if (on || !desktop.matches || reduce.matches) return;
        on = true;
        if (button.bgfSwap) button.bgfSwap.progress(1);   // kleurwissel van de nav-knop eerst af
        if (full) fillOut(button, lines); else fillIn(button, lines);
        textTo(button, -100);
      }
      function leave() {
        if (!on) return;
        on = false;
        if (full) fillIn(button, lines); else fillOut(button, lines);
        textTo(button, 0);
      }
      button.addEventListener('mouseenter', enter);
      button.addEventListener('mouseleave', leave);
      // naar tablet of touch terwijl de muis erop staat: terug naar rust
      desktop.addEventListener('change', leave);
    });
  }, ['SplitText']);

  /* [words-slide-up]: woorden schuiven per stuk omhoog in beeld (masker .mask om elk .word, css in site.css) */
  if (document.querySelector('[words-slide-up]') && !reduce.matches) withGsap(function (gsap) {
    document.fonts.ready.then(function () {
      each('[words-slide-up]', function (el) {
        var words = window.SplitText.create(el, { type: 'words', wordsClass: 'word', tag: 'span' }).words;
        words.forEach(function (word) {
          var mask = document.createElement('div');
          mask.className = 'mask';
          word.parentNode.insertBefore(mask, word);
          mask.appendChild(word);
        });
        var tl = gsap.timeline({ paused: true }).from(words, { y: '100%', opacity: 0, duration: 1, ease: 'expo.out', stagger: { each: 0.04 } });
        window.ScrollTrigger.create({ trigger: el, start: 'top 80%', onEnter: function () { tl.play(); } });
      });
    });
  }, ['ScrollTrigger', 'SplitText']);

  /* data-bgf-words (koppen van 2027): woorden schuiven per stuk omhoog in beeld, zoals [words-slide-up], maar het masker houdt
     de regelhoogte van de kop (.bgf-word-mask in site.css). [words-slide-up] blijft voor Zongenoten (.mask met line-height 1.6). */
  if (document.querySelector('[data-bgf-words]') && !reduce.matches) withGsap(function (gsap) {
    document.fonts.ready.then(function () {
      each('[data-bgf-words]', function (el) {
        var words = window.SplitText.create(el, { type: 'words', wordsClass: 'bgf-word', tag: 'span' }).words;
        words.forEach(function (word) {
          var mask = document.createElement('span');
          mask.className = 'bgf-word-mask';
          word.parentNode.insertBefore(mask, word);
          mask.appendChild(word);
        });
        var tl = gsap.timeline({ paused: true }).from(words, { yPercent: 110, opacity: 0, duration: 1, ease: 'expo.out', stagger: { each: 0.04 } });
        window.ScrollTrigger.create({ trigger: el, start: 'top 80%', onEnter: function () { tl.play(); } });
      });
    });
  }, ['ScrollTrigger', 'SplitText']);

  /* [fade-up]: element komt omhoog in beeld als het 80% van het scherm bereikt */
  if (document.querySelector('[fade-up]') && !reduce.matches) withGsap(function (gsap) {
    each('[fade-up]', function (el) {
      var tl = gsap.timeline({ paused: true })
        .from(el, { opacity: 0, duration: 0.8, ease: 'power1.out' }, 0)
        .from(el, { y: '1rem', duration: 1, ease: 'expo.out' }, 0);
      window.ScrollTrigger.create({ trigger: el, start: 'top 80%', onEnter: function () { tl.play(); } });
    });
  }, ['ScrollTrigger']);

  /* data-bgf-collage (Section - Gallery, gallery_list met het slot "Foto's"): elke foto (gallery_item) krijgt een plek uit het patroon
     van Figma (galerij optie 2, 642:2786; sinds 2026-12-01 groter en ruimer, zie COLLAGE), snelheid 0.6/1/1.3.
     Na de laatste plek begint het patroon opnieuw een blok lager, gespiegeld, dus de klant kan foto's toevoegen of weghalen zonder iets in te stellen;
     de lijst wordt zo hoog als nodig en de titel blijft ondertussen in het midden staan (sticky, Webflow). Snelheid gaat als
     data-bgf-speed naar data-bgf-parallax. Onder 992px (BORING 2026-11-30, mobiel punt 4) een eigen patroon in een blok van 390 breed:
     groter, en sommige foto's hangen tot de helft buiten de rand (de sectie knipt, overflow: clip). l = liggend (3:2), anders staand (3:4). */
  // klant 2026-12-01: foto's een stuk groter (staand 300, liggend 460 i.p.v. 204/318) en minder tegelijk in beeld: 6 per blok van 2040 hoog
  // (was 7 per 1104), om en om links/rechts, zodat er per scherm 2 à 3 foto's staan
  // klant 2026-12-08: nog groter (x1.25: staand 375, liggend 575), het blok groeit mee (2550), dus evenveel lucht ertussen
  var COLLAGE = { w: 1440, h: 2550, spots: [
    { x: 1010, y: 75, w: 375, s: 1 }, { x: 110, y: 475, w: 575, l: 1, s: 0.6 }, { x: 740, y: 925, w: 375, s: 1.3 },
    { x: 200, y: 1390, w: 375, s: 1 }, { x: 820, y: 1775, w: 575, l: 1, s: 0.6 }, { x: 520, y: 2150, w: 375, s: 1.3 }
  ] };
  // telefoons (BORING 2026-12-02: "niet zo mooi als desktop", foto's liepen over elkaar): dezelfde opzet als desktop, 6 per blok, om en om
  // links/rechts met veel lucht ertussen, zodat ook de parallax (0.6/1/1.3) ze niet over elkaar schuift
  // BORING 2026-12-02: op telefoons onder elkaar met steeds dezelfde ruimte (gap) ertussen, y volgt uit de vorige foto; de parallax daar
  // per foto en zwakker (PHONE_PARALLAX), zodat buren elkaar nooit raken
  // klant 2026-12-08: groter (staand 200, liggend 300 van 390)
  var COLLAGE_PHONE = { w: 390, gap: 90, top: 40, spots: [
    { x: 172, w: 200, s: 1 }, { x: 20, w: 300, l: 1, s: 0.6 }, { x: 160, w: 200, s: 1.3 },
    { x: 28, w: 200, s: 1 }, { x: 70, w: 300, l: 1, s: 0.6 }, { x: 100, w: 200, s: 1.3 }
  ] };
  // telefoon/tablet (onder 992px, bij het laden): parallax per foto rond zijn eigen plek, vaste afstand van 50px per snelheidsverschil
  // (max ~20px verschuiving, de galerij heeft 650 op desktop); shortcut: bij het laden gekozen; wie over 992px heen schaalt, moet herladen
  var PHONE_PARALLAX = !window.matchMedia('(min-width: 992px)').matches ? 50 : 0;
  function parallaxDistance(host) { return PHONE_PARALLAX || num(host, 'data-bgf-parallax', 250); }
  each('[data-bgf-collage]', function (list) {
    var wide = window.matchMedia('(min-width: 992px)'), lastWidth = 0;
    var section = list.closest('section'), after = section && section.nextElementSibling, LEAD = 0.45;   // afgesteld (BORING 2026-11-30: iets later): de snelle foto's (parallax) staan dan net onder de bovenrand
    var LEAD_PHONE = 1.4;   // klant 2026-12-09: onder 992px komt de brandmovie na de laatste foto sneller in beeld
    function layout() {
      // alleen bij een andere breedte: iOS stuurt resize bij elke in- en uitklap van de adresbalk
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      var P = wide.matches ? COLLAGE : COLLAGE_PHONE;
      // het slot van Webflow zet de foto's in een kale <div> (site.css: display contents)
      var root = list.children.length === 1 && !list.children[0].className ? list.children[0] : list;
      var items = [].slice.call(root.children), k = list.clientWidth / P.w, bottom = 0, spread = 0, lift = 0;
      var host = list.closest('[data-bgf-parallax]'), distance = host && !reduce.matches ? parallaxDistance(host) : 0, next = P.top;
      // ruimte boven: een trage foto begint (1 - s) × distance boven zijn plek; staat hij hoog in het eerste blok, dan zakt alles zoveel
      // dat de bovenkant van de kaart hem niet afknipt (BORING 2026-11-27, sterkere parallax)
      var n = P.spots.length;
      var ys = items.map(function (el, i) {   // telefoon (gap): elke foto gap onder de vorige
        var p = P.spots[i % n], h = p.l ? p.w * 2 / 3 : p.w * 4 / 3, y = P.gap ? next : Math.floor(i / n) * P.h + p.y;
        next = y + h + P.gap;
        if (i < n) lift = Math.max(lift, (1 - p.s) * distance - y * k);
        return y;
      });
      items.forEach(function (el, i) {
        var p = P.spots[i % n], block = Math.floor(i / n), h = p.l ? p.w * 2 / 3 : p.w * 4 / 3;
        var x = block % 2 ? P.w - p.x - p.w : p.x, y = ys[i];   // elk tweede blok gespiegeld
        el.style.left = (x / P.w * 100) + '%';
        el.style.top = (y * k + lift) + 'px';
        el.style.width = (p.w / P.w * 100) + '%';
        el.style.aspectRatio = p.l ? '3 / 2' : '3 / 4';
        el.setAttribute('data-bgf-speed', p.s);
        bottom = Math.max(bottom, y + h);
        spread = Math.max(spread, Math.abs(p.s - 1) * distance);
      });
      // ruimte voor de parallax: een trage foto zakt tot `spread` px onder zijn plek (data-bgf-parallax), anders knipt de sectie hem af
      // + ruimte voor de titel (sticky, schermhoog). BORING 2026-11-30: de titel blijft staan en de volgende sectie (video) schuift eroverheen:
      // die begint een scherm eerder (margin-top -100vh) en komt onderin binnen als de laatste foto's bijna boven uit beeld zijn
      // hij dekt het scherm voordat de titel vertrekt. Zonder volgende sectie: 1.25 titelhoogte zoals eerst.
      var title = list.parentNode.querySelector('.gallery_title'), overlap = items.length && after;
      list.style.height = items.length ? ((bottom + 80) * k + lift + spread + (title ? title.offsetHeight * (overlap ? 2 - (wide.matches ? LEAD : LEAD_PHONE) : 1.25) : 0)) + 'px' : '';
      // shortcut: de pin-spacer van data-bgf-lock neemt deze marge over bij het aanmaken; wie over 992px heen schaalt, moet herladen
      if (after) after.style.marginTop = overlap ? '-100vh' : '';
    }
    layout();
    window.addEventListener('resize', layout);
    // de titel (CSS sticky in Webflow) landt en vertrekt zacht: sticky-skill, alleen met muis en zonder reduced motion (doet de module zelf)
    var title = list.parentNode.querySelector('.gallery_title');
    if (title && finePointer.matches && !reduce.matches) withGsap(function (gsap) {
      loadSticky().then(function (m) {
        m.sticky(title, { ticker: function (fn) { gsap.ticker.add(fn); return function () { gsap.ticker.remove(fn); }; } });
      }).catch(function (e) { console.error('site.js:', e); });
    });
  });

  /* data-bgf-pop (Section - About, about_media): de kinderen (de video's) poppen één keer in beeld als de houder binnenkomt:
     dekking 0 → 1, schaal 50% → 100% en 6° extra kanteling (om en om, zoals de kaarten) die terugdraait naar de eigen stand uit Webflow; expo.out zoals de rest van
     de site, om de beurt (BORING 2026-11-27). Zonder reduced motion; de parallax (y) van data-bgf-speed loopt er los doorheen. */
  if (document.querySelector('[data-bgf-pop]') && !reduce.matches) withGsap(function (gsap) {
    each('[data-bgf-pop]', function (wrap) {
      var kids = [].slice.call(wrap.children);
      kids.forEach(function (el, i) {
        gsap.from(el, { opacity: 0, scale: 0.5, rotate: gsap.getProperty(el, 'rotate') + (i % 2 ? 6 : -6), duration: 1.1, ease: 'expo.out', delay: i * 0.12,
          scrollTrigger: { trigger: wrap, start: 'top 85%', once: true } });
      });
    });
  }, ['ScrollTrigger']);

  /* data-bgf-parallax (Section - Gallery): kinderen met data-bgf-speed bewegen anders mee met scrollen.
     1 = gewoon mee, kleiner = trager (zakt, zoals de titel), groter = sneller (stijgt, zoals de foto's). De waarde van
     data-bgf-parallax is de afstand in px per 1 snelheidsverschil (standaard 250). Op alle breedtes (sinds BORING 2026-11-30 ook telefoons),
     zonder reduced motion. */
  if (document.querySelector('[data-bgf-parallax]') && !reduce.matches) withGsap(function (gsap) {
    each('[data-bgf-parallax]', function (wrap) {
      var distance = parallaxDistance(wrap);
      wrap.querySelectorAll('[data-bgf-speed]').forEach(function (el) {
        var shift = ((parseFloat(el.getAttribute('data-bgf-speed')) || 1) - 1) * distance;
        // telefoon: per foto over zijn eigen doorgang (midden in beeld = op zijn plek); offsetTop, want de y van deze tween telt niet mee
        var range = PHONE_PARALLAX ? { start: function () { return docTop(el) - window.innerHeight; }, end: function () { return docTop(el) + el.offsetHeight; } }
          : { trigger: wrap, start: 'top bottom', end: 'bottom top' };
        gsap.fromTo(el, { y: shift }, { y: -shift, ease: 'none',
          scrollTrigger: Object.assign(range, { scrub: true, invalidateOnRefresh: true }) });
      });
    });
  }, ['ScrollTrigger']);

  /* data-bgf-gradient (Section - Hero): ODB's jubileumverloop live met WebGL2 (gradient.js, alleen hier geladen). Waarde = preset
     (standaard bgf-hero: stilstaande 10, stroken volgen de muis, lens rond de cursor). Zonder reduced motion en met WebGL2, anders blijft
     de afbeelding (de still) staan. Op touch (BORING 2026-11-30) zonder muisvolgen en met minder pixels (accu, warmte). De canvas komt over de afbeelding en faded in na het eerste beeld; buiten beeld
     staat hij stil. el.bgfGradient = de engine, voor data-bgf-hero. */
  // glasstroken per schermbreedte: 7 (preset 7-8), op telefoons vast 5 (BORING 2026-12-02: rustiger op een smal scherm); bij het laden gekozen
  var STRIPS = window.matchMedia('(max-width: 767px)').matches ? 5 : 7;
  function hasWebgl2() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } }
  var liveGradient = gradientSrc && !reduce.matches &&
    document.querySelector('[data-bgf-gradient], [data-bgf-gradient-text]') && hasWebgl2();
  // engine op een canvas in el: muis stuurt de stroken (en de lens), tenzij opts.pointer === false; buiten beeld staat hij stil
  function startGradient(el, canvas, preset, onReady, opts) {
    opts = opts || {};
    canvas.className = 'bgf-gradient';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.addEventListener('bgf:rendered', function () { canvas.setAttribute('data-bgf-ready', ''); if (onReady) onReady(); }, { once: true });
    // staand canvas (telefoon): de tekst vult de breedte min 16px per kant, anders past ODB hem op de hoogte en valt hij buiten beeld (BORING 2026-12-02)
    var fitWidth = canvas.clientWidth < canvas.clientHeight;
    var g = window.BGFGradient.create(canvas, { preset: preset, maxDpr: opts.maxDpr || 2, below: opts.below || null,
      margin: fitWidth ? 16 : null, belowMargin: fitWidth ? 16 : 48 });
    el.bgfGradient = g;
    // telefoon: vast 5 (BORING: niet 5-6), desktop/tablet ongewijzigd 7-8. De engine centreert de stroken op het midden; bij een oneven
    // aantal valt daar een rand en staan er halve stroken aan beide kanten (je ziet er 6): een halve strook opschuiven zet de randen op de schermranden
    if (STRIPS < 7) { g.setState({ stripsMin: STRIPS, stripsMax: STRIPS }); g.setStripShift(STRIPS % 2 ? 0.5 : 0); }
    if (opts.pointer === false) g.setState({ pointerStrips: false, lens: false });
    else {
      el.addEventListener('pointermove', function (e) {
        var r = canvas.getBoundingClientRect();
        g.setPointer((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      });
      el.addEventListener('pointerleave', function () { g.setPointer(null); });
    }
    // tekent zolang een van de bekeken elementen (standaard el) in beeld is
    var seen = [];
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { var i = seen.indexOf(e.target); if (e.isIntersecting && i < 0) seen.push(e.target); else if (!e.isIntersecting && i >= 0) seen.splice(i, 1); });
      if (seen.length) g.play(); else g.pause();
    });
    (opts.watch || [el]).forEach(function (w) { io.observe(w); });
    return g;
  }
  /* Waar de hero niet vastgepind is (telefoon, tablet, touch; de glas-still achter de line-up is dan zichtbaar) staat het hero-verloop
     vast op het scherm achter hero én line-up: één canvas, dus geen naad tussen de twee, geknipt tot die twee secties (de galerij komt er
     gewoon overheen). Bij het scrollen schuift in het glas de 10 weg en komt er leeg glas onder (sinds klant 2026-12-09 zonder LINE-UP, zie below). */
  function lineupBehindHero() {
    var still = lineupSection && lineupSection.querySelector('[data-bgf-lineup-backdrop]');
    return !!still && getComputedStyle(still).display !== 'none';
  }
  function heroBehindLineup(hero, canvas) {
    var still = lineupSection.querySelector('[data-bgf-lineup-backdrop]'), last = '';
    still.setAttribute('data-bgf-covered', '');
    // de still van de line-up ligt boven de hero-laag; weg zodra het verloop tekent
    canvas.addEventListener('bgf:rendered', function () { still.style.visibility = 'hidden'; }, { once: true });
    function update() {
      var top = hero.getBoundingClientRect().top, bottom = lineupSection.getBoundingClientRect().bottom, h = canvas.offsetHeight;
      var clip = 'inset(' + Math.max(0, Math.round(top)) + 'px 0 ' + Math.max(0, Math.round(h - bottom)) + 'px)';
      if (clip !== last) hero.style.setProperty('--bgf-clip', last = clip);
      if (hero.bgfGradient) hero.bgfGradient.setScroll(Math.round(Math.min(1, Math.max(0, -top / hero.offsetHeight)) * 100) / 100);
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }
  /* klant 2026-12-09 (haar voorbeeld uit de gradient-tool): in de marqueeband staat de tekst zelf in het glas, in Suisse-kapitalen,
     zoals de 10 in de hero (live mask van de engine), in plaats van creme TAN-tekst op het verloop. De rij in Webflow blijft de bron en
     blijft er voor schermlezers, maar is onzichtbaar zodra het verloop tekent; data-bgf-marquee schuift de tekst met el.bgfMask(pos). */
  function bandText(el, canvas) {
    var g = el.bgfGradient, item = el.querySelector('[data-bgf-marquee-item]');
    // de delen staan in losse spans zonder spaties ertussen ("Eindhoven•5 & 6 juni"): per kind, met lucht rond de punten
    var text = [].map.call(item.children, function (c) { return c.textContent.trim(); }).filter(Boolean).join('   ').toUpperCase() + '   ';
    if (!text.trim()) text = item.textContent.trim().toUpperCase() + '   ';
    var cv = document.createElement('canvas'), ctx = cv.getContext('2d'), run = 0, last = -1, W = 0, H = 0, pos = 0, width = 0, h = 0;
    function size() {
      if (el.clientWidth === width && el.clientHeight === h) return;
      width = el.clientWidth; h = el.clientHeight;
      var k = 1 / (1 - 2 * g.maskInset);   // het beeld is het middelste deel van het masker
      W = cv.width = Math.round(width * k); H = cv.height = Math.round(h * k);
      ctx.font = '700 ' + Math.round(h * 0.42) + 'px "Suisse Bp Intl", "Suisse BP", sans-serif';   // na width/height: die wissen de context
      ctx.textBaseline = 'middle';
      run = ctx.measureText(text).width;
      last = -1; draw(pos);
    }
    function draw(p) {
      pos = p;
      if (p === last || !run) return;
      last = p;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);   // wit = vorm, zwart = leeg
      ctx.fillStyle = '#fff';
      for (var x = -p * run; x < W; x += run) ctx.fillText(text, x, H / 2);
      g.updateMask();
    }
    el.bgfMask = draw;
    g.setMask(cv);   // meteen, anders tekent de engine eerst zijn eigen 10
    document.fonts.ready.then(function () { size(); new ResizeObserver(size).observe(el); });
    canvas.addEventListener('bgf:rendered', function () { el.setAttribute('data-bgf-band-text', ''); }, { once: true });
  }
  if (liveGradient) load(gradientSrc).then(function () {
    each('[data-bgf-gradient]', function (el) {
      var canvas = document.createElement('canvas');
      var still = el.querySelector(':scope > img');
      el.insertBefore(canvas, still ? still.nextSibling : el.firstChild);
      // smalle band (marquee): de canvas krijgt de verhouding van een scherm (16:9) en de band toont daar een strook uit, zodat het
      // verloop eruitziet als in de hero in plaats van alle kleuren in een paar centimeter; resolutie 1x is daar genoeg;
      // de muis doet daar niets (de stroken schuiven met de marquee mee, zie data-bgf-marquee)
      // marqueeband met de tekst in het glas (bandText) vult de band zelf; andere smalle banden een 16:9-uitsnede zoals eerst.
      // De rij telt altijd als band: op telefoons is de band bij het starten nog hoger (lettertypes laden nog)
      var marquee = !!el.querySelector('[data-bgf-marquee-item]'), band = marquee || el.clientWidth > el.clientHeight * 3;
      if (band && !marquee) canvas.setAttribute('data-bgf-crop', '');
      // de hero krijgt LINE-UP een scherm lager in het glas zodra er een line-up-sectie op de pagina staat (zie data-bgf-hero)
      var hero = el.hasAttribute('data-bgf-hero'), mouse = finePointer.matches, lineup = hero && lineupBehindHero();
      if (lineup) canvas.setAttribute('data-bgf-fixed', '');   // vóór de start: de engine meet de canvas (schermgroot)
      startGradient(el, canvas, el.getAttribute('data-bgf-gradient') || 'bgf-hero', null,
        { maxDpr: band ? 1 : hero ? (mouse ? 2 : 1.5) : mouse ? 1.5 : 1, pointer: !band && mouse,
          // klant 2026-12-09 (mobiel): LINE-UP in het glas las als "LINNE-UUP" en vroeg te veel ruimte; waar de hero niet vastgepind is
          // schuift de 10 nog wel weg, maar komt er leeg glas onder (de gewone LINE-UP-kop blijft). shortcut: ' ' = een leeg vel voor de engine
          below: hero && lineupSection ? (lineup ? ' ' : 'LINE-UP') : null,
          watch: lineup ? [el, lineupSection] : null });
      if (lineup) heroBehindLineup(el, canvas);
      if (marquee) bandText(el, canvas);
      // [data-bgf-gradient-focus] (footer: het CTA-blok): de 10 staat midden achter dat blok in plaats van midden in de hele sectie (BORING 2026-12-02)
      var focus = el.querySelector('[data-bgf-gradient-focus]'), focusW = 0;
      var aim = function () {
        if (window.innerWidth === focusW) return;   // iOS: resize bij elke adresbalk, de bron opnieuw bouwen is duur
        focusW = window.innerWidth;
        el.bgfGradient.setState({ posY: (docTop(focus) - docTop(el) + focus.offsetHeight / 2) / el.offsetHeight - 0.5 });
      };
      if (focus) { aim(); window.addEventListener('resize', aim); }
    });
    // achter de line-up: waar de hero niet vastgepind is (telefoon, tablet, touch) staat de glas-still; die wordt ook live (BORING 2026-11-30),
    // behalve als het hero-verloop er al achter staat (heroBehindLineup)
    // shortcut: gemeten bij het laden; wie met muis over 992px heen schaalt, moet herladen
    each('[data-bgf-lineup-backdrop]', function (img) {
      if (getComputedStyle(img).display === 'none' || img.hasAttribute('data-bgf-covered')) return;
      var canvas = document.createElement('canvas');
      img.parentNode.insertBefore(canvas, img.nextSibling);
      startGradient(img.parentNode, canvas, 'bgf-glass', null, { pointer: false, maxDpr: 1 });
    });

    /* data-bgf-gradient-text (Section - Gallery, titelregels): de letters gevuld met het live verloop. De canvas ligt in de regel en
       wordt geknipt met een SVG-clipPath met dezelfde tekst, op de basislijn en de beginpositie van de echte tekst (gemeten met een
       markering); de echte tekst blijft staan voor schermlezers en selectie en wordt doorzichtig zodra de canvas tekent.
       Strookbreedte zoals in de hero: zeven stroken per schermbreedte. Reageert niet op de muis. */
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
    document.body.appendChild(svg);
    each('[data-bgf-gradient-text]', function (el, n) {
      var text = el.textContent.replace(/\s+/g, ' ').trim();
      var marker = document.createElement('span');
      marker.setAttribute('data-bgf-baseline', '');
      el.insertBefore(marker, el.firstChild);
      var clip = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
      clip.id = 'bgf-text-clip-' + n;
      clip.setAttribute('clipPathUnits', 'userSpaceOnUse');
      var t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.textContent = text;
      clip.appendChild(t);
      svg.appendChild(clip);
      var canvas = document.createElement('canvas');
      canvas.style.clipPath = 'url(#' + clip.id + ')';
      el.appendChild(canvas);
      var g = startGradient(el, canvas, el.getAttribute('data-bgf-gradient-text') || 'bgf-glass', function () { el.setAttribute('data-bgf-live', ''); }, { pointer: false, maxDpr: 1 });   // letterranden komen uit de SVG-clip, 1x is scherp genoeg
      var fit = function () {
        // offsets, niet getBoundingClientRect: die rekent de scheve kaart (scale 0.8, rotate) en de sticky-translate mee en dan
        // staat de clip verschoven als er tijdens de overgang gemeten wordt (BORING 2026-11-27: "jaar" weg, titel niet in het midden)
        var cs = getComputedStyle(el), c = { width: canvas.offsetWidth };
        t.setAttribute('x', marker.offsetLeft - canvas.offsetLeft);
        t.setAttribute('y', marker.offsetTop - canvas.offsetTop);
        t.setAttribute('font-family', cs.fontFamily);
        t.setAttribute('font-size', cs.fontSize);
        t.setAttribute('font-weight', cs.fontWeight);
        t.setAttribute('letter-spacing', cs.letterSpacing === 'normal' ? '0' : cs.letterSpacing);
        var strips = Math.max(2, Math.round(STRIPS * c.width / window.innerWidth));
        g.setState({ stripsMin: strips, stripsMax: STRIPS < 7 ? strips : strips + 1 });
      };
      document.fonts.ready.then(fit);
      document.fonts.addEventListener('loadingdone', fit);   // een lettertype dat later binnenkomt verschuift de basislijn
      new ResizeObserver(fit).observe(el);
    });
  }).catch(function (e) { console.error('site.js:', e); });

  /* ?trail (BORING 2026-12-01: niet standaard, alleen om te laten zien): cursorspoor van ODB's engine (live masker), BORING's keuze uit
     tests/odb-tens ("BORING pick", beslissingen 2026-11-23), zonder glasstroken en snel vol zichtbaar.
     Het spoor ligt áchter de inhoud op de creme achtergrond: de canvas hangt in een laag (z-index -1, overflow hidden) in het creme
     blok onder de cursor (de sectie of het component met de creme achtergrond, minstens half zo breed als het scherm), dus tekst en
     foto's liggen erover en de rand van het blok knipt het af. Gaat de cursor naar een ander creme blok, dan verhuist de laag mee;
     boven een donker vlak komt er geen spoor bij en verdwijnt het drie keer zo snel. Met muis, WebGL2, zonder reduced motion.
     Afstellen zonder release via de URL: ?trailRadius=80&trailLife=1.2 (radius, soft, life, shrink, carry, follow, speedFull, minSpeed,
     base) en engine-sleutels als ?trail.blurMin=0.02. In de console: document.querySelector('.bgf-trail').bgfTrail.state() */
  if (/[?&]trail\b/.test(location.search) && gradientSrc && finePointer.matches && !reduce.matches && hasWebgl2()) load(gradientSrc).then(function () {
    var q = new URLSearchParams(location.search);
    // base: maat van een nieuw stukje spoor bij langzaam bewegen (deel van radius); speedFull: snelheid (px/s) waarbij het vol is
    var M = { radius: 55, soft: 0.35, life: 0.8, shrink: 1, carry: 0.32, follow: 0.07, speedFull: 420, minSpeed: 15, base: 0.8, res: 0.3 };
    Object.keys(M).forEach(function (key) { var v = parseFloat(q.get('trail' + key[0].toUpperCase() + key.slice(1))); if (!isNaN(v)) M[key] = v; });
    // BORING pick, en alles wat per glasstrook verschilt op 0 (zoals 'Pick, no strips' in tests/odb-tens): één doorlopende vorm
    var E = { colorMode: 'shape', transparent: true, animZoom: false, floatAmp: 0, lens: false, pointerStrips: false, shapeLo: 0.38, shapeHi: 0.63,
      blurMin: 0.011, animBlur: true, maskInfl: 1.2, gSoft: 0.6, fluidAmt: 1.1, fluidSwirl: 0.8, glassType: 'cilinder',
      dispMin: 0, dispMax: 0, randOff: 0, shiftB: 0, widthVar: 0, ripAmt: 0, frost: 0, edge: 0, stripColorRand: 0, stripColorStep: 0, gStripCouple: 0, gPulseAmp: 0 };
    q.forEach(function (v, key) { if (key.indexOf('trail.') === 0) E[key.slice(6)] = v === 'true' ? true : v === 'false' ? false : isNaN(parseFloat(v)) ? v : parseFloat(v); });
    var layer = document.createElement('div'), cv = document.createElement('canvas'), host = null, g = null;
    layer.className = 'bgf-trail-layer';
    layer.setAttribute('aria-hidden', 'true');
    cv.className = 'bgf-trail';
    layer.appendChild(cv);
    // de laag in een ander creme blok hangen; dat blok wordt een eigen stapel (isolation), zodat z-index -1 boven zijn achtergrond blijft
    function moveTo(el) {
      if (el === host) return;
      if (host) { host.style.position = host.bgfTrailPos; host.style.isolation = host.bgfTrailIso; }
      host = el;
      host.bgfTrailPos = host.style.position; host.bgfTrailIso = host.style.isolation;
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      host.style.isolation = 'isolate';
      host.insertBefore(layer, host.firstChild);
      if (!g) { g = window.BGFGradient.create(cv, { preset: 'bgf-interactive', text: '10', autoplay: true, maxDpr: 1 }); g.setState(E); size(); g.setMask(mask); }
    }
    var mask = document.createElement('canvas'), ctx = mask.getContext('2d'), W, H, inset;
    function size() {
      if (!g) return;
      W = window.innerWidth; H = window.innerHeight; inset = g.maskInset;
      mask.width = Math.max(2, Math.round(W * M.res / (1 - 2 * inset)));
      mask.height = Math.max(2, Math.round(H * M.res / (1 - 2 * inset)));
    }
    window.addEventListener('resize', size);
    var mx = function (x) { return mask.width * inset + x * M.res; }, my = function (y) { return mask.height * inset + y * M.res; };
    function blob(x, y, r) {
      var R = r * M.res;
      if (R < 0.5) return;
      var gr = ctx.createRadialGradient(mx(x), my(y), R * (1 - M.soft) * 0.999, mx(x), my(y), R);
      gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(mx(x), my(y), R, 0, 7); ctx.fill();
    }
    // het creme blok onder (x, y): het bovenste element met een eigen achtergrond beslist (foto's, tekst en canvassen hebben er geen
    // en tellen dus niet); nav en cursor tellen niet mee; body/html niet (de creme pagina naast de kaarten)
    var CREME = 'rgb(244, 234, 225)';
    function hostAt(x, y) {
      var stack = document.elementsFromPoint(x, y);
      for (var i = 0; i < stack.length; i++) {
        var el = stack[i];
        if (el === document.body || el === document.documentElement) return null;
        if (el.closest('[data-bgf-nav], .bgf-cursor, .bgf-cursor-label')) continue;
        var bg = getComputedStyle(el).backgroundColor, a = bg.match(/rgba\(.*,\s*([\d.]+)\)$/);
        if (a && +a[1] < 0.5) continue;
        if (bg !== CREME) return null;
        var r = el.getBoundingClientRect();
        return r.width >= window.innerWidth * 0.5 && r.height >= 150 ? el : null;
      }
      return null;
    }
    var pts = [], tx, ty, px, py, lx, ly, ppx, ppy, spd = 0, head = 0, on = false, last = performance.now(), idle = 0, checked = 0, dirty = true;
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY;
      if (px === undefined) { px = lx = ppx = tx; py = ly = ppy = ty; }
    }, { passive: true });
    // zoals tests/odb-tens frame(): de kop volgt de muis met wat vertraging, punten erachter drijven nog wat door en krimpen
    function frame(now) {
      requestAnimationFrame(frame);
      if (px === undefined) return;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      var f = 1 - Math.pow(1 - M.follow, dt * 60);
      px += (tx - px) * f; py += (ty - py) * f;
      var vx = px - ppx, vy = py - ppy;
      ppx = px; ppy = py;
      spd += (Math.hypot(vx, vy) / Math.max(dt, 0.001) - spd) * (1 - Math.pow(0.0005, dt));
      if (now - checked > 66) { checked = now; var h = hostAt(px, py); on = !!h; if (h) moveTo(h); }   // ~15× per seconde is genoeg
      if (!g) return;
      var strength = on ? Math.min(1, Math.max(0, (spd - M.minSpeed) / M.speedFull)) : 0;
      var size1 = strength > 0.02 ? M.base + (1 - M.base) * strength : 0;   // al bij langzaam bewegen bijna vol (base), niet eerst een dun penseel
      head += (size1 - head) * (1 - Math.pow(0.001, dt));
      var dx = px - lx, dy = py - ly, dist = Math.hypot(dx, dy), step = Math.max(3, M.radius * 0.15);
      if (size1 && dist >= step) {
        var n = Math.min(16, Math.floor(dist / step));
        for (var i = 1; i <= n; i++) pts.push({ x: lx + dx * i / n, y: ly + dy * i / n, vx: vx / dt * M.carry, vy: vy / dt * M.carry, r0: M.radius * size1, t: now });
      }
      if (!size1 || dist >= step) { lx = px; ly = py; }
      var life = M.life * 1000, damp = Math.pow(0.02, dt);
      if (!on) pts.forEach(function (p) { p.t -= dt * 2000; });   // niet meer op creme: drie keer zo snel weg
      pts = pts.filter(function (p) { return now - p.t < life; }).slice(-160);
      var active = pts.length > 0 || head > 0.01;
      if (active || dirty) {
        // de canvas beslaat het scherm: tegen de verschuiving van de laag (het blok scrolt) in zetten
        var r = layer.getBoundingClientRect();
        cv.style.transform = 'translate(' + -r.left + 'px, ' + -r.top + 'px)';
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, mask.width, mask.height);
        ctx.globalCompositeOperation = 'lighter';
        pts.forEach(function (p) {
          p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= damp; p.vy *= damp;
          blob(p.x, p.y, p.r0 * Math.pow(Math.max(0, 1 - (now - p.t) / life), M.shrink));
        });
        if (head > 0.01) blob(px, py, M.radius * head);
        g.updateMask();
        dirty = active; idle = now;
        if (!g.playing) g.play();
      } else if (g.playing && now - idle > 600) g.pause();   // niets te zien: de GPU rust
    }
    requestAnimationFrame(frame);
    cv.bgfTrail = { M: M, E: E, state: function () { return { pts: pts.length, on: on, head: head, host: host && host.className, playing: g && g.playing }; } };
  }).catch(function (e) { console.error('site.js:', e); });

  /* TIJDELIJK, test (klant 2026-12-08, referentie extrema.be): ?wash = de creme secties worden een zachte, onscherpe kleurwas in de
     jubileumkleuren met korrel, zoals de lichte secties op extrema.be; ?wash=soft houdt de creme basis en legt de kleur er zachter over.
     Per sectie schuift de reeks een kleur op, zodat de pagina van boven naar onder door het verloop loopt. Alleen CSS (site.css .bgf-wash):
     grote zachte vlekken die langzaam drijven; reduced motion: stil. Pine blijft eruit (te donker achter zwarte tekst). */
  var washQ = new URLSearchParams(location.search);
  if (washQ.has('wash')) ready(function () {
    var soft = washQ.get('wash') === 'soft';
    var C = ['#FDAE04', '#F57513', '#FF2A00', '#EC7CEE', '#0580CD'];   // honey, sunset, cayenne, flamingo, lagoon
    var SPOTS = [[12, 18], [80, 30], [30, 78], [88, 88]];
    each('.gallery_section, .quote_section, .about_section, .faq_section, .faq-contact_section, .logo-wall_component', function (host, i) {
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      host.style.isolation = 'isolate';
      var layer = document.createElement('div');
      layer.className = 'bgf-wash'; layer.setAttribute('aria-hidden', 'true');
      if (soft) layer.setAttribute('data-bgf-wash-soft', '');
      else layer.style.backgroundColor = C[(i + 1) % C.length];
      SPOTS.forEach(function (p, k) {
        var b = document.createElement('span');
        b.className = 'bgf-wash-blob';
        b.style.cssText = 'left:' + p[0] + '%;top:' + p[1] + '%;--bgf-wash:' + C[(i + k) % C.length] + ';animation-delay:' + (-k * 9) + 's';
        layer.appendChild(b);
      });
      host.insertBefore(layer, host.firstChild);
    });
  });

  /* TIJDELIJK, test (BORING 2026-12-01): ?creme=flow|glass|warm|cool = een stevige creme basis met één geanimeerde zwiep van het
     jubileumverloop eroverheen, die van kleur wisselt terwijl hij beweegt (zoals het cursorspoor door de kleuren ging). De zwiep is
     een zachte baan langs een golvende lijn die langzaam zwaait en opzij schuift, dikker en dunner wordt, met een dunne rand in de
     tegenkleur en een lichte glans. Eén kleine WebGL-shader (op ~1/3 van de schermmaat, zacht opgeschaald) tekent hem; alleen de sticky creme
     secties (galerij, quote; zie CONF) krijgen een laag achter de inhoud (z-index -2) met een schermgrote 2D-canvas waar het beeld in
     gekopieerd wordt, per sectie meer of minder vast op het scherm; scrollen duwt de stroming een beetje mee. Reduced motion: één stilstaand beeld.
       flow: de hele jubileumreeks (honey, sunset, cayenne, flamingo, lagoon)
       glass: als flow, gezien door verticale glasstroken zoals het merk ("verloop door glas", de hero)
       warm: honey tot flamingo
       cool: flamingo en lagoon
     Afstellen: &cremeStrength=1 (dekking), &cremeSpeed=1, &cremeScale=1 (maat van de zwiep), &cremeRes=0.35, &cremeStrips=9 (glass). */
  var cremeMode = (location.search.match(/[?&]creme=(flow|glass|warm|cool)\b/) || [])[1];
  if (cremeMode) ready(function () {
    var q = new URLSearchParams(location.search);
    var opt = function (k, d) { var v = parseFloat(q.get(k)); return isNaN(v) ? d : v; };
    var STRENGTH = opt('cremeStrength', 1), SPEED = opt('cremeSpeed', 0.5), SCALE = opt('cremeScale', 1), RES = opt('cremeRes', 0.35);
    // stuk van de reeks honey (0) - sunset (.25) - cayenne (.5) - flamingo (.75) - lagoon (1) waar de zwiep doorheen wisselt
    var P = { flow: [0, 1], glass: [0, 1], warm: [0, 0.75], cool: [0.72, 1] }[cremeMode];
    var gl, prog, glCanvas = document.createElement('canvas');
    try { gl = glCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }); } catch (e) { gl = null; }
    if (!gl) return;
    var VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
    var FS = [
      'precision mediump float;',
      'uniform vec2 uRes; uniform float uT, uScale, uStr, uLo, uHi, uStrips, uLayout; uniform vec4 uBox;',
      'vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return -1.0 + 2.0 * fract(sin(p) * 43758.5453); }',
      'float n(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);',
      '  return mix(mix(dot(h2(i), f), dot(h2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),',
      '             mix(dot(h2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), dot(h2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x), u.y); }',
      // jubileumreeks: honey, sunset, cayenne, flamingo, lagoon
      'vec3 pal(float x){ vec3 c0 = vec3(0.992,0.682,0.016), c1 = vec3(0.961,0.459,0.075), c2 = vec3(1.0,0.165,0.0), c3 = vec3(0.925,0.486,0.933), c4 = vec3(0.02,0.502,0.804);',
      '  float s = clamp(x, 0.0, 1.0) * 4.0; return s < 1.0 ? mix(c0, c1, s) : s < 2.0 ? mix(c1, c2, s - 1.0) : s < 3.0 ? mix(c2, c3, s - 2.0) : mix(c3, c4, s - 3.0); }',
      'float tri(float x){ return abs(fract(x) * 2.0 - 1.0); }',   // heen en terug door de reeks, zonder sprong
      // één zwiep: d = afstand tot de middellijn, wd = halve dikte, along = plek langs de zwiep (kleur), off = kleurverschuiving
      'vec4 rib(float d, float wd, float along, float t, float off){',
      '  float a = exp(-pow(d / wd, 2.0)), l = exp(-pow((d - wd * 1.05) / (wd * 0.14), 2.0)), hl = exp(-pow((d + wd * 0.3) / (wd * 0.18), 2.0));',
      '  float ph = t * 0.07 + along * 0.15 + off;',   // kleur wisselt met de tijd en loopt een beetje mee langs de zwiep
      '  vec3 ca = pal(mix(uLo, uHi, tri(ph))), cl = pal(mix(uLo, uHi, tri(ph + 0.5)));',
      '  vec4 o; float k;',
      '  k = clamp(a * 0.95 * uStr, 0.0, 1.0); o = vec4(ca * k, k);',
      '  k = clamp(l * 0.5 * uStr, 0.0, 1.0); o = vec4(cl * k, k) + o * (1.0 - k);',
      '  k = clamp(hl * a * 0.25, 0.0, 1.0); o = vec4(vec3(1.0, 0.97, 0.92) * k, k) + o * (1.0 - k);',
      '  return o; }',
      // quote: middellijn als functie van de schermbreedte (y omhoog). Schuin oplopend (helling wisselt langzaam), golvend, en met een
      // zachte bodem (softplus): komt de lijn te laag, dan loopt hij er vloeiend langs in plaats van eronder te zakken, zodat de zwiep
      // nooit de onderrand van de sectie haalt (daar grenst creme aan creme)
      'float ycq(float x, float t){',
      '  float xs = x / uScale + t * 0.04;',
      '  float y = 0.55 + 0.12 * sin(t * 0.07) + x * (0.33 + 0.25 * sin(t * 0.05 + 0.6))',
      '    + (0.17 * sin(xs * 2.1 + t * 0.22) + 0.06 * sin(xs * 4.3 - t * 0.31) + 0.22 * n(vec2(xs * 0.7, t * 0.05))) * uScale;',
      '  return 0.27 + log(1.0 + exp((y - 0.27) * 18.0)) / 18.0; }',
      'void main(){',
      '  vec2 uv = (gl_FragCoord.xy - vec2(0.0, uRes.y * 0.25)) / (uRes.y * 0.5);',   // het beeld is twee schermen hoog: het scherm is de middelste helft (y 0..1)
      '  if (uStrips > 0.0){',   // glasstroken: elke strook kijkt een stukje verschoven naar de zwiep, zoals cilinderglas
      '    float k = gl_FragCoord.x / uRes.x * uStrips, c = fract(k) - 0.5, id = floor(k);',
      '    uv.x += c * 0.22 + sin(id * 12.9898) * 0.05; uv.y += c * c * 0.08;',
      '  }',
      '  float t = uT, asp = uRes.x / (uRes.y * 0.5); vec4 o;',
      '  if (uLayout < 0.5){',   // één zwiep over het scherm
      '    float x = uv.x - asp * 0.5, yc = ycq(x, t), sl = (ycq(x + 0.01, t) - ycq(x - 0.01, t)) / 0.02;',
      '    float xs = x / uScale + t * 0.04;',
      '    o = rib((uv.y - yc) / sqrt(1.0 + sl * sl), (0.085 + 0.035 * sin(xs * 1.6 - t * 0.18)) * uScale, xs, t, 0.0);',
      '  } else {',   // twee zwiepen in de hoeken (linksonder, rechtsboven) die om het tekstvlak uBox heen lopen (in schermhoogtes, y omhoog)
      '    vec2 q = vec2(1.0, 1.15), pa = uv, pb = vec2(asp, 1.0) - uv;',
      '    float ra = length(uBox.xy * q) - 0.14 - 0.09 * (0.5 + 0.5 * sin(t * 0.06)), rb = length((vec2(asp, 1.0) - uBox.zw) * q) - 0.14 - 0.09 * (0.5 + 0.5 * sin(t * 0.05 + 2.0));',   // zwellen in en uit, alleen van de titel af
      '    float aa = atan(pa.y, pa.x), ab = atan(pb.y, pb.x);',
      '    float da = length(pa * q) - ra + 0.04 * sin(aa * 4.0 + t * 0.2) + 0.045 * n(vec2(aa * 1.5, t * 0.05)) + 0.04;',
      '    float db = length(pb * q) - rb + 0.04 * sin(ab * 4.0 - t * 0.17) + 0.045 * n(vec2(ab * 1.5 + 7.0, t * 0.05)) + 0.04;',
      '    vec4 oa = rib(da, 0.05 + 0.015 * sin(aa * 2.0 + t * 0.1), aa * 1.2, t, 0.0), ob = rib(db, 0.05 + 0.015 * sin(ab * 2.0 - t * 0.1), ab * 1.2, t, 0.5);',
      '    o = ob + oa * (1.0 - ob.a);',
      '  }',
      '  float k;',
      '  if (uStrips > 0.0){ float e = abs(fract(gl_FragCoord.x / uRes.x * uStrips) - 0.5); k = smoothstep(0.42, 0.5, e) * 0.06 * o.a; o = vec4(vec3(1.0) * k, k) + o * (1.0 - k); }',   // zachte strookranden, alleen in de kleur
      '  gl_FragColor = o;',   // voorvermenigvuldigd op transparant: rond de zwiep blijft de eigen creme van het blok zichtbaar
      '}'
    ].join('\n');
    function sh(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    } catch (e) { console.error('site.js creme:', e); return; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = function (k) { return gl.getUniformLocation(prog, k); };
    gl.uniform1f(U('uLo'), P[0]); gl.uniform1f(U('uHi'), P[1]);
    gl.uniform1f(U('uScale'), SCALE); gl.uniform1f(U('uStr'), STRENGTH);
    gl.uniform1f(U('uStrips'), cremeMode === 'glass' ? opt('cremeStrips', 9) : 0);
    var uRes = U('uRes'), uT = U('uT'), uLayout = U('uLayout'), uBox = U('uBox');
    // alleen de sticky creme secties (BORING 2026-12-01). P: hoe vast de zwiep op het scherm staat (1 = vast). Galerij: vast zoals zijn
    // sticky titel, met twee zwiepen in de hoeken die om de titel heen lopen (die is zelf het verloop). Quote: vast tijdens binnenkomen
    // en pinnen, bij het wegscrollen 1.5× zo snel als de tekst omhoog, zodat hij weg is voor de volgende (creme) sectie
    var CONF = [{ sel: '.gallery_section', P: 1, around: '.gallery_title' }, { sel: '.quote_section', P: 1, leave: 1.5 }];
    var layers = [];
    CONF.forEach(function (c) {
      var host = document.querySelector(c.sel);
      if (!host) return;
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      host.style.isolation = 'isolate';
      var layer = document.createElement('div'), cv = document.createElement('canvas');
      layer.className = 'bgf-creme'; layer.setAttribute('aria-hidden', 'true');
      cv.className = 'bgf-creme-canvas';
      layer.appendChild(cv);
      host.insertBefore(layer, host.firstChild);
      layer.cv = cv; layer.ctx = cv.getContext('2d'); layer.P = c.P; layer.leave = c.leave; layer.around = c.around && host.querySelector(c.around);
      layers.push(layer);
    });
    // het vlak van de tekst zelf (niet de schermbrede regels): de tekstknopen in het element
    function inkRect(el) {
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange(), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, nd;
      while ((nd = w.nextNode())) {
        if (!nd.nodeValue.trim()) continue;
        range.selectNodeContents(nd);
        var b = range.getBoundingClientRect();
        if (!b.width) continue;
        x0 = Math.min(x0, b.left); y0 = Math.min(y0, b.top); x1 = Math.max(x1, b.right); y1 = Math.max(y1, b.bottom);
      }
      return x1 > x0 ? { left: x0, top: y0, width: x1 - x0, height: y1 - y0 } : null;
    }
    var W = 0, H = 0;
    function size() {
      W = Math.max(2, Math.round(window.innerWidth * RES)); H = Math.max(2, Math.round(window.innerHeight * RES));
      glCanvas.width = W; glCanvas.height = H * 2; gl.viewport(0, 0, W, H * 2); gl.uniform2f(uRes, W, H * 2);   // ruimte boven en onder de zwiep
      layers.forEach(function (l) { l.cv.width = W; l.cv.height = H * 2; });
      dirty = true;
    }
    var visible = new Set(), dirty = true, lastDraw = -1e9, t0 = performance.now();
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { visible.add(e.target); dirty = true; } else visible.delete(e.target); }); });
    layers.forEach(function (l) { io.observe(l); });
    size();
    window.addEventListener('resize', size);
    var still = reduce.matches;
    (function frame(now) {
      requestAnimationFrame(frame);
      if (!visible.size) return;
      // stromen: max ~30 beelden per seconde (de zwiep beweegt traag); scrollen duwt hem een beetje mee
      var fresh = false;
      if (dirty || (!still && now - lastDraw >= 33)) { lastDraw = now; dirty = false; fresh = true; }
      var T = still ? 12 : ((now - t0) / 1000 * SPEED + window.scrollY * 0.0003), vh = window.innerHeight;
      visible.forEach(function (l) {
        // de canvas is zo breed als de sectie en twee schermen hoog (leeg boven en onder de zwiep), dus alleen de sectie zelf knipt hem;
        // de kaart kan nog geschaald binnenkomen: de verschuiving in de eigen maat van de laag rekenen
        var r = l.getBoundingClientRect(), sc = r.width / (l.offsetWidth || r.width) || 1;
        // binnenkomen (BORING 2026-12-01): de zwiep scrolt mee met de sectie en staat pas stil als de sectie boven aankomt, zoals de
        // sticky titel; P: dan vast op het scherm; leave: bij het wegscrollen sneller dan de tekst omhoog (parallax, weg voor de volgende sectie)
        var dy = r.top > 0 ? 0 : l.leave ? -r.top * (1 - l.leave) : -r.top * l.P;
        l.cv.style.transform = 'translateY(' + Math.round(dy / sc) + 'px)';   // hele pixels
        if (!fresh) return;
        gl.uniform1f(uT, T);
        var b = l.around && inkRect(l.around);
        gl.uniform1f(uLayout, b ? 1 : 0);
        // titelvlak ten opzichte van het scherm-deel van de canvas (dat scrolt bij binnenkomen mee met de sectie); schermhoogtes, y omhoog
        var oy = r.top + dy * sc;
        if (b) gl.uniform4f(uBox, b.left / vh, (vh - (b.top - oy) - b.height) / vh, (b.left + b.width) / vh, (vh - (b.top - oy)) / vh);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        l.ctx.clearRect(0, 0, W, H * 2);
        l.ctx.drawImage(glCanvas, 0, 0);
      });
    })(t0);
  });

  /* data-bgf-hero (Section - Hero): [data-bgf-hero-item] komen om de beurt omhoog in beeld na de paginaovergang, [data-bgf-hero-fade]
     faden in. Vanaf 992px met muis blijft de hero daarna staan (pin) terwijl de volgende secties eroverheen schuiven, en gaat
     [data-bgf-hero-out] scrolt mee weg. Twee standen, vanzelf gekozen:
     - zonder line-up (geen [data-bgf-lineup] op de pagina): pin van één schermhoogte; de 10 lost op in het verloop (meer blur)
     - met line-up: pin tot het eind van de line-up; in het glas schuift de 10 weg en komt LINE-UP in beeld (de engine krijgt
       below: 'LINE-UP', zie data-bgf-gradient); geen blur
     De stroken blijven in beide standen staan. Reduced motion: niets. */
  var lineupSection = document.querySelector('[data-bgf-lineup]');
  if (document.querySelector('[data-bgf-hero]') && !reduce.matches) withGsap(function (gsap) {
    var lerp = function (a, b, t) { return a + (b - a) * t; };
    each('[data-bgf-hero]', function (hero) {
      var delay = document.querySelector('.transition') && !hasLoader ? 0.6 : 0.1;
      gsap.from(hero.querySelectorAll('[data-bgf-hero-item]'), { y: '2rem', opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08, delay: delay });
      // zijteksten alleen faden: ze staan met transform (translateY(-50%), rotate) in het midden
      gsap.from(hero.querySelectorAll('[data-bgf-hero-fade]'), { opacity: 0, duration: 1.2, ease: 'power1.out', delay: delay + 0.3 });
      if (!finePointer.matches) return;
      gsap.matchMedia().add('(min-width: 992px)', function () {
        var last = -1;
        // klant/BORING 2026-12-01: LINE-UP in het glas stond achter de kaarten; 60vh lucht boven de line-up (alleen in deze stand, waar het
        // woord in het glas staat), zodat het woord los in beeld staat voordat de kop en de kaarten eroverheen schuiven
        if (lineupSection) lineupSection.style.paddingTop = '60vh';
        // p = 0..1 over de eerste schermhoogte scrollen
        var update = function (p) {
          var g = hero.bgfGradient;
          p = Math.round(p * 100) / 100;
          if (!g || p === last) return;
          last = p;
          if (lineupSection) g.setScroll(p);
          else g.setState({ blurMin: lerp(0.006, 0.09, p), blurMax: lerp(0.075, 0.12, p) });
        };
        // eerst de tekst-trigger, dan de pin: een trigger op hetzelfde element ná een pin begint pas na die pin
        // de inhoud in het midden scrolt gewoon weg (1:1 met de pagina, geen fade), ook al staat de hero vast (BORING 2026-11-26)
        var outRange = function () { return { trigger: hero, start: 'top top', end: function () { return '+=' + hero.offsetHeight; }, scrub: true, invalidateOnRefresh: true }; };
        gsap.to(hero.querySelectorAll('[data-bgf-hero-out]'), { y: function () { return -hero.offsetHeight; }, ease: 'none', scrollTrigger: outRange() });
        // de zijteksten (locaties) scrollen mee weg (BORING 2026-11-26). Ze staan met transform (translateY(-50%), rotate) in het midden;
        // daarom schuift een eigen variabele de losse translate (site.css), zodat die transform blijft staan
        gsap.fromTo(hero, { '--bgf-hero-out': '0px' }, { '--bgf-hero-out': function () { return -hero.offsetHeight + 'px'; }, ease: 'none', scrollTrigger: outRange() });
        // tot de eerste kaart (galerij) de hero bedekt: hero + line-up + de ruimte boven de kaart (site.css, BORING 2026-11-26)
        var firstCard = document.querySelector('[data-bgf-card]');
        var pinLength = function () {
          var gap = firstCard ? parseFloat(getComputedStyle(firstCard).marginTop) || 0 : 0;
          var linePin = lineupSection && lineupSection.bgfPinLength ? lineupSection.bgfPinLength() : 0;   // ?lineupscroll
          return hero.offsetHeight + (lineupSection ? lineupSection.offsetHeight : 0) + linePin + Math.max(0, gap);
        };
        window.ScrollTrigger.create({ trigger: hero, start: 'top top', end: function () { return '+=' + pinLength(); },
          pin: true, pinSpacing: false, invalidateOnRefresh: true,
          onUpdate: function (self) { update(Math.min(1, self.progress * pinLength() / hero.offsetHeight)); } });
        return function () {
          update(0); hero.style.removeProperty('--bgf-hero-out');
          if (lineupSection) lineupSection.style.paddingTop = '';
        };
      });
    });
  }, ['ScrollTrigger']);

  /* data-bgf-card: harde sectie-overgang. De sectie komt als scheve, kleinere kaart omhoog en trekt recht naar volle breedte zodra
     haar bovenkant de bovenkant van het scherm bereikt. De kanteling wisselt per kaart links/rechts (designer 2026-11-26). Sinds BORING
     2026-11-26 alleen op galerij, video, quote (festival) en footer; naast de kaart zie je de creme pagina. Achter de eerste kaart staat de vastgepinde hero: die wordt donkerder met een zwarte
     laag (.bgf-dim; goedkoper dan filter: brightness) en tekent niet meer zodra de kaart hem helemaal bedekt.
     Vanaf 768px, zonder reduced motion. Bij het opnieuw meten (refreshInit) gaat de transform eraf, zodat alles goed meet. */
  if (document.querySelector('[data-bgf-card]') && !reduce.matches) withGsap(function (gsap) {
    gsap.matchMedia().add('(min-width: 768px)', function () {
      var hero = document.querySelector('[data-bgf-hero]');
      var panels = [].slice.call(document.querySelectorAll('[data-bgf-card]'));
      var clear = function () { gsap.set(panels, { clearProps: 'transform' }); };
      window.ScrollTrigger.addEventListener('refreshInit', clear);
      var dim = null;
      if (hero) { dim = document.createElement('div'); dim.className = 'bgf-dim'; dim.setAttribute('aria-hidden', 'true'); hero.appendChild(dim); }
      panels.forEach(function (panel, i) {
        // clamp: de laatste sectie (footer) haalt de bovenkant van het scherm niet; dan eindigt de overgang onderaan de pagina
        var range = { trigger: panel, start: function () { return docTop(panel) - window.innerHeight; },
          end: function () { return Math.min(docTop(panel), window.ScrollTrigger.maxScroll(window)); }, scrub: true };
        gsap.fromTo(panel, { scale: 0.8, rotate: i % 2 ? 4 : -4, transformOrigin: '50% 0%' },
          { scale: 1, rotate: 0, ease: 'none', scrollTrigger: range });
        if (i === 0 && dim) {
          gsap.fromTo(dim, { opacity: 0 }, { opacity: 0.45, ease: 'none', scrollTrigger: range });
          window.ScrollTrigger.create({ trigger: panel, start: function () { return docTop(panel); },
            onEnter: function () { if (hero.bgfGradient) hero.bgfGradient.pause(); },
            onLeaveBack: function () { if (hero.bgfGradient) hero.bgfGradient.play(); } });
        }
      });
      return function () { window.ScrollTrigger.removeEventListener('refreshInit', clear); if (dim) dim.remove(); };
    });
    // de pagina wordt later korter of langer (FAQ-tab met minder vragen, accordeon, afbeeldingen): dan alles opnieuw meten, anders
    // eindigt de footerkaart op de oude hoogte en staat hij onderaan nog scheef (BORING 2026-11-27)
    var height = 0, wait = 0;
    window.ScrollTrigger.addEventListener('refresh', function () { height = document.documentElement.scrollHeight; });
    new ResizeObserver(function () {
      clearTimeout(wait);
      wait = setTimeout(function () { if (Math.abs(document.documentElement.scrollHeight - height) > 1) window.ScrollTrigger.refresh(); }, 200);
    }).observe(document.body);
  }, ['ScrollTrigger']);

  /* data-bgf-lag="0.2" (Section Line-up): de sectie blijft iets achter (translateY omlaag) terwijl de volgende sectie (de galerijkaart)
     eroverheen omhoog komt, zodat die sneller lijkt binnen te komen (BORING 2026-11-27). Waarde = deel van de schermhoogte (standaard
     0.2), over dezelfde scroll als de kaart; sine.inOut zodat het zacht begint en eindigt. Vanaf 768px, zonder reduced motion. */
  if (document.querySelector('[data-bgf-lag]') && !reduce.matches) withGsap(function (gsap) {
    gsap.matchMedia().add('(min-width: 768px)', function () {
      each('[data-bgf-lag]', function (el) {
        var next = el.nextElementSibling, lag = num(el, 'data-bgf-lag', 0.2);
        if (!next) return;
        gsap.fromTo(el, { y: 0 }, { y: function () { return lag * window.innerHeight; }, ease: 'sine.inOut', immediateRender: false,
          scrollTrigger: { trigger: next, start: function () { return docTop(next) - window.innerHeight; }, end: function () { return docTop(next); },
            scrub: true, invalidateOnRefresh: true } });
      });
    });
  }, ['ScrollTrigger']);

  /* data-bgf-lock (Section - Video): de sectie klikt zacht vast bovenaan het scherm en blijft staan terwijl de volgende sectie
     eroverheen schuift (zoals de "smooth sticky" van extrema.be). Zacht: de curve van de sticky-skill (easePin) laat de sectie over 40%
     schermhoogte afremmen tot stilstand bovenaan (losse translate, de kaart-transform blijft van data-bgf-card); daarna een pin tot de
     bovenkant van de volgende sectie bovenaan is. Op alle breedtes (telefoons sinds BORING 2026-11-30: de geluidsknop onderaan blijft zo
     in beeld), zonder reduced motion; het afremmen alleen met muis, op touch een gewone pin.
     Waarde = hoe lang de sectie eerst alleen blijft staan voordat de volgende in beeld komt, in schermhoogtes (standaard 0.5,
     BORING 2026-11-27); de volgende sectie krijgt die ruimte als margin-top (onder de vastgezette sectie, dus onzichtbaar). */
  if (document.querySelector('[data-bgf-lock]') && !reduce.matches) withGsap(function (gsap) {
    gsap.matchMedia().add('all', function () {
      var locks = [].slice.call(document.querySelectorAll('[data-bgf-lock]')).filter(function (el) { return el.nextElementSibling; });
      var eased = [];
      locks.forEach(function (el) {
        var next = el.nextElementSibling;
        gsap.set(next, { marginTop: num(el, 'data-bgf-lock', 0.5) * 100 + 'vh' });
        // afremmen naar de bovenkant met de curve van de sticky-skill (landing over 40% schermhoogte, begint op scrollsnelheid)
        var e = easePin(el, function () { return docTop(el); }, function () { return docTop(next) - docTop(el); }, true);
        e.catch(function () {});   // touch: gewone pin
        eased.push(e);
        window.ScrollTrigger.create({ trigger: el, start: function () { return docTop(el); }, end: function () { return docTop(next); }, pin: true, pinSpacing: false,
          anticipatePin: finePointer.matches ? 0 : 1 });   // touch scrolt buiten JS om: de pin iets eerder zetten tegen een sprongetje
        scrollCorners(gsap, el);
      });
      return function () { eased.forEach(function (p) { p.then(function (st) { st.kill(); }, function () {}); }); };
    });
  }, ['ScrollTrigger']);

  /* data-bgf-scroll-text (Section - Quote): de tekst komt woord voor woord binnen terwijl je scrolt, met kleur zoals de Cultuur-sectie
     van Afix (data-a-fill), maar zonder gloed of blur (BORING 2026-11-26): de letters komen op in een jubileumkleur en worden
     dan de eigen kleur. De gloed loopt in de volgorde van het verloop door de tekst (honey, sunset, cayenne, pine, lagoon,
     flamingo), zodat het verloop over de quote schuift. Woorden die nog moeten komen staan op 15%. Vanaf 768px staat de sectie daarbij
     even vast (pin, één schermhoogte), daaronder loopt het mee met de sectie. Reduced motion: gewone tekst. */
  if (document.querySelector('[data-bgf-scroll-text]') && !reduce.matches) withGsap(function (gsap) {
    var BRAND = [[253, 174, 4], [245, 117, 19], [255, 42, 0], [3, 53, 9], [5, 128, 205], [236, 124, 238]];
    var clamp01 = function (v) { return Math.max(0, Math.min(1, v)); };
    var mix = function (a, b, t) { return a.map(function (v, k) { return Math.round(v + (b[k] - v) * t); }); };
    // kleur op plek u (0..1) van het verloop
    var brandAt = function (u) { var x = clamp01(u) * (BRAND.length - 1), i = Math.min(BRAND.length - 2, Math.floor(x)); return mix(BRAND[i], BRAND[i + 1], x - i); };
    document.fonts.ready.then(function () {
      each('[data-bgf-scroll-text]', function (el) {
        var section = el.closest('section') || el;
        var words = window.SplitText.create(el, { type: 'words', wordsClass: 'bgf-scroll-word' }).words;
        var ink = (getComputedStyle(el).color.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
        var glows = words.map(function (w, i) { return brandAt(words.length > 1 ? i / (words.length - 1) : 0); });
        var soft = 8, last = [];   // soft = over hoeveel woorden één woord binnenkomt
        // t = 0..1 per woord: eerst gloed (letters doorzichtig), dan scherp in de eigen kleur
        function draw(n) {
          words.forEach(function (w, i) {
            var t = Math.round((1 - Math.pow(1 - clamp01((n - i) / soft), 3)) * 40) / 40;
            if (last[i] === t) return;
            last[i] = t;
            if (t === 0) { w.style.opacity = 0.15; w.style.color = ''; return; }
            if (t === 1) { w.style.opacity = ''; w.style.color = ''; return; }
            // van het vage grijs meteen naar de jubileumkleur (dekking 15% → 100%), daarna naar de eigen kleur; nooit doorzichtiger dan 15% (BORING 2026-11-27)
            var a = clamp01(t / 0.35), c = clamp01((t - 0.5) / 0.5);
            w.style.opacity = (0.15 + 0.85 * a).toFixed(3);
            w.style.color = 'rgb(' + mix(mix(ink, glows[i], a), ink, c).join(', ') + ')';
          });
        }
        draw(0);
        gsap.matchMedia().add({ wide: '(min-width: 768px)', narrow: '(max-width: 767px)' }, function (ctx) {
          var st = ctx.conditions.wide
            ? { trigger: section, start: function () { return docTop(section); }, end: '+=100%', pin: true, pinSpacing: true }   // pinSpacing expliciet: .main-wrapper is flex (dan staat het standaard uit)
            : { trigger: el, start: 'top 80%', end: 'bottom 45%' };
          st.onUpdate = function (self) { draw(self.progress * (words.length + soft)); };
          st.onRefresh = st.onUpdate;
          window.ScrollTrigger.create(st);
          // de pin landt en vertrekt zacht (sticky-skill), alleen met muis
          if (ctx.conditions.wide) {
            scrollCorners(gsap, section);
            var eased = easePin(section, function () { return docTop(section); }, function () { return window.innerHeight; }, false);
            eased.catch(function () {});
            return function () { eased.then(function (t) { t.kill(); }, function () {}); };
          }
        });
        // de pin komt pas na het laden van de fonts: triggers verderop opnieuw meten
        window.ScrollTrigger.sort(); window.ScrollTrigger.refresh();
      });
    });
  }, ['ScrollTrigger', 'SplitText']);

  /* Bunny-videospeler (Section - Video), naar Osmo's "Custom Bunny HLS Player (Basic)" met dezelfde attributen, alleen het deel
     dat we gebruiken: [data-bunny-player-init] met data-player-src (HLS .m3u8 van Bunny Stream; data-player-src-portrait = 9:16 voor telefoons) en data-player-autoplay="true"
     speelt stil en in een lus zodra hij in beeld is en pauzeert erbuiten. De <video> maakt site.js (class video_media).
     [data-player-control="mute"] (een <button> over de hele video) zet het geluid aan en weer uit; site.js houdt aria-label,
     aria-pressed, data-bgf-cursor-label (de cursortekst) en [data-player-hint] (de tekst op touch) bij.
     Status voor de css: data-player-status idle/loading/playing/paused, data-player-activated, data-player-muted.
     Reduced motion: geen autoplay; de knop speelt de video met geluid af en pauzeert hem weer.
     HLS: Safari speelt .m3u8 zelf, andere browsers via hls.js (alleen geladen als het nodig is). */
  // klant 2026-12-09: data-player-src-portrait (prop "Video staand", 9:16) speelt op een staand scherm onder 992px
  // shortcut: gekozen bij het laden; wie het scherm daarna draait, houdt de eerste versie
  var portraitVideo = window.matchMedia('(max-width: 991px) and (orientation: portrait)').matches;
  each('[data-bunny-player-init]', function (player) {
    var src = (portraitVideo && player.getAttribute('data-player-src-portrait')) || player.getAttribute('data-player-src');
    if (!src) return;
    var video = player.querySelector('video');
    if (!video) {
      video = document.createElement('video');
      video.className = 'video_media';
      player.insertBefore(video, player.firstChild);
    }
    var toggle = player.querySelector('[data-player-control="mute"]');
    var hint = player.querySelector('[data-player-hint]');
    var autoplay = player.getAttribute('data-player-autoplay') === 'true' && !reduce.matches;
    video.muted = autoplay;
    video.loop = autoplay;
    video.playsInline = true;
    video.preload = 'none';
    video.disablePictureInPicture = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('aria-hidden', 'true');   // de knop erboven is het bedienbare element
    if (autoplay) video.setAttribute('muted', '');
    if ('disableRemotePlayback' in video) video.disableRemotePlayback = true;
    function set(name, value) { if (player.getAttribute(name) !== String(value)) player.setAttribute(name, String(value)); }

    // Osmo: native HLS waar de browser het goed kan (Safari met ManagedMediaSource), anders hls.js, anders toch native
    var nativeHls = !!video.canPlayType('application/vnd.apple.mpegurl') && 'ManagedMediaSource' in window;
    var attached = null;
    function attach() {
      if (!attached) attached = (nativeHls || !window.MediaSource ? Promise.resolve(false)
        : load('https://cdn.jsdelivr.net/npm/hls.js@1.6.11').then(function () { return window.Hls.isSupported(); }, function () { return false; })
      ).then(function (useHls) {
        if (!useHls) { video.src = src; return; }
        var hls = new window.Hls({ maxBufferLength: 10, capLevelToPlayerSize: true });
        hls.attachMedia(video);
        hls.on(window.Hls.Events.MEDIA_ATTACHED, function () { hls.loadSource(src); });
      });
      return attached;
    }
    var wantPlay = false;
    function play() {
      wantPlay = true;
      if (player.getAttribute('data-player-status') !== 'playing') set('data-player-status', 'loading');
      attach().then(function () {
        if (!wantPlay) return;
        var p = video.play();
        if (p && p.catch) p.catch(function () { set('data-player-status', 'paused'); });
      });
    }
    function pause() { wantPlay = false; video.pause(); }

    function sync() {
      var text = autoplay ? (video.muted ? 'Zet geluid aan' : 'Zet geluid uit') : (video.paused ? 'Afspelen' : 'Pauzeren');
      set('data-player-muted', video.muted);
      if (toggle) {
        toggle.setAttribute('aria-label', text);
        toggle.setAttribute('data-bgf-cursor-label', text);
        if (autoplay) toggle.setAttribute('aria-pressed', String(!video.muted));
        if (autoplay) toggle.setAttribute('data-bgf-cursor-icon', video.muted ? 'mute' : 'sound');   // teken = de stand nu (stil: kruis, geluid: equalizer), tekst = wat een klik doet (BORING 2026-11-30)
        else toggle.removeAttribute('aria-pressed');   // zonder autoplay is het een afspeelknop
      }
      if (hint) hint.textContent = text;
      document.dispatchEvent(new CustomEvent('bgf:cursor'));   // cursortekst en -teken direct mee, niet pas bij de volgende muisbeweging
    }
    video.addEventListener('playing', function () { set('data-player-activated', true); set('data-player-status', 'playing'); sync(); });
    video.addEventListener('pause', function () { set('data-player-status', 'paused'); sync(); });
    video.addEventListener('waiting', function () { set('data-player-status', 'loading'); });
    video.addEventListener('volumechange', sync);
    sync();

    if (toggle) toggle.addEventListener('click', function () {
      if (autoplay) { video.muted = !video.muted; if (video.paused) play(); }
      else if (video.paused) { video.muted = false; play(); }
      else pause();
      sync();   // knop, schermlezer en cursor meteen bij, niet pas na volumechange (BORING 2026-11-27: reageerde niet altijd op de eerste klik)
    });

    // in beeld: laden en (autoplay) spelen; uit beeld: pauzeren. Het geluid blijft zoals de bezoeker het zette.
    new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { if (autoplay) play(); else attach(); }
      else if (!video.paused || wantPlay) pause();
    }, { threshold: 0.1 }).observe(player);
  });

  /* data-bgf-lineup (Section Line-up): coverflow (BORING 2026-11-27, uit de varianten op staging; was optie 2 "cilinder", Figma 642:1806).
     De kaarten zijn de items van de Collection List (CMS Line-up): [data-bgf-lineup-item] = Dag, met daarin [data-bgf-lineup-name],
     [data-bgf-lineup-tag] (Toevoeging) en [data-bgf-lineup-genre]. Zonder site.js blijft het de gewone scrollrij uit Webflow.
     Met site.js: een vaste baan van 1440 x 680 die meeschaalt (--k), elke kaart op zijn plek in de coverflow (vloeiend tussen de
     plekken). Slepen (met inertie), pijltjes, toetsen en klikken op een zijkaart draaien de rij;
     hij loopt rond (korte lijsten worden herhaald tot er minstens 10 kaarten zijn). De naam van de artiest in het midden staat in
     [data-bgf-lineup-info] (creme blok met naam, toevoeging en genre). Dagknoppen [data-bgf-lineup-day] filteren.
     Reduced motion: geen inertie en geen animaties, wel alles bedienbaar. De maten staan in site.css ([data-bgf-lineup-ready]).
     TIJDELIJK, test (klant 2026-12-09): ?lineupscroll = de sectie blijft staan (pin) en scrollen draait de rij, 0.3 schermhoogte per
     artiest, van de eerste tot de laatste (geen lus); 25 kaarten (de voorbeeldartiesten herhaald, teller 01/25). Slepen staat dan uit,
     de pijltjes scrollen de pagina naar de vorige/volgende artiest. Ook op telefoons. Reduced motion: gewone slider. */
  var lineupScroll = /[?&]lineupscroll\b/.test(location.search) && !reduce.matches, SCROLL_N = 25, PER_CARD = 0.3;
  each('[data-bgf-lineup]', function (section) {
    var slider = section.querySelector('[data-bgf-lineup-slider]');
    var list = slider && slider.querySelector('.w-dyn-items');
    var sources = list ? [].slice.call(list.querySelectorAll('[data-bgf-lineup-item]')) : [];
    if (!sources.length) return;   // lege collectie: de lege staat van Webflow blijft
    withGsap(function (gsap) {
      var txt = function (el, sel) { var n = el.querySelector(sel); return n ? n.textContent.trim() : ''; };
      var artists = sources.map(function (item) {
        return { node: item, name: txt(item, '[data-bgf-lineup-name]'), tag: txt(item, '[data-bgf-lineup-tag]'),
          genre: txt(item, '[data-bgf-lineup-genre]'), day: (item.getAttribute('data-bgf-lineup-item') || '').toLowerCase() };
      });
      var info = section.querySelector('[data-bgf-lineup-info]');
      var infoBox = section.querySelector('[data-bgf-lineup-info-box]');
      var infoName = section.querySelector('[data-bgf-lineup-info-name]');
      var infoTag = section.querySelector('[data-bgf-lineup-info-tag]');
      var infoGenre = section.querySelector('[data-bgf-lineup-info-genre]');
      var counter = section.querySelector('[data-bgf-lineup-counter]');
      var days = [].slice.call(section.querySelectorAll('[data-bgf-lineup-day]'));
      var live = document.createElement('p');
      live.className = 'bgf-sr';
      live.setAttribute('aria-live', 'polite');
      slider.appendChild(live);
      if (counter) { counter.removeAttribute('aria-live'); counter.setAttribute('aria-hidden', 'true'); }
      if (infoGenre) infoGenre.setAttribute('aria-hidden', 'true');   // het genre staat sinds 2026-11-27 rechts in de navigatiebalk; de kaart noemt het al
      slider.setAttribute('role', 'region');
      slider.setAttribute('aria-roledescription', 'carrousel');
      slider.setAttribute('aria-label', 'Line-up');
      list.setAttribute('data-bgf-cursor-drag', '');
      // tekst naast de cursor, zoals bij de video (BORING 2026-11-27); in Webflow te overschrijven met data-bgf-cursor-label op de lijst
      if (!list.hasAttribute('data-bgf-cursor-label')) list.setAttribute('data-bgf-cursor-label', 'Drag');
      section.setAttribute('data-bgf-lineup-ready', '');

      // ---- coverflow (BORING koos hem 2026-11-27 uit de varianten): de middelste kaart recht, de buren gedraaid (62°) en naar achter,
      // verdere kaarten dicht ertegenaan geschoven (klant 2026-12-01: iets meer lucht, 430/150 -> 470/205, verder dezelfde vorm).
      // BORING 2026-12-01: de kaarten naast het midden kleiner (sc: 80% voor de buren, verder tot ~70%), zelfde plekken: meer lucht en
      // meer nadruk op de middelste. d = gebroken plek (0 = midden, -1 links, 1 rechts), in baan-px van 1440 x 680 ----
      // telefoons (BORING 2026-12-02): de buren dichterbij (gap), zodat ze aan beide kanten in beeld piepen en je ziet dat het een slider is
      var P = 2400;   // CSS-perspectief (ook in site.css)
      var gap = 470;
      var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
      function at(d) {
        var a = Math.abs(d), s = d < 0 ? -1 : 1, near = clamp(a, 0, 1), far = Math.max(0, a - 1);
        return { tx: s * (near * gap + far * 205), tz: -near * 260 - far * 40, ry: -s * near * 62, sc: 1 - near * 0.2 - Math.min(far, 2) * 0.05,
          opacity: clamp(4.3 - a, 0, 1), dim: clamp(near * 0.25 + far * 0.12, 0, 0.7) };
      }
      var stepTrack = 0;   // baan-px van het midden tot plek 1 (sleepafstand per kaart), in fit()

      // ---- ring: de kaarten van de gekozen dag, herhaald tot minstens 10 (kopieën zijn verborgen voor schermlezers) ----
      var ring = [], cards = [], pos = 0, lastPos = NaN, active = -1, tween = null, target = 0, settled = true, k = 1, scrollPin = null;
      var wrap = function (d, n) { return ((d % n) + n + n / 2) % n - n / 2; };
      var stepPx = function () { return stepTrack * k; };
      var proxy = document.createElement('div');
      var cur = function () { return -gsap.getProperty(proxy, 'x') / stepPx(); };
      function build(day) {
        // een lopende draai of worp stopt; elke kaart begint schoon (een uitgefade kaart van de vorige dag bleef anders
        // onzichtbaar, en kopieën namen die inline stijl over: gaten in de lus na filteren)
        if (tween) { tween.kill(); tween = null; }
        if (drag && drag.tween) drag.tween.kill();
        artists.forEach(function (a) {
          gsap.killTweensOf(a.node); gsap.set(a.node, { '--bgf-out-x': '0px' });
          a.node.removeAttribute('data-bgf-active');
          var f = a.node.querySelector('.lineup_card') || a.node;
          gsap.killTweensOf(f); gsap.set(f, { opacity: 1 });
        });
        cards.forEach(function (c) { if (c.hasAttribute('data-bgf-lineup-clone')) c.remove(); });
        var pick = artists.filter(function (a) { return day === 'all' || a.day === day; });
        artists.forEach(function (a) { a.node.hidden = pick.indexOf(a) < 0; if (a.node.hidden) a.node.removeAttribute('data-bgf-slot'); });
        ring = []; cards = [];
        var min = lineupScroll ? SCROLL_N : 10;
        while (ring.length < min) pick.forEach(function (a) { ring.push(a); });
        if (lineupScroll) ring = ring.slice(0, SCROLL_N);
        ring.forEach(function (a, slot) {
          var card = cards.indexOf(a.node) < 0 ? a.node : a.node.cloneNode(true);
          if (card !== a.node) { card.setAttribute('data-bgf-lineup-clone', ''); list.appendChild(card); }
          card.setAttribute('data-bgf-slot', slot);
          var face = card.querySelector('.lineup_card') || card;
          face.setAttribute('role', 'button');
          face.setAttribute('tabindex', '-1');
          face.setAttribute('aria-label', a.name + (a.tag ? ' (' + a.tag + ')' : '') + (a.genre ? ', ' + a.genre : ''));
          var img = card.querySelector('img');
          if (img) { img.setAttribute('draggable', 'false'); img.loading = 'eager'; if (img.decode) img.decode().catch(function () {}); }
          cards.push(card);
        });
        setPos(scrollPin ? scrollPin.progress * (cards.length - 1) : 0); target = Math.round(pos); active = -1; lastPos = NaN; settle();
      }
      function setPos(p) { pos = p; gsap.set(proxy, { x: -p * stepPx() }); if (drag) drag.update(); }
      function render(force) {
        if (!force && Math.abs(pos - lastPos) < 1e-4) return;
        lastPos = pos;
        var n = cards.length;
        cards.forEach(function (c, i) {
          var d = lineupScroll ? i - pos : wrap(i - pos, n), a = Math.abs(d), S = at(d), op = S.opacity, st = c.style;
          st.visibility = op <= 0 ? 'hidden' : '';
          if (op <= 0) return;
          st.transform = 'translate3d(' + S.tx + 'px, 0, ' + S.tz + 'px) rotateY(' + S.ry + 'deg) scale(' + S.sc + ')';
          st.opacity = op;
          st.zIndex = 100 - Math.round(a * 10);
          st.setProperty('--bgf-dim', S.dim.toFixed(3));
          // de foto schuift binnen de kaart iets tegen de draairichting in (individuele translate: de hover-schaal blijft transform)
          if (!reduce.matches) st.setProperty('--bgf-shift', (Math.max(-3, Math.min(3, d)) * -2).toFixed(2) + '%');
        });
        var slot = ((Math.round(pos) % n) + n) % n, now = ring[slot];
        if (now !== active && counter) {
          active = now;
          var uniq = ring.filter(function (x, i) { return ring.indexOf(x) === i; });
          var pad = function (v) { return (v < 10 ? '0' : '') + v; };
          // teller links en genre rechts wisselen zoals de link-hover, in de richting van het schuiven (BORING 2026-11-27)
          var slotPos = Math.round(pos), dir = lastSlotPos === null || slotPos >= lastSlotPos ? 1 : -1;
          lastSlotPos = slotPos;
          // alleen het nummer wisselt; "/ 08" staat stil (BORING 2026-11-27)
          var num = counter.querySelector('b'), total = counter.querySelector('span');
          var nr = lineupScroll ? slot + 1 : uniq.indexOf(now) + 1, of = lineupScroll ? n : uniq.length;
          if (num && total) { swapText(num, pad(nr), dir); total.textContent = '/ ' + pad(of); }
          else counter.innerHTML = '<b>' + pad(nr) + '</b> <span>/ ' + pad(of) + '</span>';
          swapText(infoGenre, (now && now.genre) || '', dir);
        }
      }
      // de getekende stand loopt zacht achter de echte aan (gedempt, zoals smooothy); de naam komt zodra de doelkaart bijna in het midden staat
      var pressed = false, lastSlotPos = null, dragFrom = null;
      gsap.ticker.add(function (time, deltaMs) {
        var c = cur(), dt = Math.min(deltaMs, 50) / 1000;
        pos = reduce.matches ? c : pos + (c - pos) * (1 - Math.exp(-dt * 14));
        if (Math.abs(c - pos) < 1e-4) pos = c;
        render();
        if (!settled && dragFrom !== null && Math.abs(c - dragFrom) > 0.25) { dragFrom = null; nameOut(); }
        if (!settled && !pressed && Math.abs(pos - target) < 0.35) nameIn(target);
      });

      // ---- naam in het creme blok: tekens komen omhoog (SplitText), blok schuift open ----
      var split = null, nameTl = null, shown = null;
      function nameOut() {
        if (!shown) return; shown = null;
        if (nameTl) nameTl.kill();
        nameTl = gsap.to(info, { opacity: 0, y: reduce.matches ? 0 : 8, duration: 0.2, ease: 'power2.in' });
      }
      // een woord dat niet in het blok past (Broederliefde op een telefoon) maakt de naam kleiner; anders brak hij midden in het woord (BORING 2026-12-02)
      function fitName(name) {
        infoName.style.fontSize = '';
        var cs = getComputedStyle(infoBox), room = parseFloat(info.style.maxWidth) - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2;
        var probe = document.createElement('span');
        probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
        infoName.appendChild(probe);
        var widest = Math.max.apply(null, name.split(/\s+/).map(function (w) { probe.textContent = w; return probe.offsetWidth; }));
        probe.remove();
        if (room > 0 && widest > room) infoName.style.fontSize = (parseFloat(getComputedStyle(infoName).fontSize) * room / widest) + 'px';
      }
      function nameIn(at) {
        var n = cards.length, p = at === undefined ? Math.round(pos) : at, a = ring[((p % n) + n) % n];
        if (shown === a && gsap.getProperty(info, 'opacity') === 1) return;
        shown = a;
        if (split) { split.revert(); split = null; }
        infoName.textContent = a.name; infoTag.textContent = a.tag ? '(' + a.tag + ')' : '';
        fitName(a.name);
        if (nameTl) nameTl.kill();
        if (reduce.matches) { nameTl = gsap.fromTo(info, { opacity: 0 }, { opacity: 1, y: 0, duration: 0.3 }); return; }
        split = window.SplitText.create(infoName, { type: 'words,chars', mask: 'chars' });   // words: een lange naam breekt tussen woorden, niet midden in een woord
        nameTl = gsap.timeline({ defaults: { ease: 'power3.out' } })
          .set(info, { opacity: 1, y: 0 })
          .fromTo(infoBox, { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: 'expo.out' })
          .fromTo(split.chars, { yPercent: 105 }, { yPercent: 0, duration: 0.5, stagger: 0.012 }, 0.05)
          .fromTo(infoTag, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.05 }, 0.15);
      }
      function settle() {
        settled = true; tween = null; dragFrom = null; target = Math.round(cur());
        var n = cards.length, slot = ((target % n) + n) % n, hadFocus = false;
        cards.forEach(function (c, i) {
          var face = c.querySelector('.lineup_card') || c;
          if (face === document.activeElement) hadFocus = true;
          face.setAttribute('tabindex', i === slot ? '0' : '-1');
          c.toggleAttribute('data-bgf-active', i === slot);
          // kopieën zijn onzichtbaar voor schermlezers, behalve als ze in het midden staan
          if (c.hasAttribute('data-bgf-lineup-clone')) c.setAttribute('aria-hidden', String(i !== slot));
        });
        var face = cards[slot].querySelector('.lineup_card') || cards[slot];
        if (hadFocus) face.focus({ preventScroll: true });   // toetsenbord blijft op de kaart in het midden
        var a = ring[slot], uniq = ring.filter(function (x, i) { return ring.indexOf(x) === i; });
        live.textContent = a.name + ', ' + (uniq.indexOf(a) + 1) + ' van ' + uniq.length;
        render(true); nameIn(target);
      }
      function goTo(t) {
        target = t; settled = false; nameOut();
        if (tween) tween.kill();
        if (reduce.matches) { setPos(t); settle(); return; }
        tween = gsap.to(proxy, { x: -t * stepPx(), duration: 0.8, ease: 'expo.out', onComplete: function () { drag.update(); settle(); } });
      }
      function step(dir) {
        var t = (settled ? Math.round(cur()) : target) + dir;
        if (!scrollPin) { goTo(t); return; }
        t = clamp(t, 0, cards.length - 1);
        var y = scrollPin.start + t / (cards.length - 1) * (scrollPin.end - scrollPin.start);
        if (window.bgfLenis) window.bgfLenis.scrollTo(y, { duration: 0.8 }); else window.scrollTo({ top: y, behavior: 'smooth' });
      }
      function goToSlot(slot) { var p = Math.round(cur()); goTo(p + wrap(slot - p, cards.length)); }

      var drag = window.Draggable.create(proxy, {
        trigger: list, type: 'x', inertia: !reduce.matches, dragClickables: true, minimumMovement: 6, allowContextMenu: true,
        snap: { x: function (v) { return Math.round(v / stepPx()) * stepPx(); } },
        onPress: function () { pressed = true; if (tween) tween.kill(); tween = null; },
        onRelease: function () { pressed = false; },
        // de naam gaat pas weg als de rij een kwart kaart verschoven is (ticker): op touch begon een verticale scroll met een
        // klein zijwaarts stukje een sleep, dan kwam dezelfde naam opnieuw binnen (BORING 2026-11-30)
        onDragStart: function () { settled = false; dragFrom = cur(); },
        onThrowUpdate: function () { if (this.tween) target = Math.round(-this.endX / stepPx()); },
        onDragEnd: function () { if (reduce.matches) { setPos(Math.round(cur())); settle(); } },
        onThrowComplete: settle,
        onClick: function (e) {
          var c = e.target.closest && e.target.closest('[data-bgf-slot]');
          if (c && !c.hasAttribute('data-bgf-active')) goToSlot(+c.getAttribute('data-bgf-slot'));
        }
      })[0];

      var prev = section.querySelector('[data-bgf-lineup-prev]'), next = section.querySelector('[data-bgf-lineup-next]');
      if (prev) prev.addEventListener('click', function () { step(-1); });
      if (next) next.addEventListener('click', function () { step(1); });
      slider.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
        else if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-bgf-slot]') && !e.target.closest('[data-bgf-active]')) {
          e.preventDefault(); goToSlot(+e.target.closest('[data-bgf-slot]').getAttribute('data-bgf-slot'));
        }
      });

      /* dagknoppen, zoals de Kennis-tabs van Afix (data-a-tabs): een creme pil (.bgf-day-pill, site.js maakt hem) schuift naar de
         gekozen dag; de kaarten gaan na elkaar weg naar de kant tegengesteld aan de pil (pil naar rechts = kaarten naar links) en de
         nieuwe komen na elkaar binnen van de kant waar de pil heen gaat. De kaart beweegt met --bgf-out-x (losse translate in site.css,
         want render() zet de transform van elk item) en .lineup_card krijgt de opacity (die van het item zet render() ook). */
      var dayBar = days.length ? pillBar(gsap, days, function (b) { return b.getAttribute('aria-pressed') === 'true'; }) : null;
      function movePill(animate) { if (dayBar) dayBar.move(animate); }
      // zichtbare kaarten van links naar rechts op het scherm
      function visibleCards() {
        return cards.filter(function (c) { return c.style.visibility !== 'hidden'; }).map(function (c) {
          return { item: c, face: c.querySelector('.lineup_card') || c, x: c.getBoundingClientRect().left };
        }).sort(function (a, b) { return a.x - b.x; });
      }
      var swap = null;
      function swapTo(day, dir) {
        if (swap) swap.kill();
        gsap.set(cards, { '--bgf-out-x': '0px' });
        gsap.set(cards.map(function (c) { return c.querySelector('.lineup_card') || c; }), { opacity: 1 });
        nameOut();
        var r = parseFloat(getComputedStyle(document.documentElement).fontSize) / k;   // rem in baan-px (de baan schaalt met --k)
        var lead = function (set) { return dir > 0 ? set : set.slice().reverse(); };   // de kaarten aan de kant waar het heen gaat eerst
        var out = lead(visibleCards()), slow = reduce.matches;
        swap = gsap.timeline({ onComplete: function () { swap = null; } })
          .to(out.map(function (o) { return o.face; }), { opacity: 0, duration: slow ? 0.15 : 0.2, stagger: slow ? 0 : 0.03, ease: 'power2.in' }, 0)
          .to(out.map(function (o) { return o.item; }), { '--bgf-out-x': (slow ? 0 : -dir * 6 * r) + 'px', duration: 0.2, stagger: slow ? 0 : 0.03, ease: 'power2.in' }, 0)
          .add(function () {
            gsap.set(cards, { '--bgf-out-x': '0px' });
            build(day);
            var inn = lead(visibleCards());
            gsap.set(inn.map(function (o) { return o.face; }), { opacity: 0 });
            swap.fromTo(inn.map(function (o) { return o.item; }), { '--bgf-out-x': (slow ? 0 : dir * 8 * r) + 'px' }, { '--bgf-out-x': '0px', duration: 0.5, stagger: slow ? 0 : 0.08, ease: 'power3.out' }, '>')
              .to(inn.map(function (o) { return o.face; }), { opacity: 1, duration: slow ? 0.15 : 0.5, stagger: slow ? 0 : 0.08, ease: 'power3.out' }, '<');
          });
      }
      days.forEach(function (button) {
        button.setAttribute('aria-pressed', String(button === days[0]));
        button.addEventListener('click', function () {
          var was = days.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; })[0];
          if (button === was) return;
          var dir = dayBar.change(was, button, function () { days.forEach(function (b) { b.setAttribute('aria-pressed', String(b === button)); }); });
          swapTo(button.getAttribute('data-bgf-lineup-day'), dir);
        });
      });
      movePill(false);

      // schaal: 1:1 op 1440, breder = de Figma-baan over de hele breedte; telefoons houden de middelste kaart op schermbreedte - 90
      function fit() {
        var vw = document.documentElement.clientWidth, p = stepTrack ? cur() : 0;
        var phone = vw < 768;
        k = vw > 1440 ? vw / 1440 : Math.max(vw / 1440, Math.min(1, (vw - (phone ? 120 : 90)) / 480));
        if (!(k > 0)) k = 1;   // verborgen frame zonder breedte: geen deling door 0
        gap = phone ? 400 : 470;
        var s1 = at(1); stepTrack = s1.tx * P / (P - s1.tz);
        section.style.setProperty('--k', k);
        if (info) info.style.maxWidth = (vw / 2 + 216 * k - 16) + 'px';   // het blok begint 216 baan-px links van het midden
        setPos(p); render(true); movePill(false);
      }
      window.addEventListener('resize', fit);
      fit();
      document.fonts.ready.then(function () {   // SplitText meet met het echte lettertype
        build('all'); movePill(false);
        if (lineupScroll) scrollMode();
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();   // de sectie is nu anders hoog (pin van de hero)
      });
      // ?lineupscroll: pin zo lang als de rij (de hero-pin op desktop rekent section.bgfPinLength mee, zodat het verloop erachter blijft)
      function scrollMode() {
        drag.disable();
        list.removeAttribute('data-bgf-cursor-drag'); list.removeAttribute('data-bgf-cursor-label');
        var idle = 0;
        section.bgfPinLength = function () { return (cards.length - 1) * PER_CARD * window.innerHeight; };
        // pinSpacing expliciet: main-wrapper is flex, en dan zet ScrollTrigger hem standaard uit (de volgende secties schoven er dan overheen)
        scrollPin = window.ScrollTrigger.create({ trigger: section, pin: true, pinSpacing: true, refreshPriority: 1, invalidateOnRefresh: true,
          // past de inhoud (kop, dagen, slider) onder de nav, dan staat die midden in de ruimte onder de nav (telefoons); anders de slider
          // (kaarten + balk) midden in beeld (desktop: de inhoud is hoger dan het scherm, plus 60vh lucht voor het LINE-UP-woord)
          start: function () {
            var cs = getComputedStyle(section), padT = parseFloat(cs.paddingTop), h = section.offsetHeight - padT - parseFloat(cs.paddingBottom);
            var navH = 80, room = window.innerHeight - navH;
            if (h <= room) return docTop(section) + padT - navH - (room - h) / 2;
            return docTop(slider) + slider.offsetHeight / 2 - window.innerHeight / 2;
          },
          end: function () { return '+=' + section.bgfPinLength(); },
          onUpdate: function (self) {
            var p = self.progress * (cards.length - 1);
            if (tween) { tween.kill(); tween = null; }
            settled = false; target = Math.round(p);
            gsap.set(proxy, { x: -p * stepPx() });
            // stilgestaan: de kaarten klikken op de dichtstbijzijnde artiest (de scrollstand blijft waar hij is)
            clearTimeout(idle);
            idle = setTimeout(function () { goTo(Math.round(cur())); }, 180);
          } });
      }
    }, ['Draggable', 'InertiaPlugin', 'SplitText', 'ScrollTrigger']);
  });

  /* Footer-CTA (.cta_wrapper): [cta-top|right|bottom|left] schuiven naar binnen. Beginstand staat in de head van de pagina. */
  var ctaParts = '[cta-top], [cta-right], [cta-bottom], [cta-left]';
  if (document.querySelector('.cta_wrapper')) withGsap(function (gsap) {
    if (reduce.matches) { if (document.querySelector(ctaParts)) gsap.set(ctaParts, { x: 0, y: 0 }); return; }
    var ease = { duration: 1, ease: 'expo.out' };
    var tl = gsap.timeline({ paused: true, delay: 1 });
    [['[cta-top]', 'y'], ['[cta-right]', 'x'], ['[cta-bottom]', 'y'], ['[cta-left]', 'x']].forEach(function (p) {
      if (!document.querySelector(p[0])) return;
      var vars = Object.assign({}, ease);
      vars[p[1]] = '0%';
      tl.to(p[0], vars, 0);
    });
    window.ScrollTrigger.create({ trigger: '.cta_wrapper', start: 'top 80%', once: true, onEnter: function () { tl.play(); } });
  }, ['ScrollTrigger']);

  /* Hero: [hero-1] t/m [hero-3] schuiven omhoog, [hero-4] van links. Beginstand staat in de head van de pagina.
     Pagina met zichtbare loader: eerst de loader (.loader, teller .loader_number, logo .loader_logo-icon); aan het eind klikt het script op
     .loader_trigger (de interactie die de loader weghaalt) en start de hero 1,2 s later. Andere pagina's: 0,6 s na laden. */
  var heroParts = '[hero-1], [hero-2], [hero-3], [hero-4]';
  var homeLoader = hasLoader;
  if (document.querySelector(heroParts) || homeLoader) withGsap(function (gsap) {
    function playHero() {
      if (!document.querySelector(heroParts)) return;
      if (reduce.matches) { gsap.set(heroParts, { x: 0, y: 0 }); return; }
      var tl = gsap.timeline();
      [['[hero-1]', 'y', 0], ['[hero-2]', 'y', 0.15], ['[hero-3]', 'y', 0.3], ['[hero-4]', 'x', 0.3]].forEach(function (p) {
        if (!document.querySelector(p[0])) return;
        var vars = { duration: 1, ease: 'expo.out' };
        vars[p[1]] = '0%';
        tl.to(p[0], vars, p[2]);
      });
    }
    if (!homeLoader) { ready(function () { setTimeout(playHero, 600); }); return; }
    var counter = { value: 0 };
    var duration = 1.5;
    try {
      // Tweede bezoek in dit tabblad: kortere loader
      if (sessionStorage.getItem('visited') !== null) { duration = 1; counter.value = 75; }
      sessionStorage.setItem('visited', 'true');
    } catch (e) { /* geen sessionStorage: gewone duur */ }
    var number = document.querySelector('.loader_number');
    gsap.timeline({ onComplete: function () {
      // Via jQuery, zoals de interactie op .loader_trigger altijd werd gestart
      if (window.jQuery) window.jQuery('.loader_trigger').click();
      else each('.loader_trigger', function (t) { t.click(); });
      setTimeout(playHero, 1200);
    } })
      .to(counter, { value: 100, duration: duration,
        ease: window.CustomEase.create('loader', 'M0,0,C0,0,0.13,0.34,0.238,0.442,0.305,0.506,0.322,0.514,0.396,0.54,0.478,0.568,0.468,0.56,0.522,0.584,0.572,0.606,0.61,0.719,0.714,0.826,0.798,0.912,1,1,1,1'),
        onUpdate: function () { if (number) number.textContent = Math.round(counter.value); } })
      .to('.loader_logo-icon', { yPercent: -110, ease: 'expo.out', duration: 0.6 }, 0.2);
  }, homeLoader ? ['CustomEase'] : []);

  /* data-bgf-curve (Section - Marquee): de band loopt als S-bocht (BORING 2026-11-27; eerst een slinger naar de marquee onder de hero
     van two26.studio). De sectie wordt geknipt tot een dikke gebogen band (clip-path: path(), opnieuw bij resize), de tekst loopt over
     dezelfde lijn in een SVG-textPath. De gewone rij (data-bgf-marquee) blijft voor schermlezers (.bgf-sr) en levert tekst, lettertype
     en tussenruimte. data-bgf-marquee laat de tekst lopen met section.bgfCurve.offset(pos); bij reduced motion staat hij stil. */
  /* Vorm: S-bocht (BORING koos hem 2026-11-27 uit zes vormen op staging). y(u) over de breedte (u 0..1, de lijn loopt 6% buiten beeld
     door), geschaald met A; de band volgt de lijn. */
  function curveShape(W, T) {
    var A = Math.max(T * 0.7, W * 0.08), pts = [], min = Infinity, max = -Infinity;
    for (var i = 0; i <= 96; i++) { var u = i / 96, y = A * Math.sin(2 * Math.PI * u) / 2; pts.push([-0.06 * W + 1.12 * W * u, y]); min = Math.min(min, y); max = Math.max(max, y); }
    var top = T * 0.62 - min;
    return { H: max - min + T * 1.24, d: 'M' + pts.map(function (p) { return p[0].toFixed(1) + ',' + (p[1] + top).toFixed(1); }).join(' L') };
  }
  each('[data-bgf-curve]', function (section) {
    var track = section.querySelector('[data-bgf-marquee]');
    var group = track && track.querySelector('[data-bgf-marquee-item]');
    if (!group) return;
    var NS = 'http://www.w3.org/2000/svg', id = 'bgf-curve-path-' + (document.querySelectorAll('.bgf-curve').length + 1);
    var parts = [].map.call(group.children, function (c) { return c.textContent.trim(); }).filter(Boolean);
    var svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    var text = document.createElementNS(NS, 'text'), tp = document.createElementNS(NS, 'textPath');
    svg.setAttribute('class', 'bgf-curve');
    svg.setAttribute('aria-hidden', 'true');
    path.id = id;
    path.setAttribute('fill', 'none');
    tp.setAttribute('href', '#' + id);
    text.setAttribute('dominant-baseline', 'central');
    text.appendChild(tp); svg.appendChild(path); svg.appendChild(text);
    section.appendChild(svg);
    var cs = getComputedStyle(group), groupLen = 0, pos = 0;
    track.classList.add('bgf-sr');
    function fill(reps) {
      tp.textContent = '';
      var gap = parseFloat(cs.columnGap) || 0;
      for (var r = 0; r < reps; r++) parts.forEach(function (t) {
        var span = document.createElementNS(NS, 'tspan');
        span.setAttribute('dx', gap);
        span.textContent = t;
        tp.appendChild(span);
      });
    }
    function build() {
      ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'textTransform'].forEach(function (k) { text.style[k] = cs[k]; });
      text.setAttribute('fill', cs.color);
      var fs = parseFloat(cs.fontSize), W = section.clientWidth;
      var T = fs * 2.9;                         // dikte van de band (zoals de rechte band: 120px bij 41px tekst)
      var shape = curveShape(W, T);
      section.style.height = shape.H + 'px';
      path.setAttribute('d', shape.d);
      // band = de lijn met dikte T: punten links en rechts van de lijn (loodrecht), heen langs de bovenrand en terug langs de onderrand
      var len = path.getTotalLength(), n = 64, top = [], bottom = [];
      for (var i = 0; i <= n; i++) {
        var l = len * i / n, p = path.getPointAtLength(l), q = path.getPointAtLength(Math.min(len, l + 1)), o = path.getPointAtLength(Math.max(0, l - 1));
        var dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d * T / 2, ny = dx / d * T / 2;
        top.push((p.x + nx).toFixed(1) + ',' + (p.y + ny).toFixed(1));
        bottom.unshift((p.x - nx).toFixed(1) + ',' + (p.y - ny).toFixed(1));
      }
      section.style.clipPath = "path('M" + top.concat(bottom).join(' L') + " Z')";
      // lengte van één groep = waar de tweede groep begint, gemeten op een rechte regel: getComputedTextLength telt de dx-tussenruimtes
      // niet (altijd) mee, dan sprong de tekst bij het rondgaan (BORING 2026-11-27)
      fill(2);
      var probe = text.cloneNode(true), n1 = parts.join('').length;
      probe.textContent = '';
      [].forEach.call(tp.childNodes, function (s) { probe.appendChild(s.cloneNode(true)); });
      svg.appendChild(probe);
      groupLen = (probe.getStartPositionOfChar(n1).x - probe.getStartPositionOfChar(0).x) || 1;
      svg.removeChild(probe);
      fill(Math.ceil(len / groupLen) + 2);
      section.bgfCurve.offset(pos);
    }
    section.bgfCurve = {
      offset: function (p) { pos = p; tp.setAttribute('startOffset', (-(p + 1) * groupLen).toFixed(2)); },
      get groupLen() { return groupLen; }
    };
    build();
    document.fonts.ready.then(build);
    var raf = 0;
    window.addEventListener('resize', function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(build); });
  });

  /* data-bgf-marquee (Section - Marquee, 2027): eindeloze rij die per frame soepel bijgestuurd wordt: snel scrollen geeft vaart,
     omhoog scrollen draait de richting om, daarna zakt hij rustig terug naar zijn tempo. De glasstroken van het verloop eronder
     (data-bgf-gradient op de sectie) schuiven dezelfde kant op maar trager (35%): parallax. Reduced motion: stil. */
  if (document.querySelector('[data-bgf-marquee]') && !reduce.matches) withGsap(function (gsap) {
    each('[data-bgf-marquee]', function (track) {
      var items = track.querySelectorAll('[data-bgf-marquee-item]');
      if (!items.length) return;
      var band = track.closest('[data-bgf-gradient]') || track;
      var period = 40; // seconden per groep bij rust
      var pos = 0, speed = 1, dir = 1, boost = 0, shift = 0, lastY = window.scrollY, visible = true, itemW = 0, canvasW = 0;
      var curve = band.bgfCurve || null;   // gebogen band (data-bgf-curve): de tekst loopt over de lijn in plaats van de rij te schuiven
      var measure = function () { var c = band.querySelector('canvas.bgf-gradient'); itemW = curve ? curve.groupLen : items[0].offsetWidth; canvasW = c ? c.clientWidth : 0; };
      measure(); window.addEventListener('resize', measure);
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; }).observe(band);   // de band zelf: bij de gebogen band is de rij een verborgen 1px-element (.bgf-sr)
      gsap.ticker.add(function (time, deltaMs) {
        var dt = Math.min(deltaMs, 100) / 1000;
        var y = window.scrollY, dy = y - lastY;
        lastY = y;
        if (dy) dir = dy > 0 ? 1 : -1;
        boost += (Math.min(Math.abs(dy) / Math.max(dt, 0.004) / 400, 4) - boost) * (1 - Math.exp(-dt * 3));
        speed += (dir * (1 + boost) - speed) * (1 - Math.exp(-dt * 4));
        if (!visible) return;
        var step = speed * dt / period;
        pos = ((pos + step) % 1 + 1) % 1;
        if (curve) curve.offset(pos); else gsap.set(items, { xPercent: -pos * 100, force3D: true });
        if (band.bgfMask) band.bgfMask(pos);   // tekst in het glas (bandText)
        var g = band.bgfGradient;
        if (g && !canvasW) measure();   // de canvas komt pas na het laden van gradient.js
        if (g && canvasW) {
          var strips = (g.state.stripsMin + g.state.stripsMax) / 2;
          shift += step * (curve ? curve.groupLen : itemW) * 0.35 / (canvasW / strips);
          g.setStripShift(shift);
        }
      });
    });
  });

  /* Marquee (Zongenoten, 2025): .marquee-slide, eindeloze rij; scrollen versnelt hem en draait de richting om.
     Bij reduced motion staat hij stil. */
  var marqueeItems = '.marquee-slide';
  if (document.querySelector(marqueeItems) && !reduce.matches) withGsap(function (gsap) {
    var speed = { value: 1 };
    var tl = gsap.timeline({ repeat: -1, onReverseComplete: function () { tl.progress(1); } });
    tl.fromTo(marqueeItems, { xPercent: 0 }, { xPercent: -100, duration: 50, ease: 'none' });
    window.Observer.create({
      target: window,
      type: 'wheel,scroll,touch',
      onChangeY: function (self) {
        var v = gsap.utils.clamp(-100, 100, self.velocityY * 0.002);
        var resting = v < 0 ? -1 : 1;
        gsap.fromTo(speed, { value: v }, { value: resting, duration: 1,
          onUpdate: function () { tl.timeScale(Math.max(0.5, Math.abs(speed.value)) * Math.sign(speed.value)); } });
      }
    });
  }, ['Observer']);

  /* FAQ-tabs: .button-faq_wrapper met attribuut faq-button-<naam> toont .cl-faqs_wrapper met faq-item-<naam> (class is-active).
     Begint op ?faq=<naam> in de URL, anders op tickets. */
  var faqButtons = document.querySelectorAll('.button-faq_wrapper');
  if (faqButtons.length) {
    var faqItems = document.querySelectorAll('.cl-faqs_wrapper');
    var faqName = function (button) {
      var attr = [].filter.call(button.attributes, function (a) { return a.name.indexOf('faq-button-') === 0; })[0];
      return attr ? attr.name.slice('faq-button-'.length) : '';
    };
    var activateFaq = function (button) {
      [].forEach.call(faqButtons, function (b) { b.classList.remove('is-active'); });
      button.classList.add('is-active');
      [].forEach.call(faqItems, function (item) { item.classList.remove('is-active'); });
      var name = faqName(button);
      var item = name && document.querySelector('[faq-item-' + name + ']');
      if (item) item.classList.add('is-active');
    };
    [].forEach.call(faqButtons, function (b) { b.addEventListener('click', function () { activateFaq(b); }); });
    var requested = new URLSearchParams(window.location.search).get('faq');
    var start = (requested && /^[a-z0-9-]+$/.test(requested) && document.querySelector('[faq-button-' + requested + ']')) ||
      document.querySelector('[faq-button-tickets]');
    if (start) activateFaq(start);
  }

  /* data-bgf-tabs (Section - FAQ): knoppen [data-bgf-tab="naam"] tonen het paneel [data-bgf-tab-panel="naam"]; ARIA-tabs met
     pijltjestoetsen, Home en End; de lijst animeert uit en in bij wisselen. Begint op ?faq=<naam> (tickets, vervoer, info, safe, zoals de oude FAQ), anders op de eerste tab.
     Zonder JS staan alle panelen onder elkaar. */
  each('[data-bgf-tabs]', function (root, n) {
    var tabs = [].slice.call(root.querySelectorAll('[data-bgf-tab]'));
    var panels = [].slice.call(root.querySelectorAll('[data-bgf-tab-panel]'));
    if (!tabs.length) return;
    tabs[0].parentNode.setAttribute('role', 'tablist');
    var panelFor = function (tab) {
      return panels.filter(function (p) { return p.getAttribute('data-bgf-tab-panel') === tab.getAttribute('data-bgf-tab'); })[0];
    };
    tabs.forEach(function (tab, i) {
      var panel = panelFor(tab);
      tab.id = 'bgf-tab-' + n + '-' + i;
      tab.setAttribute('role', 'tab');
      if (!panel) return;
      panel.id = 'bgf-tabpanel-' + n + '-' + i;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      tab.setAttribute('aria-controls', panel.id);
    });
    // Wisselen: de rijen van de oude lijst gaan omhoog weg, die van de nieuwe komen van onder in beeld (GSAP; zonder GSAP of
    // bij reduced motion direct). Een nieuwe klik midden in de wissel maakt de vorige eerst af.
    var current = null, switching = null;
    var rows = function (panel) {
      var r = panel.querySelectorAll('[role="listitem"]');
      return r.length ? r : [panel];
    };
    var select = function (tab, focus) {
      var was = tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0];
      var apply = function () {
        tabs.forEach(function (t) {
          var on = t === tab;
          t.setAttribute('aria-selected', on);
          t.tabIndex = on ? 0 : -1;
        });
      };
      // filterbalk zoals de line-up dagen (BORING 2026-11-27): pil schuift, tekst wisselt zoals de link-hover
      if (root.bgfPills && was && was !== tab) root.bgfPills.change(was, tab, apply); else { apply(); if (root.bgfPills) root.bgfPills.move(false); }
      if (focus) tab.focus();
      if (switching) switching.progress(1).kill();
      var prev = current, next = panelFor(tab);
      current = next;
      var gsap = window.gsap;
      if (!gsap || reduce.matches || !prev || !next || prev === next) {
        panels.forEach(function (p) { p.hidden = p !== next; });
        return;
      }
      switching = gsap.timeline({ onComplete: function () { switching = null; } })
        .to(rows(prev), { opacity: 0, y: '-0.75rem', duration: 0.2, ease: 'power2.in', stagger: 0.02 })
        .add(function () {
          prev.hidden = true;
          gsap.set(rows(prev), { clearProps: 'opacity,transform' });
          next.hidden = false;
        })
        .fromTo(rows(next), { opacity: 0, y: '1rem' },
          { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out', stagger: 0.04, clearProps: 'opacity,transform' });
    };
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { if (tab.getAttribute('aria-selected') !== 'true') select(tab); });
      tab.addEventListener('keydown', function (e) {
        var to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        select(tabs[(to + tabs.length) % tabs.length], true);
      });
    });
    var requested = new URLSearchParams(window.location.search).get('faq');
    select(tabs.filter(function (t) { return t.getAttribute('data-bgf-tab') === requested; })[0] || tabs[0]);
    withGsap(function (gsap) { root.bgfPills = pillBar(gsap, tabs, function (t) { return t.getAttribute('aria-selected') === 'true'; }); }, ['SplitText']);
  });

  /* data-bgf-accordion (de lijst) met data-bgf-accordion-item > data-bgf-accordion-trigger (button) + data-bgf-accordion-panel:
     één vraag tegelijk open, de eerste staat open. Het in- en uitklappen is css (site.css); zonder JS staat alles open. */
  each('[data-bgf-accordion]', function (list, n) {
    var items = [].slice.call(list.querySelectorAll('[data-bgf-accordion-item]'));
    var parts = items.map(function (item, i) {
      var trigger = item.querySelector('[data-bgf-accordion-trigger]');
      var panel = item.querySelector('[data-bgf-accordion-panel]');
      if (!trigger || !panel) return null;
      // antwoord = de vraag (huisregels bij Celebrate safe): een uitspraak, geen knop en geen plusje (data-bgf-statement, site.css)
      var norm = function (el) { return el.textContent.replace(/\s+/g, ' ').trim().toLowerCase(); };
      if (norm(panel) === norm(trigger)) {
        item.setAttribute('data-bgf-statement', '');
        trigger.disabled = true;
        trigger.removeAttribute('aria-expanded');
        panel.hidden = true;
        return null;
      }
      panel.id = 'bgf-accordion-' + n + '-' + i;
      trigger.setAttribute('aria-controls', panel.id);
      return { trigger: trigger, panel: panel };
    }).filter(Boolean);
    var open = function (part) {
      parts.forEach(function (p) {
        var on = p === part && p.trigger.getAttribute('aria-expanded') !== 'true';
        p.trigger.setAttribute('aria-expanded', on);
        p.panel.setAttribute('aria-hidden', !on);
      });
    };
    parts.forEach(function (p) { p.trigger.addEventListener('click', function () { open(p); }); });
    if (parts.length) open(parts[0]);
    list.setAttribute('data-bgf-ready', '');
    // pas na de eerste paint animeren, anders klappen alle antwoorden zichtbaar dicht bij het laden
    requestAnimationFrame(function () { requestAnimationFrame(function () { list.setAttribute('data-bgf-animate', ''); }); });
  });

  /* [close-menu]: een klik sluit het menu (klikt op .menu_button, die de interactie van het menu start) */
  document.addEventListener('click', function (e) {
    if (e.target.closest('[close-menu]')) each('.menu_button', function (b) { b.click(); });
  });

  /* Zongenoten: het logo in de hero zweeft zachtjes (alleen op /zongenoten) */
  if (path.indexOf('/zongenoten') === 0 && document.querySelector('.hero-home_logo-zongenoten') && !reduce.matches) withGsap(function (gsap) {
    var float = { ease: 'sine.inOut', repeat: -1, yoyo: true };
    gsap.to('.hero-home_logo-zongenoten', Object.assign({ y: -15, duration: 3 }, float));
    gsap.to('.hero-home_logo-zongenoten', Object.assign({ x: 8, duration: 4.5 }, float));
    gsap.to('.hero-home_logo-zongenoten', Object.assign({ rotation: 2, duration: 5 }, float));
  });

  /* data-bgf-cursor (op Global - Nav): jubileumcursor, twee gekruiste creme ovalen met mix-blend-mode difference, zodat het
     overlappende deel de pagina laat zien. Alleen met muis (hover + fijne pointer) en zonder reduced motion. Standen (Figma 642:2106):
     standaard 26 px, hover 20 px (links, knoppen, [data-bgf-cursor-hover]; krimpt, BORING 2026-11-27), ingedrukt 23 px, slepen 80 x 40 ([data-bgf-cursor-drag]).
     [data-bgf-cursor-label="tekst"]: hover-stand met de tekst naast de ovalen (Section - Video: "Zet geluid aan" / "Zet geluid uit"; de
     module van het element mag de tekst wisselen, de cursor leest hem bij elke beweging en klik opnieuw).
     [data-bgf-cursor-icon]: de ovalen vormen een teken, ook bij elke beweging en klik opnieuw gelezen (Section - Video):
     "mute" = dunne ovalen 45 graden gedraaid tot een kruis (geluid staat uit), "sound" = twee staande ovalen naast elkaar die op en neer
     gaan als een equalizer (geluid speelt).
     De css staat in site.css (.bgf-cursor, .bgf-cursor-label). */
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (document.querySelector('[data-bgf-cursor]') && fine.matches && !reduce.matches) withGsap(function (gsap) {
    // [breedte, hoogte] van het liggende ovaal; het staande ovaal is gespiegeld, behalve bij slepen
    // slepen en geluid uit naar Figma "updated sound off and drag cursor" (646:182, BORING 2026-11-27)
    var sizes = { base: [26, 14, 14, 26], hover: [20, 10, 10, 20], press: [23, 12, 12, 23], drag: [74, 18, 20, 40],
      mute: [26, 8, 8, 26], sound: [9, 26, 9, 26] };
    // per stand: draaiing en zijwaartse verschuiving (px) van het liggende en het staande ovaal; overal elders 0
    var poses = { mute: { rotation: -45, left: [0, 0] }, sound: { rotation: 0, left: [-6, 6] } };
    var ovals = ['is-horizontal', 'is-vertical'].map(function (mod) {
      var o = document.createElement('span');
      o.className = 'bgf-cursor ' + mod;
      o.setAttribute('aria-hidden', 'true');
      document.body.appendChild(o);
      gsap.set(o, { xPercent: -50, yPercent: -50, opacity: 0 });
      return o;
    });
    var label = document.createElement('span');
    label.className = 'bgf-cursor-label';
    label.setAttribute('aria-hidden', 'true');
    document.body.appendChild(label);
    gsap.set(label, { opacity: 0 });
    ovals.push(label);   // beweegt en verdwijnt mee met de ovalen; zijn plek naast de ovalen staat in site.css
    document.documentElement.classList.add('bgf-cursor-on');
    // direct op de muis, zonder naloop
    var labelled = null;
    function setLabel() {
      // tijdens het slepen niet: de instructie is dan klaar en het brede sleep-ovaal zou eroverheen vallen
      var text = labelled && !dragging ? labelled.getAttribute('data-bgf-cursor-label') : '';
      icon = labelled && labelled.getAttribute('data-bgf-cursor-icon') || '';
      // wisselen, binnenkomen en weggaan zoals de link-hover (BORING 2026-11-27): erin en wisselen van rechts, weg naar rechts
      if (label.bgfText !== text) { swapText(label, text.replace(/&/g, '&amp;').replace(/</g, '&lt;'), text ? 1 : -1, true); label.bgfText = text; }
    }
    var moveX = ovals.map(function (o) { return gsap.quickSetter(o, 'x', 'px'); });
    var moveY = ovals.map(function (o) { return gsap.quickSetter(o, 'y', 'px'); });
    var current = '', hovering = false, pressed = false, dragging = false, icon = '', bounce = null;
    function setState() {
      var next = dragging ? 'drag' : pressed && !icon ? 'press' : icon || (hovering ? 'hover' : 'base');
      if (next === current) return;
      current = next;
      var d = sizes[next], pose = poses[next] || { rotation: 0, left: [0, 0] };
      [0, 1].forEach(function (i) {
        gsap.to(ovals[i], { width: d[i * 2], height: d[i * 2 + 1], rotation: pose.rotation, left: pose.left[i], duration: 0.35, ease: 'power3.out', overwrite: 'auto' });
      });
      // equalizer: de twee staande ovalen gaan om de beurt op en neer zolang het geluid aan staat
      if (bounce) { bounce.kill(); bounce = null; gsap.to(ovals.slice(0, 2), { scaleY: 1, duration: 0.2 }); }
      if (next === 'sound') bounce = gsap.timeline({ repeat: -1 })
        .to(ovals[0], { scaleY: 0.45, duration: 0.32, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0)
        .to(ovals[1], { scaleY: 0.45, duration: 0.24, ease: 'sine.inOut', yoyo: true, repeat: 3 }, 0.08);
    }
    setState();
    var hoverSel = 'a, button, [role="button"], input[type="submit"], label, select, [data-bgf-cursor-hover]';
    document.addEventListener('mousemove', function (e) {
      moveX.forEach(function (f) { f(e.clientX); });
      moveY.forEach(function (f) { f(e.clientY); });
      gsap.to(ovals, { opacity: 1, duration: 0.2, overwrite: 'auto' });
      lastX = e.clientX; lastY = e.clientY;
      under(e.target instanceof Element ? e.target : null);
    });
    // bij scrollen zonder muisbeweging schuift er iets anders onder de cursor: opnieuw kijken wat er onder de muis ligt
    var lastX = -1, lastY = -1;
    window.addEventListener('scroll', function () { if (lastX >= 0) under(document.elementFromPoint(lastX, lastY)); }, { passive: true });
    function under(t) {
      labelled = t && t.closest('[data-bgf-cursor-label]');
      // een sleepvlak met tekst (line-up) houdt de gewone maat; alleen klikbare dingen geven de hover-stand
      hovering = !!(t && ((labelled && !labelled.hasAttribute('data-bgf-cursor-drag')) || t.closest(hoverSel)));
      setLabel();
      setState();
    }
    document.addEventListener('mousedown', function (e) {
      pressed = true;
      dragging = !!(e.target instanceof Element && e.target.closest('[data-bgf-cursor-drag]'));
      setLabel();
      setState();
    });
    document.addEventListener('mouseup', function () { pressed = false; dragging = false; setState(); setTimeout(function () { setLabel(); setState(); }); });   // na de klik: nieuwe tekst en teken
    // een module die tekst of teken wisselt (de video bij een klik) meldt dat meteen; mouseup komt vóór de click, dus daar is het te vroeg
    document.addEventListener('bgf:cursor', function () { setLabel(); setState(); });
    document.documentElement.addEventListener('mouseleave', function () { gsap.to(ovals, { opacity: 0, duration: 0.2, overwrite: 'auto' }); });
  });

  /* Navlogo (klant 2026-12-09, "te veel 10'en"): op een pagina met een hero (die heeft zijn eigen 10) toont het logo bovenaan alleen BGF;
     na driekwart hero schuift BGF opzij en komt de 10 erbij. site.css doet de beweging (data-bgf-logo-short op de nav). */
  var logoHero = document.querySelector('[data-bgf-hero]'), logoNav = document.querySelector('[data-bgf-nav]');
  if (logoHero && logoNav) {
    var logoShort = function () { logoNav.toggleAttribute('data-bgf-logo-short', window.scrollY < logoHero.offsetHeight * 0.75); };
    window.addEventListener('scroll', logoShort, { passive: true });
    logoShort();
  }

  /* data-bgf-nav (Global - Nav): dropdowns en het mobiele menu, zonder Navbar of Dropdown van Webflow.
     data-bgf-dropdown om elk menu met daarin -toggle (button) en -panel; data-bgf-nav-toggle (hamburger, onder 992px) opent
     data-bgf-nav-menu. Klik opent en sluit, op desktop met muis ook hover; Escape en een klik buiten de nav sluiten.
     Panelen en het mobiele menu staan in Webflow op display none: site.js zet display flex inline. */
  each('[data-bgf-nav]', function (nav) {
    var hover = window.matchMedia('(hover: hover) and (min-width: 992px)');
    var drops = [].slice.call(nav.querySelectorAll('[data-bgf-dropdown]'));
    var navToggle = nav.querySelector('[data-bgf-nav-toggle]');
    var menu = nav.querySelector('[data-bgf-nav-menu]');
    var gsap = null;
    if (drops.length) withGsap(function (g) { gsap = g; });
    function toggleOf(dd) { return dd.querySelector('[data-bgf-dropdown-toggle]'); }
    function isOpen(dd) { var t = toggleOf(dd); return !!t && t.getAttribute('aria-expanded') === 'true'; }
    function setDrop(dd, open) {
      var toggle = toggleOf(dd), panel = dd.querySelector('[data-bgf-dropdown-panel]');
      if (!toggle || !panel) return;
      var caret = toggle.querySelector('svg');
      toggle.setAttribute('aria-expanded', open);
      panel.style.display = open ? 'flex' : '';
      // Pijltje draait mee; zolang GSAP nog laadt springt hij
      if (caret && gsap) gsap.to(caret, { rotation: open ? 180 : 0, duration: reduce.matches ? 0 : 0.2, ease: 'power2.out', overwrite: true });
      else if (caret) caret.style.transform = open ? 'rotate(180deg)' : '';
    }
    function closeDrops(except) { drops.forEach(function (dd) { if (dd !== except && isOpen(dd)) setDrop(dd, false); }); }
    // Openen (BORING 2026-11-30): het menu rolt van boven open (clip-path) en de links en socials komen om de beurt omhoog;
    // sluiten rolt hem terug naar boven. Reduced motion of zonder GSAP: direct.
    function setMenu(open) {
      if (!navToggle || !menu) return;
      if (open === (navToggle.getAttribute('aria-expanded') === 'true')) return;
      navToggle.setAttribute('aria-expanded', open);
      document.documentElement.classList.toggle('bgf-nav-open', open);
      var g = window.gsap, items = menu.querySelectorAll('.nav_menu-link, .button_wrapper, .nav_menu-socials > *');
      if (g) g.killTweensOf([menu, items]);
      if (!g || reduce.matches) { menu.style.display = open ? 'flex' : ''; menu.style.clipPath = ''; return; }
      if (open) {
        menu.style.display = 'flex';
        g.fromTo(menu, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: 'expo.out' });
        g.fromTo(items, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.7, ease: 'expo.out', stagger: 0.05, delay: 0.12 });
      } else {
        g.to(menu, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.45, ease: 'power3.in',
          onComplete: function () { menu.style.display = ''; g.set([menu, items], { clearProps: 'clipPath,opacity,transform' }); } });
      }
    }
    // Een link in het mobiele menu sluit het menu (ankers op dezelfde pagina laden niet opnieuw)
    if (menu) menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    drops.forEach(function (dd) {
      var toggle = toggleOf(dd), timer;
      if (!toggle) return;
      toggle.addEventListener('click', function (e) {
        // Een muisklik op desktop opent alleen (de hover had hem al open); toetsenbord en touch wisselen
        var open = (e.detail > 0 && hover.matches) || !isOpen(dd);
        closeDrops(dd);
        setDrop(dd, open);
      });
      dd.addEventListener('mouseenter', function () { if (!hover.matches) return; clearTimeout(timer); closeDrops(dd); setDrop(dd, true); });
      // Vertraging: tussen knop en paneel zit een marge waar de muis even buiten de dropdown is
      dd.addEventListener('mouseleave', function () { if (hover.matches) timer = setTimeout(function () { setDrop(dd, false); }, 200); });
      dd.addEventListener('focusout', function (e) { if (e.relatedTarget && !dd.contains(e.relatedTarget)) setDrop(dd, false); });
    });
    if (navToggle && menu) navToggle.addEventListener('click', function () { setMenu(navToggle.getAttribute('aria-expanded') !== 'true'); });
    // Over een donkere sectie (data-bgf-nav-dark: hero, footer) krijgt de nav data-bgf-nav-on-dark; site.css maakt de
    // Tickets-knop anders zwart, zodat hij ook op creme zichtbaar blijft
    // Gekeken wordt naar wat er echt onder de knop zichtbaar is (de hero kan vastgepind onder de galerij liggen)
    /* Kleurwissel met de lijnen van de knop-hover (BORING 2026-11-27): de nieuwe kleur schuift in stroken over de oude, in de
       richting van het scrollen (naar beneden = de stroken komen van onder, zoals de sectie zelf; omhoog = van boven).
       Alleen met muis en zonder reduced motion; niet terwijl de muis op de knop staat (dan is de hover bezig). */
    var ticking = false, lastY = window.scrollY, scrollDir = 1, swapTl = null;
    var tickets = nav.querySelector('.nav_actions .button_wrapper');
    var ticketBg = tickets && tickets.querySelector('.button_background');
    var ticketLines = tickets ? [].slice.call(tickets.querySelectorAll('.button_background-line')) : [];
    var ticketText = tickets && tickets.querySelector('.button_text');
    function checkDark() {
      ticking = false;
      var y0 = window.scrollY;
      if (y0 !== lastY) { scrollDir = y0 > lastY ? 1 : -1; lastY = y0; }
      var x = window.innerWidth - 80, y = 38; // bij de Tickets-knop: midden van de knoppenbalk (1rem boven + 2.75rem hoog)
      var under = document.elementsFromPoint(x, y).filter(function (el) { return !el.closest('[data-bgf-nav], .transition'); })[0];
      var dark = !!(under && under.closest('[data-bgf-nav-dark]'));
      if (dark === nav.hasAttribute('data-bgf-nav-on-dark')) return;
      var g = window.gsap, strips = g && ticketBg && ticketText && ticketLines.length && finePointer.matches && !reduce.matches && !tickets.matches(':hover');
      var oldInk = null, barAfter = navBar && g && finePointer.matches && !reduce.matches && !navBar.querySelector(':hover') ? swapBar(scrollDir) : null;
      if (strips) {
        if (swapTl) swapTl.progress(1);
        ticketBg.style.backgroundColor = getComputedStyle(ticketLines[0]).backgroundColor;   // oude kleur blijft eronder staan
        ticketText.style.transition = 'none';   // de kleur niet laten faden: de tekst schuift (hieronder)
        oldInk = getComputedStyle(ticketText).color;
      }
      nav.toggleAttribute('data-bgf-nav-on-dark', dark);
      if (barAfter) barAfter();
      if (!strips) return;
      // tekst zoals de hover (BORING 2026-11-27): de tekens schuiven naar een kopie in de nieuwe kleur, in de scrollrichting
      // (naar beneden = kopie van onder, omhoog = kopie van boven); daarna de rust van de nieuwe kleur (CSS), zonder sprong
      var dir = scrollDir, chars = tickets.bgfChars || [ticketText];
      ticketText.style.textShadow = '0 ' + dir + 'em 0 ' + getComputedStyle(ticketText).color;
      ticketText.style.color = oldInk;
      // zoals de hover (BORING 2026-11-27, "on brand"): de lijnen in de nieuwe kleur komen met dezelfde willekeurige stagger in
      // (0.4 s expo.out) en tegelijk schuift elk teken naar zijn kopie (0.5 s expo.out, kleine stagger). Eén timeline in
      // tickets.bgfSwap: een nieuwe wissel of een hover maakt hem eerst af, dus nooit losse stukjes of zwart op zwart.
      if (tickets.bgfLineTw) tickets.bgfLineTw.kill();
      g.set(ticketLines, { yPercent: 101 * dir });
      g.set(chars, { yPercent: 0 });
      swapTl = g.timeline({ onComplete: function () {
        ticketBg.style.backgroundColor = ticketText.style.color = ticketText.style.textShadow = '';
        g.set(ticketLines, { yPercent: 0 }); g.set(chars, { clearProps: 'transform' });
        getComputedStyle(ticketText).color;   // eerst de nieuwe kleur vastzetten, dan pas de CSS-fade terug (anders faded hij van de oude kleur: zwart op zwart)
        ticketText.style.transition = '';
        swapTl = tickets.bgfSwap = null; } })
        .to(ticketLines, { yPercent: 0, duration: 0.4, ease: 'expo.out', stagger: { amount: 0.15, from: 'random' } }, 0)
        .to(chars, { yPercent: -100 * dir, duration: 0.5, ease: 'expo.out', stagger: Math.min(0.02, 0.2 / Math.max(1, chars.length - 1)) }, 0);
      tickets.bgfSwap = swapTl;
    }
    /* Links en logo zonder blend (klant 2026-12-01): site.css kleurt de balk creme boven donker en zwart elders. Met muis en zonder
       reduced motion schuift de kleur zoals de Tickets-tekst: elk teken van de links naar een kopie in de nieuwe kleur (text-shadow,
       verticaal, in de scrollrichting) en het logo naar een kloon. swapBar() onthoudt de oude kleur; de functie die hij teruggeeft
       draait na het wisselen van het attribuut. Een hover op de balk maakt de wissel eerst af (de link-hover gebruikt dezelfde tekens). */
    var navBar = nav.querySelector('.nav_bar'), barSwap = null;
    function swapBar(dir) {
      if (barSwap) barSwap.progress(1);
      var g = window.gsap, oldInk = getComputedStyle(navBar).color;
      navBar.style.transition = 'none';
      return function () {
        var ink = getComputedStyle(navBar).color;
        if (ink === oldInk) { navBar.style.transition = ''; return; }
        var chars = [].slice.call(navBar.querySelectorAll('.nav_link > div > div'));
        var logo = navBar.querySelector('.nav_brand-logo'), brand = logo && logo.parentNode, clone = null;
        navBar.style.color = oldInk;
        chars.forEach(function (c) { c.bgfShadow = c.style.textShadow; c.style.textShadow = '0 ' + dir + 'em 0 ' + ink; });
        if (logo) {
          brand.style.position = 'relative'; brand.style.overflow = 'clip';
          var lr = logo.getBoundingClientRect(), br = brand.getBoundingClientRect();   // een SVG heeft geen offsetTop/Left
          clone = logo.cloneNode(true);
          clone.style.cssText = 'position:absolute;left:' + (lr.left - br.left) + 'px;top:' + (lr.top - br.top) + 'px;color:' + ink;
          brand.appendChild(clone);
        }
        barSwap = g.timeline({ onComplete: function () {
          navBar.style.color = '';
          chars.forEach(function (c) { c.style.textShadow = c.bgfShadow || ''; });
          g.set(chars, { yPercent: 0 });
          if (clone) { clone.remove(); g.set(logo, { yPercent: 0 }); brand.style.position = brand.style.overflow = ''; }
          getComputedStyle(navBar).color;   // nieuwe kleur vastzetten voordat de CSS-fade terugkomt
          navBar.style.transition = '';
          barSwap = null; } })
          .to(chars, { yPercent: -100 * dir, duration: 0.5, ease: 'expo.out', stagger: { amount: 0.12, from: 'random' } }, 0);
        if (clone) barSwap.to(logo, { yPercent: -100 * dir, duration: 0.6, ease: 'expo.out' }, 0)
          .fromTo(clone, { yPercent: 100 * dir }, { yPercent: 0, duration: 0.6, ease: 'expo.out' }, 0);
      };
    }
    if (navBar) navBar.addEventListener('mouseover', function () { if (barSwap) barSwap.progress(1); });
    function queueDark() { if (!ticking) { ticking = true; requestAnimationFrame(checkDark); } }
    window.addEventListener('scroll', queueDark, { passive: true });
    window.addEventListener('resize', queueDark);
    checkDark();
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var open = drops.filter(isOpen)[0];
      if (open) { setDrop(open, false); toggleOf(open).focus(); }
      else if (navToggle && navToggle.getAttribute('aria-expanded') === 'true') { setMenu(false); navToggle.focus(); }
    });
    document.addEventListener('click', function (e) { if (!nav.contains(e.target)) { closeDrops(); setMenu(false); } });
  });

  /* Link-hover (BORING koos 2026-11-27 versie 2 van drie): elk teken schuift binnen zijn masker naar rechts en zijn kopie (text-shadow,
     zelfde kleur, één tekenbreedte links) schuift erin, als een langzame golf; bij verlaten terug naar links. Alleen echte links (a[href])
     in de nav en de footer, niet de gewone teksten van de footer. De golf duurt hoogstens 1 s: bij lange links worden de tekens dichter
     op elkaar gezet. Alleen met muis en zonder reduced motion. */
  if (finePointer.matches && !reduce.matches && document.querySelector('a.nav_link[href], a.footer_detail[href], a.footer_legal-link[href]')) withGsap(function (gsap) {
    var DUR = 0.7, MAX = 1;
    document.fonts.ready.then(function () {
      each('a.nav_link[href], a.footer_detail[href], a.footer_legal-link[href]', function (link) {
        var chars = window.SplitText.create(link, { type: 'chars', mask: 'chars' }).chars;
        var staggerOf = function (list) { return Math.min(0.03, (MAX - DUR) / Math.max(1, list.length - 1)); };
        var alt = link.getAttribute('data-bgf-hover-text');
        if (alt) {
          // data-bgf-hover-text (Web Credits, BORING 2026-11-27): de tekst schuift weg en een andere tekst schuift erin, terug bij verlaten
          if (getComputedStyle(link).position === 'static') link.style.position = 'relative';
          var layer = document.createElement('span');
          layer.setAttribute('aria-hidden', 'true');
          layer.textContent = alt;
          layer.style.cssText = 'position:absolute;top:0;left:0;white-space:nowrap';
          link.appendChild(layer);
          var altChars = window.SplitText.create(layer, { type: 'chars', mask: 'chars' }).chars;
          gsap.set(altChars, { xPercent: -100 });
          var swap = function (on) {
            // eerst gaat de ene tekst weg, net daarna komt de andere: de twee teksten liggen op dezelfde plek
            gsap.to(chars, { xPercent: on ? 100 : 0, duration: DUR, ease: 'expo.out', stagger: staggerOf(chars), overwrite: true, delay: on ? 0 : 0.2 });
            gsap.to(altChars, { xPercent: on ? 0 : -100, duration: DUR, ease: 'expo.out', stagger: staggerOf(altChars), overwrite: true, delay: on ? 0.2 : 0 });
          };
          link.addEventListener('mouseenter', function () { swap(true); });
          link.addEventListener('mouseleave', function () { swap(false); });
          return;
        }
        chars.forEach(function (c) { c.style.textShadow = (-c.offsetWidth) + 'px 0 0 currentColor'; });
        var go = function (x) { gsap.to(chars, { xPercent: x, duration: DUR, ease: 'expo.out', stagger: staggerOf(chars), overwrite: true }); };
        link.addEventListener('mouseenter', function () { go(100); });
        link.addEventListener('mouseleave', function () { go(0); });
      });
    });
  }, ['SplitText']);

  /* Logo-wall (BORING 2026-11-27): alle logo's even zwaar. Elk SVG-logo wordt op een klein canvas getekend; de viewBox wordt bijgesneden tot de
     inkt (geen lege rand meer in het bestand) en de maat volgt uit gelijke oppervlakte (breedte ~ √verhouding: een breed logo wordt lager, een
     rond logo groter), bijgestuurd naar de inktdichtheid (dunne lijnen iets groter, √, tussen 0.85 en 1.3). Alles past in het vak van
     .logo-wall_item; opnieuw bij een andere maat. Zonder site.js of als het meten niet lukt: de vakken van Webflow. */
  function measureLogo(svg) {
    return new Promise(function (resolve) {
      var vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
      if (vb.length !== 4 || !(vb[2] > 0) || !(vb[3] > 0)) return resolve(null);
      var S = 300 / Math.max(vb[2], vb[3]), cw = Math.ceil(vb[2] * S), ch = Math.ceil(vb[3] * S);
      var clone = svg.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', cw);
      clone.setAttribute('height', ch);
      clone.removeAttribute('class');
      clone.style.color = '#000';
      var img = new Image();
      img.onload = function () {
        var cv = document.createElement('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true }), d;
        cv.width = cw; cv.height = ch;
        ctx.drawImage(img, 0, 0);
        try { d = ctx.getImageData(0, 0, cw, ch).data; } catch (e) { return resolve(null); }
        var x0 = cw, y0 = ch, x1 = -1, y1 = -1, ink = 0;
        for (var y = 0; y < ch; y++) for (var x = 0; x < cw; x++) {
          if (d[(y * cw + x) * 4 + 3] < 128) continue;
          ink++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
        if (x1 < 0) return resolve(null);
        var bw = x1 - x0 + 1, bh = y1 - y0 + 1;
        resolve({ a: bw / bh, d: ink / (bw * bh), vb: [vb[0] + x0 / S, vb[1] + y0 / S, bw / S, bh / S].map(function (v) { return +v.toFixed(2); }).join(' ') });
      };
      img.onerror = function () { resolve(null); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    });
  }
  each('.logo-wall_list', function (list) {
    var logos = [].slice.call(list.querySelectorAll('svg.logo-wall_logo'));
    if (!logos.length || !window.ResizeObserver) return;
    Promise.all(logos.map(measureLogo)).then(function (m) {
      var dens = m.filter(Boolean).map(function (x) { return x.d; }).sort(function (a, b) { return a - b; });
      if (!dens.length) return;
      var med = dens[Math.floor(dens.length / 2)];
      m.forEach(function (x, i) {
        if (!x) return;
        x.f = Math.max(0.85, Math.min(1.3, Math.sqrt(med / x.d)));
        logos[i].setAttribute('viewBox', x.vb);
      });
      var size = function () {
        var box = logos[0].parentNode, cs = getComputedStyle(box), c = Infinity;
        var W = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), H = box.clientHeight - (parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)) / 2;   // de helft van de verticale padding mag gebruikt worden
        m.forEach(function (x) { if (x) { var k = Math.sqrt(x.a) * x.f; c = Math.min(c, W / k, H * x.a / k); } });
        c *= 0.8;   // alle logo's even veel kleiner, dus dezelfde balans (BORING 2026-11-30)
        m.forEach(function (x, i) {
          if (!x) return;
          var w = c * Math.sqrt(x.a) * x.f;
          logos[i].style.width = w.toFixed(1) + 'px';
          logos[i].style.height = (w / x.a).toFixed(1) + 'px';
        });
      };
      size();
      new ResizeObserver(size).observe(list);
    });
  });

  /* data-bgf-video="mp4-url" op een afbeelding (Section - About): de afbeelding wordt een stille, herhalende video met de afbeelding als
     poster; hij speelt alleen in beeld. Reduced motion: de afbeelding blijft. iOS met energiebesparing speelt niets vanzelf af; dan
     blijft de poster staan en speelt hij na de eerste tik op de pagina (BORING 2026-11-30: "nog de 2 afbeeldingen"). */
  var bgfVideos = [];
  if (!reduce.matches) each('img[data-bgf-video]', function (img) {
    var v = document.createElement('video');
    v.className = img.className;
    v.src = img.getAttribute('data-bgf-video'); v.poster = img.currentSrc || img.src;
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'metadata';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
    img.replaceWith(v);
    bgfVideos.push(v);
    new IntersectionObserver(function (entries) {
      v.bgfInView = entries[0].isIntersecting;
      if (v.bgfInView) v.play().catch(function () {}); else v.pause();
    }).observe(v);
  });
  if (bgfVideos.length) document.addEventListener('touchend', function () {
    bgfVideos.forEach(function (v) { if (v.bgfInView && v.paused) v.play().catch(function () {}); });
  }, { passive: true });

  /* data-bgf-hover: hover-animatie met GSAP, alleen op desktop met muis.
     data-bgf-hover op het element waar je overheen gaat; kinderen met data-bgf-hover-x en/of -y (rem, px of %) en/of
     data-bgf-hover-scale bewegen mee. Duur in seconden: data-bgf-hover-duration (standaard 0.6) en -duration-out (0.4).
     Na het teruggaan neemt de class de stijl weer over (clearProps). */
  var hovers = document.querySelectorAll('[data-bgf-hover]');
  if (hovers.length) withGsap(function (gsap) {
    var desktop = window.matchMedia('(hover: hover) and (min-width: 992px)');
    function axis(t, name, vars) {
      var v = t.getAttribute('data-bgf-hover-' + name);
      if (v === null) return;
      var pct = /%$/.test(v);
      vars[name] = pct ? 0 : v;
      vars[name + 'Percent'] = pct ? parseFloat(v) : 0;
    }
    [].forEach.call(hovers, function (trigger) {
      var targets = [].filter.call(trigger.querySelectorAll('[data-bgf-hover-x], [data-bgf-hover-y], [data-bgf-hover-scale]'), function (t) {
        return t.closest('[data-bgf-hover]') === trigger;
      });
      if (!targets.length) return;
      trigger.addEventListener('mouseenter', function () {
        if (!desktop.matches || reduce.matches) return;
        targets.forEach(function (t) {
          // Ruststand uit de class (ook een translate in %) onthouden, zodat het terugkeren klopt
          if (!t._hoverRest) t._hoverRest = { x: gsap.getProperty(t, 'x'), y: gsap.getProperty(t, 'y'), xPercent: gsap.getProperty(t, 'xPercent'), yPercent: gsap.getProperty(t, 'yPercent'), scale: gsap.getProperty(t, 'scale') };
          var vars = { duration: num(t, 'data-bgf-hover-duration', 0.6), ease: 'expo.out', overwrite: true };
          axis(t, 'x', vars);
          axis(t, 'y', vars);
          if (t.hasAttribute('data-bgf-hover-scale')) vars.scale = num(t, 'data-bgf-hover-scale', 1);
          gsap.to(t, vars);
        });
      });
      trigger.addEventListener('mouseleave', function () {
        targets.forEach(function (t) {
          var rest = t._hoverRest;
          if (!rest) return;
          gsap.to(t, { x: rest.x, y: rest.y, xPercent: rest.xPercent, yPercent: rest.yPercent, scale: rest.scale, duration: num(t, 'data-bgf-hover-duration-out', 0.4), ease: 'expo.out', overwrite: true,
            onComplete: function () { gsap.set(t, { clearProps: 'transform' }); t._hoverRest = null; } });
        });
      });
    });
  });
})();
