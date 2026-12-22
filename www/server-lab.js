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
    var pgScore = document.getElementById("pg-score");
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
      if (code === 403) return /(^|\/)\.\.(\/|$)/.test(decoded) ? "Decoded, the path has a .. segment: a step up and out of the site’s folder. Refused before anything is opened." : "That’s a folder with no index.html in it, so there’s nothing the server will show.";
      if (code === 404) return /(^|\/)\./.test(decoded) ? "Names starting with a dot are treated as missing, so .git doesn’t seem to exist, whether or not it does." : "There’s no file at that path. The body is my 404 page; its first line is above.";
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
        setTimeout(function () { pgWhy.appendChild(document.createTextNode(" That’s all eight. The other two, 500 and 505, can’t be reached from a browser.")); }, 400);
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
          pgLine("st " + kindOf(code), [["mark", "< "], "HTTP/1.1 ", ["code-n", code + " " + (res.statusText || REASON[code] || "")], "   ", ["ms", r.ms + " ms"]], dd);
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
  /* ---------- "show the code": the real functions, fetched from GitHub ----------
     Each step on the page has a slot naming the function it describes. The
     file is fetched from the site branch when the slot is opened, the function
     is cut out by matching its braces, and the lines the prose talks about are
     highlighted. If the code moves, it is found by name, not by line number. */
  (function () {
    var slots = document.querySelectorAll(".src[data-src]");
    if (!slots.length || !window.fetch) return;
    var RAW = "https://raw.githubusercontent.com/jagritsinghsheoran-bit/cpp-https-server/site/";
    var BLOB = "https://github.com/jagritsinghsheoran-bit/cpp-https-server/blob/site/";
    var SPECS = {
      accept: { file: "src/server.cpp", after: /Serving /, start: /^\s*while\s*\(\s*true\s*\)/, mark: [/=\s*accept\(/, /set_tcp_nodelay/, /\.submit\(/] },
      worker: { file: "src/thread_pool.cpp", start: /m_threads\.emplace_back\(/, mark: [/m_cv\.wait/, /m_queue\.front\(\)/, /m_handler\(fd\)/] },
      tls: { file: "src/tls.cpp", start: /^\S.*TlsConnection::accept\s*\(/, mark: [/SSL_accept\(/] },
      read: { file: "src/net.cpp", start: /^\S.*\bread_request\s*\(/, mark: [/\\r\\n\\r\\n/, /maxRequestSize/] },
      parse: { file: "src/http.cpp", start: /^\S.*\bparse_request\s*\(/, mark: [/=\s*parse_request_line\(/, /host_count\s*==\s*0/, /host_count\s*>\s*1/] },
      resolve: { file: "src/file_service.cpp", start: /^\S.*\bresolve_path\s*\(/, mark: [/segment\s*==\s*"\.\."/, /segment\[0\]\s*==\s*'\.'/, /\*relative\.begin\(\)\s*==\s*"\.\."/, /"index\.html"/] },
      response: { file: "src/http.cpp", start: /^\S.*\bbuild_response\s*\(/, mark: [/Content-Length: /, /Connection: keep-alive/, /Connection: close/] }
    };
    var files = {};
    var getFile = function (f) {
      if (!files[f]) {
        files[f] = fetch(RAW + f).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.text(); });
        files[f].catch(function () { delete files[f]; });
      }
      return files[f];
    };

    /* from the start line, follow the braces (skipping comments, strings and
       characters) to the one that closes the first block; null for a declaration */
    var blockEnd = function (lines, from) {
      var depth = 0, opened = false, inBlock = false;
      for (var li = from; li < lines.length; li++) {
        var t = lines[li];
        for (var c = 0; c < t.length; c++) {
          var ch = t.charAt(c), nx = t.charAt(c + 1);
          if (inBlock) { if (ch === "*" && nx === "/") { inBlock = false; c++; } continue; }
          if (ch === "/" && nx === "/") break;
          if (ch === "/" && nx === "*") { inBlock = true; c++; continue; }
          if (ch === '"' || ch === "'") {
            for (c++; c < t.length && t.charAt(c) !== ch; c++) if (t.charAt(c) === "\\") c++;
            continue;
          }
          if (ch === ";" && !opened) return null;
          if (ch === "{") { depth++; opened = true; }
          else if (ch === "}") { depth--; if (opened && depth === 0) return li; }
        }
      }
      return null;
    };
    var cut = function (text, spec) {
      var lines = text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n"), i = 0;
      if (spec.after) { while (i < lines.length && !spec.after.test(lines[i])) i++; }
      for (; i < lines.length; i++) {
        if (!spec.start.test(lines[i])) continue;
        var end = blockEnd(lines, i);
        if (end === null) continue;
        /* a closing "});" belongs with its brace */
        return { from: i + 1, to: end + 1, lines: lines.slice(i, end + 1) };
      }
      return null;
    };

    /* a small C++ highlighter: enough to read by, nothing clever */
    var KW = ("if else while for do return auto const constexpr static bool int char void true false nullptr break continue switch case " +
      "default struct class using namespace sizeof new delete this try catch throw noexcept unsigned long short double float enum " +
      "public private protected virtual override template typename inline").split(" ");
    var KWS = {};
    KW.forEach(function (k) { KWS[k] = 1; });
    var TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d[\d']*(?:\.\d+)?[uUlLfFzZ]*\b)|([A-Za-z_]\w*)|(\s+|[^\sA-Za-z_\d"'\/]+|\/)/g;
    var esc = function (x) { return x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
    var paint = function (code) {
      var out = [""], m, afterColons = false;
      var push = function (cls, txt) {
        txt.split("\n").forEach(function (piece, k) {
          if (k) out.push("");
          if (piece) out[out.length - 1] += cls ? '<span class="' + cls + '">' + esc(piece) + "</span>" : esc(piece);
        });
      };
      TOKEN.lastIndex = 0;
      while ((m = TOKEN.exec(code))) {
        if (m[4]) {
          var w = m[4], next = code.slice(TOKEN.lastIndex, TOKEN.lastIndex + 2);
          push(KWS[w] ? "c-kw" : next.charAt(0) === "(" ? "c-fn" : next === "::" ? "c-ns" : (afterColons || /^[A-Z]/.test(w)) ? "c-ty" : "", w);
          afterColons = false;
        } else if (m[5]) {
          push("", m[5]);
          if (!/^\s+$/.test(m[5])) afterColons = /::$/.test(m[5]);
        } else {
          push(m[1] ? "c-com" : m[2] ? "c-str" : "c-num", m[0]);
          afterColons = false;
        }
      }
      return out;
    };

    var CHEV = '<svg class="src-chev" viewBox="0 0 5 7" aria-hidden="true"><path d="M0 0h2v1h1v1h1v1h1v1H4v1H3v1H2v1H0V6h1V5h1V2H1V1H0z"/></svg>';
    slots.forEach(function (slot) {
      var key = slot.getAttribute("data-src"), spec = SPECS[key];
      if (!spec) return;
      var short = spec.file.replace(/^src\//, "");
      var id = "src-" + key;
      slot.innerHTML =
        '<button class="src-toggle" type="button" aria-expanded="false" aria-controls="' + id + '">' + CHEV +
        '<span class="src-say">Show the code</span><span class="src-file">' + short + "</span></button>" +
        '<div class="src-panel" id="' + id + '" role="region" aria-label="The code, from ' + spec.file + '"><div class="src-inner"><div class="src-card">' +
        '<div class="src-head"><span class="src-path">' + spec.file + '</span><span class="src-lines"></span>' +
        '<a class="src-gh" href="' + BLOB + spec.file + '">on GitHub</a></div>' +
        '<pre class="src-code" tabindex="0"><code></code></pre></div></div></div>';
      var btn = slot.querySelector(".src-toggle"), say = slot.querySelector(".src-say");
      var codeEl = slot.querySelector("code"), linesEl = slot.querySelector(".src-lines"), gh = slot.querySelector(".src-gh");
      var loaded = false;
      var load = function () {
        if (loaded) return;
        loaded = true;
        codeEl.innerHTML = '<span class="src-wait">Fetching ' + spec.file + " from GitHub</span>";
        var t0 = performance.now();
        getFile(spec.file).then(function (text) {
          var got = cut(text, spec);
          if (!got) {
            codeEl.innerHTML = '<span class="src-msg">That code has moved since this page was written. The whole file is on GitHub.</span>';
            return;
          }
          var pad = Math.min.apply(null, got.lines.filter(function (l) { return l.trim(); }).map(function (l) { return l.match(/^ */)[0].length; }));
          var body = got.lines.map(function (l) { return l.slice(pad).replace(/\s+$/, ""); });
          var painted = paint(body.join("\n")), width = String(got.to).length;
          var html = painted.map(function (h, k) {
            var marked = spec.mark.some(function (re) { return re.test(got.lines[k]); });
            return '<span class="src-l' + (marked ? " hl" : "") + '"><span class="ln" aria-hidden="true">' +
              (" ".repeat(width) + (got.from + k)).slice(-width) + "</span>" + (h || " ") + "</span>";
          }).join("");
          var show = function () {
            codeEl.innerHTML = html;
            linesEl.textContent = "lines " + got.from + "–" + got.to;
            gh.href = BLOB + spec.file + "#L" + got.from + "-L" + got.to;
            if (!reduce && codeEl.animate) codeEl.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
          };
          /* a beat of "fetching", so a cached answer doesn't just flicker */
          setTimeout(show, Math.max(0, 220 - (performance.now() - t0)));
        }, function () {
          loaded = false;
          codeEl.innerHTML = '<span class="src-msg">Couldn’t reach GitHub just now. The file is one click away.</span>';
        });
      };
      btn.addEventListener("pointerenter", function () { getFile(spec.file).catch(function () {}); });
      btn.addEventListener("focus", function () { getFile(spec.file).catch(function () {}); });
      btn.addEventListener("click", function () {
        var open = btn.getAttribute("aria-expanded") !== "true";
        btn.setAttribute("aria-expanded", String(open));
        slot.classList.toggle("open", open);
        say.textContent = open ? "Hide the code" : "Show the code";
        if (open) load();
      });
    });
  })();

  /* ---------- the timeline: every commit on main ----------
     Bars: lines of C++ at each commit (counted from git, tests left out).
     Above them: requests a second for a 1 KiB file with 100 clients at once,
     from docs/benchmarks.md. Each figure holds from the commit it was measured
     at until the next one; nothing before stage 6 was measured. */
  (function () {
    var box = document.getElementById("tl"), cv = document.getElementById("tl-canvas");
    if (!box || !cv || !cv.getContext) return;
    var REPO = "https://github.com/jagritsinghsheoran-bit/cpp-https-server/commit/";
    var DATA = [
      "e596515|10-26|101|1|Created simple stream server",
      "f5136e1|10-26|101|1|added README.md",
      "8194cd6|10-26|101|1|moved main.cpp back to src",
      "cff053b|10-29|257|1|Built simple client and stream server",
      "801e6c5|10-29|257|1|updated readme and cmake.txt",
      "797942f|10-31|259|2|Created simple echo server",
      "4318da5|10-31|259|2|updated readme",
      "2d656ab|11-01|352|3|Added wrapper class for File descriptors",
      "a3a4886|11-01|334|3|updated file structure and cmake.txt along with minor bugs",
      "0c6d445|11-01|334|3|Update README for echo server and FileDescriptor",
      "af881bb|12-01|364|3|Added error handling for getaddrinfo and listening socket creation using std::expected",
      "a4d0dfa|12-01|364|3|Update README for std::expected listener setup",
      "1c3ff7f|12-02|359|3|added std::expected helpers, send_all() now resumes after partial sends and recv_some reports closed connections,recv/send errors are now logged with their reasons,and Cmake.txt was also updated with addressSanitizers and UBsan",
      "ed0c184|12-02|359|3|Mark TCP stages complete and plan HTTP stage",
      "4bb80f9|12-03|431|4|Add read_request with header size limit",
      "12168f4|12-03|431|4|Update README for HTTP responses and request reading",
      "ca836be|12-06|736|4|Added request-line parser as http library along with updated README",
      "121a954|12-06|808|4|Use request-line parser in the server",
      "528a81e|12-07|831|4|Return 404 for unknown targets and support HEAD",
      "e065f0d|12-07|831|4|Omit body from 404 responses to HEAD",
      "bb66cf3|12-08|997|4|Parse request headers and require one Host",
      "ba7ccd6|12-08|997|4|Document request parsing and supported HTTP subset",
      "a40ecdb|12-10|997|4|Add parser unit tests",
      "cbc8bfc|12-10|1038|4|Move socket code into net library",
      "4b4fb69|12-10|1038|4|updated README",
      "19828d8|12-14|1161|5|Add Response builder, error responses and target decoding",
      "f264d2a|12-15|1356|5|Update README|the real message was a file path",
      "a4baa30|12-17|1394|5|Add --root option and receive timeout",
      "5fbed4e|12-17|1394|5|Add --root option and receive timeout; complete stage 5",
      "e4b1a32|12-17|1394|5|Remove unit tests and simplify build",
      "a75942d|12-17|1394|6|Raise listen backlog to SOMAXCONN and recv buffer to 8 KiB",
      "5feecd1|12-17|1394|6|Add stage 6 single-threaded baseline benchmarks",
      "8612445|12-17|1394|6|Stop tracking build-release and fix benchmark commit hash",
      "7f99bf2|12-17|1394|6|Remove empty Experiments section from benchmarks",
      "46b4a8f|12-17|1394|6|Fix measured commit hash and summary typos",
      "30c6ab7|12-17|1394|6|Correct large-file throughput range in benchmarks",
      "ba004b2|12-17|1394|6|Correct large-file throughput range in README",
      "3ae4592|12-18|1510|7|Add thread pool and --threads option",
      "7cdbb4e|12-18|1510|7|Benchmark thread pool against single-threaded baseline",
      "10a2550|12-18|1510|7|Restructure README, move client to examples/, add MIT license",
      "a42668b|12-18|1510|7|Fix style.css path in README",
      "794f39b|12-18|1417|7|Remove unused stage 1 client",
      "86730ef|12-18|1417|7|Trim testing section in README",
      "e610b5d|12-19|1456|7|Add HTTP keep-alive",
      "af29adc|12-19|1456|7|Benchmark keep-alive and document it in README",
      "a1ebddc|12-19|1481|7|Limit keep-alive starvation: 2 s idle timeout, close when clients are waiting",
      "81db98e|12-19|1481|7|Simplify README performance section",
      "3af1309|12-19|1481|7|Benchmark keep-alive after the starvation fix",
      "5297840|12-19|1481|7|Mark stage 7 complete",
      "4cee3c1|12-19|1645|8|Serve HTTPS with OpenSSL",
      "e1656e0|12-19|1645|8|Fix TLS setup error message and uninitialized ReadError kind",
      "bb80e45|12-19|1645|8|Benchmark TLS and document stage 8",
      "04dc8ed|12-19|1645|8|Move epoll experiment to stretch goals",
      "71693ef|12-19|1667|8|Set TCP_NODELAY on accepted connections",
      "7617732|12-19|1667|8|Benchmark TCP_NODELAY, ECDSA and more workers over TLS",
      "9117dd4|12-19|1668|9|Add --port option and document deployment plan",
      "57a2e61|12-22|1778|9|Read request bodies and answer 405 for unsupported methods",
      "47f2c56|12-22|1778|9|Document request bodies, 405 and branches",
      "56283dc|12-22|1779|9|Serve .pdf as application/pdf, so browsers open PDFs instead of downloading them",
      "b0eef1f|12-22|1797|9|Serve root/404.html for missing files when it exists",
      "3e6ac34|12-22|1799|9|Serve .xml as application/xml and .woff2 as font/woff2",
      "e55f4e3|12-22|1799|9|Shorten the README and move details into docs/",
      "bdd6b81|12-22|1799|9|Document the deployment"
    ];
    var STAGES = { 1: "A socket", 2: "An echo server", 3: "Owning its resources", 4: "Speaking HTTP", 5: "Serving files", 6: "The first benchmark", 7: "Thread pool and keep-alive", 8: "HTTPS", 9: "Ready for this site" };
    var STAGE_NOTE = {
      1: "A TCP server and a client: socket, bind, listen, accept, send. Nothing to measure yet.",
      2: "An echo server that copes with partial sends and clients that vanish.",
      3: "Sockets owned by an RAII class, errors returned as std::expected, and sanitizers on in debug builds (stage 0).",
      4: "It reads a request, parses it and answers in HTTP/1.1. Not benchmarked yet.",
      5: "It serves real files from a folder, and refuses paths that try to leave it. Not benchmarked yet.",
      9: "Since stage 8: a --port option, request bodies, 405s, a 404 page and more MIME types. Not benchmarked since."
    };
    var RUNS = {
      "a75942d": { rps: 45349, note: "One thread, and a new connection for every request." },
      "3ae4592": { rps: 94276, note: "A pool of 4 worker threads takes connections from a queue." },
      "e610b5d": { rps: 126420, bad: true, note: "Keep-alive. Looks faster, but only 4 of the 100 clients ever got an answer: the starvation bug." },
      "a1ebddc": { rps: 96253, note: "The fix: every client gets answered again." },
      "4cee3c1": { rps: 9909, note: "HTTPS. With clients waiting, keep-alive is dropped, so every request pays for a new TLS handshake." },
      "7617732": { rps: 129842, note: "TCP_NODELAY, and 100 workers instead of 4: nobody waits, so each client keeps its one handshake." }
    };
    var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var run = null;
    var C = DATA.map(function (row) {
      var p = row.split("|"), st = Number(p[3]);
      if (st < 6 || st > 8) run = null;
      if (RUNS[p[0]]) run = p[0];
      return { h: p[0], date: Number(p[1].slice(3)) + " " + MONTHS[Number(p[1].slice(0, 2)) - 1], loc: Number(p[2]), st: st, msg: p[4], aside: p[5] || "", run: run };
    });
    var N = C.length, MAXV = 140000, MAXL = 2000;

    var tctx = cv.getContext("2d");
    var TU = 2, TW = 300, P = 4, X0 = 0, colX = [], gx = {}, yU0 = 0, yU1 = 0, yL0 = 0, yL1 = 0, yS = 0, fpx = 11, dprNow = 1;
    var COL = {};
    var readColours = function () {
      var cs = getComputedStyle(root), v = function (n) { return cs.getPropertyValue(n).trim(); };
      var dark = root.getAttribute("data-theme") === "dark";
      COL = { ink: v("--ink"), muted: v("--muted"), rule: v("--rule"), green: v("--green"), accent: v("--accent"), band: v("--paper-2"),
        bar: dark ? "#2c3f4b" : "#c3d3d6", barOn: dark ? "#6f8792" : "#7e959c", amber: dark ? "#f0b35a" : "#d38a14", font: v("--pixel") };
    };
    var layout = function () {
      var dpr = window.devicePixelRatio || 1, cssW = cv.parentElement.clientWidth;
      if (!cssW) return false;
      var wide = cssW >= 560;
      dprNow = dpr;
      TU = Math.max(1, Math.round((wide ? 2 : 1) * dpr));
      TW = Math.floor(cssW * dpr / TU);
      P = Math.max(3, Math.floor((TW - 2) / (N + 8)));
      X0 = Math.floor((TW - P * (N + 8) + 1) / 2);
      colX = [];
      gx = {};
      var x = X0;
      C.forEach(function (c, i) {
        if (i && c.st !== C[i - 1].st) x += P; /* an empty slot between stages */
        colX.push(x);
        if (!gx[c.st]) gx[c.st] = { a: x, b: x + P - 1, first: i };
        gx[c.st].b = x + P - 1;
        x += P;
      });
      var art = function (css) { return Math.round(css * dpr / TU); };
      yU0 = art(22);
      yU1 = yU0 + art(wide ? 124 : 100);
      yL0 = yU1 + art(30);
      yL1 = yL0 + art(wide ? 56 : 46);
      yS = yL1 + art(8);
      var AH = yS + art(16);
      cv.width = Math.round(cssW * dpr);
      cv.height = AH * TU;
      cv.style.height = (AH * TU / dpr) + "px";
      fpx = Math.round(11 * dpr);
      return true;
    };
    var rect = function (x, y, w, h, c) { tctx.fillStyle = c; tctx.fillRect(x * TU, y * TU, w * TU, h * TU); };
    var text = function (s, x, y, c, align, weight) {
      tctx.font = (weight || 500) + " " + fpx + "px " + COL.font;
      tctx.fillStyle = c;
      tctx.textAlign = align || "left";
      tctx.textBaseline = "alphabetic";
      tctx.fillText(s, Math.round(x * TU), Math.round(y * TU));
    };
    var hU = function (v) { return Math.max(1, Math.round(v / MAXV * (yU1 - yU0))); };
    var hL = function (l) { return Math.max(1, Math.round(l / MAXL * (yL1 - yL0))); };

    var sel = N - 1, shown = 0, animStart = 0, raf = 0, pops = [];
    C.forEach(function (c, i) { if (c.h === "7617732") sel = i; });

    var draw = function (now) {
      if (!colX.length) return;
      tctx.clearRect(0, 0, cv.width, cv.height);
      var full = Math.floor(shown), frac = shown - full, s = C[sel];
      /* the selected commit's band, through both charts */
      rect(colX[sel] - 1, yU0 - 2, P + 1, yL1 - yU0 + 3, COL.band);

      /* labels and guides for the upper chart */
      text("requests a second", X0, yU0 - Math.round(9 * dprNow / TU), COL.muted);
      [50000, 100000].forEach(function (v) {
        var y = yU1 - hU(v);
        for (var gxp = X0; gxp < X0 + P * (N + 8); gxp += 3) rect(gxp, y, 1, 1, COL.rule);
        text(v / 1000 + "k", X0 + P * (N + 8), y - 2, COL.muted, "right");
      });
      rect(X0, yU1, P * (N + 8) - 1, 1, COL.rule);
      var firstRun = gx[6].a;
      tctx.font = "500 " + fpx + "px " + COL.font;
      var midX = (X0 + firstRun) / 2, midY = (yU0 + yU1) / 2 + 3, lineGap = Math.round(15 * dprNow / TU);
      if (tctx.measureText("not benchmarked before stage 6").width < (firstRun - X0 - 6) * TU) text("not benchmarked before stage 6", midX, midY, COL.muted, "center");
      else { text("not benchmarked", midX, midY - lineGap / 2, COL.muted, "center"); text("before stage 6", midX, midY + lineGap / 2, COL.muted, "center"); }

      /* requests a second: a step for each figure, held until the next */
      for (var i = 0; i < N && i <= full; i++) {
        var c = C[i];
        if (!c.run) continue;
        var r = RUNS[c.run], grow = i === full ? frac : 1;
        if (grow <= 0) continue;
        var x = colX[i], w = (i + 1 < N && C[i + 1].run) ? colX[i + 1] - x : P - 1;
        var h = Math.max(1, Math.round(hU(r.rps) * Math.min(1, grow * 1.4))), top = yU1 - h;
        var edge = r.bad ? COL.amber : COL.green;
        tctx.globalAlpha = 0.22;
        rect(x, top, w, h, edge);
        tctx.globalAlpha = 1;
        if (r.bad) {
          tctx.globalAlpha = 0.55;
          for (var xx = x; xx < x + w; xx++) for (var yy = top + 1; yy < yU1; yy++) if ((xx + yy) % 3 === 0) rect(xx, yy, 1, 1, COL.amber);
          tctx.globalAlpha = 1;
        }
        rect(x, top, w, 1, edge);
        /* the step's riser, from the previous level */
        var prevTop = (i > 0 && C[i - 1].run) ? yU1 - hU(RUNS[C[i - 1].run].rps) : yU1;
        if (c.run === c.h && prevTop !== top) rect(x, Math.min(prevTop, top), 1, Math.abs(prevTop - top) + 1, edge);
        if (c.run === c.h) rect(x, top - 1, 2, 2, COL.ink); /* benchmarked here */
      }

      /* lines of C++ */
      text("lines of C++", X0, yL0 - Math.round(7 * dprNow / TU), COL.muted);
      for (var k = 0; k < N && k <= full; k++) {
        var g = k === full ? frac : 1;
        if (g <= 0) continue;
        var hh = Math.max(1, Math.round(hL(C[k].loc) * g));
        rect(colX[k], yL1 - hh, P - 1, hh, k === sel ? COL.accent : C[k].st === s.st ? COL.barOn : COL.bar);
      }

      /* stage numbers */
      Object.keys(gx).forEach(function (st) {
        var gr = gx[st], on = Number(st) === s.st;
        text(st === "9" ? "site" : st, (gr.a + gr.b + 1) / 2, yS + Math.round(11 * dprNow / TU), on ? COL.ink : COL.muted, "center", on ? 700 : 500);
        if (on) rect(gr.a, yS - 1, gr.b - gr.a + 1, 1, COL.ink);
      });

      /* a little burst where each benchmark lands */
      pops = pops.filter(function (p) { return now - p.t < 420; });
      pops.forEach(function (p) {
        var a = (now - p.t) / 420, d = Math.round(2 + a * 5);
        tctx.globalAlpha = 1 - a;
        [[-d, 0], [d, 0], [0, -d], [0, d], [-d + 1, -d + 1], [d - 1, -d + 1]].forEach(function (o) { rect(p.x + o[0], p.y + o[1], 1, 1, p.c); });
        tctx.globalAlpha = 1;
      });
    };

    var title = document.getElementById("tl-title"), hash = document.getElementById("tl-hash"), msg = document.getElementById("tl-msg");
    var dateEl = document.getElementById("tl-date"), note = document.getElementById("tl-note"), locEl = document.getElementById("tl-loc"), rpsEl = document.getElementById("tl-rps");
    var fmt = function (n) { return n.toLocaleString("en-US"); };
    var readout = function () {
      var c = C[sel], r = c.run ? RUNS[c.run] : null;
      title.textContent = (c.st === 9 ? "After stage 8" : "Stage " + c.st) + " · " + STAGES[c.st];
      dateEl.textContent = c.date;
      hash.textContent = c.h;
      hash.href = REPO + c.h;
      msg.textContent = c.msg;
      if (c.aside) {
        var aside = document.createElement("span");
        aside.className = "tl-aside";
        aside.textContent = " (" + c.aside + ")";
        msg.appendChild(aside);
      }
      locEl.textContent = fmt(c.loc);
      rpsEl.textContent = r ? fmt(r.rps) : "–";
      rpsEl.classList.toggle("warn", !!(r && r.bad));
      note.textContent = r ? (c.run === c.h ? "" : "Not benchmarked at this commit; this is the figure from " + c.run + ". ") + r.note : (STAGE_NOTE[c.st] || "");
      cv.setAttribute("aria-valuenow", String(sel + 1));
      cv.setAttribute("aria-valuetext", title.textContent + ", " + c.date + ". " + c.msg + (c.aside ? " (" + c.aside + ")" : "") + ". " + fmt(c.loc) + " lines of C++" + (r ? ", " + fmt(r.rps) + " requests a second" : "") + ".");
    };
    var select = function (i) {
      i = Math.max(0, Math.min(N - 1, i));
      if (shown < N) finish();
      if (i === sel) return;
      sel = i;
      readout();
      draw(performance.now());
    };
    var finish = function () {
      shown = N;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      draw(performance.now());
    };
    var tick = function (now) {
      raf = 0;
      var t = Math.min(1, (now - animStart) / 1900);
      var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      var before = Math.floor(shown);
      shown = e * N;
      for (var i = before; i < Math.min(N, Math.floor(shown) + 1); i++) {
        var c = C[i];
        if (RUNS[c.h] && !C[i].popped && shown - i > 0.3) {
          C[i].popped = true;
          pops.push({ x: colX[i], y: yU1 - hU(RUNS[c.h].rps), t: now, c: RUNS[c.h].bad ? COL.amber : COL.green });
        }
      }
      draw(now);
      if (t < 1 || pops.length) raf = requestAnimationFrame(tick);
    };

    cv.setAttribute("aria-valuemax", String(N));
    readColours();
    var ready = layout();
    readout();
    if (reduce || !("IntersectionObserver" in window)) { shown = N; draw(0); }
    else {
      draw(0);
      var seen = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        seen.disconnect();
        animStart = performance.now();
        raf = requestAnimationFrame(tick);
      }, { threshold: 0.45 });
      seen.observe(cv);
    }

    var pick = function (e) {
      var r = cv.getBoundingClientRect();
      var ax = (e.clientX - r.left) * (window.devicePixelRatio || 1) / TU, best = 0, bd = Infinity;
      colX.forEach(function (x, i) { var d = Math.abs(x + P / 2 - ax); if (d < bd) { bd = d; best = i; } });
      select(best);
    };
    var dragging = false;
    cv.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse" || dragging) pick(e); });
    cv.addEventListener("pointerdown", function (e) { dragging = true; pick(e); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { cv.addEventListener(n, function () { dragging = false; }); });
    cv.addEventListener("keydown", function (e) {
      var i = sel, st = C[sel].st;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") i++;
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") i--;
      else if (e.key === "Home") i = 0;
      else if (e.key === "End") i = N - 1;
      else if (e.key === "PageDown") i = gx[st + 1] ? gx[st + 1].first : N - 1;
      else if (e.key === "PageUp") i = gx[st].first < sel ? gx[st].first : gx[st - 1] ? gx[st - 1].first : 0;
      else return;
      e.preventDefault();
      select(i);
    });
    if (window.ResizeObserver) new ResizeObserver(function () { if (layout()) draw(performance.now()); }).observe(cv.parentElement);
    new MutationObserver(function () { readColours(); draw(performance.now()); }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(performance.now()); });
    if (!ready) requestAnimationFrame(function () { if (layout()) draw(0); });
  })();
})();
