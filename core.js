/* Nos repas – logique pure : dates, semaine au rythme des courses, parts, liste, stock.
   Aucun accès à la page ni au stockage : tout passe par l'objet S (les données), ce qui permet les tests avec Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(this, function () {
  'use strict';

  var RAYONS = ['Fruits et légumes', 'Viandes et poissons', 'Crèmerie et frais', 'Épicerie', 'Surgelés', 'Boulangerie'];
  var TINT = ['#F5D3BF', '#F6E3B8', '#D3E4F4', '#DCEBCF'];
  var JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  var J3 = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var MOIS3 = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var LIEU_RAYON = ['frigo', 'frigo', 'frigo', 'placard', 'congel', 'placard'];
  var EPS = 0.001;

  /* ---------- Dates : chaînes AAAA-MM-JJ ---------- */
  function d2(n) { return (n < 10 ? '0' : '') + n; }
  function date(s) { var p = s.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)); }
  function iso(d) { return d.getUTCFullYear() + '-' + d2(d.getUTCMonth() + 1) + '-' + d2(d.getUTCDate()); }
  function today(now) { return now.getFullYear() + '-' + d2(now.getMonth() + 1) + '-' + d2(now.getDate()); }
  function add(s, n) { var d = date(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
  function diff(a, b) { return Math.round((date(b) - date(a)) / 86400000); }
  function wd(s) { return (date(s).getUTCDay() + 6) % 7; }
  function num(s) { return +s.slice(8); }
  function mois(s) { return +s.slice(5, 7) - 1; }
  function nomJour(s) { return JOURS[wd(s)]; }
  function long(s) { return JOURS[wd(s)] + ' ' + num(s) + (num(s) === 1 ? 'er ' : ' ') + MOIS[mois(s)]; }
  function court(s) { return JOURS[wd(s)].toLowerCase() + ' ' + num(s) + (num(s) === 1 ? 'er' : ''); }
  function jm(s) { return num(s) + (num(s) === 1 ? 'er ' : ' ') + MOIS[mois(s)]; }
  function intervalle(a, b) {
    if (mois(a) === mois(b)) return num(a) + ' au ' + num(b) + ' ' + MOIS[mois(b)];
    return num(a) + ' ' + MOIS3[mois(a)] + ' au ' + num(b) + ' ' + MOIS3[mois(b)];
  }
  function titreSem(a, b) {
    if (a === b) return long(a);
    return (diff(a, b) === 6 ? 'Semaine du ' : 'Du ') + intervalle(a, b);
  }
  /* Première date d >= depuis dont le jour de semaine est j. */
  function prochain(j, depuis) { return add(depuis, (j - wd(depuis) + 7) % 7); }
  function heure(ms) { var d = new Date(ms); return d.getHours() + ' h ' + d2(d.getMinutes()); }
  function quand(ms, nowMs) {
    if (!ms) return '';
    var a = today(new Date(ms)), n = today(new Date(nowMs));
    if (nowMs - ms < 90000) return "à l'instant";
    var j = diff(a, n);
    if (j === 0) return "aujourd'hui à " + heure(ms);
    if (j === 1) return 'hier à ' + heure(ms);
    return 'le ' + jm(a) + ' à ' + heure(ms);
  }

  /* ---------- Nombres et quantités ---------- */
  function r2(x) { return Math.round(x * 100) / 100; }
  function fr(x) { return String(r2(x)).replace('.', ','); }
  function pluriel(n, mot) { return n + ' ' + mot + (n >= 2 ? 's' : ''); }
  function unite(q, u) { return !u ? '' : (u === 'g' || u === 'cl' || u === 'kg' || u === 'l') ? ' ' + u : ' ' + u + (q >= 2 ? 's' : ''); }
  /* Quantité telle qu'elle est en stock ou saisie. */
  function brut(q, u) { return u === 'g' && q >= 1000 ? fr(q / 1000) + ' kg' : fr(q) + unite(q, u); }
  /* Quantité d'une recette : arrondie pour la lecture. */
  function besoin(q, u) {
    if (u === 'g' || u === 'cl') return Math.round(q / 5) * 5 + ' ' + u;
    var r = Math.ceil(q * 2 - EPS) / 2;
    return fr(r) + unite(r, u);
  }
  /* Quantité à acheter : arrondie au-dessus. Renvoie le nombre réellement acheté. */
  function achatQ(q, u) {
    if (u === 'g') return q >= 1000 ? Math.ceil(q / 100 - EPS) * 100 : Math.ceil(q / 5 - EPS) * 5;
    if (u === 'cl') return Math.ceil(q / 5 - EPS) * 5;
    return Math.ceil(q - EPS);
  }
  function achat(q, u) {
    var a = achatQ(q, u);
    if (u === 'g' && a >= 1000) return fr(a / 1000) + ' kg';
    return a + unite(a, u);
  }
  function norm(s) { return String(s).toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function minuscule(s) { return s ? s.charAt(0).toLowerCase() + s.slice(1) : s; }
  function majuscule(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function nomCourt(nom) {
    var c = nom;
    [',', ' et '].forEach(function (sep) { if (c.indexOf(sep) > 0) c = c.split(sep)[0]; });
    return c.trim();
  }

  /* ---------- Données de départ ---------- */
  function neuf(base, auj) {
    var S = {
      v: 1, maj: 0, modifs: 0, enreg: 0, enregType: '',
      reglages: {
        adultes: 2, enfants: 2, part: 0.5,
        boites: [{ nom: 'Romain', jours: [1, 1, 1, 1, 1, 0, 0] }, { nom: 'Mélanie', jours: [1, 1, 1, 1, 1, 0, 0] }],
        presses: [0, 0, 0, 0, 0, 0, 0], jc: 2
      },
      sem: null,
      ordre: [0, 1, 2, 3, 4, 5],
      produits: base.produits.map(function (p) { return { nom: p[0], u: p[1], r: p[2], l: p[3] }; }),
      repas: base.repas.map(function (m) {
        return { id: m[0], nom: m[1], court: m[2], type: m[3], t: m[4], four: m[5] === 1 ? 'four' : m[5] === 2 ? 'mijotage' : false, boite: !!m[6], gel: !!m[7], note: m[8], placard: m[9], saisons: m[10], jour: null, filles: false, ing: m[11].map(function (g) { return [base.produits[g[0]][0], g[1]]; }) };
      }),
      plan: {}, gel: {}, fait: {}, recase: {}, stock: [], habituels: [], habSem: {}, coche: {}, n: 0
    };
    var deb = prochain(S.reglages.jc, add(auj, -6));
    S.sem = { debut: deb, proch: add(deb, 7) };
    return S;
  }
  /* Complète des données venues d'un fichier ou d'une version précédente. */
  function reparer(S) {
    ['plan', 'gel', 'fait', 'recase', 'habSem', 'coche'].forEach(function (k) { if (!S[k] || typeof S[k] !== 'object') S[k] = {}; });
    ['stock', 'habituels', 'repas', 'produits'].forEach(function (k) { if (!Array.isArray(S[k])) S[k] = []; });
    if (!Array.isArray(S.ordre) || S.ordre.length !== RAYONS.length) S.ordre = [0, 1, 2, 3, 4, 5];
    if (!S.n) S.n = 0;
    return S;
  }
  function valide(S) {
    return !!S && typeof S === 'object' && Array.isArray(S.repas) && !!S.reglages && !!S.sem && typeof S.sem.debut === 'string' && Array.isArray(S.produits);
  }
  function id(S, prefixe) { S.n = (S.n || 0) + 1; return prefixe + S.n + '-' + Math.floor(Math.random() * 1e6).toString(36); }

  /* ---------- Semaine au rythme des courses ---------- */
  /* La semaine en cours va de sem.debut à la veille de sem.proch (les prochaines courses). */
  function avancer(S, auj) {
    var bouge = false, garde = 0;
    while (auj >= S.sem.proch && garde++ < 500) {
      S.sem.debut = S.sem.proch;
      S.sem.proch = prochain(S.reglages.jc, add(S.sem.debut, 1));
      bouge = true;
    }
    if (bouge) nettoyer(S);
    return bouge;
  }
  /* Changement du jour des courses : effet aux prochaines courses, la semaine en cours s'arrête la veille. */
  function changerJour(S, jc, auj) {
    S.reglages.jc = jc;
    var depuis = auj > S.sem.debut ? auj : add(S.sem.debut, 1);
    S.sem.proch = prochain(jc, depuis);
    avancer(S, auj);
  }
  function prochainesSi(S, jc, auj) {
    var depuis = auj > S.sem.debut ? auj : add(S.sem.debut, 1);
    return prochain(jc, depuis);
  }
  function semaines(S) {
    var a0 = S.sem.debut, b0 = add(S.sem.proch, -1), a1 = S.sem.proch, b1 = add(S.sem.proch, 6);
    return [
      { w: 0, a: a0, b: b0, n: diff(a0, b0) + 1, titre: titreSem(a0, b0) },
      { w: 1, a: a1, b: b1, n: 7, titre: titreSem(a1, b1) }
    ];
  }
  function dates(sem) { var out = []; for (var d = sem.a; d <= sem.b; d = add(d, 1)) out.push(d); return out; }
  function nettoyer(S) {
    var limite = add(S.sem.debut, -60);
    ['plan', 'gel', 'fait', 'recase'].forEach(function (k) { Object.keys(S[k]).forEach(function (c) { if (c.slice(1) < limite) delete S[k][c]; }); });
    ['habSem', 'coche'].forEach(function (k) { Object.keys(S[k]).forEach(function (c) { if (c < limite) delete S[k][c]; }); });
  }

  /* ---------- Parts, boîtes, soirs pressés ---------- */
  function tab(S) { return S.reglages.adultes + S.reglages.enfants * S.reglages.part; }
  function boitesLe(S, jour) { var w = wd(jour), n = 0; S.reglages.boites.forEach(function (p) { if (p.jours[w]) n += 1; }); return n; }
  function boitesMax(S) { var m = 0; for (var i = 0; i < 7; i++) { var n = 0; S.reglages.boites.forEach(function (p) { if (p.jours[i]) n += 1; }); if (n > m) m = n; } return m; }
  function travail(S, jour) { return boitesLe(S, jour) > 0; }
  function presse(S, jour) { return !!S.reglages.presses[wd(jour)]; }
  function estSoir(cle) { return cle.charAt(0) === 's'; }
  function jourDe(cle) { return cle.slice(1); }
  /* Boîtes à prévoir en cuisinant ce créneau : celles du lendemain midi, pour un repas du soir. */
  function boitesApres(S, cle) { return estSoir(cle) ? boitesLe(S, add(jourDe(cle), 1)) : 0; }
  function creneaux(S, sem) {
    var out = [];
    dates(sem).forEach(function (d) { if (!travail(S, d)) out.push('m' + d); out.push('s' + d); });
    return out;
  }
  function libelle(cle) { return nomJour(jourDe(cle)) + (estSoir(cle) ? ' soir' : ' midi'); }
  function composition(S, avecBoites) {
    var r = S.reglages, t = pluriel(r.adultes, 'adulte');
    if (r.enfants) t += ' + ' + pluriel(r.enfants, 'enfant');
    if (avecBoites) t += ' + ' + pluriel(avecBoites, 'boîte');
    return t;
  }

  /* ---------- Repas, tels que les écrans les lisent ---------- */
  function produit(S, nom) { for (var i = 0; i < S.produits.length; i++) if (S.produits[i].nom === nom) return S.produits[i]; return null; }
  function congel(S, idRepas) {
    var n = 0;
    S.stock.forEach(function (it) { if (it.plat === idRepas && it.lieu === 'congel') n += it.q; });
    return n;
  }
  function vues(S) {
    var prod = {}, cg = {};
    S.produits.forEach(function (p) { prod[p.nom] = p; });
    S.stock.forEach(function (it) { if (it.plat && it.lieu === 'congel') cg[it.plat] = (cg[it.plat] || 0) + it.q; });
    var byId = {};
    var list = S.repas.map(function (r, i) {
      var d = {
        id: r.id, i: i, nom: r.nom, court: r.court || nomCourt(r.nom), type: r.type, t: r.t, four: r.four || false, boite: !!r.boite, gel: !!r.gel,
        note: r.note || '', placard: r.placard || '', jour: r.jour == null ? null : r.jour, filles: !!r.filles, saisons: r.saisons || [],
        tint: TINT[r.type] || '#E3F1E7', congel: cg[r.id] || 0,
        ing: r.ing.map(function (g) { var p = prod[g[0]]; return [g[0], g[1], p ? p.u : '', RAYONS[p ? p.r : 3]]; })
      };
      byId[d.id] = d;
      return d;
    });
    return { list: list, byId: byId };
  }
  function temps(d) { return d.t + ' min' + (d.four === 'mijotage' ? ' + mijotage' : d.four ? ' + four' : ''); }
  function plat(S, V, cle) { var x = S.plan[cle]; return x && x !== 'dehors' ? (V.byId[x] || null) : null; }

  /* ---------- Stock ---------- */
  /* Ce qui compte pour les recettes : les produits rangés dans l'unité de la recette. */
  function stockMap(S) {
    var prod = {}, m = {};
    S.produits.forEach(function (p) { prod[p.nom] = p; });
    S.stock.forEach(function (it) {
      if (it.plat) return;
      var p = prod[it.nom];
      if (p && (p.u || '') !== (it.u || '')) return;
      m[it.nom] = (m[it.nom] || 0) + it.q;
    });
    return m;
  }
  function lieuDe(S, nom) { var p = produit(S, nom); return p ? p.l : 'placard'; }
  function entrer(S, nom, q, u, lieu, platId) {
    if (!(q > 0)) return;
    u = u || '';
    for (var i = 0; i < S.stock.length; i++) {
      var it = S.stock[i];
      if (it.nom === nom && (it.u || '') === u && (!lieu || it.lieu === lieu) && (it.plat || null) === (platId || null)) { it.q = r2(it.q + q); return; }
    }
    var item = { id: id(S, 'k'), nom: nom, q: r2(q), u: u, lieu: lieu || lieuDe(S, nom) };
    if (platId) item.plat = platId;
    S.stock.unshift(item);
  }
  /* Sort une quantité du stock ; renvoie ce qui est réellement sorti, par ligne, pour pouvoir annuler. */
  function sortir(S, nom, q, u, platId, lieu) {
    var sorties = [];
    u = u || '';
    S.stock.forEach(function (it) {
      if (q <= EPS || it.nom !== nom || (it.u || '') !== u) return;
      if ((it.plat || null) !== (platId || null)) return;
      if (lieu && it.lieu !== lieu) return;
      var x = Math.min(it.q, q);
      it.q = r2(it.q - x); q -= x;
      sorties.push([it.nom, x, it.u || '', it.lieu, it.plat || null]);
    });
    S.stock = S.stock.filter(function (it) { return it.q > EPS; });
    return sorties;
  }
  function faisable(d, parts, map, table) {
    if (d.congel >= table - EPS) return true;
    return d.ing.length > 0 && d.ing.every(function (g) { return (map[g[0]] || 0) >= g[1] * parts - EPS; });
  }
  function manque(d, parts, map) {
    var out = [];
    d.ing.forEach(function (g) { if ((map[g[0]] || 0) < g[1] * parts - EPS) out.push(g[0]); });
    return out;
  }

  /* ---------- Un créneau : ce qu'on cuisine, pour combien ---------- */
  function creneau(S, V, cle) {
    var d = plat(S, V, cle), t = tab(S), bx = boitesApres(S, cle);
    var info = { cle: cle, id: S.plan[cle] || null, plat: d, dehors: S.plan[cle] === 'dehors', table: t, attendues: bx, boites: 0, parts: t, gel: false };
    if (!d) return info;
    var f = S.fait[cle];
    if (f && f.id === d.id) { info.gel = !!f.gel; info.boites = f.boites || 0; info.parts = f.parts != null ? f.parts : t + info.boites; return info; }
    if (S.gel[cle] && d.congel > 0) {
      info.gel = true;
      info.boites = Math.max(0, Math.min(bx, Math.floor(d.congel - t + EPS)));
      info.parts = Math.min(d.congel, t + info.boites);
    } else {
      info.boites = d.boite ? bx : 0;
      info.parts = t + info.boites;
    }
    return info;
  }

  /* ---------- C'est mangé ---------- */
  function manger(S, V, cle, restes, lieu) {
    var c = creneau(S, V, cle);
    if (!c.plat || S.fait[cle]) return;
    var sorties = [];
    if (c.gel) {
      var reste = c.parts;
      S.stock.forEach(function (it) {
        if (reste <= EPS || it.plat !== c.plat.id || it.lieu !== 'congel') return;
        var x = Math.min(it.q, reste); it.q = r2(it.q - x); reste -= x;
        sorties.push([it.nom, x, it.u || '', it.lieu, it.plat]);
      });
      S.stock = S.stock.filter(function (it) { return it.q > EPS; });
    } else {
      c.plat.ing.forEach(function (g) { sorties = sorties.concat(sortir(S, g[0], g[1] * c.parts, g[2], null)); });
    }
    var f = { id: c.plat.id, sorties: sorties, restes: restes || 0, lieu: lieu || 'frigo', boites: c.boites, gel: c.gel, parts: c.parts };
    if (f.restes > 0) {
      f.nomReste = f.lieu === 'congel' ? c.plat.court : 'Reste de ' + minuscule(c.plat.court);
      entrer(S, f.nomReste, f.restes, 'part', f.lieu, c.plat.id);
    }
    S.fait[cle] = f;
  }
  function annulerMange(S, cle) {
    var f = S.fait[cle];
    if (!f) return;
    if (f.restes > 0) sortir(S, f.nomReste, f.restes, 'part', f.id, f.lieu);
    f.sorties.forEach(function (x) { entrer(S, x[0], x[1], x[2], x[3], x[4]); });
    delete S.fait[cle];
  }

  /* ---------- Habituels ---------- */
  function habDu(S, h, sem) {
    if (h.freq !== 2) return true;
    return !h.dernier || diff(h.dernier, sem.a) >= 10;
  }
  function habituels(S, sem) {
    var choix = S.habSem[sem.a] || {};
    return S.habituels.map(function (h) {
      var du = habDu(S, h, sem);
      return { h: h, du: du, on: choix[h.id] == null ? du : !!choix[h.id] };
    });
  }
  function basculerHab(S, sem, idHab) {
    var etat = null;
    habituels(S, sem).forEach(function (x) { if (x.h.id === idHab) etat = x.on; });
    if (etat === null) return;
    if (!S.habSem[sem.a]) S.habSem[sem.a] = {};
    S.habSem[sem.a][idHab] = !etat;
  }
  /* « 6 briques » -> [6, 'brique'] ; « 1 kg » -> [1, 'kg'] ; « 8 » -> [8, ''] */
  function lireQte(txt) {
    var m = /^\s*(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(txt || '');
    if (!m) return [1, ''];
    var q = parseFloat(m[1].replace(',', '.')), u = m[2].trim().toLowerCase();
    if (u.length > 3 && u.charAt(u.length - 1) === 's') u = u.slice(0, -1);
    return [q > 0 ? q : 1, u];
  }

  /* ---------- Liste de courses d'une semaine ---------- */
  function besoins(S, V, cles) {
    var need = {}, ordre = [];
    cles.forEach(function (cle) {
      if (S.fait[cle]) return;
      var c = creneau(S, V, cle);
      if (!c.plat || c.gel) return;
      c.plat.ing.forEach(function (g) {
        if (!need[g[0]]) { need[g[0]] = { q: 0, u: g[2], rayon: g[3], pour: [] }; ordre.push(g[0]); }
        need[g[0]].q += g[1] * c.parts;
        if (need[g[0]].pour.indexOf(c.plat.court) < 0) need[g[0]].pour.push(c.plat.court);
      });
    });
    return { need: need, ordre: ordre };
  }
  function liste(S, V, sem, auj) {
    var cles = creneaux(S, sem);
    var b = besoins(S, V, cles), need = b.need;
    var map = stockMap(S), coche = S.coche[sem.a] || {};
    /* Pour la semaine suivante : ce que les repas restants de la semaine en cours vont encore prendre. */
    if (sem.w === 1) {
      var s0 = semaines(S)[0];
      var reste = besoins(S, V, creneaux(S, s0).filter(function (c) { return jourDe(c) >= auj; })).need;
      Object.keys(reste).forEach(function (n) { map[n] = Math.max(0, (map[n] || 0) - reste[n].q); });
    }
    var habs = habituels(S, sem), habNoms = {};
    habs.forEach(function (x) { if (x.on || coche['h:' + x.h.id]) habNoms[x.h.nom] = true; });
    var items = [], couverts = 0, vus = {};
    b.ordre.forEach(function (n) {
      if (habNoms[n]) return;
      var it = need[n], pris = coche[n];
      var avant = Math.max(0, (map[n] || 0) - (pris && (pris.u || '') === (it.u || '') ? pris.q : 0));
      vus[n] = true;
      if (pris) { items.push({ cle: n, nom: n, rayon: it.rayon, q: pris.q, u: pris.u, qte: achat(pris.q, pris.u), pour: it.pour.join(', '), on: true }); return; }
      var buy = it.q - avant;
      if (buy <= EPS) { couverts += 1; return; }
      items.push({ cle: n, nom: n, rayon: it.rayon, q: achatQ(buy, it.u), u: it.u, qte: achat(buy, it.u), pour: (avant > EPS ? brut(avant, it.u) + ' en stock · ' : '') + it.pour.join(', '), on: false });
    });
    /* Ce qui a été coché pour un repas mangé ou retiré depuis reste affiché. */
    Object.keys(coche).forEach(function (n) {
      if (n.indexOf('h:') === 0 || vus[n] || habNoms[n]) return;
      var p = produit(S, n), pris = coche[n];
      items.push({ cle: n, nom: n, rayon: RAYONS[p ? p.r : 3], q: pris.q, u: pris.u, qte: achat(pris.q, pris.u), pour: 'Déjà pris', on: true });
    });
    habs.forEach(function (x) {
      var k = 'h:' + x.h.id;
      if (!x.on && !coche[k]) return;
      var lu = lireQte(x.h.qte);
      items.push({ cle: k, nom: x.h.nom, rayon: RAYONS[x.h.rayon], q: lu[0], u: lu[1], qte: x.h.qte, pour: 'Habituel' + (need[x.h.nom] ? ' · ' + need[x.h.nom].pour.join(', ') : ''), on: !!coche[k], hab: x.h.id });
    });
    var count = 0;
    items.forEach(function (it) { if (it.on) count += 1; });
    return { items: items, couverts: couverts, total: items.length, count: count };
  }
  /* Cocher : l'article entre dans le stock. Décocher : il en ressort. */
  function cocher(S, sem, item) {
    if (!S.coche[sem.a]) S.coche[sem.a] = {};
    var c = S.coche[sem.a];
    if (c[item.cle]) {
      sortir(S, item.nom, c[item.cle].q, c[item.cle].u, null);
      delete c[item.cle];
      return false;
    }
    c[item.cle] = { q: item.q, u: item.u || '' };
    entrer(S, item.nom, item.q, item.u || '', null, null);
    if (item.hab) S.habituels.forEach(function (h) { if (h.id === item.hab) h.dernier = sem.a; });
    return true;
  }

  /* ---------- Point de la semaine : idées de repas pour un créneau ---------- */
  function hache(s) { var x = 2166136261; for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = (x * 16777619) >>> 0; } return x; }
  function candidats(S, V, sem, cle) {
    var pris = {}, recents = {};
    creneaux(S, sem).forEach(function (c) { if (c !== cle && S.plan[c]) pris[S.plan[c]] = true; });
    var limite = add(sem.a, -21);
    Object.keys(S.plan).forEach(function (c) { if (c.slice(1) >= limite && c.slice(1) < sem.a) recents[S.plan[c]] = true; });
    var j = wd(jourDe(cle)), pr = estSoir(cle) && presse(S, jourDe(cle)), bx = boitesApres(S, cle);
    var c = V.list.filter(function (d) { return !pris[d.id] && (!pr || d.t <= 20) && (!bx || d.boite); });
    var rang = function (d) { return (d.jour === j ? 0 : 2) + (recents[d.id] ? 1 : 0); };
    c.sort(function (a, b) { return rang(a) - rang(b) || hache(a.id + sem.a) - hache(b.id + sem.a); });
    return c;
  }
  function proposer(S, V, sem, cle) {
    var c = candidats(S, V, sem, cle);
    if (!c.length) return null;
    var cur = S.plan[cle], at = -1;
    c.forEach(function (d, i) { if (d.id === cur) at = i; });
    return c[(at + 1) % c.length];
  }

  /* ---------- Différences entre deux jeux de données (au chargement d'un fichier) ---------- */
  function ecarts(A, B, sems) {
    var n = { stock: 0, semaine: 0, repas: 0, autres: 0 };
    var cle = function (it) { return it.nom + '|' + (it.u || '') + '|' + it.lieu + '|' + (it.plat || ''); };
    var sa = {}, sb = {};
    A.stock.forEach(function (it) { sa[cle(it)] = it.q; });
    B.stock.forEach(function (it) { sb[cle(it)] = it.q; });
    Object.keys(sa).concat(Object.keys(sb).filter(function (k) { return !(k in sa); })).forEach(function (k) { if (sa[k] !== sb[k]) n.stock += 1; });
    var debut = sems[0].a;
    var pa = {}, pb = {};
    Object.keys(A.plan).forEach(function (k) { if (k.slice(1) >= debut) pa[k] = A.plan[k]; });
    Object.keys(B.plan).forEach(function (k) { if (k.slice(1) >= debut) pb[k] = B.plan[k]; });
    Object.keys(pa).concat(Object.keys(pb).filter(function (k) { return !(k in pa); })).forEach(function (k) { if ((pa[k] || null) !== (pb[k] || null)) n.semaine += 1; });
    var ra = {}, rb = {};
    A.repas.forEach(function (r) { ra[r.id] = JSON.stringify(r); });
    B.repas.forEach(function (r) { rb[r.id] = JSON.stringify(r); });
    Object.keys(ra).concat(Object.keys(rb).filter(function (k) { return !(k in ra); })).forEach(function (k) { if (ra[k] !== rb[k]) n.repas += 1; });
    ['reglages', 'habituels', 'ordre', 'produits', 'coche', 'fait'].forEach(function (k) { if (JSON.stringify(A[k]) !== JSON.stringify(B[k])) n.autres += 1; });
    n.total = n.stock + n.semaine + n.repas + n.autres;
    return n;
  }

  return {
    RAYONS: RAYONS, JOURS: JOURS, J3: J3, MOIS: MOIS, LIEU_RAYON: LIEU_RAYON, EPS: EPS,
    today: today, add: add, diff: diff, wd: wd, num: num, nomJour: nomJour, long: long, court: court, jm: jm, titreSem: titreSem, intervalle: intervalle, prochain: prochain, quand: quand,
    r2: r2, fr: fr, pluriel: pluriel, brut: brut, besoin: besoin, achat: achat, achatQ: achatQ, norm: norm, minuscule: minuscule, majuscule: majuscule, nomCourt: nomCourt,
    neuf: neuf, reparer: reparer, valide: valide, id: id,
    avancer: avancer, changerJour: changerJour, prochainesSi: prochainesSi, semaines: semaines, dates: dates,
    tab: tab, boitesLe: boitesLe, boitesMax: boitesMax, travail: travail, presse: presse, estSoir: estSoir, jourDe: jourDe, boitesApres: boitesApres, creneaux: creneaux, libelle: libelle, composition: composition,
    produit: produit, congel: congel, vues: vues, temps: temps, plat: plat,
    stockMap: stockMap, lieuDe: lieuDe, entrer: entrer, sortir: sortir, faisable: faisable, manque: manque,
    creneau: creneau, manger: manger, annulerMange: annulerMange,
    habituels: habituels, basculerHab: basculerHab, lireQte: lireQte,
    besoins: besoins, liste: liste, cocher: cocher, candidats: candidats, proposer: proposer, ecarts: ecarts
  };
});
