/* The two experiments on server.html: "Try to break it" (a small curl in the
   page) and the thread pool simulator. Only that page loads this file. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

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

    var sparkle = function (chip, sparksOnly) {
      if (reduce || !chip.animate) return;
      if (!sparksOnly) chip.animate([{ transform: "scale(1)" }, { transform: "scale(1.3) rotate(-4deg)", offset: 0.3 }, { transform: "scale(0.94)", offset: 0.65 }, { transform: "scale(1)" }], { duration: 480, easing: "ease-out" });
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
        /* all eight: the row hops in a wave and each chip throws its sparks */
        if (!reduce) chips.forEach(function (ch, i) {
          ch.animate([{ transform: "none" }, { transform: "translateY(-7px)", offset: 0.4 }, { transform: "none" }], { duration: 520, delay: 300 + i * 70, easing: "ease-in-out" });
          setTimeout(function () { sparkle(ch, true); }, 420 + i * 70);
        });
        setTimeout(function () { pgWhy.appendChild(document.createTextNode(" That’s all eight: every answer it can give a browser.")); }, 400);
      }
    };

    /* one request at a time; a Send pressed meanwhile goes out right after */
    var busy = false, again = false, lastSend = 0, againTimer = 0;
    var send = function () {
      var since = performance.now() - lastSend;
      if (busy || since < 300) {
        again = true;
        if (!busy) { clearTimeout(againTimer); againTimer = setTimeout(function () { again = false; send(); }, 300 - since); }
        return;
      }
      again = false;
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
      var waiting = pgLine("q wait", [["mark", "< "]], d += 80);
      var opts = { method: method, cache: "no-store", redirect: "manual", headers: {} };
      if (bodySize) opts.body = "x".repeat(bodySize);
      if (pad) opts.headers["X-Pad"] = "a".repeat(pad);
      var t0 = performance.now();
      var done = function () {
        busy = false;
        if (again) { again = false; clearTimeout(againTimer); againTimer = setTimeout(send, 300); }
      };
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

    /* links that open the page with a request ready: ?try=BREW+/coffee#break,
       with &body=1k or 20k and &headers=9k for the size options. The request is
       sent once the playground is on screen. */
    var SIZES = { "1k": 1024, "20k": 20480, "9k": 9216 };
    var enc = function (x) { return encodeURIComponent(x).replace(/%20/g, "+").replace(/%2F/gi, "/"); };
    var shareLink = function () {
      var typed = pgPath.value.trim() || "/", body = picked(bodyPick), pad = picked(padPick);
      if (typed.charAt(0) !== "/") typed = "/" + typed;
      return location.origin + location.pathname + "?try=" + enc(pgMethod.value + " " + typed) +
        (body ? "&body=" + (body === 20480 ? "20k" : "1k") : "") + (pad ? "&headers=9k" : "") + "#break";
    };
    var shareBtn = document.getElementById("pg-share"), shareTimer = 0;
    shareBtn.addEventListener("click", function () {
      var link = shareLink();
      var done = function (ok) {
        shareBtn.textContent = ok ? "link copied" : "copy failed";
        clearTimeout(shareTimer);
        shareTimer = setTimeout(function () { shareBtn.textContent = "copy link"; }, 1800);
        if (!ok) why("", "Here’s the link: " + link);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(function () { done(true); }, function () { done(false); });
      else done(false);
    });
    var asked = new URLSearchParams(location.search).get("try");
    var m = asked && /^\s*([A-Za-z]+)\s+(\S.*?)\s*$/.exec(asked);
    if (m) {
      var wantMethod = m[1].toUpperCase();
      var known = Array.prototype.some.call(pgMethod.options, function (o) { return o.value === wantMethod; });
      if (known) {
        var q = new URLSearchParams(location.search);
        pgMethod.value = wantMethod;
        pgPath.value = m[2].charAt(0) === "/" ? m[2] : "/" + m[2];
        syncBody();
        pick(bodyPick, SIZES[q.get("body")] || 0);
        syncBody();
        pick(padPick, q.get("headers") === "9k" ? 9216 : 0);
        why("", "Someone sent you this request. Here’s what my server says to it.");
        if ("IntersectionObserver" in window) {
          var shareWatch = new IntersectionObserver(function (entries) {
            if (!entries[0].isIntersecting) return;
            shareWatch.disconnect();
            setTimeout(send, reduce ? 0 : 450);
          }, { threshold: 0.5 });
          shareWatch.observe(pgForm);
        } else send();
      }
    }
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
})();
