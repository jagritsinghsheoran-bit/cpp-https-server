/* The home page: the emulator's recordings, the search engine replay, copying the email address, likes,
   recent commits and the time in Bengaluru.
   Plain JavaScript, no framework, no build step. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- the emulator's recordings ----------
     The page itself holds the Tetris GIF, so it plays without JS. This adds the
     choice of ROM and a button that stops a recording: a GIF can't be paused,
     so stopping shows a still from it instead. With reduced motion the still
     comes first and nothing moves until you press Play. */
  var chip = document.getElementById("chip-demo");
  if (chip) {
    var ROMS = {
      tetris: { gif: "/chip8/tetris.gif", still: "/chip8/tetris.png",
        alt: "Tetris running in the emulator: white blocks fall into a narrow well on a black screen.",
        note: "Tetris, recorded in the emulator. The whole game is 494 bytes." },
      pong: { gif: "/chip8/pong.gif", still: "/chip8/pong.png",
        alt: "Pong running in the emulator: two paddles, a ball and the score on a black screen.",
        note: "Pong, recorded in the emulator. This one fits in 246 bytes." },
      ibm: { gif: null, still: "/chip8/ibm-logo.png",
        alt: "The IBM logo in striped white letters on a black screen.",
        note: "The IBM logo: 132 bytes, and the first ROM my emulator ran." }
    };
    var chipImg = chip.querySelector("img"), chipBtn = chip.querySelector(".term-replay");
    var chipPick = document.getElementById("chip-pick"), chipNote = document.getElementById("chip-note");
    var rom = "tetris", moving = !reduce, asked = 0;
    var showRom = function () {
      var r = ROMS[rom], src = moving && r.gif ? r.gif : r.still, id = ++asked;
      chipBtn.textContent = moving ? "Stop" : "Play";
      chipBtn.setAttribute("aria-label", (moving ? "Stop" : "Play") + " the recording");
      chipBtn.style.visibility = r.gif ? "" : "hidden"; /* the logo is a still picture */
      if (chipNote.textContent !== r.note) chipNote.textContent = r.note;
      /* the old picture stays up until the new one has arrived, so the screen never blinks */
      var next = new Image();
      var swap = function () {
        if (id !== asked) return;
        var still = chip.querySelector("source"); /* it would win over the src we set */
        if (still) still.remove();
        chipImg.loading = "eager";
        chipImg.src = src;
        chipImg.alt = r.alt;
      };
      next.onload = next.onerror = swap;
      next.src = src;
    };
    chipBtn.addEventListener("click", function () { moving = !moving; showRom(); });
    chipPick.addEventListener("change", function (e) { rom = e.target.value; showRom(); });
    chipBtn.textContent = moving ? "Stop" : "Play";
    chipBtn.setAttribute("aria-label", (moving ? "Stop" : "Play") + " the recording");
    chipBtn.hidden = false;
    chipBtn.classList.add("on");
    chipPick.hidden = false;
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


  var ago = window.site.ago;

  /* ---------- recent commits ----------
     The newest commits from all three project repositories, merged by date. Like the
     line above, the visitor's browser asks GitHub directly, only once the section
     is near the screen, and keeps the answer for 30 minutes. If GitHub doesn't
     answer, the placeholder rows give way to a short note and the links below. */
  var commits = document.getElementById("commits");
  if (commits && window.fetch && "IntersectionObserver" in window) {
    var LOG_KEY = "log-v2", LOG_FRESH = 30 * 60 * 1000, SHOW = 8;
    var REPOS = [
      { name: "cpp-https-server", tag: "server", cls: "server" },
      { name: "chip-8-emulator", tag: "chip-8", cls: "chip" },
      { name: "cpp-file-search-engine", tag: "search", cls: "search" }
    ];
    var waitRows = function () {
      var widths = ["74%", "58%", "66%", "48%", "70%", "54%", "62%", "50%"];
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
    /* GitHub didn't answer and nothing is saved: no list, just the links to
       the full histories below it */
    var logFailed = function () {
      commits.hidden = true;
      commits.setAttribute("aria-busy", "false");
      var intro = commits.previousElementSibling;
      if (intro && intro.tagName === "P") intro.textContent = "The latest changes to my three projects are on GitHub.";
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
          .catch(function () { return null; }); /* one repo failing still shows the others */
      })).then(function (results) {
        var ok = results.filter(Boolean);
        if (!ok.length) { if (cached) showLog(cached.list); else logFailed(); return; }
        /* newest first, but each project keeps at least two rows, so a busy week
           on one doesn't push the others off the list */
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


  /* ---------- the time in Bengaluru ---------- */
  var clock = document.getElementById("clock");
  if (clock && window.Intl) {
    var f = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true });
    var tick = function () { clock.textContent = "It’s " + f.format(new Date()).toLowerCase() + " in Bengaluru right now."; };
    tick();
    setInterval(tick, 30000);
  }
})();
