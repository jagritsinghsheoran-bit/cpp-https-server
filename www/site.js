/* jagritsheoran.dev: everything that moves or reacts on the site.
   Plain JavaScript, no framework, no build step. */
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- pixel art ----------
     Each picture is a grid of characters: "." is empty, "#" is the ink colour,
     "+" brass, "o" the light fill, "*" a green LED. Drawn as crisp SVG rects. */
  var ART = {
    laptop: [
      "................",
      "..############..",
      "..#oooooooooo#..",
      "..#o++oo+++oo#..",
      "..#oooooooooo#..",
      "..#o+++o++ooo#..",
      "..#oooooooooo#..",
      "..#o++++ooooo#..",
      "..#oooooooooo#..",
      "..############..",
      ".##############.",
      "################",
      ".##############."
    ],
    server: [
      "...##########...",
      "...#oooooooo#...",
      "...#o+o+ooo*#...",
      "...#oooooooo#...",
      "...##########...",
      "...#oooooooo#...",
      "...#o+o+ooo*#...",
      "...#oooooooo#...",
      "...##########...",
      "...#oooooooo#...",
      "...#o+o+ooo*#...",
      "...#oooooooo#...",
      "...##########...",
      "....#......#....",
      "...###....###..."
    ],
    packet: [
      "########",
      "##oooo##",
      "#o#oo#o#",
      "#oo##oo#",
      "#oooooo#",
      "########"
    ],
    page: [
      "#####.",
      "#ooo##",
      "#o++o#",
      "#oooo#",
      "#o++o#",
      "#oooo#",
      "######"
    ],
    cpp: [
      ".......####.......",
      ".....########.....",
      "...############...",
      ".################.",
      ".###oooo#########.",
      ".##oo##oo########.",
      ".#oo#############.",
      ".#oo######+###+##.",
      ".#oo#####+++#+++#.",
      ".#oo######+###+##.",
      ".##oo##oo########.",
      ".###oooo#########.",
      ".################.",
      "...############...",
      ".....########.....",
      ".......####......."
    ],
    hammer: [
      "................",
      "...##########...",
      "...##########...",
      "...#++++++++#...",
      "...##########...",
      ".......##.......",
      ".......##.......",
      ".......##.......",
      ".......##.......",
      ".......##.......",
      ".......##.......",
      ".......##.......",
      "......####......",
      "......####......"
    ],
    gear: [
      "................",
      ".......##.......",
      "...#..####..#...",
      "..############..",
      "...##########...",
      "...###....###...",
      "..###......###..",
      ".####......####.",
      ".####......####.",
      "..###......###..",
      "...###....###...",
      "...##########...",
      "..############..",
      "...#..####..#...",
      ".......##......."
    ],
    branch: [
      "....##..........",
      "...#++#.........",
      "...#++#....##...",
      "....##....#++#..",
      "....#.....#++#..",
      "....#......##...",
      "....#......#....",
      "....#.....#.....",
      "....#....#......",
      "....#..##.......",
      "....###.........",
      "....##..........",
      "...#++#.........",
      "...#++#.........",
      "....##.........."
    ],
    penguin: [
      "......####......",
      ".....######.....",
      ".....#o##o#.....",
      ".....##++##.....",
      "....##oooo##....",
      "....#oooooo#....",
      "...##oooooo##...",
      "...#oooooooo#...",
      "...#oooooooo#...",
      "...##oooooo##...",
      "....##oooo##....",
      "...++######++...",
      "..+++......+++.."
    ],
    padlock: [
      ".....######.....",
      "....##....##....",
      "....#......#....",
      "....#......#....",
      "....#......#....",
      "..############..",
      "..#++++++++++#..",
      "..#++++##++++#..",
      "..#++++##++++#..",
      "..#+++++#++++#..",
      "..#++++++++++#..",
      "..############.."
    ],
    stopwatch: [
      "......####......",
      ".......##.......",
      ".....######.....",
      "....##....##....",
      "...#........#...",
      "..#.....+....#..",
      "..#.....+....#..",
      "..#.....+++..#..",
      "..#..........#..",
      "..#..........#..",
      "...#........#...",
      "....##....##....",
      ".....######....."
    ],
    magnifier: [
      "...######.......",
      "..#......#......",
      ".#..+..+..#.....",
      ".#...++...#.....",
      ".#..++++..#.....",
      ".#...++...#.....",
      "..#......#......",
      "...######.##....",
      "..........###...",
      "...........###..",
      "............###.",
      ".............##."
    ],
    editor: [
      "################",
      "#oooooooooooooo#",
      "################",
      "#..............#",
      "#.+++..####....#",
      "#...+++..###...#",
      "#.+++..#####...#",
      "#..............#",
      "#.####..++.....#",
      "#..............#",
      "#..............#",
      "################"
    ],
    window: [
      "################",
      "#oooooooooo#+#+#",
      "################",
      "#......##......#",
      "#......##......#",
      "#......##......#",
      "################",
      "#......##......#",
      "#......##......#",
      "#......##......#",
      "#......##......#",
      "################"
    ],
    snake: [
      "................",
      "...........###..",
      "..........#o#o#.",
      "..........#ooo#+",
      "...........#o#.+",
      "..####....#o#...",
      ".#oooo#..#o#....",
      "#o####o##o#.....",
      "#o#..#oooo#.....",
      ".#....####......",
      "................",
      "................"
    ],
    cup: [
      ".....+..+..+....",
      "....+..+..+.....",
      "................",
      "..##########....",
      "..#oooooooo####.",
      "..#oooooooo#..#.",
      "..#oooooooo#..#.",
      "..#oooooooo####.",
      "...#oooooo#.....",
      "....######......",
      ".############...",
      "................"
    ],
    clang: [
      "................",
      ".....######.....",
      "....#oooooo#....",
      "...#oo####oo#...",
      "...#oo#..#++#...",
      "...#oo#..####...",
      "...#oo#.........",
      "...#oo#..####...",
      "...#oo#..#++#...",
      "...#oo####oo#...",
      "....#oooooo#....",
      ".....######....."
    ],
    question: [
      ".....######.....",
      "....##....##....",
      "....##....##....",
      "..........##....",
      ".........##.....",
      "........##......",
      ".......##.......",
      ".......##.......",
      "................",
      ".......##.......",
      ".......##......."
    ]
  };
  var CLASS = { "#": "c1", "+": "c2", "o": "c3", "*": "c4" };

  function pixelSvg(rows, scale) {
    var w = rows[0].length, h = rows.length, out = "";
    for (var y = 0; y < h; y++) {
      var row = rows[y], x = 0;
      while (x < w) {
        var ch = row[x];
        if (ch === "." || !CLASS[ch]) { x++; continue; }
        var run = 1;
        while (x + run < w && row[x + run] === ch) run++;
        out += '<rect class="' + CLASS[ch] + '" x="' + x + '" y="' + y + '" width="' + run + '" height="1"/>';
        x += run;
      }
    }
    return '<svg viewBox="0 0 ' + w + " " + h + '" width="' + w * scale + '" height="' + h * scale +
      '" aria-hidden="true" focusable="false">' + out + "</svg>";
  }
  function paint(el) {
    var art = ART[el.getAttribute("data-pix")];
    if (art) el.innerHTML = pixelSvg(art, Number(el.getAttribute("data-scale")) || 3);
  }
  document.querySelectorAll("[data-pix]").forEach(paint);

  /* ---------- theme ----------
     The browser cross-fades a snapshot of the old theme into the new one
     (see .theme-vt in style.css). Without View Transitions it switches at once. */
  var toggle = document.getElementById("theme-toggle");
  if (toggle) {
    toggle.checked = root.getAttribute("data-theme") === "dark";
    toggle.addEventListener("change", function () {
      var theme = toggle.checked ? "dark" : "light";
      var apply = function () {
        root.setAttribute("data-theme", theme);
        try { localStorage.setItem("theme", theme); } catch (e) {}
      };
      if (reduce || !document.startViewTransition) { apply(); return; }
      root.classList.add("theme-vt");
      document.startViewTransition(apply).finished
        .catch(function () {})
        .then(function () { root.classList.remove("theme-vt"); });
    });
  }

  /* ---------- the menu on small screens ----------
     A phone has room in the top bar for Contact and the theme switch only, so
     the other links move into a panel that drops down under the bar. They are
     the same elements, moved rather than copied, so the underline that follows
     the section you're reading still works; on a wider screen they move back. */
  var navRight = document.querySelector(".topnav .right"), siteHead = document.querySelector(".site-head");
  var tucked = navRight ? Array.prototype.filter.call(navRight.querySelectorAll(".navlink"), function (a) { return !a.classList.contains("keep"); }) : [];
  if (tucked.length && siteHead && window.matchMedia) {
    var small = window.matchMedia("(max-width: 34rem)");
    var keepLink = navRight.querySelector(".navlink.keep");
    var menuBtn = document.createElement("button");
    menuBtn.type = "button";
    menuBtn.className = "key menu-key";
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.setAttribute("aria-controls", "site-menu");
    menuBtn.setAttribute("aria-label", "Menu");
    menuBtn.innerHTML = '<span class="button_top"><svg viewBox="0 0 9 7" aria-hidden="true">' +
      '<path class="m-bars" d="M0 0h9v1H0zM0 3h9v1H0zM0 6h9v1H0z"/>' +
      '<path class="m-close" d="M1 0h1v1H1zM7 0h1v1H7zM2 1h1v1H2zM6 1h1v1H6zM3 2h1v1H3zM5 2h1v1H5zM4 3h1v1H4zM3 4h1v1H3zM5 4h1v1H5zM2 5h1v1H2zM6 5h1v1H6zM1 6h1v1H1zM7 6h1v1H7z"/></svg></span>';
    navRight.appendChild(menuBtn);
    var panel = document.createElement("nav");
    panel.id = "site-menu";
    panel.className = "site-menu";
    panel.setAttribute("aria-label", "Menu");
    var list = document.createElement("div");
    list.className = "wrap site-menu-links";
    panel.appendChild(list);
    siteHead.appendChild(panel);
    var menuOpen = false;
    var setMenu = function (open, refocus) {
      menuOpen = open;
      menuBtn.setAttribute("aria-expanded", String(open));
      siteHead.classList.toggle("menu-open", open);
      if (!open && refocus) menuBtn.focus();
    };
    var placeLinks = function () {
      if (small.matches) tucked.forEach(function (a) { list.appendChild(a); });
      else {
        tucked.forEach(function (a) { navRight.insertBefore(a, keepLink); });
        setMenu(false);
      }
    };
    placeLinks();
    if (small.addEventListener) small.addEventListener("change", placeLinks); else small.addListener(placeLinks);
    menuBtn.addEventListener("click", function () { setMenu(!menuOpen); });
    list.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("click", function (e) { if (menuOpen && !siteHead.contains(e.target)) setMenu(false); });
    document.addEventListener("keydown", function (e) { if (menuOpen && e.key === "Escape") setMenu(false, true); });
  }

  /* ---------- scrolling: the top bar's hairline and the back-to-top button ----------
     Neither listens to scroll events. Two invisible markers sit at the top of the
     page, and the browser reports when they leave the screen; reading the scroll
     position on every scroll event would make it lay the page out again each time. */
  var lenis = null;
  var head = document.querySelector(".site-head");
  var toTop = document.createElement("button");
  toTop.type = "button";
  toTop.className = "key to-top";
  toTop.setAttribute("aria-label", "Back to the top");
  toTop.title = "Back to the top";
  toTop.innerHTML = '<span class="button_top"><svg viewBox="0 0 9 9" aria-hidden="true">' +
    '<path d="M4 1h1v1h1v1h1v1h1v1H6v3H3V5H1V4h1V3h1V2h1z"/></svg></span>';
  document.body.appendChild(toTop);
  toTop.addEventListener("click", function () {
    var land = function () {
      var home = document.querySelector(".home-key");
      if (home) home.focus({ preventScroll: true }); /* keyboard users carry on from the top */
    };
    if (lenis) lenis.scrollTo(0, { duration: 1.1, onComplete: land });
    else { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); land(); }
  });
  var marker = function (height) {
    var m = document.createElement("div");
    m.setAttribute("aria-hidden", "true");
    m.style.cssText = "position:absolute;top:0;left:0;width:1px;pointer-events:none;visibility:hidden;height:" + height;
    document.body.appendChild(m);
    return m;
  };
  if ("IntersectionObserver" in window) {
    var nearTop = marker("8px"), firstScreen = marker("110vh");
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (head) head.classList.toggle("scrolled", !e.isIntersecting);
      });
    }).observe(nearTop);
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { toTop.classList.toggle("on", !e.isIntersecting); });
    }).observe(firstScreen);

    /* animations in parts of the page you can't see are paused (see .offscreen) */
    var offWatch = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle("offscreen", !e.isIntersecting); });
    });
    document.querySelectorAll(".hero, .status.live, .term").forEach(function (el) { offWatch.observe(el); });

    /* the top bar underlines the section you're reading: whichever one crosses
       a line 40% of the way down the screen */
    var spy = new Map();
    document.querySelectorAll('.topnav a[href^="#"], .site-menu a[href^="#"]').forEach(function (a) {
      var target = document.querySelector(a.getAttribute("href"));
      if (!target) return;
      if (target.classList.contains("project")) {
        document.querySelectorAll(".project").forEach(function (p) { spy.set(p, a); });
      } else spy.set(target, a);
    });
    /* sections with no link of their own clear the underline */
    document.querySelectorAll(".hero, .intro, .facts, .log").forEach(function (el) { if (!spy.has(el)) spy.set(el, null); });
    if (spy.size) {
      var current = null;
      var spyWatch = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          var link = spy.get(e.target);
          if (link === current) return;
          if (current) current.removeAttribute("aria-current");
          if (link) link.setAttribute("aria-current", "location");
          current = link;
        });
      }, { rootMargin: "-40% 0px -59% 0px" });
      spy.forEach(function (link, el) { spyWatch.observe(el); });
    }
  }

  /* ---------- starfield (idea and animation from Uiverse.io by jaykdoe, MIT) ---------- */
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function starShadows(count, seed) {
    var r = rng(seed), parts = [];
    for (var i = 0; i < count; i++) parts.push(Math.floor(r() * 2000) + "px " + Math.floor(r() * 1200) + "px");
    return parts.join(","); /* no colour: the stars take the theme's colour */
  }
  var skies = document.querySelectorAll(".sky");
  if (skies.length) {
    var layers = [starShadows(130, 7), starShadows(40, 21), starShadows(16, 42)];
    var skyWatch = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle("paused", !e.isIntersecting); });
    }) : null;
    skies.forEach(function (sky) {
      sky.innerHTML = '<i class="s1"></i><i class="s2"></i><i class="s3"></i>';
      var stars = sky.querySelectorAll("i");
      for (var i = 0; i < 3; i++) stars[i].style.setProperty("--s", layers[i]);
      if (skyWatch) skyWatch.observe(sky);
    });
  }

  /* ---------- smooth scroll (Lenis) ---------- */
  if (!reduce && window.Lenis) {
    lenis = new window.Lenis({ autoRaf: true, anchors: true });
  }

  /* ---------- reveal on scroll ---------- */
  var reveals = document.querySelectorAll(".reveal");
  if (reduce || !("IntersectionObserver" in window)) {
    reveals.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  }

  /* ---------- the timing bar ---------- */
  function fmt(ms) { return ms < 10 ? ms.toFixed(1) : String(Math.round(ms)); }

  function drawTiming(n, headline, delay) {
    delay = delay || 0;
    var bar = document.getElementById("bar");
    if (!bar || !n || !n.responseEnd) return null;
    var tlsStart = n.secureConnectionStart > 0 ? n.secureConnectionStart : n.connectEnd;
    var phases = [
      ["lookup", "Finding the server", n.domainLookupStart, n.domainLookupEnd],
      ["connect", "Opening a connection", n.connectStart, tlsStart],
      ["tls", "TLS handshake", tlsStart, n.connectEnd],
      ["wait", "Waiting for the reply", n.requestStart, n.responseStart],
      ["receive", "Receiving the page", n.responseStart, n.responseEnd]
    ].filter(function (p) { return p[3] - p[2] > 0.05; });
    if (!phases.length) return null;
    /* start at the first thing that took time, so a reused connection doesn't leave a blank stretch */
    var t0 = phases[0][2], total = n.responseEnd - t0;
    if (total <= 0) return null;

    var legend = document.getElementById("legend"), DRAW = 1600, tls = 0;
    bar.classList.remove("drawn");
    bar.innerHTML = "";
    legend.innerHTML = "";
    phases.forEach(function (p, i) {
      var len = p[3] - p[2];
      if (p[0] === "tls") tls = len;
      var seg = document.createElement("span");
      seg.className = "seg c-" + p[0];
      seg.style.left = ((p[2] - t0) / total * 100) + "%";
      seg.style.width = "max(4px, " + (len / total * 100) + "%)";
      seg.style.transitionDelay = Math.round((p[2] - t0) / total * DRAW * 0.8) + "ms";
      seg.style.transitionDuration = Math.max(500, Math.round(len / total * DRAW)) + "ms";
      bar.appendChild(seg);
      var li = document.createElement("li");
      li.style.animationDelay = (delay + 150 + i * 90) + "ms";
      li.innerHTML = '<i class="c-' + p[0] + '"></i>' + p[1] + '<span class="ms">' + fmt(len) + " ms</span>";
      legend.appendChild(li);
    });

    document.getElementById("visit-head").innerHTML = headline.replace("%", "<b>" + fmt(total) + " ms</b>");
    bar.hidden = false;
    void bar.offsetWidth; /* restart the draw */
    if (delay) setTimeout(function () { bar.classList.add("drawn"); }, delay);
    else requestAnimationFrame(function () { bar.classList.add("drawn"); });
    return { tls: tls };
  }

  function setNote(tls, firstVisit) {
    var note = document.getElementById("visit-note");
    if (!note) return;
    var link = note.getAttribute("data-link");
    var text = tls > 0
      ? "The handshake was done by one of my server’s worker threads, before it read a single byte of your request."
      : firstVisit
        ? "Your browser reused a connection it already had open, so there was no handshake this time."
        : "That one reused the open connection, so there was no handshake: the bar is the server reading your request and sending the page.";
    note.innerHTML = text + (link ? ' <a href="' + link + '">What happens in each step</a>' : "");
  }

  /* the packet: glides to the server and comes back as a page */
  var packet = document.getElementById("packet");
  var GLIDE = "cubic-bezier(0.65, 0, 0.35, 1)";
  function sendPacket() {
    if (!packet || reduce || !packet.animate) return Promise.resolve();
    var dist = Math.max(0, packet.parentElement.clientWidth - packet.offsetWidth);
    packet.setAttribute("data-pix", "packet"); paint(packet);
    packet.getAnimations().forEach(function (a) { a.cancel(); });
    return packet.animate(
      [{ transform: "translate(0, -50%)" }, { transform: "translate(" + dist + "px, -50%)" }],
      { duration: 1100, easing: GLIDE, fill: "forwards" }).finished
      .then(function () {
        return packet.animate([{ opacity: 1, transform: "translate(" + dist + "px, -50%)" }, { opacity: 0, transform: "translate(" + dist + "px, -50%) scale(0.6)" }],
          { duration: 260, easing: "ease-in", fill: "forwards" }).finished;
      }).then(function () {
        packet.setAttribute("data-pix", "page"); paint(packet);
        return packet.animate(
          [{ opacity: 0, transform: "translate(" + dist + "px, -50%) scale(0.6)" },
           { opacity: 1, transform: "translate(" + (dist * 0.92) + "px, -50%) scale(1)", offset: 0.15 },
           { opacity: 1, transform: "translate(0, -50%) scale(1)" }],
          { duration: 1100, easing: GLIDE, fill: "forwards" }).finished;
      });
  }

  /* everything is laid out at once, before the hero shows, so nothing below it
     moves later; only the drawing waits (the bar fills, the legend fades in) */
  function firstDraw(delay) {
    var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (location.protocol !== "https:" || !nav) return;
    var r = drawTiming(nav, document.getElementById("visit-head").getAttribute("data-headline") || "This page took % to reach you.", delay);
    if (r) setNote(r.tls, true);
    setTimeout(sendPacket, delay);
  }

  /* ---------- the page-load moment ----------
     Wait for the fonts (so nothing jumps when they swap in), then let the hero
     rise in order, then draw this visit's timings. */
  var hero = document.querySelector(".hero");
  var started = false;
  function start() {
    if (started) return;
    started = true;
    if (document.getElementById("bar")) firstDraw(reduce ? 0 : 650);
    if (hero) hero.classList.add("ready");
  }
  function whenLoaded(fn) {
    if (document.readyState === "complete") fn();
    else window.addEventListener("load", fn);
  }
  if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise(function (ok) { setTimeout(ok, 1500); })])
      .then(function () { whenLoaded(function () { requestAnimationFrame(start); }); });
  } else {
    whenLoaded(start);
  }

  /* "Send another request": a real request to the server, timed the same way */
  var again = document.getElementById("again");
  if (again) {
    again.addEventListener("click", function () {
      if (again.disabled) return;
      again.disabled = true;
      var url = location.pathname + "?again=" + Date.now(); /* the server ignores the query string */
      var trip = sendPacket();
      fetch(url, { cache: "no-store" }).then(function (res) { return res.text(); }).then(function () {
        var entries = performance.getEntriesByName(new URL(url, location.href).href);
        var r = drawTiming(entries[entries.length - 1], "That request took %.");
        if (r) setNote(r.tls, false);
      }).catch(function () {}).then(function () { return trip; })
        .then(function () { again.disabled = false; });
    });
  }

  /* ---------- live request and response details ---------- */
  document.querySelectorAll("[data-r]").forEach(function (s) {
    var v = { path: location.pathname, host: location.host, ua: navigator.userAgent }[s.getAttribute("data-r")];
    if (v) s.textContent = v;
  });
  var slots = document.querySelectorAll("[data-h]");
  if (slots.length) {
    fetch(location.pathname, { method: "HEAD", cache: "no-store" }).then(function (r) {
      slots.forEach(function (s) {
        var v = r.headers.get(s.getAttribute("data-h"));
        if (v) s.textContent = v;
      });
    }).catch(function () {});
  }

  /* ---------- the search engine replay ----------
     The terminal holds the finished output, so it reads fine without JS or
     with reduced motion. Otherwise it plays the run once when it scrolls into
     view: commands are typed, the progress bar fills, results come in. */
  var demo = document.getElementById("search-demo");
  if (demo && !reduce && "IntersectionObserver" in window) {
    var lines = demo.querySelectorAll(".t-l");
    var replay = demo.querySelector(".term-replay");
    var barEl = demo.querySelector(".t-bar");
    var BAR_DONE = barEl.textContent;
    var typed = demo.querySelectorAll(".t-type");
    typed.forEach(function (t) { t.setAttribute("data-full", t.textContent); });
    var run = 0;

    var wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
    var typeInto = function (el, id) {
      var full = el.getAttribute("data-full"), i = 0;
      el.textContent = "";
      el.classList.add("caret");
      return new Promise(function (ok) {
        (function next() {
          if (id !== run) return ok();
          if (i >= full.length) { el.classList.remove("caret"); return ok(); }
          el.textContent = full.slice(0, ++i);
          setTimeout(next, 45 + Math.random() * 45);
        })();
      });
    };
    var fillBar = function (id) {
      var t0 = performance.now(), DUR = 1300;
      return new Promise(function (ok) {
        (function frame(now) {
          if (id !== run) return ok();
          var k = Math.min(1, (now - t0) / DUR), e = 1 - Math.pow(1 - k, 2);
          var n = Math.round(e * 30), docs = Math.round(e * 10000);
          barEl.textContent = "[" + "#".repeat(n) + " ".repeat(30 - n) + "] " +
            String(Math.round(e * 100)).padStart(3) + "%  " + String(docs).padStart(5) + " / 10000";
          if (k < 1) requestAnimationFrame(frame); else { barEl.textContent = BAR_DONE; ok(); }
        })(t0);
      });
    };

    var play = function () {
      var id = ++run;
      replay.classList.remove("on");
      demo.classList.add("playing");
      lines.forEach(function (l) { l.classList.remove("shown"); });
      typed.forEach(function (t) { t.textContent = ""; });
      var show = function (i) { if (id === run) lines[i].classList.add("shown"); };
      var p = wait(250);
      lines.forEach(function (line, i) {
        p = p.then(function () {
          if (id !== run) return;
          show(i);
          var t = line.querySelector(".t-type");
          if (t) return typeInto(t, id).then(function () { return wait(260); });
          if (line.querySelector(".t-bar")) return fillBar(id).then(function () { return wait(150); });
          return wait(i > 6 ? 110 : 200);
        });
      });
      p.then(function () { if (id === run) { replay.hidden = false; replay.classList.add("on"); } });
    };

    var seen = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { seen.disconnect(); play(); }
    }, { threshold: 0.45 });
    demo.classList.add("playing"); /* hide the lines until it plays */
    seen.observe(demo);
    replay.addEventListener("click", play);
  }

  /* ---------- copy the email address ---------- */
  document.querySelectorAll(".copy-mail").forEach(function (btn) {
    var msg = btn.querySelector(".copy-msg"), timer = null;
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy");
      var done = function (ok) {
        msg.textContent = ok ? "Copied" : "Select and copy it";
        btn.classList.add("copied");
        clearTimeout(timer);
        timer = setTimeout(function () { btn.classList.remove("copied"); }, 1800);
        if (!ok) { /* fall back to selecting the address so it can be copied by hand */
          var r = document.createRange(); r.selectNodeContents(btn.querySelector(".copy-addr"));
          var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
        }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else done(false);
    });
  });

  /* ---------- landscape ----------
     A valley under the hero: mountains, hills, forest, a village with a windmill,
     a lake and patchwork fields. Drawn pixel by pixel into a canvas (one canvas
     pixel per art pixel) and scaled up with crisp edges. Day and night come from
     the same seed, so they line up exactly; the theme only chooses which canvas
     shows. Redrawn only when the width changes. */
  var LAND_H = 272, HORIZON = 215; /* hero text stays above row 186 (166 on phones) */
  var LAND = {
    day: {
      orb: "#ffe27a", orbCore: "#fff3b8", orbRim: "#fbf1c8", halo: null, orbShade: null, spot: null, bird: "#5b7584",
      far: ["#8fb2cc", "#a2c1d8", "#bcd6e6", "#d6e8f2"], snow: ["#c4d7e6", "#dde9f3", "#ffffff"], haze: "#cfe5ef",
      mid: ["#6aa294", "#77ad9f", "#8fc2b4", "#a9d3c6"], midSpeck: "#5f9a86",
      hill: ["#5fa070", "#6db37a", "#86c889", "#9fd59d"],
      clump: ["#245c3e", "#2f6f4c", "#3f8a5e", "#55a26d", "#7cc08a"],
      wood: ["#4f8f74", "#5c9e80", "#6aad8a"],
      pine: ["#14432c", "#1d5c39", "#287649", "#3d935d", "#6ab877"],
      leaf: ["#1d5537", "#286d45", "#3a8a53", "#5bad66", "#94cf7c"],
      trunk: ["#3e2b1f", "#5b412e", "#7d5c40", "#9c7a58"],
      water: "#62b8e6", waterDeep: "#4aa2d6", waterLight: "#9ad4f1", shine: "#ffffff", ripple: "#d2eefb", reflect: 0.45,
      sand: ["#cbbb80", "#e2d49c", "#efe3b6"], reed: ["#4f8f45", "#6fae55"], cattail: "#8a5a3c", lily: "#3f9a50", lilyFlower: "#ffc2d6",
      grass: ["#5ea548", "#6fb653", "#80c35e", "#93cf6d", "#b5e08f"],
      wheat: ["#b8923c", "#cfa94c", "#e0c062", "#efd57c", "#f9e9a6"],
      lavender: ["#6e58b8", "#8a74d0", "#a693e2", "#80c35e"],
      path: ["#c2a66c", "#d6bd85", "#e8d49d", "#f2e3b9"],
      wall: ["#cdb995", "#e3d3b6", "#f6ecd8"], beam: "#7a5a3e", stone: ["#7d8784", "#98a19e", "#b5bdba", "#d0d6d3"],
      roofA: ["#8c3b30", "#a8493a", "#c75b48", "#dc7560"], roofB: ["#3d5a7a", "#4b6b8e", "#5d7fa3", "#7697bb"],
      window: "#5aa7d6", windowHi: "#bfe3f7", frame: "#fbf6ea", glow: null, door: ["#5e3f2a", "#8a5a3c"], smoke: "#eef3f5",
      boxFlower: ["#ff7a8a", "#ffd166"],
      mill: ["#c9b99a", "#e0d2b6", "#f2e8d4"], blade: "#6b4c35", sail: "#fbf6ea",
      fence: ["#6b4a2a", "#94693f", "#b8895a", "#d2a774"], picket: ["#cfc6b6", "#f4efe6"],
      flower: ["#ffffff", "#ffb3c7", "#ffe066", "#c7a8ff", "#ff8f8f", "#9fd8ff"], flowerCore: "#ffd23f",
      sheep: ["#b9b4a8", "#e9e6de", "#fbfaf6"], sheepHead: "#3b3530",
      hay: ["#a77f34", "#cfa94c", "#e8c96a"], moss: ["#4f8f3f", "#6aa84f"]
    },
    night: {
      orb: "#efe9d0", orbCore: "#f7f3e2", orbRim: null, halo: "#1d3150", orbShade: "#cfc8ab", spot: "#c4bd9f", bird: null,
      far: ["#111f34", "#15263f", "#1b2f4c", "#22385a"], snow: ["#263a58", "#2f4566", "#3c5579"], haze: "#18293f",
      mid: ["#0e2429", "#112a33", "#15323d", "#1a3a46"], midSpeck: "#0c2025",
      hill: ["#0d2628", "#102c2e", "#143436", "#173c3e"],
      clump: ["#071718", "#0a1e20", "#0d2527", "#112d30", "#163739"],
      wood: ["#0c2124", "#0f272b", "#132f33"],
      pine: ["#04100f", "#071719", "#0a1e21", "#0e272a", "#143236"],
      leaf: ["#051213", "#08191b", "#0c2124", "#112b2e", "#183538"],
      trunk: ["#09080d", "#0f0e15", "#16151e", "#1e1d28"],
      water: "#102e4a", waterDeep: "#0b223a", waterLight: "#173c60", shine: "#f3e6ad", ripple: "#22507e", reflect: 0.5,
      sand: ["#161d21", "#1d262a", "#252f34"], reed: ["#0e2a26", "#133530"], cattail: "#261f2c", lily: "#123029", lilyFlower: "#3a3550",
      grass: ["#0b2425", "#0e2a2b", "#11302f", "#143536", "#183b3b"],
      wheat: ["#1c1d16", "#222319", "#28291f", "#2e2f26", "#36372d"],
      lavender: ["#1b1938", "#211f43", "#28264f", "#11302f"],
      path: ["#1a1e23", "#1f2429", "#252a30", "#2c3238"],
      wall: ["#1e2536", "#252e43", "#2c364d"], beam: "#15141c", stone: ["#151b21", "#1a2128", "#222b33", "#2b353e"],
      roofA: ["#16111c", "#1d1724", "#2a2033", "#352941"], roofB: ["#11161f", "#161d2b", "#1d2638", "#263149"],
      window: "#ffcf5e", windowHi: "#ffe9a8", frame: "#3a3b4a", glow: "#3b3424", door: ["#120f18", "#1a1622"], smoke: null,
      boxFlower: ["#3a2a3e", "#3a3a2e"],
      mill: ["#1d2333", "#242b3d", "#2c3449"], blade: "#121119", sail: "#39415a",
      fence: ["#111118", "#1b1b27", "#22222f", "#2a2a3a"], picket: ["#262a36", "#30354a"],
      flower: ["#2c3a52", "#33405a", "#3a4560", "#3f3a62", "#3a3048", "#2f4460"], flowerCore: "#4a4a3a",
      sheep: ["#2a2f3c", "#363c4c", "#40475a"], sheepHead: "#121119",
      hay: ["#1e1e16", "#2a2a1f", "#333426"], moss: ["#0e2a24", "#11302a"]
    }
  };
  var BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function pack(c) { return ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0; }
  function unpack(v) { return [v & 255, (v >> 8) & 255, (v >> 16) & 255]; }
  function mixc(a, b, t) { return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; }
  function hash2(x, y) { var h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return h - Math.floor(h); }
  function noise1(seed) {
    function h(i) { var v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); }
    return function (x) { var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; };
  }
  function noise2(seed) {
    function h(i, j) { var v = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); }
    return function (x, y) {
      var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      var a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    };
  }
  function fbm(n, x, oct) { var s = 0, a = 1, t = 0; for (var o = 0; o < oct; o++) { s += a * n(x); t += a; x *= 2.07; a *= 0.5; } return s / t; }

  /* Works out every pixel of the valley and returns them; it never touches the page,
     so the same function can run on a background thread (see the worker below). */
  function paintLand(pal, W) {
    var H = LAND_H, Y0 = HORIZON, x, y, i, k, dy, dx;
    var buf = new Uint32Array(W * H);
    var P = {};
    Object.keys(pal).forEach(function (key) {
      var v = pal[key];
      P[key] = v === null ? null : typeof v === "number" ? v : Array.isArray(v) ? v.map(rgb) : rgb(v);
    });
    P.pineFar = P.pine.map(function (c) { return mixc(c, P.haze, 0.4); });
    P.clumpFar = P.clump.map(function (c) { return mixc(c, P.haze, 0.22); });
    var r = rng(11);
    function set(px, py, c) {
      if (!c) return;
      px = (px + 0.5) | 0; py = (py + 0.5) | 0;
      if (px < 0 || py < 0 || px >= W || py >= H) return;
      var v = c._p;
      if (v === undefined) v = c._p = pack(c); /* each colour is packed once */
      buf[py * W + px] = v;
    }
    function rect(px, py, w, h, c) { for (var j = 0; j < h; j++) for (var q = 0; q < w; q++) set(px + q, py + j, c); }
    function get(px, py) { px = Math.max(0, Math.min(W - 1, Math.round(px))); py = Math.max(0, Math.min(H - 1, Math.round(py))); return buf[py * W + px]; }
    function bay(px, py) { return BAYER[((py % 4) + 4) % 4][((px % 4) + 4) % 4] / 16; }
    function dith(px, py, t) { return bay(px, py) < t; }
    /* a shaded ball lit from the upper right; R has at least 3 tones, darkest first */
    function ball(cx, cy, rad, R, lo) {
      lo = lo || 0;
      var n = R.length - 1;
      for (var j = -rad; j <= rad; j++) for (var q = -rad; q <= rad; q++) {
        if (q * q + j * j > rad * rad + rad * 0.6) continue;
        var s = (q * 0.6 - j * 0.8) / Math.max(1, rad) + (bay(cx + q, cy + j) - 0.5) * 0.35;
        var t = s > 0.6 ? n : s > 0.15 ? n - 1 : s > -0.4 ? Math.max(lo, n - 2) : lo;
        set(cx + q, cy + j, R[t]);
      }
    }
    /* a pine with layered branch tiers and drooping tips */
    function pine(px, base, h, R) {
      var tiers = Math.max(2, Math.round(h / 5)), top = base - 2 - h;
      set(px, base, P.trunk[1]); set(px, base - 1, P.trunk[1]); set(px, base - 2, P.trunk[0]);
      for (var j = 0; j < h; j++) {
        var tf = j / h, tierPos = (j * tiers / h) % 1;
        var half = Math.round((0.6 + tf * Math.min(6, h * 0.3)) * (0.45 + 0.55 * tierPos));
        var y2 = top + j;
        for (var q = -half; q <= half; q++) {
          var s = half ? q / half : 0, tone = s < -0.6 ? 1 : s < 0.15 ? 2 : s < 0.7 ? 3 : 4;
          if (q === -half && half > 1) tone = 0;
          if (tone === 4 && hash2(px + q, y2) < 0.5) tone = 3;
          if (tone === 2 && hash2(px + q * 3, y2) < 0.12) tone = 1;
          set(px + q, y2, R[tone]);
        }
        if (tierPos > 0.78 && half > 1) for (q = -half + 1; q <= half; q += 2) set(px + q, y2 + 1, R[q < 0 ? 1 : 2]);
      }
    }
    /* a leafy tree: a curved trunk with branches, and a crown of large shaded
       clumps, the back ones in shadow and the front ones catching the light */
    function clumpTree(cx, base, size, rr) {
      var R = P.leaf, T = P.trunk;
      var th = Math.round(size * (size > 10 ? 1.2 : 1.05)), tw = Math.max(1, Math.round(size / 5));
      function trunkRow(j) {
        var t = j / th, w = Math.max(1, Math.round(tw * (1 - 0.35 * t)) + (j < 2 && size > 8 ? 2 : 0));
        return { x0: Math.round(cx + Math.sin(t * 2.4 + cx * 0.1) * size * 0.07 - w / 2), w: w };
      }
      for (var j = 0; j <= th; j++) {
        var tr2 = trunkRow(j);
        for (var q = 0; q < tr2.w; q++) {
          var c = q === 0 ? T[0] : (q === tr2.w - 1 && tr2.w > 2) ? T[3] : (q === tr2.w - 2 && tr2.w > 3) ? T[2] : T[1];
          if (tr2.w > 2 && q > 0 && hash2(tr2.x0 + q, (base - j) * 0.5) < 0.14) c = T[0];
          set(tr2.x0 + q, base - j, c);
        }
      }
      if (size > 10) [[-tw - 1, 0], [-tw - 2, 1], [tw + 1, 0], [tw + 2, 1], [-tw - 3, 1], [tw + 3, 1]].forEach(function (p) { set(cx + p[0], base + p[1] - 1, T[0]); });
      var crownY = base - th - Math.round(size * (size > 10 ? 0.3 : 0.22));
      var branches = [];
      if (size > 8) for (var b = 0; b < 5; b++) {
        var dir = b % 2 ? 1 : -1, by = base - Math.round(th * (0.62 + b * 0.08)), len = Math.round(size * (0.4 + rr() * 0.3));
        branches.push([dir, by, len]);
      }
      function drawBranches() {
        branches.forEach(function (br) {
          for (var q2 = 0; q2 < br[2]; q2++) {
            var bx = cx + br[0] * q2, byy = br[1] - Math.round(q2 * 0.8);
            set(bx, byy, T[q2 < br[2] / 2 ? 2 : 1]);
            if (q2 < br[2] * 0.6) set(bx, byy + 1, T[0]);
          }
        });
      }
      var clumps = [], N = Math.round(4 + size * (size > 10 ? 1.0 : 1.1));
      for (var m = 0; m < N; m++) {
        var a = rr() * Math.PI * 2, d = Math.sqrt(rr()), cr = Math.max(1.2, size * (size > 10 ? 0.26 + rr() * 0.12 : 0.2 + rr() * 0.14));
        clumps.push({ x: cx + Math.cos(a) * d * size * (size > 10 ? 1.1 : 0.95), y: crownY + Math.sin(a) * d * size * (size > 10 ? 0.62 : 0.5), r: cr, back: rr() < 0.4 });
      }
      clumps.forEach(function (c) { disk(c.x, c.y + 1, c.r + 1, R[0]); });
      clumps.filter(function (c) { return c.back; }).forEach(function (c) { leafClump(c, -1); });
      drawBranches();
      clumps.filter(function (c) { return !c.back; }).sort(function (a2, b2) { return a2.y - b2.y; }).forEach(function (c) { leafClump(c, 0); });
    }
    function disk(cx, cy, rad, c) {
      for (var j = -Math.ceil(rad); j <= Math.ceil(rad); j++) for (var q = -Math.ceil(rad); q <= Math.ceil(rad); q++)
        if (q * q + j * j <= rad * rad) set(cx + q, cy + j, c);
    }
    function leafClump(c, shift) {
      var R = P.leaf, Rr = Math.ceil(c.r);
      for (var j = -Rr; j <= Rr; j++) for (var q = -Rr; q <= Rr; q++) {
        var dd = (q * q + j * j) / (c.r * c.r);
        if (dd > 1) continue;
        var px = Math.round(c.x + q), py = Math.round(c.y + j);
        if (dd > 0.72 && hash2(px, py) < 0.3) continue;
        var s = (q * 0.6 - j * 0.8) / c.r + (bay(px, py) - 0.5) * 0.28;
        var tone = s > 0.62 ? 4 : s > 0.28 ? 3 : s > -0.22 ? 2 : 1;
        if (tone === 4 && (shift < 0 || hash2(px * 0.7, py * 1.9) < 0.35)) tone = 3;
        if (dd > 0.6 && s < -0.35) tone = 0;
        tone += shift;
        var hs = hash2(px * 1.3, py * 0.7);
        if (hs < 0.07) tone -= 1; else if (hs > 0.94) tone += 1;
        set(px, py, R[Math.max(0, Math.min(4, tone))]);
      }
    }
    function windowAt(px, py, w, h) {
      if (P.glow) for (var j = -1; j <= h; j++) for (var q = -1; q <= w; q++)
        if ((q < 0 || j < 0 || q >= w || j >= h) && dith(px + q, py + j, 0.55)) set(px + q, py + j, P.glow);
      rect(px, py, w, h, P.window);
      if (w >= 3 && h >= 3) { rect(px + Math.floor(w / 2), py, 1, h, P.frame); rect(px, py + Math.floor(h / 2), w, 1, P.frame); }
      set(px + w - 1, py, P.windowHi);
      rect(px - 1, py + h, w + 2, 1, P.frame);
      if (!P.glow) for (var q2 = 0; q2 < w + 2; q2++) set(px - 1 + q2, py + h + 1, q2 % 2 ? P.boxFlower[0] : P.grass[2]);
    }
    function rock(cx, cy, rad) {
      ball(cx, cy, rad, P.stone);
      for (var q = -rad; q <= rad; q++) if (hash2(cx + q, cy) < 0.55) set(cx + q, cy - Math.round(Math.sqrt(Math.max(0, rad * rad - q * q))), P.moss[q > 0 ? 1 : 0]);
    }

    /* sun or moon, with birds by day */
    var ox = Math.round(W * 0.8), oy = 58;
    for (dy = -16; dy <= 16; dy++) for (dx = -16; dx <= 16; dx++) {
      var d = Math.sqrt(dx * dx + dy * dy), oc = null;
      if (d <= 7.5) {
        oc = P.orb;
        if (P.orbShade && dx < -1 && dith(ox + dx, oy + dy, (-dx - 1) / 6)) oc = P.orbShade;
        if (!P.orbShade && d < 4.5 && dx > -3 && dy < 2) oc = P.orbCore;
      } else if (P.orbRim && d <= 10.5) { if (dith(ox + dx, oy + dy, 1 - (d - 7.5) / 3.5)) oc = P.orbRim; }
      else if (P.halo && d <= 15.5 && dith(ox + dx, oy + dy, (1 - (d - 7.5) / 8) * 0.6)) oc = P.halo;
      set(ox + dx, oy + dy, oc);
    }
    if (P.spot) [[-3, -2, 2], [2, 1, 2], [1, -4, 1], [-1, 3, 1], [4, -2, 1]].forEach(function (s) { rect(ox + s[0], oy + s[1], s[2], s[2], P.spot); });
    if (P.bird) [[22, 34], [29, 39], [15, 42], [48, 24], [55, 28]].forEach(function (b) {
      [[-2, 1], [-1, 0], [0, 1], [1, 0], [2, 1]].forEach(function (q) { set(ox + b[0] + q[0], b[1] + q[1], P.bird); });
    });

    /* mountain ranges: each peak has a lit side and a shadow side split along a
       wavy spine, rock streaks run down the slopes, snow caps the high peaks */
    var n1 = noise1(1.7), n2 = noise1(4.2), n3 = noise1(8.9), t2a = noise2(3.1), t2b = noise2(6.6);
    function peaks(seed, yMin, yMax, sMin, sMax) {
      var rr = rng(seed), list = [], px = -70;
      while (px < W + 70) { list.push({ x: px, y: yMin + rr() * (yMax - yMin), s: sMin + rr() * (sMax - sMin), w: rr() }); px += 45 + rr() * 75; }
      return list;
    }
    function ridgeAt(list, px, n, amp) {
      var best = 1e9, owner = list[0];
      for (var q = 0; q < list.length; q++) {
        var p = list[q], h = p.y + Math.abs(px - p.x) * p.s * (px < p.x ? 1.12 : 0.92);
        if (h < best) { best = h; owner = p; }
      }
      return { y: Math.round(best + amp * (fbm(n, px * 0.09, 3) - 0.5)), p: owner };
    }
    function paintRange(list, n, amp, R, snow, hazeFrom, speck) {
      for (x = 0; x < W; x++) {
        var rd = ridgeAt(list, x, n, amp), p = rd.p;
        for (y = Math.max(0, rd.y); y < Y0; y++) {
          var dy2 = y - p.y, spine = p.x + Math.sin(dy2 * 0.12 + p.w * 6) * 3 + dy2 * (p.w - 0.5) * 0.5;
          var lit = x > spine;
          var streak = t2a((x - (lit ? -1 : 1) * y * 0.55) * 0.22, y * 0.045 + p.w * 9);
          var c = lit ? (streak > 0.7 ? R[2] : R[3]) : (streak > 0.72 ? R[2] : streak < 0.25 ? R[0] : R[1]);
          if (Math.abs(x - spine) < 1.5 && dith(x, y, 0.5)) c = R[2];
          if (y === rd.y) c = lit ? R[3] : R[2];
          if (snow && p.y < 120) {
            var line = p.y + 15 + 9 * t2b(x * 0.12, y * 0.05) + (lit ? 4 : 0);
            if (y < line) { c = lit ? snow[2] : snow[1]; if (streak > 0.66) c = snow[0]; }
            else if (y < line + 3 && dith(x, y, 0.35)) c = lit ? snow[1] : snow[0];
          }
          if (speck && y > rd.y + 4 && t2b(x * 0.9, y * 0.9) > 0.7 && dith(x, y, 0.6)) c = speck;
          if (y > hazeFrom && dith(x, y, (y - hazeFrom) / (Y0 - hazeFrom + 6))) c = P.haze;
          set(x, y, c);
        }
      }
    }
    paintRange(peaks(101, 76, 128, 0.55, 1.0), n1, 6, P.far, P.snow, 172);
    paintRange(peaks(202, 132, 162, 0.35, 0.7), n3, 4, P.mid, null, 196, P.midSpeck);

    /* rolling hills with patches of forest */
    function hillR(px) { return Math.round(189 - 24 * fbm(n2, px * 0.017 + 1, 3)); }
    for (x = 0; x < W; x++) {
      var htop = hillR(x), sl = hillR(x + 4) - hillR(x - 4);
      for (y = htop; y < Y0; y++) {
        var hd = y - htop, tex = t2a(x * 0.06, y * 0.3);
        var hc = sl > 0 ? P.hill[3] : sl < -1 ? P.hill[1] : P.hill[2];
        if (hd > 4 && !dith(x, y, Math.max(0, 1 - (hd - 4) / 6))) hc = P.hill[2];
        if (tex > 0.68) hc = P.hill[sl > 0 ? 2 : 0];
        set(x, y, hc);
      }
    }
    var fr = rng(41);
    for (x = 0; x < W; x += 2) {
      var fa = fr(), fb = fr(), fc2 = fr();
      if (n3(x * 0.03 + 2) < 0.47) continue;
      var ht2 = hillR(x);
      ball(x + Math.round(fa * 2), ht2 + 1 + Math.round(fb * 2), 2 + Math.round(fc2 * 1.4), P.clumpFar, 1);
      if (fb > 0.5) ball(x + 1, ht2 + 5 + Math.round(fa * 3), 2, P.clumpFar, 1);
    }

    /* a distant wood along the horizon */
    function woodR(px) { return Math.round(201 - 7 * fbm(n3, px * 0.04 + 5, 2)); }
    for (x = 0; x < W; x++) for (y = woodR(x); y < Y0; y++) set(x, y, dith(x, y, 0.2) ? P.wood[0] : P.wood[1]);
    var wr = rng(53);
    for (x = 0; x < W; x += 2 + Math.floor(wr() * 2)) {
      var wh = 3 + Math.floor(wr() * 6), wb = woodR(x) + 1;
      for (i = 0; i < wh; i++) {
        var hw = Math.floor(i / 2.4);
        for (dx = -hw; dx <= hw; dx++) set(x + dx, wb - wh + i, dx > 0 ? P.wood[2] : dx < 0 ? P.wood[0] : P.wood[1]);
      }
    }

    /* the shore: a hazy back row of pines, then the front row */
    var vL = Math.round(W * 0.08), vR = Math.round(W * 0.42), VS = vR - vL;
    var lakeL = Math.round(W * 0.46), lakeR = Math.round(W * 0.98), lakeCx = (lakeL + lakeR) / 2, lakeHalf = (lakeR - lakeL) / 2, LD = 30;
    var tr = rng(23);
    for (x = -3; x < W + 3; x += 2 + Math.floor(tr() * 3)) {
      var bh = 7 + Math.floor(tr() * 8);
      if (x > vL - 2 && x < vR + 2) continue;
      pine(x, Y0 - 2, bh, P.pineFar);
    }
    for (x = -3; x < W + 3; x += 3 + Math.floor(tr() * 4)) {
      var kind = tr(), size = tr(), jit = tr();
      if (x > vL - 2 && x < vR + 2) continue;
      if (kind < 0.55) pine(x, Y0 + 1 - Math.floor(jit * 2), 10 + Math.floor(size * 14), P.pine);
      else clumpTree(x, Y0 + 1, 4 + Math.floor(size * 3), tr);
    }
    var vt = rng(31);
    [0.2, 0.45, 0.68, 0.93].forEach(function (f, n) { clumpTree(Math.round(vL + VS * f), Y0 + 1, 5 + (n % 2), vt); });

    /* patchwork fields: bands get taller toward you, plots wider, crop rows thicker */
    var bands = [[Y0, 222, 1, 14, 30], [222, 231, 1, 22, 44], [231, 243, 2, 30, 60], [243, 257, 2, 44, 80]];
    var plots = [];
    bands.forEach(function (b, bi) {
      var x0 = -Math.floor(r() * 20);
      while (x0 < W) {
        var w = b[3] + Math.floor(r() * (b[4] - b[3])), pk = r();
        var kind2 = pk < 0.24 ? "wheat" : (pk < 0.33 && bi > 0) ? "lav" : "grass";
        for (y = b[0]; y < b[1]; y++) {
          var row = Math.floor((y - b[0]) / b[2]), inRow = (y - b[0]) % b[2];
          for (i = 0; i < w; i++) {
            var px2 = x0 + i, hs = hash2(px2, y), fc;
            if (kind2 === "grass") { fc = P.grass[row % 2 ? 2 : 3]; if (hs < 0.09) fc = P.grass[1]; else if (hs > 0.95) fc = P.grass[4]; }
            else if (kind2 === "wheat") {
              fc = P.wheat[row % 2 ? 2 : 3];
              if (inRow === 0 && (px2 + row * 2) % 3 === 0) fc = P.wheat[4];
              else if (inRow === b[2] - 1 && b[2] > 1) fc = P.wheat[1];
              if (hs < 0.06) fc = P.wheat[0];
            } else fc = row % 2 ? P.lavender[3] : P.lavender[hs < 0.3 ? 0 : hs > 0.75 ? 2 : 1];
            set(px2, y, fc);
          }
          set(x0, y, kind2 === "wheat" ? P.wheat[0] : P.grass[0]);
        }
        plots.push({ x0: x0, w: w, y0: b[0], y1: b[1], kind: kind2, bi: bi });
        x0 += w;
      }
      if (bi > 0) for (x = 0; x < W; x += 1 + b[2]) {
        var bj = r();
        if (n3(x * 0.045 + bi * 17) < 0.5) continue;
        ball(x, b[0] - (bj < 0.4 ? 1 : 0), 1 + Math.floor(bi / 2), P.clump, 1);
      }
    });

    /* a meadow along the front, with grass blades and flowers */
    var MY = 257;
    for (y = MY; y < H; y++) for (x = 0; x < W; x++) {
      var g = t2b(x * 0.07, y * 0.22), hs2 = hash2(x, y);
      var tone = g > 0.62 ? 3 : g < 0.36 ? 1 : 2;
      if (hs2 < 0.08) tone--; else if (hs2 > 0.94) tone++;
      set(x, y, P.grass[Math.max(0, Math.min(4, tone))]);
    }
    for (x = 0; x < W; x += 3) {
      var hj = r();
      if (n3(x * 0.05 + 40) > 0.42) ball(x, MY - (hj < 0.5 ? 1 : 0), 2 + Math.floor(hj * 2), P.clump, 1);
    }
    for (x = 0; x < W; x++) for (k = 0; k < 2; k++) {
      var by2 = MY + 3 + Math.floor(r() * (H - MY - 3)), bh2 = 2 + Math.floor(r() * (2 + (by2 - MY) / 5)), lean = r() < 0.3 ? 1 : 0, bt = r();
      for (i = 0; i < bh2; i++) set(x + (i > bh2 / 2 ? lean : 0), by2 - i, P.grass[i === bh2 - 1 ? 4 : bt < 0.5 ? 1 : 3]);
    }

    /* the lake: mirrors what stands above it, then light, ripples, lilies and reeds */
    function halfAt(row) { return lakeHalf * Math.sqrt(Math.max(0, 1 - Math.pow(row / LD, 2))) + 2 * (n2(row * 0.4 + 9) - 0.5); }
    for (dy = 0; dy < LD; dy++) {
      var lw = halfAt(dy), ly = Y0 + dy;
      for (x = Math.ceil(lakeCx - lw); x <= Math.floor(lakeCx + lw); x++) {
        var wbase = dy < 2 ? P.waterDeep : P.water;
        var wob = dy > 3 ? Math.round(Math.sin(dy * 1.7 + x * 0.11) * (dy > 14 ? 1.5 : 1)) : 0;
        var src = get(x + wob, Y0 - 1 - dy), wc;
        if (!src) wc = mixc(P.waterLight, wbase, Math.min(1, dy / LD * 1.4));
        else wc = mixc(unpack(src), wbase, Math.min(1, P.reflect + 0.35 * dy / LD));
        if (dy % 5 === 3 && dith(x, ly, 0.5)) wc = mixc(wc, P.waterLight, 0.35);
        set(x, ly, wc);
      }
      set(Math.ceil(lakeCx - lw) - 1, ly, P.sand[1]); set(Math.ceil(lakeCx - lw) - 2, ly, P.sand[0]);
      set(Math.floor(lakeCx + lw) + 1, ly, P.sand[1]); set(Math.floor(lakeCx + lw) + 2, ly, P.sand[0]);
    }
    var lastW = halfAt(LD - 1);
    for (x = Math.ceil(lakeCx - lastW) - 2; x <= Math.floor(lakeCx + lastW) + 2; x++) {
      set(x, Y0 + LD, P.sand[2]); set(x, Y0 + LD + 1, P.sand[1]);
      if (dith(x, Y0 + LD + 2, 0.5)) set(x, Y0 + LD + 2, P.sand[0]);
    }
    for (dy = 1; dy < LD; dy++) {
      var ra = r(), rb = r(), rc = r(), rw = halfAt(dy);
      if (ox < lakeCx - rw + 2 || ox > lakeCx + rw - 2) continue;
      if (dy % 2 === 1 || ra < 0.35) {
        var len = 1 + Math.floor(dy / 6) + Math.floor(rb * 3);
        rect(ox - Math.floor(len / 2) + Math.round((rc - 0.5) * 3), Y0 + dy, len, 1, P.shine);
      }
    }
    for (k = 0; k < Math.round(lakeHalf / 1.6); k++) {
      var rdy = 2 + Math.floor(r() * (LD - 4)), rx = lakeCx + (r() * 2 - 1) * halfAt(rdy) * 0.8, rl = 2 + Math.floor(r() * 5);
      if (Math.abs(rx - ox) > 6) rect(rx, Y0 + rdy, rl, 1, P.ripple);
    }
    for (k = 0; k < 9; k++) {
      var pdy = 8 + Math.floor(r() * 18), side = r() < 0.5 ? -1 : 1, pf = 0.55 + r() * 0.3, bloom = r();
      var pxl = Math.round(lakeCx + side * halfAt(pdy) * pf);
      rect(pxl, Y0 + pdy, 3, 1, P.lily); set(pxl + 1, Y0 + pdy - 1, P.lily);
      if (bloom < 0.4) set(pxl + 1, Y0 + pdy - 1, P.lilyFlower);
    }
    [[lakeL + 1, 1], [lakeR - 1, -1]].forEach(function (end) {
      for (var q = 0; q < 14; q++) {
        var ry = Y0 + 3 + Math.floor(r() * 12), rxx = end[0] + end[1] * Math.floor(r() * 14), rh = 4 + Math.floor(r() * 7), tail = r(), bend = r() < 0.4;
        for (var j = 0; j < rh; j++) set(rxx + (bend && j > rh * 0.6 ? end[1] : 0), ry - j, j < 2 ? P.reed[0] : P.reed[1]);
        if (tail < 0.45) rect(rxx, ry - rh - 1, 1, 2, P.cattail);
      }
    });
    if (W > 260) {
      var dkx = Math.round(lakeCx - lakeHalf * 0.2);
      for (y = Y0 + LD - 12; y <= Y0 + LD + 1; y++) { rect(dkx, y, 5, 1, y % 3 === 0 ? P.fence[1] : P.fence[2]); set(dkx + 4, y, P.fence[1]); }
      [[-1, -12], [5, -12], [-1, -6], [5, -6]].forEach(function (q) { rect(dkx + q[0], Y0 + LD + q[1], 1, 3, P.fence[0]); });
    }

    /* the village: a windmill, half-timbered houses, a well, picket fences */
    function house(cx, base, w, h, roof, front) {
      var x0 = cx - Math.floor(w / 2), q, j;
      rect(x0, base - h, w, h, P.wall[2]);
      rect(x0 + w - 2, base - h, 2, h, P.wall[1]);
      rect(x0, base - 1, w, 1, P.stone[1]);
      [x0, x0 + w - 1, cx].forEach(function (bx) { rect(bx, base - h, 1, h - 1, P.beam); });
      rect(x0, base - h + Math.floor(h / 2) - 1, w, 1, P.beam);
      if (front) {
        var rh = Math.ceil((w + 2) / 2);
        for (j = 0; j < rh; j++) for (q = -(j + 1); q < j + 1; q++) {
          var edge = q === -(j + 1) || q === j, rc2 = edge ? roof[0] : q >= 0 ? roof[3] : roof[2];
          if (!edge && j % 2 === 1 && (q + j) % 3 === 0) rc2 = roof[1];
          set(cx + q, base - h - rh + j, rc2);
        }
        windowAt(cx - 1, base - h - 4, 2, 2);
        windowAt(x0 + 1, base - h + 1, 3, 3);
        rect(x0 + w - 5, base - 6, 3, 5, P.door[0]); rect(x0 + w - 4, base - 6, 1, 5, P.door[1]);
      } else {
        for (j = 0; j < 6; j++) {
          var inset = 5 - j, rx0 = x0 - 1 + inset, rw2 = w + 2 - inset * 2;
          for (q = 0; q < rw2; q++) {
            var tc = j === 0 ? roof[3] : j % 2 ? roof[2] : roof[1];
            if (j % 2 === 0 && j > 0 && (q + j) % 2 === 0) tc = roof[2];
            if (q === 0 || q === rw2 - 1) tc = roof[0];
            set(rx0 + q, base - h - 6 + j, tc);
          }
        }
        rect(x0 + w - 5, base - h - 9, 3, 5, P.stone[1]); rect(x0 + w - 5, base - h - 9, 3, 1, P.stone[3]); set(x0 + w - 3, base - h - 7, P.stone[0]);
        if (P.smoke) [[0, -11], [1, -13], [0, -15], [2, -17], [3, -19], [5, -21]].forEach(function (s) { set(x0 + w - 4 + s[0], base - h + s[1], P.smoke); });
        for (q = x0 + 2; q < x0 + w - 7; q += 6) windowAt(q, base - h + 2, 3, 3);
        rect(x0 + w - 6, base - 6, 3, 5, P.door[0]); rect(x0 + w - 5, base - 6, 1, 5, P.door[1]);
      }
      for (q = x0 - 2; q < x0 + w + 2; q++) { set(q, base + 2, P.picket[0]); if (q % 2 === 0) { set(q, base + 1, P.picket[1]); set(q, base + 2, P.picket[1]); set(q, base + 3, P.picket[0]); } }
    }
    var mx = Math.round(vL + VS * 0.08), mb = Y0 + 5, mh = 28;
    for (i = 0; i < mh; i++) {
      var mhw = 3 + Math.floor(i / 9);
      for (dx = -mhw; dx <= mhw; dx++) {
        var mc = dx >= mhw - 1 ? P.mill[0] : dx < -mhw + 1 ? P.mill[1] : P.mill[2];
        if ((i % 4 === 0 && hash2(mx + dx, i) < 0.4) || hash2(mx + dx * 2, i * 3) < 0.05) mc = P.mill[1];
        set(mx + dx, mb - mh + i, mc);
      }
    }
    rect(mx - 6, mb - mh + 12, 13, 1, P.fence[1]); rect(mx - 6, mb - mh + 13, 13, 1, P.fence[0]);
    [[2, 3], [3, 2], [4, 1], [5, 0]].forEach(function (c, n) { rect(mx - c[0], mb - mh - c[1], c[0] * 2 + 1, 1, P.roofA[n === 0 ? 3 : n === 3 ? 0 : 2]); });
    rect(mx - 1, mb - 6, 3, 6, P.door[0]); set(mx, mb - 6, P.door[1]);
    windowAt(mx - 1, mb - mh + 6, 2, 2);
    windowAt(mx - 1, mb - mh + 17, 2, 2);
    house(Math.round(vL + VS * 0.32), Y0 + 4, 19, 10, P.roofA, false);
    house(Math.round(vL + VS * 0.56), Y0 + 4, 11, 9, P.roofB, true);
    house(Math.round(vL + VS * 0.8), Y0 + 4, 15, 9, P.roofA, false);
    if (VS > 120) {
      var wx = Math.round(vL + VS * 0.45), wy = Y0 + 7;
      rect(wx - 2, wy - 3, 5, 3, P.stone[2]); rect(wx - 2, wy - 3, 5, 1, P.stone[3]); rect(wx + 2, wy - 3, 1, 3, P.stone[0]);
      rect(wx - 2, wy - 7, 1, 4, P.fence[1]); rect(wx + 2, wy - 7, 1, 4, P.fence[1]);
      rect(wx - 3, wy - 8, 7, 1, P.roofA[2]); rect(wx - 2, wy - 9, 5, 1, P.roofA[3]);
    }

    /* hay bales on the wheat and a few sheep on the grass */
    plots.forEach(function (pl) {
      var a = r(), b = r(), c = r();
      var inLake = function (px3, py3) { return py3 < Y0 + LD + 3 && Math.abs(px3 - lakeCx) < halfAt(Math.max(0, py3 - Y0)) + 4; };
      if (pl.kind === "wheat" && pl.bi >= 1) {
        var n4 = 1 + Math.floor(a * 3);
        for (var q = 0; q < n4; q++) {
          var hx = pl.x0 + 3 + Math.floor(hash2(pl.x0, q) * (pl.w - 8)), hy = pl.y1 - 2, hr = pl.bi >= 3 ? 3 : 2;
          if (inLake(hx, hy)) continue;
          ball(hx, hy - hr, hr, P.hay);
          set(hx, hy - hr, P.hay[0]);
        }
      } else if (pl.kind === "grass" && pl.bi >= 2 && b < 0.45) {
        var n5 = 1 + Math.floor(c * 3);
        for (var s = 0; s < n5; s++) {
          var sx = pl.x0 + 4 + Math.floor(hash2(pl.x0 + 7, s) * (pl.w - 10)), sy = pl.y0 + 4 + Math.floor(hash2(s, pl.x0) * (pl.y1 - pl.y0 - 4));
          if (inLake(sx, sy)) continue;
          var flip = hash2(sx, sy) < 0.5 ? -1 : 1;
          rect(sx - 2, sy - 3, 5, 1, P.sheep[2]); rect(sx - 2, sy - 2, 5, 1, P.sheep[1]); rect(sx - 2, sy - 1, 5, 1, P.sheep[0]);
          set(sx - 1, sy - 4, P.sheep[2]); set(sx + 1, sy - 4, P.sheep[2]);
          rect(sx + flip * 3 - (flip < 0 ? 1 : 0), sy - 3, 2, 2, P.sheepHead);
          set(sx - 1, sy, P.sheepHead); set(sx + 1, sy, P.sheepHead);
        }
      }
    });

    /* a dirt path winding down from the village */
    var p0 = vL + VS * 0.62, p1 = W * 0.36;
    for (y = Y0 + 5; y < H; y++) {
      var t = (y - Y0) / (H - Y0), pc = p0 + (p1 - p0) * t + Math.sin(t * 3.2) * W * 0.04, pw = 2 + t * 20;
      var pl0 = Math.round(pc - pw / 2), pr0 = Math.round(pc + pw / 2);
      for (x = pl0; x <= pr0; x++) {
        var ph = hash2(x, y), pcol = x === pl0 || x === pr0 ? P.path[0] : x === pl0 + 1 ? P.path[1] : ph < 0.05 ? P.path[0] : ph > 0.93 ? P.path[3] : P.path[2];
        set(x, y, pcol);
      }
      if (pw > 8 && hash2(y, 3) < 0.25) set(pl0 - 1, y, P.grass[4]);
    }

    /* foreground: a fence, mossy rocks and flowers */
    var fenceEnd = Math.round(p1 - 14), fy = H - 30;
    for (x = 1; x < fenceEnd; x += 9) {
      rect(x, fy, 1, 12, P.fence[1]); rect(x + 1, fy, 1, 12, P.fence[3]); rect(x, fy, 2, 1, P.fence[0]); rect(x, fy + 11, 3, 1, P.grass[0]);
    }
    [[fy + 2, fy + 3], [fy + 6, fy + 7]].forEach(function (rail) {
      for (x = 0; x < fenceEnd; x++) if ((x - 1) % 9 > 1) { set(x, rail[0], P.fence[2]); set(x, rail[1], P.fence[0]); }
    });
    [[lakeL + 6, Y0 + LD + 4, 3], [lakeL + 12, Y0 + LD + 5, 2], [Math.round(W * 0.6), H - 18, 4], [Math.round(W * 0.64), H - 15, 2], [Math.round(W * 0.2), H - 8, 3]].forEach(function (rk) { rock(rk[0], rk[1], rk[2]); });
    for (k = 0; k < Math.round(W * 0.7); k++) {
      var fx = r() * W, fyy = MY + 3 + Math.floor(r() * (H - MY - 3)), fcl = Math.floor(r() * P.flower.length), near = (fyy - MY) / (H - MY);
      set(fx, fyy, P.grass[1]);
      if (near > 0.55) {
        set(fx, fyy - 1, P.grass[1]);
        set(fx, fyy - 3, P.flowerCore);
        [[-1, -3], [1, -3], [0, -4], [0, -2]].forEach(function (q) { set(fx + q[0], fyy + q[1], P.flower[fcl]); });
      } else set(fx, fyy - 1, P.flower[fcl]);
    }

    /* trees in front: a big one on the right, a smaller one at the left edge */
    var big = Math.min(26, Math.round(W * 0.09));
    clumpTree(Math.round(W * 0.88), H - 9, big, rng(77));
    if (W > 420) clumpTree(Math.round(W * 0.02), H - 8, 18, rng(78));

    /* the last rows dissolve into the page */
    for (y = H - 8; y < H; y++) {
      var keep = (H - y) / 9;
      for (x = 0; x < W; x++) if (!dith(x, y, keep)) buf[y * W + x] = 0;
    }
    return { pixels: buf, hubX: mx, hubY: mb - mh - 1 };
  }

  /* windmill sails: two frames, upright and diagonal, swapped in turn */
  function drawSails(cv, pal, diag) {
    var S = 31, c = cv.getContext("2d");
    cv.width = cv.height = S;
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
      var px = x - 15, py = y - 15;
      for (var a = 0; a < 4; a++) {
        var ang = a * Math.PI / 2 + (diag ? Math.PI / 4 : 0);
        var u = px * Math.cos(ang) + py * Math.sin(ang), v = -px * Math.sin(ang) + py * Math.cos(ang);
        if (u < 1 || u > 15) continue;
        if (Math.abs(v) <= 0.5) { c.fillStyle = pal.blade; c.fillRect(x, y, 1, 1); break; }
        if (u >= 4 && v > 0.5 && v <= 3.6) { c.fillStyle = Math.round(u) % 3 === 0 ? pal.blade : pal.sail; c.fillRect(x, y, 1, 1); break; }
      }
    }
    c.fillStyle = pal.blade;
    c.fillRect(14, 14, 3, 3);
  }

  /* puffy clouds: several shaded puffs, light from the upper right, flat underneath */
  function drawCloud(cv, w) {
    var h = Math.round(w * 0.36), c = cv.getContext("2d"), cr = rng(w);
    cv.width = w; cv.height = h;
    var puffs = [[0.2, 0.66, 0.28], [0.38, 0.48, 0.4], [0.58, 0.4, 0.46], [0.76, 0.56, 0.34], [0.88, 0.7, 0.22]].map(function (p) {
      return { x: p[0] * w + (cr() - 0.5) * 3, y: p[1] * h, r: p[2] * h * 1.15 };
    });
    var tones = ["#c3d7e6", "#d6e5f0", "#eaf3f9", "#ffffff"];
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      if (y > h * 0.86) continue;
      var best = null, bestD = 2;
      puffs.forEach(function (p) { var dx = x - p.x, dy = (y - p.y) * 1.15, d = (dx * dx + dy * dy) / (p.r * p.r); if (d <= 1 && d < bestD + 0.25) { best = p; bestD = d; } });
      if (!best) continue;
      var s = ((x - best.x) * 0.5 - (y - best.y) * 0.85) / best.r + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.3;
      var t = s > 0.35 ? 3 : s > -0.15 ? 2 : 1;
      if (y > h * 0.72) t = Math.min(t, 1);
      if (y > h * 0.8) t = 0;
      c.fillStyle = tones[t];
      c.fillRect(x, y, 1, 1);
    }
  }

  var land = document.querySelector(".land");
  if (land) {
    var landHero = land.closest(".hero");
    var art = {}, landWidth = 0;
    ["day", "night"].forEach(function (mode) {
      art[mode] = document.createElement("canvas");
      art[mode].className = "land-art " + mode;
      land.appendChild(art[mode]);
    });
    var sails = [];
    ["day", "night"].forEach(function (mode) {
      ["a", "b"].forEach(function (frame) {
        var cv = document.createElement("canvas");
        cv.className = "mill " + mode + " " + frame;
        drawSails(cv, LAND[mode], frame === "b");
        sails.push(cv);
        land.appendChild(cv);
      });
    });
    var extras = document.createElement("div");
    extras.className = "land-extras";
    land.appendChild(extras);
    var clouds = document.createElement("div");
    clouds.className = "hero-clouds";
    clouds.setAttribute("aria-hidden", "true");
    if (landHero) landHero.insertBefore(clouds, landHero.firstChild);

    /* The valley takes tens of milliseconds to work out (hundreds on a slow phone),
       so it is painted on a background thread: the page keeps scrolling and
       animating while it happens. The worker is built from the same functions
       as above, so nothing is downloaded twice. Without workers it is painted
       here: the version on screen first, the other one when the browser is idle. */
    var drawn = {}, hubSet = false;
    var blit = function (mode, W, pixels, hubX, hubY) {
      if (W !== landWidth) return; /* the window was resized while it was painting */
      var cv = art[mode], c;
      cv.width = W; cv.height = LAND_H;
      c = cv.getContext("2d");
      c.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer), W, LAND_H), 0, 0);
      drawn[mode] = true;
      if (!hubSet) {
        hubSet = true;
        sails.forEach(function (sail) {
          sail.style.left = (hubX - 15) * landUnit + "px";
          sail.style.top = (hubY - 15) * landUnit + "px";
        });
      }
    };
    var worker = null;
    try {
      var src = '"use strict";var LAND_H=' + LAND_H + ",HORIZON=" + HORIZON + ",BAYER=" + JSON.stringify(BAYER) + ";\n" +
        [rng, rgb, pack, unpack, mixc, hash2, noise1, noise2, fbm, paintLand].map(String).join("\n") +
        "\nonmessage=function(e){var d=e.data,r=paintLand(d.pal,d.W);" +
        "postMessage({mode:d.mode,W:d.W,pixels:r.pixels,hubX:r.hubX,hubY:r.hubY},[r.pixels.buffer]);};";
      var workerUrl = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
      worker = new Worker(workerUrl);
      worker.onmessage = function (e) { var d = e.data; blit(d.mode, d.W, d.pixels, d.hubX, d.hubY); };
      worker.onerror = function () { worker = null; paintHere(); };
    } catch (e) { worker = null; }
    var paintNow = function (mode) {
      if (drawn[mode] || !landWidth) return;
      var res = paintLand(LAND[mode], landWidth);
      blit(mode, landWidth, res.pixels, res.hubX, res.hubY);
    };
    var paintHere = function () {
      var shown = root.getAttribute("data-theme") === "dark" ? "night" : "day", other = shown === "day" ? "night" : "day";
      paintNow(shown);
      if (window.requestIdleCallback) requestIdleCallback(function () { paintNow(other); }, { timeout: 5000 });
      else setTimeout(function () { paintNow(other); }, 1500);
    };
    /* a theme switch before the second version is ready: paint it now */
    new MutationObserver(function () {
      if (!worker) paintNow(root.getAttribute("data-theme") === "dark" ? "night" : "day");
    }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    var landUnit = 2;
    var layoutLand = function () {
      var dpr = window.devicePixelRatio || 1;
      var unit = Math.max(2, Math.round(2 * dpr)) / dpr; /* whole device pixels per art pixel */
      var W = Math.ceil(land.clientWidth / unit);
      if (W === landWidth) return;
      landWidth = W;
      landUnit = unit;
      drawn = {};
      hubSet = false;
      if (worker) {
        var shown = root.getAttribute("data-theme") === "dark" ? "night" : "day";
        [shown, shown === "day" ? "night" : "day"].forEach(function (mode) {
          worker.postMessage({ mode: mode, W: W, pal: LAND[mode] });
        });
      } else paintHere();
      ["day", "night"].forEach(function (mode) { art[mode].style.width = W * unit + "px"; art[mode].style.height = LAND_H * unit + "px"; });
      sails.forEach(function (cv) { cv.style.width = cv.style.height = 31 * unit + "px"; });
      land.style.height = LAND_H * unit + "px";
      land.style.setProperty("--horizon-at", (HORIZON / LAND_H * 100) + "%");
      if (landHero) landHero.style.setProperty("--land-clear", (LAND_H - (innerWidth < 600 ? 166 : 186)) * unit + "px");

      /* clouds by day and fireflies by night; both move with transforms only */
      extras.innerHTML = "";
      clouds.innerHTML = "";
      var r = rng(5);
      [64, 40, 52].forEach(function (w, n) {
        var cv = document.createElement("canvas");
        drawCloud(cv, w);
        cv.className = "cloud";
        cv.style.width = w * unit + "px";
        cv.style.height = cv.height * unit + "px";
        cv.style.top = (5 + n * 17 + Math.floor(r() * 5)) * unit + "px";
        cv.style.setProperty("--cw", w * unit + "px");
        cv.style.animationDuration = (150 + n * 40) + "s";
        cv.style.animationDelay = -(r() * 150) + "s";
        clouds.appendChild(cv);
      });
      for (var n = 0; n < 16; n++) {
        var fly = document.createElement("i");
        fly.className = "firefly";
        fly.style.width = fly.style.height = unit + "px";
        fly.style.left = (3 + r() * 94) + "%";
        fly.style.top = ((HORIZON + 6 + r() * 70) * unit) + "px";
        fly.style.setProperty("--dx", Math.round((r() - 0.5) * 20 * unit) + "px");
        fly.style.setProperty("--dy", Math.round(-r() * 10 * unit) + "px");
        fly.style.animationDuration = (3 + r() * 3).toFixed(1) + "s, " + (7 + r() * 6).toFixed(1) + "s";
        fly.style.animationDelay = -(r() * 6).toFixed(1) + "s, " + -(r() * 6).toFixed(1) + "s";
        extras.appendChild(fly);
      }
    };
    layoutLand();
    var landTimer = 0;
    window.addEventListener("resize", function () { clearTimeout(landTimer); landTimer = setTimeout(layoutLand, 150); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { land.classList.toggle("paused", !e.isIntersecting); clouds.classList.toggle("paused", !e.isIntersecting); });
      }).observe(land);
    }
  }

  /* ---------- likes ----------
     The heart in the footer. The count comes from my server (GET /api/likes)
     and each like is a POST to the same address, which adds one and answers
     with the new total. The count goes up the moment you press, then settles
     on the server's number, which includes everyone else's likes too. There is
     one like per browser, remembered here; the API has no way to take one back.
     If the API can't be reached (the site served from somewhere else, or
     offline), the card stays hidden. */
  var likes = document.getElementById("likes");
  if (likes && window.fetch) {
    var heartBtn = document.getElementById("heart"), heartArt = heartBtn.querySelector(".heart-art");
    var numBox = document.getElementById("like-num"), unit = document.getElementById("like-unit");
    var note = document.getElementById("like-note"), noteHome = note.innerHTML, noteTimer = 0;
    var LIKES_API = "/api/likes", LIKED_KEY = "liked-v1";
    var count = null, busy = false, fetchedAt = 0;
    var nf = new Intl.NumberFormat("en-IN");
    var soft = "cubic-bezier(0.16, 1, 0.3, 1)";
    var setLiked = function (on) {
      heartBtn.classList.toggle("liked", on);
      heartBtn.setAttribute("aria-pressed", on ? "true" : "false");
      heartBtn.setAttribute("aria-label", on ? "You liked this site" : "Like this site");
    };
    var liked = false;
    try { liked = localStorage.getItem(LIKED_KEY) === "1"; } catch (e) {}
    setLiked(liked);

    /* the number rolls: up when it grows, down when it shrinks */
    var showCount = function (n) {
      if (n === count) return;
      var grow = count === null || n > count, first = count === null;
      count = n;
      unit.textContent = n === 1 ? "like" : "likes";
      var old = numBox.lastElementChild, next = document.createElement("span");
      next.textContent = nf.format(n);
      if (first || reduce || !old || !old.animate) { numBox.replaceChildren(next); return; }
      numBox.appendChild(next);
      var out = grow ? "-75%" : "75%", inn = grow ? "75%" : "-75%";
      old.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(" + out + ")", opacity: 0 }],
        { duration: 420, easing: soft, fill: "forwards" }).finished.catch(function () {}).then(function () { old.remove(); });
      next.animate([{ transform: "translateY(" + inn + ")", opacity: 0 }, { transform: "none", opacity: 1 }],
        { duration: 560, easing: soft });
    };
    var say = function (text, ms) {
      clearTimeout(noteTimer);
      note.textContent = text;
      noteTimer = setTimeout(function () { note.innerHTML = noteHome; }, ms);
    };
    var load = function () {
      return fetch(LIKES_API, { cache: "no-store" })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) {
          if (typeof d.likes !== "number") throw new Error("bad answer");
          fetchedAt = Date.now();
          if (!busy) showCount(d.likes);
          likes.hidden = false;
        });
    };
    load().catch(function () {});
    /* fresh numbers when you come back to the card or to the tab */
    var stale = function () { return !busy && Date.now() - fetchedAt > 15000; };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; }) && stale()) load().catch(function () {});
      }).observe(likes);
    }
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible" && !likes.hidden && stale()) load().catch(function () {});
    });

    var burst = function (noPlus, many) {
      if (reduce) return;
      var colours = ["#ff3b5c", "#ff8fa3", "#ffd0da", "#5aa6d6"];
      many = many || 14;
      if (heartBtn.querySelectorAll(".spark").length > 48) many = 4; /* mashing: keep it light */
      for (var i = 0; i < many; i++) {
        var a = (i / many) * Math.PI * 2 + (Math.random() - 0.5) * 0.35, d = 44 + Math.random() * 24;
        var sp = document.createElement("i");
        sp.className = "spark";
        sp.setAttribute("aria-hidden", "true");
        sp.style.setProperty("--dx", Math.round(Math.cos(a) * d) + "px");
        sp.style.setProperty("--dy", Math.round(Math.sin(a) * d * 0.9) + "px");
        sp.style.setProperty("--c", colours[i % colours.length]);
        sp.style.setProperty("--s", (i % 3 === 0 ? 6 : 4) + "px");
        sp.addEventListener("animationend", function () { this.remove(); });
        heartBtn.appendChild(sp);
      }
      if (noPlus) return;
      var plus = document.createElement("span");
      plus.className = "plus-one";
      plus.setAttribute("aria-hidden", "true");
      plus.textContent = "+1";
      plus.addEventListener("animationend", function () { plus.remove(); });
      heartBtn.appendChild(plus);
    };
    var move = function (frames, ms) { if (!reduce && heartArt.animate) heartArt.animate(frames, { duration: ms, easing: "ease-out" }); };
    var pop = function () {
      move([{ transform: "scale(1)" }, { transform: "scale(0.8)", offset: 0.15 }, { transform: "scale(1.24)", offset: 0.45 },
        { transform: "scale(0.95)", offset: 0.72 }, { transform: "scale(1)" }], 650);
    };
    var shake = function () {
      move([{ transform: "translateX(0)" }, { transform: "translateX(-6px)", offset: 0.2 }, { transform: "translateX(5px)", offset: 0.45 },
        { transform: "translateX(-3px)", offset: 0.7 }, { transform: "translateX(0)" }], 420);
    };


    /* ---------- after the like: a fidget toy ----------
       Your like is counted once. After that the heart is just for pressing:
       every press reacts at once (a squash and a spray of sparks) and nothing
       waits for the last press to finish, so it can be mashed. Presses take
       turns adding a puff of little hearts or an arrow. Nothing here is sent
       to the server. */
    var SVGNS = "http://www.w3.org/2000/svg";
    var dot = function (x, y, parent, colour) {
      var r = document.createElementNS(SVGNS, "rect");
      r.setAttribute("x", x); r.setAttribute("y", y); r.setAttribute("width", 1); r.setAttribute("height", 1);
      r.setAttribute("fill", colour);
      parent.appendChild(r);
      return r;
    };
    var fx = document.createElementNS(SVGNS, "g");
    heartArt.appendChild(fx);
    var squash = null, arrowNow = null;
    var press = function () {
      if (squash) squash.cancel();
      squash = heartArt.animate([{ transform: "scale(1)" }, { transform: "scale(1.22, 0.8)", offset: 0.22 },
        { transform: "scale(0.88, 1.18) translateY(-3px)", offset: 0.5 }, { transform: "scale(1.04, 0.97)", offset: 0.75 }, { transform: "scale(1)" }],
        { duration: 320, easing: "ease-out" });
      burst(true, 9);
    };
    /* a puff of little hearts that flutter up off the top */
    var MINI = '<svg viewBox="0 0 5 4" aria-hidden="true"><path d="M1 0h1v1h1V0h1v1h1v1H4v1H3v1H2V3H1V2H0V1h1z"/></svg>';
    var puff = function () {
      if (heartBtn.querySelectorAll(".mini-heart").length > 36) return; /* mashing: enough already */
      var colours = ["#ff3b5c", "#ff8fa3", "#ffd0da", "#ff3b5c", "#ff8fa3"];
      colours.forEach(function (c, i) {
        var m = document.createElement("span");
        m.className = "mini-heart";
        m.style.color = c;
        m.innerHTML = MINI;
        heartBtn.appendChild(m);
        var x0 = (i - 2) * 11 + (Math.random() - 0.5) * 8, sway = (Math.random() - 0.5) * 34, up = 62 + Math.random() * 30;
        var size = 0.7 + Math.random() * 0.6;
        m.animate([
          { transform: "translate(" + x0 + "px, 0) scale(0.3)", opacity: 0 },
          { transform: "translate(" + (x0 + sway * 0.4) + "px, " + (-up * 0.35) + "px) scale(" + size + ") rotate(" + sway * 0.4 + "deg)", opacity: 1, offset: 0.28 },
          { transform: "translate(" + (x0 - sway * 0.3) + "px, " + (-up * 0.7) + "px) scale(" + size + ") rotate(" + -sway * 0.4 + "deg)", opacity: 1, offset: 0.68 },
          { transform: "translate(" + (x0 + sway) + "px, " + -up + "px) scale(" + size * 0.8 + ")", opacity: 0 }
        ], { duration: 820 + Math.random() * 220, delay: i * 35, easing: "ease-out", fill: "both" })
          .finished.catch(function () {}).then(function () { m.remove(); });
      });
    };
    /* Cupid's arrow: shoots in from one of eight directions and sticks for a moment.
       Two arrows are drawn by hand, one diagonal and one straight, each centred on
       the point where it pierces and flying along +x (and +y for the diagonal);
       quarter turns of them give the eight directions and keep every pixel square. */
    var WOOD = "#e9dcc5", TIP = "#9cc6e8", FEATHER = "#ff8fa3";
    var ARROWS = {
      diagonal: { dir: [1, 1], from: 12, pixels: (function () {
        var out = [];
        for (var i = -9; i <= 7; i++) out.push([i, i, WOOD]);
        [[8, 8], [5, 8], [6, 8], [7, 8], [8, 5], [8, 6], [8, 7]].forEach(function (q) { out.push([q[0], q[1], TIP]); });
        for (var f = 1; f < 4; f++) { out.push([f - 9, f - 11, FEATHER]); out.push([f - 11, f - 9, FEATHER]); }
        return out;
      })() },
      straight: { dir: [1, 0], from: 14, pixels: (function () {
        var out = [];
        for (var i = -8; i <= 7; i++) out.push([i, 0, WOOD]);
        [[8, 0], [7, -1], [7, 1], [6, -2], [6, 2]].forEach(function (q) { out.push([q[0], q[1], TIP]); });
        for (var f = 0; f < 3; f++) { out.push([-8 + f, -1, FEATHER]); out.push([-8 + f, 1, FEATHER]); }
        out.push([-9, -2, FEATHER]); out.push([-9, 2, FEATHER]);
        return out;
      })() }
    };
    var lastWay = -1;
    var shoot = function () {
      if (arrowNow) arrowNow.remove(); /* a new arrow replaces the one still stuck in */
      var way;
      do { way = Math.floor(Math.random() * 8); } while (way === lastWay);
      lastWay = way;
      var shape = ARROWS[way < 4 ? "diagonal" : "straight"], turns = way % 4;
      /* where it goes in: the middle of the heart, give or take a pixel */
      var hitX = 6 + Math.floor(Math.random() * 3) - 1, hitY = 5 + Math.floor(Math.random() * 3) - 1;
      var outer = document.createElementNS(SVGNS, "g");
      outer.setAttribute("transform", "translate(" + hitX + " " + hitY + ") rotate(" + turns * 90 + ")");
      var g = document.createElementNS(SVGNS, "g");
      outer.appendChild(g);
      shape.pixels.forEach(function (q) { dot(q[0], q[1], g, q[2]); });
      fx.appendChild(outer);
      arrowNow = outer;
      var dx = shape.dir[0], dy = shape.dir[1], far = shape.from, near = far * 0.75;
      var at = function (d) { return "translate(" + -dx * d + "px, " + -dy * d + "px)"; };
      /* in fast, stuck for a beat, then gone */
      g.animate([{ transform: at(far), opacity: 0, easing: "linear" },
        { transform: at(near), opacity: 1, offset: 0.1, easing: "cubic-bezier(0.5, 0, 0.9, 0.4)" },
        { transform: at(0), opacity: 1, offset: 0.25 }, { transform: at(0), opacity: 1, offset: 0.78, easing: "ease-in" },
        { transform: at(-2), opacity: 0 }], { duration: 620, fill: "forwards" })
        .finished.catch(function () {}).then(function () { outer.remove(); if (arrowNow === outer) arrowNow = null; });
      /* the heart is knocked the way the arrow was flying */
      var kx = dx, ky = dy;
      for (var t = 0; t < turns; t++) { var k = kx; kx = -ky; ky = k; }
      var len = Math.sqrt(kx * kx + ky * ky);
      kx = kx / len * 4; ky = ky / len * 4;
      setTimeout(function () {
        if (arrowNow !== outer) return;
        if (squash) squash.cancel();
        squash = heartArt.animate([{ transform: "none" }, { transform: "translate(" + kx + "px, " + ky + "px) scale(0.92)", offset: 0.3 },
          { transform: "translate(" + -kx / 4 + "px, " + -ky / 4 + "px) scale(1.04)", offset: 0.65 }, { transform: "none" }], { duration: 300, easing: "ease-out" });
        burst(true, 9);
      }, 155);
    };
    var turn = 0, told = false;
    var trick = function () {
      if (!told) { told = true; say("Your like’s already counted. Keep pressing anyway.", 3200); }
      if (reduce || !heartArt.animate) return;
      press();
      var t = turn++ % 3;
      if (t === 1) puff();
      else if (t === 2) shoot();
    };

    heartBtn.addEventListener("click", function () {
      if (busy) return;
      if (liked) { trick(); return; }
      busy = true;
      liked = true;
      var before = count;
      setLiked(true);
      pop();
      burst();
      showCount((count || 0) + 1);
      fetch(LIKES_API, { method: "POST", cache: "no-store" })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) {
          if (typeof d.likes !== "number") throw new Error("bad answer");
          try { localStorage.setItem(LIKED_KEY, "1"); } catch (e) {}
          busy = false;
          fetchedAt = Date.now();
          showCount(d.likes);
          say("Saved on my server. You’re like number " + nf.format(d.likes) + ".", 4000);
        })
        .catch(function () {
          busy = false;
          liked = false;
          setLiked(false);
          if (before !== null) showCount(before);
          shake();
          say("That like didn’t save. Try again?", 3500);
        });
    });
  }

  /* "3 days ago", "yesterday", "just now" */
  function ago(date) {
    var s = (date.getTime() - Date.now()) / 1000, f = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
    var units = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
    for (var i = 0; i < units.length; i++) {
      if (Math.abs(s) >= units[i][1]) return f.format(Math.round(s / units[i][1]), units[i][0]);
    }
    return "just now";
  }

  /* ---------- recent commits ----------
     The newest commits from both project repositories, merged by date. Like the
     line above, the visitor's browser asks GitHub directly, only once the section
     is near the screen, and keeps the answer for 30 minutes. If GitHub doesn't
     answer, the placeholder rows give way to a short note and the links below. */
  var commits = document.getElementById("commits");
  if (commits && window.fetch && "IntersectionObserver" in window) {
    var LOG_KEY = "log-v1", LOG_FRESH = 30 * 60 * 1000, SHOW = 7;
    var REPOS = [
      { name: "cpp-https-server", tag: "server", cls: "server" },
      { name: "cpp-file-search-engine", tag: "search", cls: "search" }
    ];
    var waitRows = function () {
      var widths = ["74%", "58%", "66%", "48%", "70%", "54%", "62%"];
      for (var i = 0; i < SHOW; i++) {
        var li = document.createElement("li");
        li.className = "commit wait";
        li.setAttribute("aria-hidden", "true");
        li.style.setProperty("--w", widths[i]);
        li.innerHTML = "<i></i><i></i><i></i><i></i>";
        commits.appendChild(li);
      }
    };
    var dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
    var yearFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
    var longFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeStyle: "short" });
    var showLog = function (list) {
      commits.innerHTML = "";
      var thisYear = new Date().getFullYear();
      list.forEach(function (c, i) {
        var when = new Date(c.date);
        var li = document.createElement("li");
        li.className = "commit fresh";
        li.style.setProperty("--delay", i * 50 + "ms");
        var t = document.createElement("time");
        t.dateTime = c.date;
        t.textContent = (when.getFullYear() === thisYear ? dayFmt : yearFmt).format(when);
        t.title = longFmt.format(when) + " (" + ago(when) + ")";
        var repo = document.createElement("span");
        repo.className = "repo " + c.cls;
        repo.textContent = c.tag;
        repo.title = c.repo;
        var msg = document.createElement("a");
        msg.className = "msg";
        msg.href = c.url;
        msg.textContent = c.message;
        var sha = document.createElement("code");
        sha.textContent = c.sha;
        li.append(t, repo, msg, sha);
        commits.appendChild(li);
      });
      commits.setAttribute("aria-busy", "false");
    };
    var logFailed = function () {
      commits.innerHTML = "";
      commits.setAttribute("aria-busy", "false");
      var note = document.createElement("p");
      note.className = "log-note";
      note.textContent = "GitHub didn’t answer just now, so the list is empty.";
      commits.parentNode.insertBefore(note, commits);
    };
    var loadLog = function () {
      var cached = null;
      try { cached = JSON.parse(localStorage.getItem(LOG_KEY)); } catch (e) {}
      if (cached && Date.now() - cached.at < LOG_FRESH) { showLog(cached.list); return; }
      waitRows();
      Promise.all(REPOS.map(function (r) {
        return fetch("https://api.github.com/repos/jagritsinghsheoran-bit/" + r.name + "/commits?per_page=" + SHOW,
          { headers: { Accept: "application/vnd.github+json" } })
          .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
          .then(function (items) {
            return items.map(function (c) {
              return {
                repo: r.name, tag: r.tag, cls: r.cls,
                sha: c.sha.slice(0, 7),
                date: c.commit.committer.date,
                message: c.commit.message.split("\n")[0],
                url: c.html_url
              };
            });
          })
          .catch(function () { return null; }); /* one repo failing still shows the other */
      })).then(function (results) {
        var ok = results.filter(Boolean);
        if (!ok.length) { if (cached) showLog(cached.list); else logFailed(); return; }
        /* newest first, but each project keeps at least two rows, so a busy week
           on one doesn't push the other off the list */
        var newest = function (a, b) { return a.date < b.date ? 1 : -1; };
        var list = [], rest = [];
        ok.forEach(function (items) { list = list.concat(items.slice(0, 2)); rest = rest.concat(items.slice(2)); });
        list = list.concat(rest.sort(newest).slice(0, Math.max(0, SHOW - list.length))).sort(newest);
        if (ok.length === REPOS.length) {
          try { localStorage.setItem(LOG_KEY, JSON.stringify({ at: Date.now(), list: list })); } catch (e) {}
        }
        showLog(list);
      });
    };
    var logWatch = new IntersectionObserver(function (entries) {
      if (!entries.some(function (e) { return e.isIntersecting; })) return;
      logWatch.disconnect();
      loadLog();
    }, { rootMargin: "800px 0px" });
    logWatch.observe(commits.closest(".log") || commits);
  }

  /* ---------- last updated ----------
     The latest commit on the branch this site is served from (the "site"
     branch of the server's repository, where www/ holds these files),
     from GitHub's public API.
     The visitor's browser asks GitHub directly (my server isn't involved),
     and the answer is kept for 10 minutes so repeat visits don't ask again.
     If GitHub can't be reached the line simply stays hidden. */
  var rev = document.getElementById("rev");
  if (rev && window.fetch) {
    var REPO = "jagritsinghsheoran-bit/cpp-https-server", BRANCH = "site", KEY = "rev-v2", FRESH = 10 * 60 * 1000;
    var showRev = function (d) {
      var when = new Date(d.date);
      rev.href = d.url;
      rev.title = d.message + "\n" + when.toLocaleString("en-IN", { dateStyle: "long", timeStyle: "short" });
      var text = rev.querySelector(".rev-text");
      text.textContent = "Updated " + ago(when) + " · rev " + d.count + " · ";
      var sha = document.createElement("span");
      sha.className = "sha";
      sha.textContent = d.sha;
      text.appendChild(sha);
      rev.hidden = false;
      requestAnimationFrame(function () { rev.classList.add("in"); });
    };
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (cached && Date.now() - cached.at < FRESH) {
      showRev(cached);
    } else {
      fetch("https://api.github.com/repos/" + REPO + "/commits?sha=" + BRANCH + "&per_page=1", { headers: { Accept: "application/vnd.github+json" } })
        .then(function (res) {
          if (!res.ok) throw new Error(res.status);
          /* with one commit per page, the number of the last page is the number of commits */
          var last = /[?&]page=(\d+)>; rel="last"/.exec(res.headers.get("Link") || "");
          return res.json().then(function (list) {
            var c = list[0];
            var d = {
              at: Date.now(),
              sha: c.sha.slice(0, 7),
              date: c.commit.committer.date,
              message: c.commit.message.split("\n")[0],
              url: c.html_url,
              count: last ? Number(last[1]) : list.length
            };
            try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
            showRev(d);
          });
        })
        .catch(function () { if (cached) showRev(cached); });
    }
  }

  /* ---------- the 404 page ----------
     The server sends 404.html for any file it can't find, at whatever address
     was asked for, so the page reads that address and shows what the server
     did with it. "Look again" really asks again: a HEAD request for the same
     address, with the status and the time it took. */
  var lost = document.getElementById("lost");
  if (lost) {
    var asked = location.pathname, decoded = asked;
    try { decoded = decodeURIComponent(asked); } catch (e) {}
    var itself = asked === "/404.html";
    var trace = document.getElementById("lost-trace");
    var tl = trace.querySelectorAll(".t-l");
    var put = function (key, text) { var el = trace.querySelector('[data-lost="' + key + '"]'); if (el) el.textContent = text; };
    var statusEl = trace.querySelector(".lost-status");
    var pathEl = document.getElementById("lost-path");
    pathEl.textContent = decoded;
    put("req", asked + location.search);
    put("file", decoded);
    if (itself) {
      /* someone opened the 404 page directly: it exists, so say so */
      var motto = pathEl.parentNode;
      motto.textContent = "This is the page my server sends when a file doesn’t exist. Try a made-up address, like ";
      var eg = document.createElement("a");
      eg.href = "/a/b/c";
      eg.textContent = "/a/b/c";
      motto.appendChild(eg);
      motto.appendChild(document.createTextNode("."));
      put("why", "✓ this one exists: it’s the 404 page itself");
      statusEl.textContent = "HTTP/1.1 200 OK";
    } else if (/\/\./.test(decoded)) {
      put("why", "✗ starts with a dot, so it doesn’t exist (on purpose)");
    }
    var term = lost.querySelector(".lost-term");
    var mag = lost.querySelector(".lost-mag"), q = lost.querySelector(".lost-q");
    var lostNote = document.getElementById("lost-note"), backLink = lostNote.querySelector("a");
    var playTrace = function (first) {
      if (reduce) return;
      term.classList.add("playing");
      tl.forEach(function (l) { l.classList.remove("shown"); });
      tl.forEach(function (l, i) { setTimeout(function () { l.classList.add("shown"); }, (first ? 700 : 60) + i * (first ? 260 : 110)); });
    };
    playTrace(true);

    var looks = 0, looking = false;
    var REASONS = { 200: "OK", 403: "Forbidden", 404: "Not Found", 500: "Internal Server Error" };
    var sayLost = function (text, link) {
      lostNote.textContent = text + " ";
      lostNote.appendChild(link || backLink);
    };
    document.getElementById("look-again").addEventListener("click", function () {
      if (looking) return;
      looking = true;
      var t0 = performance.now(), frantic = null;
      if (!reduce && mag.animate) {
        /* hold the slow drift where it is and search fast from there */
        var at = getComputedStyle(mag).transform;
        at = at === "none" ? "" : at + " ";
        mag.style.animationPlayState = "paused";
        frantic = mag.animate([{ transform: at + "translate(0, 0)" }, { transform: at + "translate(24px, -8px)" },
          { transform: at + "translate(-10px, 20px)" }, { transform: at + "translate(20px, 26px)" },
          { transform: at + "translate(-14px, -6px)" }, { transform: at + "translate(0, 0)" }],
          { duration: 700, easing: "ease-in-out" });
      }
      var settle = function (status, ms, failed) {
        looking = false;
        looks++;
        put("req", asked + location.search);
        trace.querySelector(".k").textContent = "HEAD";
        if (failed) {
          statusEl.textContent = "no answer";
          sayLost("Couldn’t reach the server just now.");
        } else {
          statusEl.textContent = "HTTP/1.1 " + status + " " + (REASONS[status] || "") + "  · " + ms + " ms";
          if (status === 200 && !itself) {
            var open = document.createElement("a");
            open.href = location.href;
            open.textContent = "Open it";
            sayLost("Wait, it’s there now.", open);
          } else if (itself) {
            sayLost("Still here, still the 404 page. " + ms + " ms.");
          } else {
            sayLost(looks === 1 ? "Checked again: still 404, in " + ms + " ms." :
              looks === 2 ? "Still not there." :
              looks === 3 ? "My server is very sure about this one." :
              looks === 4 ? "Looked 4 times now. It isn’t coming back." :
              looks + " looks, " + looks + " 404s. Consistent, at least.");
          }
        }
        playTrace(false);
        if (reduce || !mag.animate) return;
        if (failed || status === 200) { mag.style.animationPlayState = ""; return; }
        {
          /* a little "nope": the glass shakes its head */
          var at2 = getComputedStyle(mag).transform;
          at2 = at2 === "none" ? "" : at2 + " ";
          mag.animate([{ transform: at2 + "translateX(0)" }, { transform: at2 + "translateX(-10px)" }, { transform: at2 + "translateX(9px)" },
            { transform: at2 + "translateX(-6px)" }, { transform: at2 + "translateX(3px)" }, { transform: at2 + "translateX(0)" }], { duration: 480, easing: "ease-out" })
            .finished.catch(function () {}).then(function () { if (!looking) mag.style.animationPlayState = ""; });
          q.animate([{ transform: "scale(1)" }, { transform: "scale(1.45) rotate(-8deg)", offset: 0.35 }, { transform: "scale(0.92)", offset: 0.7 }, { transform: "scale(1)" }],
            { duration: 460, easing: "ease-out" });
        }
      };
      fetch(asked + location.search, { method: "HEAD", cache: "no-store" })
        .then(function (res) {
          var ms = Math.max(1, Math.round(performance.now() - t0));
          var wait = Math.max(0, 650 - (performance.now() - t0)); /* let the search play out */
          setTimeout(function () { if (frantic) frantic.cancel(); settle(res.status, ms, false); }, wait);
        })
        .catch(function () { if (frantic) frantic.cancel(); settle(0, 0, true); });
    });
  }

  /* ---------- "Try to break it": a small curl in the page ----------
     Sends a real request to the server this page came from and prints the
     answer. Only same-origin paths are sent, and never a POST to the like
     counter (that would add a like). */
  var pgForm = document.getElementById("pg-form");
  if (pgForm && window.fetch) {
    var pgMethod = document.getElementById("pg-method"), pgPath = document.getElementById("pg-path");
    var pgOut = document.getElementById("pg-out"), pgWhy = document.getElementById("pg-why");
    var pgScore = document.getElementById("pg-score"), pgSend = document.getElementById("pg-send");
    var bodyPick = pgForm.querySelectorAll('input[name="pg-body"]'), padPick = pgForm.querySelectorAll('input[name="pg-pad"]');
    var chips = document.querySelectorAll(".codes .code");
    var CODES = ["200", "400", "403", "404", "405", "413", "431", "501"];
    var EXAMPLES = {
      "200": ["GET", "/api/likes", 0, 0], "400": ["GET", "/%zz", 0, 0], "403": ["GET", "/..%2f..%2fetc/passwd", 0, 0],
      "404": ["GET", "/.git/config", 0, 0], "405": ["DELETE", "/index.html", 0, 0], "413": ["POST", "/index.html", 20480, 0],
      "431": ["GET", "/", 0, 9216], "501": ["BREW", "/coffee", 0, 0]
    };
    var REASON = { 200: "OK", 400: "Bad Request", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 413: "Content Too Large", 431: "Request Header Fields Too Large", 500: "Internal Server Error", 501: "Not Implemented" };
    var HEADER_ORDER = ["allow", "content-type", "content-length", "cache-control", "connection"];
    var found = {};
    try { (JSON.parse(localStorage.getItem("pg-found-v1")) || []).forEach(function (c) { found[c] = true; }); } catch (e) {}
    var kindOf = function (code) { return code < 300 ? "ok" : code < 500 ? "client" : "server"; };
    var picked = function (list) { var v = 0; list.forEach(function (r) { if (r.checked) v = Number(r.value); }); return v; };
    var pick = function (list, v) { list.forEach(function (r) { r.checked = Number(r.value) === v; }); };
    var kib = function (n) { return n >= 1024 ? (n / 1024) + " KiB" : n + " bytes"; };
    var titleCase = function (h) { return h.replace(/(^|-)([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); };

    var syncBody = function () {
      var noBody = pgMethod.value === "GET" || pgMethod.value === "HEAD";
      bodyPick.forEach(function (r) { r.disabled = noBody && r.value !== "0"; });
      if (noBody) pick(bodyPick, 0);
      document.getElementById("pg-body").title = noBody ? "Browsers don’t send a body with GET or HEAD" : "";
    };
    pgMethod.addEventListener("change", syncBody);
    syncBody();

    var showScore = function () {
      var n = CODES.filter(function (c) { return found[c]; }).length;
      pgScore.textContent = n === 8 ? "all 8 found" : n + " of 8 found";
      pgScore.classList.toggle("all", n === 8);
      chips.forEach(function (ch) {
        var c = ch.getAttribute("data-code");
        ch.classList.toggle("found", !!found[c]);
        if (found[c]) ch.classList.add(kindOf(Number(c)));
        ch.setAttribute("aria-label", c + (found[c] ? ", found. Send the example again" : ", not found yet. Load an example"));
      });
    };
    showScore();

    var pgLine = function (cls, parts, delay) {
      var el = document.createElement("span");
      el.className = "pg-l " + cls;
      el.style.animationDelay = (reduce ? 0 : delay) + "ms";
      parts.forEach(function (p) {
        if (typeof p === "string") el.appendChild(document.createTextNode(p));
        else { var sp = document.createElement("span"); sp.className = p[0]; sp.textContent = p[1]; el.appendChild(sp); }
      });
      pgOut.appendChild(el);
      return el;
    };
    var why = function (code, text) {
      pgWhy.textContent = "";
      if (code) { var b = document.createElement("b"); b.textContent = code; pgWhy.appendChild(b); pgWhy.appendChild(document.createTextNode(" · ")); }
      pgWhy.appendChild(document.createTextNode(text));
    };
    var explain = function (method, url, code) {
      var path = url.pathname, decoded = path;
      try { decoded = decodeURIComponent(path); } catch (e) {}
      var api = path === "/api/likes";
      if (code === 200) {
        if (method === "HEAD") return "HEAD gets the same status line and headers as GET, Content-Length included, and then no body at all.";
        if (api) return "The like counter, as JSON. A POST here would add a like, so this page won’t send one.";
        return "A file that exists, asked for with " + method + ". The Content-Type comes from its extension.";
      }
      if (code === 400) return /%(?![0-9a-fA-F]{2})/.test(path) ? "A % has to be followed by two hex digits. This one isn’t, so the parser turns the request down before it looks at the disk, and hangs up." : "The parser couldn’t accept that request, so it answers 400 and hangs up.";
      if (code === 403) return /(^|\/)\.\.(\/|$)/.test(decoded) ? "Once %2f is decoded into a slash, the path has a .. segment: a step up and out of the site’s folder. Refused before anything is opened." : "That’s a folder with no index.html in it, so there’s nothing the server will show.";
      if (code === 404) return /(^|\/)\./.test(decoded) ? "Names starting with a dot are treated as missing, so .git doesn’t seem to exist, whether or not it does." : "There’s no file at that path. The body is my 404 page, the start of which is above.";
      if (code === 405) return method + " is a real HTTP method, but " + (api ? "the like counter only takes GET, HEAD and POST." : "files only answer GET and HEAD.") + " The Allow header says what would work.";
      if (code === 413) return "The body is " + kib(picked(bodyPick)) + ". The server reads Content-Length, sees more than 16 KiB, answers without reading the rest and hangs up.";
      if (code === 431) return "The headers ran past 8 KiB before the blank line that ends them, so the server stopped reading and hung up.";
      if (code === 501) return "The parser doesn’t know " + method + ", so it can’t even say which methods would work." + (method === "BREW" ? " (BREW is from the coffee-pot protocol, RFC 2324.)" : "");
      return "The server couldn’t read the file.";
    };

    var sparkle = function (chip) {
      if (reduce || !chip.animate) return;
      chip.animate([{ transform: "scale(1)" }, { transform: "scale(1.3) rotate(-4deg)", offset: 0.3 }, { transform: "scale(0.94)", offset: 0.65 }, { transform: "scale(1)" }], { duration: 480, easing: "ease-out" });
      var colour = getComputedStyle(chip).backgroundColor;
      for (var i = 0; i < 10; i++) {
        var sp = document.createElement("i");
        sp.className = "code-spark";
        sp.style.background = colour;
        chip.appendChild(sp);
        var a = i / 10 * Math.PI * 2 + Math.random() * 0.4, d = 18 + Math.random() * 14;
        sp.animate([{ transform: "translate(-50%, -50%) scale(1)", opacity: 1 }, { transform: "translate(calc(-50% + " + Math.cos(a) * d + "px), calc(-50% + " + Math.sin(a) * d + "px)) scale(0.4)", opacity: 0 }],
          { duration: 520 + Math.random() * 180, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }).finished.catch(function () {}).then(function () { sp.remove(); });
      }
    };
    var collect = function (code) {
      var c = String(code), chip = document.querySelector('.codes .code[data-code="' + c + '"]');
      if (CODES.indexOf(c) < 0) return;
      if (found[c]) { if (chip && chip.animate && !reduce) chip.animate([{ transform: "scale(1)" }, { transform: "scale(1.1)" }, { transform: "scale(1)" }], { duration: 260 }); return; }
      found[c] = true;
      try { localStorage.setItem("pg-found-v1", JSON.stringify(Object.keys(found))); } catch (e) {}
      showScore();
      sparkle(chip);
      if (CODES.every(function (k) { return found[k]; })) {
        if (!reduce) chips.forEach(function (ch, i) {
          ch.animate([{ transform: "none" }, { transform: "translateY(-7px)", offset: 0.4 }, { transform: "none" }], { duration: 520, delay: 300 + i * 70, easing: "ease-in-out" });
        });
        setTimeout(function () { pgWhy.appendChild(document.createTextNode(" That’s all eight: every answer it can give a browser.")); }, 400);
      }
    };

    var busy = false, lastSend = 0;
    var send = function () {
      if (busy || performance.now() - lastSend < 300) return;
      var method = pgMethod.value, typed = pgPath.value.trim() || "/";
      if (typed.charAt(0) !== "/") typed = "/" + typed;
      var url = null;
      try { url = new URL(typed, location.origin); } catch (e) {}
      pgOut.textContent = "";
      if (!url || url.origin !== location.origin) {
        pgLine("closed", ["That path leads away from this server. Start it with a single /."], 0);
        why("", "This only talks to my server, so paths have to stay on it.");
        return;
      }
      var sent = url.pathname + url.search, bodySize = picked(bodyPick), pad = picked(padPick), d = 0;
      pgLine("q", [["mark", "> "], method + " " + sent + " HTTP/1.1"], d);
      pgLine("q", [["mark", "> "], ["hn", "Host"], ": " + location.host], d += 40);
      if (bodySize) pgLine("q", [["mark", "> "], ["hn", "Content-Length"], ": " + bodySize], d += 40);
      if (pad) pgLine("q", [["mark", "> "], ["hn", "X-Pad"], ": aaaaaaaaaaaaaaaa… (" + kib(pad) + ")"], d += 40);
      pgLine("q", [["mark", "> "], "…and your browser’s usual headers"], d += 40);
      if (sent !== typed) pgLine("q", [["mark", "  "], "(your browser rewrote " + typed + " as " + sent + " before sending it)"], d += 40);
      if (method === "POST" && url.pathname === "/api/likes") {
        pgLine("closed", ["  not sent: that one would add a real like"], d += 80);
        why("", "That request is real: it would add a like to the counter. The heart at the bottom of the home page does it properly.");
        return;
      }
      busy = true;
      lastSend = performance.now();
      pgSend.disabled = true;
      var waiting = pgLine("q wait", [["mark", "< "]], d += 80);
      var opts = { method: method, cache: "no-store", redirect: "manual", headers: {} };
      if (bodySize) opts.body = "x".repeat(bodySize);
      if (pad) opts.headers["X-Pad"] = "a".repeat(pad);
      var t0 = performance.now();
      var done = function () { busy = false; pgSend.disabled = false; };
      fetch(url.href, opts).then(function (res) {
        var ms = Math.max(1, Math.round(performance.now() - t0));
        return res.text().then(function (text) { return { res: res, ms: ms, text: text }; });
      }).then(function (r) {
        setTimeout(function () {
          waiting.remove();
          var res = r.res, code = res.status, dd = 0;
          pgLine("st " + kindOf(code), [["mark", "< "], "HTTP/1.1 ", ["code-n", code + " " + (res.statusText || REASON[code] || "")], ["ms", "   " + r.ms + " ms"]], dd);
          var hs = [];
          res.headers.forEach(function (v, k) { hs.push([k, v]); });
          hs.sort(function (a, b) {
            var ia = HEADER_ORDER.indexOf(a[0]), ib = HEADER_ORDER.indexOf(b[0]);
            return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
          });
          hs.forEach(function (h) { pgLine("h", [["mark", "< "], ["hn", titleCase(h[0])], ": " + h[1]], dd += 45); });
          if (method === "HEAD") pgLine("q", [["mark", "  "], "(no body: a HEAD answer stops after the headers)"], dd += 70);
          else if (r.text) {
            var first = r.text.split("\n").filter(function (l) { return l.trim(); })[0] || "";
            var size = Number(res.headers.get("content-length")) || r.text.length;
            pgLine("b", [["mark", "  "], first.length > 64 ? first.slice(0, 64) + "…" : first], dd += 70);
            if (r.text.length > first.length + 1) pgLine("q", [["mark", "  "], "… " + size.toLocaleString("en") + " bytes in all"], dd += 40);
          }
          if ((res.headers.get("connection") || "").toLowerCase() === "close") pgLine("closed", [["mark", "  "], "the server closed the connection"], dd += 70);
          why(String(code), explain(method, url, code));
          setTimeout(function () { collect(code); done(); }, reduce ? 0 : dd + 120);
        }, Math.max(0, (reduce ? 0 : 260) - r.ms));
      }).catch(function () {
        waiting.remove();
        pgLine("closed", [["mark", "< "], "no answer"], 0);
        why("", "Nothing came back. The server may have hung up before your browser read its reply, which can happen with a big body on a slow connection.");
        done();
      });
    };
    pgForm.addEventListener("submit", function (e) { e.preventDefault(); send(); });
    chips.forEach(function (ch) {
      ch.addEventListener("click", function () {
        var ex = EXAMPLES[ch.getAttribute("data-code")];
        pgMethod.value = ex[0];
        pgPath.value = ex[1];
        syncBody();
        pick(bodyPick, ex[2]);
        pick(padPick, ex[3]);
        send();
      });
    });
  }

  /* ---------- the thread pool, simulated ----------
     Visitors arrive at random, each asking for three files over one connection.
     A worker takes a connection from the queue, does the TLS handshake for a new
     one, answers, then follows the server's rules for keep-alive:
       first try: hold the connection until the client has been idle for 5 s
       fixed:     close at once if anyone is waiting, else hold for 2 s
       none:      close after every answer
     Drawn on a canvas in whole pixels, and only while it's on screen. */
  var poolSim = document.getElementById("pool-sim");
  if (poolSim && poolSim.querySelector("canvas").getContext) {
    var pc = document.getElementById("pool-canvas"), pctx = pc.getContext("2d");
    var poolStage = pc.parentNode;
    var workersIn = document.getElementById("pool-workers"), rateIn = document.getElementById("pool-rate");
    var playBtn = document.getElementById("pool-play"), resetBtn = document.getElementById("pool-reset");
    var statQ = document.getElementById("pool-q"), statWait = document.getElementById("pool-wait"), statServed = document.getElementById("pool-served");
    var HAND = 0.15, SERVE = 0.2, MOVE = 0.18, ROWS = 4, ROW_H = 11, TOP = 13;
    var HOLD = { first: 5, fixed: 2 };
    var PCOL, PAL, U = 3, AW = 200, AH = TOP + ROWS * ROW_H + 4, WX = 100, LX0 = 3, LX1 = 90, LANE_Y = 49, SLOTS = 10;
    var SIM = null, playing = !reduce, visible = false, raf = 0, lastFrame = 0, warmed = false, statTimer = 0;

    var readColours = function () {
      var cs = getComputedStyle(document.documentElement), v = function (n) { return cs.getPropertyValue(n).trim(); };
      var dark = root.getAttribute("data-theme") === "dark";
      PCOL = { ink: v("--ink"), muted: v("--muted"), rule: v("--rule"), panel: v("--paper"), track: v("--track"), blue: v("--accent"), green: v("--green"),
        amber: dark ? "#f0b35a" : "#d38a14", edge: v("--key-edge") };
      PAL = dark ? ["#5aa6d6", "#5cb38a", "#ff8fa3", "#f0b35a", "#a99cf0", "#5fd1c4"] : ["#1384cf", "#16935f", "#d9486a", "#c27a12", "#7b6fd6", "#1f9e95"];
    };
    var layout = function () {
      var dpr = window.devicePixelRatio || 1, cssW = poolStage.clientWidth;
      var base = cssW >= 560 ? 3 : 2;
      U = Math.max(base, Math.round(base * dpr)); /* device pixels per art pixel, a whole number so nothing blurs */
      AW = Math.floor(cssW * dpr / U);
      pc.width = Math.round(cssW * dpr);
      ROWS = Math.max(4, Number(workersIn.value));
      AH = TOP + ROWS * ROW_H + 5;
      pc.height = AH * U;
      pc.style.height = (AH * U / dpr) + "px";
      var colW = Math.max(62, Math.min(120, Math.round(AW * 0.44)));
      WX = AW - colW;
      LX1 = WX - 10;
      LANE_Y = TOP + ROWS * ROW_H / 2 - 3;
      SLOTS = Math.max(2, Math.floor((LX1 - LX0 - 6) / 8) + 1);
    };
    var prect = function (x, y, w, h, c) { pctx.fillStyle = c; pctx.fillRect(Math.round(x * U), Math.round(y * U), Math.round(w * U), Math.round(h * U)); };

    var mode = function () { var m = "first"; poolSim.querySelectorAll('input[name="pool-mode"]').forEach(function (r) { if (r.checked) m = r.value; }); return m; };
    var rowY = function (i) { return TOP + (ROWS - SIM.workers.length) * ROW_H / 2 + i * ROW_H; };
    var chipX = function () { return WX + 14; };
    var newWorker = function () { return { state: "free", conn: null, item: null, until: 0, start: 0, holdStart: 0, holdEnd: 0, nextReq: null, zAt: 0 }; };
    var reset = function () {
      SIM = { t: 0, nextArrival: 0.2, queue: [], later: [], workers: [], sparks: [], zs: [], waits: [], served: [], vid: 0, rate: Number(rateIn.value), mode: mode() };
      for (var i = 0; i < Number(workersIn.value); i++) SIM.workers.push(newWorker());
      warmed = false;
    };
    var enqueue = function (v) {
      if (SIM.queue.length >= 90) return; /* a full house; nobody else fits in the picture */
      SIM.queue.push({ v: v, conn: { v: v, fresh: true }, at: SIM.t, x: LX0 - 10, y: LANE_Y });
    };
    var arrive = function () { var id = SIM.vid++; enqueue({ id: id, colour: id % 6, left: 3 }); };
    var take = function (w) {
      var item = SIM.queue.shift();
      SIM.waits.push(SIM.t - item.at);
      if (SIM.waits.length > 20) SIM.waits.shift();
      w.conn = item.conn; w.item = item; w.state = "incoming"; w.until = SIM.t + (reduce ? 0 : MOVE);
    };
    var beginServe = function (w) { w.state = "serve"; w.start = SIM.t; w.until = SIM.t + SERVE; w.conn.v.left--; w.nextReq = null; };
    var closeConn = function (w, gap) {
      var v = w.conn.v;
      if (v.left > 0) SIM.later.push({ at: w.nextReq !== null ? w.nextReq : SIM.t + (gap || 0.3), v: v });
      w.state = "free"; w.conn = null; w.item = null; w.nextReq = null;
    };
    var hold = function (w, secs, next) { w.state = "hold"; w.holdStart = SIM.t; w.holdEnd = SIM.t + secs; w.nextReq = next; w.zAt = SIM.t + 0.3; };
    var finishServe = function (w) {
      SIM.served.push(SIM.t);
      SIM.sparks.push({ x: chipX() + 2, y: w.item ? w.item.y : 0, w: w, born: SIM.t, c: PAL[w.conn.v.colour] });
      w.conn.fresh = false;
      var v = w.conn.v, gap = 0.28 + Math.random() * 0.3, next = v.left > 0 ? SIM.t + gap : null;
      if (SIM.mode === "none") closeConn(w, gap);
      else if (SIM.mode === "fixed" && SIM.queue.length) closeConn(w, gap);
      else hold(w, HOLD[SIM.mode], next);
    };
    var setMode = function (m) {
      SIM.mode = m;
      SIM.workers.forEach(function (w) {
        if (w.state !== "hold") return;
        if (m === "none") closeConn(w);
        else w.holdEnd = w.holdStart + HOLD[m];
      });
    };
    var setWorkers = function (n) {
      while (SIM.workers.length < n) SIM.workers.push(newWorker());
      while (SIM.workers.length > n) {
        var w = SIM.workers.pop();
        if (w.state === "hold") closeConn(w);
        else if (w.state !== "free") {
          if (w.state === "serve") w.conn.v.left++;
          w.item.at = SIM.t;
          SIM.queue.unshift(w.item);
        }
      }
    };
    var step = function (dt) {
      SIM.t += dt;
      var t = SIM.t;
      while (SIM.nextArrival <= t) { arrive(); SIM.nextArrival += -Math.log(1 - Math.random()) / SIM.rate; }
      SIM.later = SIM.later.filter(function (e) { if (e.at <= t) { enqueue(e.v); return false; } return true; });
      SIM.workers.forEach(function (w, i) {
        if (w.state === "incoming" && t >= w.until) {
          if (w.conn.fresh) { w.state = "hand"; w.start = t; w.until = t + HAND; } else beginServe(w);
        }
        if (w.state === "hand" && t >= w.until) beginServe(w);
        if (w.state === "serve" && t >= w.until) finishServe(w);
        if (w.state === "hold") {
          if (w.nextReq !== null && t >= w.nextReq && w.nextReq <= w.holdEnd) {
            /* the next file is asked for over the open connection: no queue, no handshake */
            w.item = { v: w.conn.v, x: chipX(), y: rowY(i) - 5, at: t };
            beginServe(w);
          } else if (t >= w.holdEnd) closeConn(w);
        }
      });
      SIM.workers.forEach(function (w) { if (w.state === "free" && SIM.queue.length) take(w); });
      SIM.served = SIM.served.filter(function (x) { return x > t - 5; });
      SIM.sparks = SIM.sparks.filter(function (sp) { return t - sp.born < 0.6; });
      SIM.zs = SIM.zs.filter(function (z) { return t - z.born < 1.3; });
      if (!reduce) SIM.workers.forEach(function (w, i) {
        if (w.state === "hold" && t >= w.zAt) { SIM.zs.push({ x: chipX() + 7, y: rowY(i) - 2, born: t }); w.zAt = t + 1.1; }
      });
    };
    /* everything glides to where it belongs */
    var simSettle = function (dt, snap) {
      var f = snap || reduce ? 1 : 1 - Math.exp(-dt * 13);
      var visibleSlots = SLOTS - (SIM.queue.length > SLOTS ? 1 : 0);
      SIM.queue.forEach(function (it, k) {
        var tx = k < visibleSlots ? LX1 - 6 - k * 8 : LX0 - 10;
        it.x += (tx - it.x) * f; it.y += (LANE_Y - it.y) * f;
      });
      SIM.workers.forEach(function (w, i) {
        if (!w.item) return;
        var ty = rowY(i) + 1;
        w.item.x += (chipX() - w.item.x) * f; w.item.y += (ty - w.item.y) * f;
      });
    };

    var sprite = function (x, y, c, alpha) {
      pctx.globalAlpha = alpha;
      prect(x, y, 6, 6, c);
      prect(x, y, 6, 1, "rgba(255,255,255,0.38)");
      prect(x, y + 1, 1, 5, "rgba(255,255,255,0.2)");
      prect(x, y + 5, 6, 1, "rgba(0,0,0,0.22)");
      pctx.globalAlpha = 1;
    };
    var label = function (text, x, y) {
      var dpr = window.devicePixelRatio || 1;
      pctx.font = "500 " + Math.round(12 * dpr) + "px " + getComputedStyle(document.documentElement).getPropertyValue("--pixel");
      pctx.fillStyle = PCOL.muted;
      pctx.textBaseline = "top";
      pctx.textRendering = "optimizeSpeed"; /* no ligatures: the pixel font has no fi/fl glyphs */
      pctx.fillText(text, Math.round(x * U), Math.round(y * U));
    };
    var draw = function () {
      var t = SIM.t;
      pctx.clearRect(0, 0, pc.width, pc.height);
      label("queue", LX0, 1);
      label("workers", WX, 1);
      /* the lane */
      for (var x = LX0; x < LX1; x += 2) prect(x, LANE_Y + 8, 1, 1, PCOL.rule);
      prect(LX1 + 2, LANE_Y + 1, 1, 1, PCOL.muted); prect(LX1 + 3, LANE_Y + 2, 1, 1, PCOL.muted); prect(LX1 + 4, LANE_Y + 3, 1, 1, PCOL.muted);
      prect(LX1 + 3, LANE_Y + 4, 1, 1, PCOL.muted); prect(LX1 + 2, LANE_Y + 5, 1, 1, PCOL.muted);
      var visibleSlots = SLOTS - (SIM.queue.length > SLOTS ? 1 : 0);
      SIM.queue.forEach(function (it, k) {
        if (k >= visibleSlots && it.x < LX0 - 6) return;
        var waited = t - it.at;
        var bob = !reduce && waited > 3 ? (Math.sin(t * 10 + it.v.id) > 0 ? -1 : 0) : 0; /* the ones kept waiting fidget */
        sprite(it.x, it.y + bob, PAL[it.v.colour], 1);
      });
      if (SIM.queue.length > visibleSlots) {
        pctx.font = "600 " + Math.round(12 * (window.devicePixelRatio || 1)) + "px " + getComputedStyle(document.documentElement).getPropertyValue("--pixel");
        pctx.fillStyle = PCOL.ink; pctx.textBaseline = "top";
        pctx.fillText("+" + (SIM.queue.length - visibleSlots), Math.round(LX0 * U), Math.round((LANE_Y - 1) * U));
      }
      /* the workers */
      SIM.workers.forEach(function (w, i) {
        var y = rowY(i);
        prect(WX, y, 11, 8, PCOL.edge);
        prect(WX + 1, y + 1, 9, 6, PCOL.panel);
        var led = PCOL.rule;
        if (w.state === "hand" || w.state === "incoming") led = PCOL.blue;
        else if (w.state === "serve") led = PCOL.green;
        else if (w.state === "hold") led = (t * 2.2) % 1 < 0.72 ? PCOL.amber : PCOL.rule;
        prect(WX + 7, y + 3, 2, 2, led);
        for (var k = 0; k < 3; k++) {
          var on = w.state === "serve" && Math.floor(t * 14 + k * 1.7 + i) % 3 === 0;
          prect(WX + 2 + k, y + 3, 1, 1, on ? PCOL.green : PCOL.rule);
          prect(WX + 2 + k, y + 5, 1, 1, PCOL.rule);
        }
        var bx = WX + 23, bw = AW - 3 - bx, by = y + 3;
        prect(bx, by, bw, 2, PCOL.track);
        var fill = 0, colour = PCOL.green;
        if (w.state === "hand") { fill = (t - w.start) / HAND; colour = PCOL.blue; }
        else if (w.state === "serve") { fill = (t - w.start) / SERVE; colour = PCOL.green; }
        else if (w.state === "hold") { fill = Math.max(0, (w.holdEnd - t) / (w.holdEnd - w.holdStart)); colour = PCOL.amber; }
        if (fill > 0) prect(bx, by, Math.max(1, Math.round(bw * Math.min(1, fill))), 2, colour);
        if (w.item) sprite(w.item.x, w.item.y, PAL[w.item.v.colour], w.state === "hold" ? 0.42 : 1);
      });
      /* answers on their way back, and sleepy connections */
      SIM.sparks.forEach(function (sp) {
        var a = (t - sp.born) / 0.6;
        pctx.globalAlpha = 1 - a;
        prect(sp.x + a * 2, sp.y - 2 - a * 9, 2, 2, sp.c);
        pctx.globalAlpha = 1;
      });
      SIM.zs.forEach(function (z) {
        var a = (t - z.born) / 1.3, zx = z.x + Math.round(a * 3), zy = z.y - Math.round(a * 7);
        pctx.globalAlpha = Math.min(1, (1 - a) * 1.6);
        [[0, 0], [1, 0], [2, 0], [3, 0], [2, 1], [1, 2], [0, 3], [1, 3], [2, 3], [3, 3]].forEach(function (q) { prect(zx + q[0], zy + q[1], 1, 1, PCOL.amber); });
        pctx.globalAlpha = 1;
      });
    };
    var stats = function () {
      var t = SIM.t, q = SIM.queue.length, longest = q ? t - SIM.queue[0].at : 0;
      statQ.textContent = q;
      statQ.classList.toggle("bad", q > 5);
      statWait.textContent = q ? longest.toFixed(1) + " s" : "–";
      statWait.classList.toggle("bad", longest > 2);
      statServed.textContent = (SIM.served.length / Math.min(5, Math.max(1, t))).toFixed(1);
    };
    var warm = function () {
      /* start a few seconds in, so there's something to see straight away */
      for (var i = 0; i < 300; i++) { step(1 / 60); simSettle(1 / 60, true); }
      warmed = true;
    };
    var simFrame = function (now) {
      raf = 0;
      if (!playing || !visible || document.hidden) return;
      var dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;
      step(dt); simSettle(dt); draw();
      statTimer += dt;
      if (statTimer > 0.25) { statTimer = 0; stats(); }
      raf = requestAnimationFrame(simFrame);
    };
    var simRun = function () {
      if (raf || !playing || !visible || document.hidden) return;
      if (!warmed) warm();
      lastFrame = performance.now();
      raf = requestAnimationFrame(simFrame);
    };
    var redraw = function () { simSettle(0, true); draw(); stats(); };
    var setPlaying = function (on) {
      playing = on;
      playBtn.classList.toggle("paused", !on);
      playBtn.setAttribute("aria-label", on ? "Pause" : "Play");
      playBtn.title = on ? "Pause" : "Play";
      if (on) simRun();
    };

    readColours();
    layout();
    reset();
    setPlaying(playing);
    redraw();
    new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; simRun(); }, { rootMargin: "60px 0px" }).observe(poolSim);
    document.addEventListener("visibilitychange", simRun);
    if (window.ResizeObserver) new ResizeObserver(function () { layout(); redraw(); }).observe(poolStage);
    new MutationObserver(function () { readColours(); redraw(); }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    poolSim.querySelectorAll('input[name="pool-mode"]').forEach(function (r) { r.addEventListener("change", function () { setMode(mode()); if (!playing) redraw(); }); });
    workersIn.addEventListener("input", function () {
      document.getElementById("pool-workers-out").textContent = workersIn.value;
      setWorkers(Number(workersIn.value));
      layout();
      redraw();
    });
    rateIn.addEventListener("input", function () {
      document.getElementById("pool-rate-out").textContent = rateIn.value;
      SIM.rate = Number(rateIn.value);
      SIM.nextArrival = Math.min(SIM.nextArrival, SIM.t - Math.log(1 - Math.random()) / SIM.rate);
    });
    playBtn.addEventListener("click", function () { setPlaying(!playing); });
    resetBtn.addEventListener("click", function () { reset(); if (!playing) { warm(); redraw(); } else { warm(); } });
  }

  /* ---------- the time in Bengaluru ---------- */
  var clock = document.getElementById("clock");
  if (clock && window.Intl) {
    var f = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true });
    var tick = function () { clock.textContent = "It’s " + f.format(new Date()).toLowerCase() + " in Bengaluru right now."; };
    tick();
    setInterval(tick, 30000);
  }
})();
