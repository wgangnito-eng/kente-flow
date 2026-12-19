/* Kente Flow — générateur de niveaux.
   Principe : on trace un chemin unique qui visite TOUTES les cases de la grille (méthode « backbite »),
   puis on le découpe en fils. Chaque niveau généré est donc toujours résoluble et remplit toute la trame. */
(function (root) {
  'use strict';

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hamiltonian(n, rnd) {
    var p = [], r, c;
    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) p.push(r * n + (r % 2 ? n - 1 - c : c));
    }
    var rounds = n * n * 40;
    for (var it = 0; it < rounds; it++) {
      if (rnd() < 0.5) p.reverse();
      var head = p[p.length - 1], hr = Math.floor(head / n), hc = head % n, nb = [];
      if (hr > 0) nb.push(head - n);
      if (hr < n - 1) nb.push(head + n);
      if (hc > 0) nb.push(head - 1);
      if (hc < n - 1) nb.push(head + 1);
      var pick = nb[Math.floor(rnd() * nb.length)];
      var j = p.indexOf(pick);
      if (j === p.length - 2) continue;
      p = p.slice(0, j + 1).concat(p.slice(j + 1).reverse());
    }
    return p;
  }

  function shuffle(list, rnd) {
    for (var i = list.length - 1; i > 0; i--) {
      var k = Math.floor(rnd() * (i + 1)), t = list[i];
      list[i] = list[k]; list[k] = t;
    }
    return list;
  }

  /* make(n, pairs, seed, { longMin }) → tableau de fils (chaque fil = liste de cases adjacentes) */
  function make(n, pairs, seed, opt) {
    opt = opt || {};
    var rnd = rng(seed), total = n * n, minLen = 3;
    var longMin = opt.longMin == null ? 0.34 : opt.longMin;
    var path = hamiltonian(n, rnd);
    var lens = [], i;
    for (i = 0; i < pairs; i++) lens.push(minLen);
    var longLen = Math.max(minLen, Math.round(total * (longMin + rnd() * 0.08)));
    longLen = Math.min(longLen, total - minLen * (pairs - 1));
    lens[0] = longLen;
    var rest = total - longLen - minLen * (pairs - 1);
    while (rest > 0) { lens[1 + Math.floor(rnd() * (pairs - 1))]++; rest--; }
    shuffle(lens, rnd);
    var out = [], at = 0;
    for (i = 0; i < pairs; i++) {
      var piece = path.slice(at, at + lens[i]);
      at += lens[i];
      if (rnd() < 0.5) piece.reverse();
      out.push(piece);
    }
    return shuffle(out, rnd);
  }

  /* Vérifie qu'un niveau est valide (cases adjacentes, grille entièrement remplie, aucun doublon). */
  function check(n, paths) {
    var seen = {}, count = 0;
    for (var i = 0; i < paths.length; i++) {
      var p = paths[i];
      if (p.length < 2) return false;
      for (var k = 0; k < p.length; k++) {
        var c = p[k];
        if (c < 0 || c >= n * n || seen[c]) return false;
        seen[c] = 1; count++;
        if (k) {
          var a = p[k - 1];
          if (Math.abs(Math.floor(a / n) - Math.floor(c / n)) + Math.abs((a % n) - (c % n)) !== 1) return false;
        }
      }
    }
    return count === n * n;
  }

  var api = { make: make, check: check, rng: rng };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KenteGen = api;
})(typeof window !== 'undefined' ? window : globalThis);
