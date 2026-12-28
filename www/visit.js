/* Shared by / and /server.html: the pixel art, the bar that shows how long
   this page took, "Send another request", and the live response headers.
   Plain JavaScript, no framework, no build step. */
(function () {
  "use strict";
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
    gamepad: [
      "................",
      ".......#........",
      ".......##.......",
      "........#.......",
      "..############..",
      ".#oooooooooooo#.",
      "#ooo#ooooooo+oo#",
      "#oo###oooo+ooo+#",
      "#ooo#ooooooo+oo#",
      "#oooooooooooooo#",
      "#ooo########ooo#",
      "#oo#........#oo#",
      ".##..........##."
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
    /* "Send another request" cuts this trip short if it is pressed early */
    setTimeout(function () { sendPacket().catch(function () {}); }, delay);
  }


  document.addEventListener("hero-start", function () {
    if (document.getElementById("bar")) firstDraw(reduce ? 0 : 650);
  });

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
    /* the (empty) body is read too: a response left unread is cancelled when
       it is thrown away, and shows up as an aborted request */
    fetch(location.pathname, { method: "HEAD", cache: "no-store" }).then(function (r) {
      slots.forEach(function (s) {
        var v = r.headers.get(s.getAttribute("data-h"));
        if (v) s.textContent = v;
      });
      return r.text();
    }).catch(function () {});
  }

})();
