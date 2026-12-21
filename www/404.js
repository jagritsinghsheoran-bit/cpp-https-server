/* The 404 page: what the server did with the address you asked for.
   Plain JavaScript, no framework, no build step. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
        .then(function (res) { return res.text().then(function () { return res; }); }) /* read it, so it isn't logged as aborted */
        .then(function (res) {
          var ms = Math.max(1, Math.round(performance.now() - t0));
          var wait = Math.max(0, 650 - (performance.now() - t0)); /* let the search play out */
          setTimeout(function () { if (frantic) frantic.cancel(); settle(res.status, ms, false); }, wait);
        })
        .catch(function () { if (frantic) frantic.cancel(); settle(0, 0, true); });
    });
  }

})();
