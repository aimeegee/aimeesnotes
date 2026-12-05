// In-page search. Loads index.json on first focus, case-insensitive substring
// match (works for Chinese). Ranking: title > tags > summary > content.
(function () {
  var input = document.getElementById("search");
  var out = document.getElementById("search-results");
  var main = document.getElementById("main");
  var src = document.currentScript && document.currentScript.dataset.index;
  if (!input || !out || !main || !src) return;

  var notes = null, loading = null;
  function load() {
    if (!loading) {
      loading = fetch(src).then(function (r) { return r.json(); })
        .then(function (d) { notes = d; })
        .catch(function () { notes = []; });
    }
    return loading;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function score(n, terms) {
    var t = n.title.toLowerCase(), g = n.tags.join(" ").toLowerCase(),
        s = (n.summary || "").toLowerCase(), c = (n.content || "").toLowerCase(), total = 0;
    for (var i = 0; i < terms.length; i++) {
      var q = terms[i], hit = t.indexOf(q) >= 0 ? 8 : g.indexOf(q) >= 0 ? 4 : s.indexOf(q) >= 0 ? 2 : c.indexOf(q) >= 0 ? 1 : 0;
      if (!hit) return 0; // every term must match somewhere
      total += hit;
    }
    return total;
  }

  function render() {
    var q = input.value.trim().toLowerCase();
    if (!q) { out.hidden = true; main.hidden = false; return; }
    if (!notes) { load().then(render); return; }
    var terms = q.split(/\s+/);
    var hits = notes.map(function (n) { return { n: n, s: score(n, terms) }; })
      .filter(function (h) { return h.s > 0; })
      .sort(function (a, b) { return b.s - a.s || (a.n.updated < b.n.updated ? 1 : -1); });
    var html = '<h2 class="list-heading">' + hits.length + ' result' + (hits.length === 1 ? '' : 's') + ' for “' + esc(input.value.trim()) + '”</h2><ul class="note-list">';
    hits.slice(0, 50).forEach(function (h) {
      var n = h.n;
      html += '<li class="note-row"><time>' + esc(n.updated) + '</time> <a class="note-title" href="' + esc(n.url) + '">' + esc(n.title) + '</a>' +
        (n.status !== "active" ? ' <span class="badge badge-' + esc(n.status) + '">' + esc(n.status) + '</span>' : '') +
        ' <span class="note-meta"><span class="cat">' + esc(n.category) + '</span>' +
        n.tags.map(function (t) { return ' <span class="tag">#' + esc(t) + '</span>'; }).join("") + '</span>' +
        (n.summary ? '<div class="muted summary">' + esc(n.summary) + '</div>' : '') + '</li>';
    });
    out.innerHTML = html + '</ul>';
    out.hidden = false; main.hidden = true;
  }

  input.addEventListener("focus", load, { once: true });
  input.addEventListener("input", render);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { input.value = ""; render(); }
    if (e.key === "Enter") { var a = out.querySelector("a.note-title"); if (a) location.href = a.href; }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && document.activeElement !== input && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) {
      e.preventDefault(); input.focus();
    }
  });
})();
