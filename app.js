/* Nos repas 1.0.0 – les données de l'appareil, le fichier Nos repas.json, et la logique de chaque écran.
   Les écrans reprennent les maquettes (ecrans.js) ; ici, on les branche sur les vraies données. */
(function () {
  'use strict';
  var DCLogic = Moteur.DCLogic, h = Moteur.h;
  var VERSION = '1.0.0', CLE = 'nos-repas', DRIVE = 'https://www.intermarche.com/';
  var S = null, PHOTOS = {}, racine = null, vuesCache = null, base = null;
  var N = Core.JOURS.map(function (j) { return j.toLowerCase(); });
  var VERT = ['#E3F1E7', '#17633D', '#9CC9AD'], AMBRE = ['#FCEFD2', '#8A4B08', '#E0B872'], ROSE = ['#FBE4EC', '#9B2C4F', '#E7A9BE'], BLEU = ['#E1ECF7', '#1F4F82', '#A9C4E0'];
  var LIEUX = [['frigo', 'Frigo'], ['congel', 'Congélateur'], ['placard', 'Placard']];
  var pl = Core.pluriel, fr = Core.fr;

  /* ---------- Données ---------- */
  function auj() { return window.__AUJ || Core.today(new Date()); }
  function lire() {
    try { var o = JSON.parse(localStorage.getItem(CLE) || 'null'); return Core.valide(o) ? Core.reparer(o) : null; } catch (e) { return null; }
  }
  function ecrire() { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) { /* stockage plein ou refusé : l'appli continue en mémoire */ } }
  function redessiner() { if (racine) racine.forceUpdate(); }
  /* Toute modification passe par ici : elle est gardée sur l'appareil et comptée pour le bandeau d'enregistrement. */
  function maj(fn, sansCompter) {
    fn(S);
    vuesCache = null;
    if (!sansCompter) { S.maj = Date.now(); S.modifs = (S.modifs || 0) + 1; }
    ecrire();
    redessiner();
  }
  function V() { if (!vuesCache) vuesCache = Core.vues(S); return vuesCache; }
  function semaineAJour() { if (Core.avancer(S, auj())) { vuesCache = null; ecrire(); } }

  /* ---------- Photos : gardées à part, sur l'appareil ---------- */
  var DB = null;
  function ouvrirPhotos(fin) {
    try {
      var r = indexedDB.open('nos-repas', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('photos'); };
      r.onerror = function () { fin(); };
      r.onsuccess = function () {
        DB = r.result;
        var c = DB.transaction('photos').objectStore('photos').openCursor();
        c.onerror = function () { fin(); };
        c.onsuccess = function (e) { var x = e.target.result; if (x) { PHOTOS[x.key] = x.value; x.continue(); } else fin(); };
      };
    } catch (e) { fin(); }
  }
  function photo(id, data) {
    if (data) PHOTOS[id] = data; else delete PHOTOS[id];
    try { var st = DB.transaction('photos', 'readwrite').objectStore('photos'); if (data) st.put(data, id); else st.delete(id); } catch (e) { /* photo gardée en mémoire seulement */ }
  }
  function remplacerPhotos(toutes) {
    PHOTOS = {};
    try { DB.transaction('photos', 'readwrite').objectStore('photos').clear(); } catch (e) { /* idem */ }
    Object.keys(toutes || {}).forEach(function (k) { if (typeof toutes[k] === 'string' && toutes[k].indexOf('data:image/') === 0) photo(k, toutes[k]); });
  }
  function choisirPhoto(id) {
    var champ = document.getElementById('fichier-photo');
    champ.value = '';
    champ.onchange = function () {
      var f = champ.files && champ.files[0];
      if (!f) return;
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function () {
        var k = Math.min(1, 720 / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        photo(id, c.toDataURL('image/jpeg', 0.72));
        maj(function () {});
      };
      img.onerror = function () { URL.revokeObjectURL(url); };
      img.src = url;
    };
    champ.click();
  }

  /* ---------- Fichier Nos repas.json ---------- */
  function enregistrer() {
    var texte = JSON.stringify({ app: 'Nos repas', v: 1, enregistre: new Date().toISOString(), data: S, photos: PHOTOS });
    var fini = function () { S.modifs = 0; S.enreg = Date.now(); S.enregType = 'e'; ecrire(); redessiner(); };
    var fichier = null;
    try { fichier = new File([texte], 'Nos repas.json', { type: 'application/json' }); } catch (e) { fichier = null; }
    /* Sur iPhone : la feuille de partage, avec « Enregistrer dans Fichiers ». */
    if (fichier && navigator.canShare && navigator.canShare({ files: [fichier] })) {
      navigator.share({ files: [fichier] }).then(fini, function () { /* partage annulé : rien n'est marqué comme enregistré */ });
      return;
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
    a.download = 'Nos repas.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    fini();
  }
  function choisirFichier(suite) {
    var champ = document.getElementById('fichier-json');
    champ.value = '';
    champ.onchange = function () {
      var f = champ.files && champ.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onerror = function () { suite('Ce fichier ne peut pas être lu.'); };
      r.onload = function () {
        var o = null;
        try { o = JSON.parse(r.result); } catch (e) { o = null; }
        if (!o || o.app !== 'Nos repas' || !Core.valide(o.data)) { suite("Ce fichier n'est pas un fichier Nos repas."); return; }
        suite(null, o);
      };
      r.readAsText(f);
    };
    champ.click();
  }
  function prendreFichier(o) {
    var avant = S, neuf = Core.reparer(o.data), premier = !avant.maj;
    S = neuf; vuesCache = null;
    S.modifs = 0; S.enreg = Date.now(); S.enregType = 'c';
    Core.avancer(S, auj());
    remplacerPhotos(o.photos);
    ecrire();
    var e = Core.ecarts(avant, S, Core.semaines(S));
    if (premier) return 'Tout est récupéré : ' + S.repas.length + ' repas, ' + pl(S.stock.length, 'produit') + ' en stock.';
    if (!e.total) return 'Rien de nouveau : ce téléphone était déjà à jour.';
    var d = [];
    if (e.stock) d.push(e.stock + ' dans le stock');
    if (e.semaine) d.push(e.semaine + ' repas de la semaine');
    if (e.repas) d.push(e.repas + ' dans vos repas');
    if (e.autres) d.push(e.autres + ' dans les réglages et les listes');
    return pl(e.total, 'changement') + (e.total > 1 ? ' récupérés : ' : ' récupéré : ') + d.join(', ') + '.';
  }

  /* ---------- Petits outils communs aux écrans ---------- */
  function chip(on) { return { on: on, bg: on ? '#1F7A4D' : '#FFFFFF', fg: on ? '#FFFFFF' : '#1C2A21', bd: on ? '#1F7A4D' : '#DDE5DC' }; }
  function teinte(on, c) { return { on: on, bg: on ? c[0] : '#FFFFFF', fg: on ? c[1] : '#55625A', bd: on ? c[2] : '#DDE5DC' }; }
  function coche(on) { return { boxBd: on ? '#1F7A4D' : '#7C8A80', boxBg: on ? '#1F7A4D' : '#FFFFFF', tick: on ? 1 : 0 }; }
  function trait(i) { return i === 0 ? 'transparent' : '#E8EEE7'; }
  function tabTxt() { return fr(Core.tab(S)); }
  function partsCeSoir(d) { return Core.tab(S) + (d.boite ? Core.boitesLe(S, Core.add(auj(), 1)) : 0); }
  function faisableCeSoir(d, map) { return Core.faisable(d, partsCeSoir(d), map, Core.tab(S)); }
  function route() {
    var m = /^#\/([A-Za-z]+)(?:\?(.*))?$/.exec(location.hash || '');
    var q = {};
    if (m && m[2]) m[2].split('&').forEach(function (x) { var p = x.split('='); q[p[0]] = decodeURIComponent(p[1] || ''); });
    return { nom: m && Moteur.ecrans[m[1]] ? m[1] : 'Jour', q: q };
  }
  function aller(nom) { location.hash = '#/' + nom; }
  function etatFichier() {
    if (!S.enreg) return 'Pas encore de fichier enregistré depuis ce téléphone';
    return (S.enregType === 'c' ? 'Fichier chargé ' : 'Fichier enregistré ') + Core.quand(S.enreg, Date.now());
  }
  /* Feuille « Jour des courses », commune à la semaine et aux réglages. */
  function jourCourses(self, st) {
    var jc = S.reglages.jc, s0 = Core.semaines(S)[0], change = s0.n !== 7;
    var soir = function (j) { var n = 0; S.reglages.boites.forEach(function (p) { if (p.jours[j]) n += 1; }); return n ? ' soir' : ''; };
    var rythme = 'du ' + N[jc] + soir(jc) + ' au ' + N[(jc + 6) % 7];
    return {
      sheetJc: !!st.sheetJc,
      openJc: function () { self.setState({ sheetJc: true }); },
      closeJc: function () { self.setState({ sheetJc: false }); },
      joursCourses: Core.J3.map(function (label, i) {
        return Object.assign({ label: label, aria: N[i], pick: function () { maj(function (S) { Core.changerJour(S, i, auj()); }); } }, chip(jc === i));
      }),
      jcChange: change,
      jcTitre: 'Prochaines courses : ' + Core.minuscule(Core.long(S.sem.proch)),
      jcEffet: 'La semaine en cours ' + (s0.n < 7 ? "s'arrête " : "va jusqu'au ") + Core.court(s0.b) + ' : ' + pl(s0.n, 'jour') + ' au lieu de 7. Les repas déjà prévus restent à leur date.',
      jcAide: change ? 'Ensuite, la semaine va ' + rythme + ". Pour revenir à un autre jour, c'est ici aussi." : 'La semaine va ' + rythme + '. La liste couvre ces 7 jours.'
    };
  }

  /* ================= Ouverture ================= */
  class Ouverture extends DCLogic {
    renderVals() {
      var self = this;
      var st = Object.assign({ etat: 'debut', txt: '', erreur: '', attente: null }, this.state);
      var prendre = function (o) { var txt = prendreFichier(o); self.setState({ etat: 'charge', txt: txt, erreur: '', attente: null }); redessiner(); };
      var dernier = S.enreg
        ? (S.enregType === 'c' ? 'Dernier fichier chargé sur ce téléphone : ' : 'Dernier enregistrement depuis ce téléphone : ') + Core.quand(S.enreg, Date.now())
        : S.maj ? "Aucun fichier enregistré depuis ce téléphone pour l'instant" : 'Première fois ? Les ' + S.repas.length + ' repas de départ sont déjà là.';
      return {
        debut: st.etat === 'debut',
        charge: st.etat === 'charge',
        conflit: st.etat === 'conflit',
        charger: function () {
          choisirFichier(function (err, o) {
            if (err) { self.setState({ erreur: err }); return; }
            if (S.modifs > 0) { self.setState({ etat: 'conflit', attente: o, erreur: '' }); return; }
            prendre(o);
          });
        },
        retour: function () { self.setState({ etat: 'debut', erreur: '' }); },
        hasErreur: !!st.erreur,
        erreur: st.erreur,
        continuerLabel: S.maj ? 'Continuer sur ce téléphone' : 'Commencer sur ce téléphone',
        dernier: dernier,
        chargeTxt: st.txt,
        conflitTxt: (function () {
          var q = st.attente && st.attente.enregistre ? Core.quand(Date.parse(st.attente.enregistre), Date.now()) : '';
          var date = !q ? '' : q === "à l'instant" ? " Le fichier vient d'être enregistré." : ' Le fichier date ' + q.replace(/^le /, 'du ').replace(/^hier/, "d'hier").replace(/^aujourd'hui/, "d'aujourd'hui") + '.';
          return pl(S.modifs || 0, 'modification') + (S.modifs > 1 ? ' ne sont pas enregistrées' : " n'est pas enregistrée") + ' sur ce téléphone.' + date + ' En prenant le fichier, vous ' + (S.modifs > 1 ? 'les' : 'la') + ' perdez.';
        })(),
        utiliserFichier: function () { if (st.attente) prendre(st.attente); },
        garder: function () { self.setState({ etat: 'debut', attente: null }); aller('Jour'); }
      };
    }
  }

  /* ================= Aujourd'hui ================= */
  class Jour extends DCLogic {
    renderVals() {
      var self = this, a = auj(), vv = V(), map = Core.stockMap(S);
      var st = Object.assign({ sheet: null, cible: 's', restes: 0, lieu: 'frigo', fiche: null }, this.state);
      var ks = 's' + a, km = 'm' + a, demain = Core.add(a, 1);
      var c = Core.creneau(S, vv, ks), dish = c.plat, fait = S.fait[ks];
      var tt = tabTxt();
      var orig = S.recase[ks] && S.recase[ks] !== c.id ? vv.byId[S.recase[ks]] : null;
      /* Ce soir */
      var meta = '', stock = '', stockFg = '#17633D';
      if (dish) {
        if (c.gel) {
          meta = (fait ? 'Sorti du congélateur · ' : 'Au congélateur · ' + pl(dish.congel, 'part') + ' : ') + tt + ' à table' + (c.boites ? ', ' + pl(c.boites, 'boîte') + ' pour demain' : '');
          stock = 'Rien à cuisiner, juste à réchauffer';
        } else {
          meta = Core.temps(dish) + ' · ' + (c.boites ? fr(c.parts) + ' parts : ' + tt + ' à table, ' + pl(c.boites, 'boîte') + ' pour demain' : tt + ' parts à table');
          var manque = Core.manque(dish, c.parts, map);
          if (manque.length) { stock = 'Il manque : ' + manque.slice(0, 3).join(', ') + (manque.length > 3 ? '…' : ''); stockFg = '#8A4B08'; }
          else if (c.attendues && !c.boites) { stock = 'Pas de boîte pour demain midi'; stockFg = '#8A4B08'; }
          else stock = dish.ing.length ? 'Ingrédients : tout est en stock' : 'Pas d\'ingrédient à sortir';
        }
      }
      var choisir = function (id, gel) {
        maj(function (S) {
          if (c.id && c.id !== 'dehors' && !S.recase[ks]) S.recase[ks] = c.id;
          if (S.fait[ks]) Core.annulerMange(S, ks);
          S.plan[ks] = id;
          if (gel) S.gel[ks] = true; else delete S.gel[ks];
          if (S.recase[ks] === id) delete S.recase[ks];
        });
        self.setState({ sheet: null, restes: 0 });
      };
      var options = [];
      if (orig) options.push({ nom: 'Revenir à ' + orig.nom, sub: 'Le repas prévu · ' + Core.temps(orig), pick: function () { choisir(orig.id, false); } });
      vv.list.filter(function (d) { return d.congel >= Core.tab(S) - Core.EPS && !(d.id === c.id && c.gel); }).slice(0, 2).forEach(function (d) {
        options.push({ nom: d.nom, sub: 'Au congélateur · ' + pl(d.congel, 'part') + ' · rien à cuisiner', pick: function () { choisir(d.id, true); } });
      });
      vv.list.filter(function (d) { return d.id !== c.id && d.ing.length && Core.faisable(d, partsCeSoir(d), map, Infinity); })
        .sort(function (x, y) { return x.t - y.t; }).slice(0, 3).forEach(function (d) {
          options.push({ nom: d.nom, sub: 'Tout est en stock · ' + Core.temps(d) + (c.attendues && !d.boite ? ' · pas de boîte demain' : ''), pick: function () { choisir(d.id, false); } });
        });
      options.push({ nom: 'Choisir un autre repas', sub: 'Parmi tous vos repas, dans la semaine', pick: function () { aller('Main'); } });
      if (!c.dehors) options.push({ nom: 'Pas de repas ce soir', sub: 'Sortie, invités ailleurs, on finit les restes', pick: function () { choisir('dehors', false); } });
      options.forEach(function (o, i) { o.line = trait(i); });
      /* Ce midi */
      var bxAuj = Core.boitesLe(S, a), hier = Core.creneau(S, vv, 's' + Core.add(a, -1));
      var cm = Core.creneau(S, vv, km), midiNom, midiSub, midiPlat = null;
      if (bxAuj) {
        if (hier.plat && hier.boites) { midiNom = hier.plat.nom; midiSub = pl(Math.min(bxAuj, hier.boites), 'boîte') + (hier.boites > 1 ? ', cuisinées hier soir' : ', cuisinée hier soir'); }
        else { midiNom = 'Pas de boîte'; midiSub = hier.plat ? "le repas d'hier soir ne se garde pas" : 'rien de prévu hier soir'; }
      } else if (cm.plat) {
        midiPlat = cm.plat; midiNom = cm.plat.nom;
        midiSub = S.fait[km] ? 'Mangé, le stock est à jour' : Core.temps(cm.plat) + ' · ' + tt + ' parts à table';
      } else { midiNom = 'Rien de prévu ce midi'; midiSub = 'À choisir dans la semaine'; }
      /* Demain soir */
      var cd = Core.creneau(S, vv, 's' + demain);
      var cible = st.cible === 'm' ? km : ks, cc = st.cible === 'm' ? cm : c;
      var liste = Core.liste(S, vv, Core.semaines(S)[0], a);
      var ficheDe = st.fiche === 'm' ? midiPlat : dish;
      return {
        dateLabel: Core.long(a),
        sub: st.sauve ? 'Fichier enregistré à l\'instant' : etatFichier(),
        isDirty: S.modifs > 0,
        dirtyLabel: pl(S.modifs || 0, 'modification') + ' à enregistrer',
        save: function () { enregistrer(); },
        jourCourses: a === S.sem.debut && !(liste.total && liste.count === liste.total),
        jcHref: liste.total ? 'Courses.dc.html' : 'Point.dc.html?w=0',
        jcSub: liste.total ? 'La liste de la semaine est prête pour le Drive' : 'Faites le point de la semaine pour préparer la liste',
        midiNom: midiNom, midiSub: midiSub,
        midiBg: bxAuj ? '#FCEFD2' : '#E3F1E7', midiFg: bxAuj ? '#8A4B08' : '#17633D',
        midiTodo: !!midiPlat && !S.fait[km],
        midiFait: !!midiPlat && !!S.fait[km],
        openMangeMidi: function () { self.setState({ sheet: 'mange', cible: 'm', restes: 0, lieu: 'frigo' }); },
        undoMidi: function () { maj(function (S) { Core.annulerMange(S, km); }); },
        aTable: !!dish,
        dehors: !dish,
        nom: dish ? dish.nom : '',
        meta: meta, stock: fait ? '' : stock, stockFg: stockFg,
        dehorsTitre: c.dehors ? 'Pas de repas ce soir' : 'Rien de prévu ce soir',
        dehorsSub: c.attendues ? 'Pas de boîte pour demain midi' : c.dehors ? 'Soirée libre' : 'À choisir, ou soirée libre',
        dehorsBtn: c.dehors ? "Changer d'avis" : 'Choisir un repas',
        hasNote: !!orig,
        noteTxt: orig ? orig.nom + ' : à recaser dans la semaine.' : '',
        todo: !!dish && !fait,
        onlyPlanB: !dish,
        done: !!dish && !!fait,
        doneBoites: fait && fait.boites ? 'Au frigo : ' + pl(fait.boites, 'boîte') + ' pour demain midi' : 'Pas de boîte pour demain midi',
        hasRestes: st.sheet === 'mange' ? st.restes > 0 : !!fait && fait.restes > 0,
        doneRestes: fait ? 'Reste : ' + pl(fait.restes, 'part') + (fait.lieu === 'frigo' ? ' au frigo' : ' au congélateur') + ', ajouté au stock' : '',
        undo: function () { maj(function (S) { Core.annulerMange(S, ks); }); },
        openMange: function () { self.setState({ sheet: 'mange', cible: 's', restes: 0, lieu: 'frigo' }); },
        openPlanB: function () { self.setState({ sheet: 'planb' }); },
        closeSheet: function () { self.setState({ sheet: null }); },
        sheetMange: st.sheet === 'mange',
        sheetPlanB: st.sheet === 'planb',
        mangeAide: cc.gel ? 'Les parts sortent du congélateur.' : cc.boites ? 'Les ' + pl(cc.boites, 'boîte') + ' de demain sont déjà comptées. Les ingrédients sortent du stock.' : 'Les ingrédients sortent du stock.',
        restesLabel: st.restes ? pl(st.restes, 'part') + ' de reste' : 'Pas de reste',
        restesDec: function () { self.setState({ restes: Math.max(0, st.restes - 1) }); },
        restesInc: function () { self.setState({ restes: Math.min(8, st.restes + 1) }); },
        lieux: [['frigo', 'Au frigo'], ['congel', 'Au congélateur']].map(function (l) { return Object.assign({ label: l[1], pick: function () { self.setState({ lieu: l[0] }); } }, chip(st.lieu === l[0])); }),
        valider: function () { maj(function (S) { Core.manger(S, Core.vues(S), cible, st.restes, st.lieu); }); self.setState({ sheet: null }); },
        options: options,
        demainNom: cd.plat ? cd.plat.nom : cd.dehors ? 'Pas de repas' : 'Rien de prévu',
        demainSub: cd.plat ? (cd.gel ? 'Du congélateur' : Core.temps(cd.plat)) + (Core.presse(S, demain) ? ' · soir pressé' : '') + (cd.gel ? ' · à sortir du congélateur ce soir' : ' · rien à sortir du congélateur ce soir') : 'À choisir dans la semaine',
        fiche: !!st.fiche && !!ficheDe,
        openFiche: function () { self.setState({ fiche: 's' }); },
        closeFiche: function () { self.setState({ fiche: null }); },
        dish: ficheDe
      };
    }
  }

  /* ================= Semaine ================= */
  class Main extends DCLogic {
    renderVals() {
      var self = this, a = auj(), vv = V();
      var st = Object.assign({ w: 0, slot: null, courses: false, sheetJc: false }, this.state);
      var sems = Core.semaines(S), W = st.w ? 1 : 0, sem = sems[W], pasSept = sem.n !== 7, jc = S.reglages.jc;
      var KEYS = Core.creneaux(S, sem), tt = tabTxt();
      var open = function (k) { return function () { self.setState({ slot: k }); }; };
      var days = Core.dates(sem).map(function (d) {
        var travail = Core.travail(S, d), veille = Core.creneau(S, vv, 's' + Core.add(d, -1));
        var m = travail ? null : Core.plat(S, vv, 'm' + d), cs = Core.creneau(S, vv, 's' + d), s = cs.plat, pr = Core.presse(S, d);
        var box = travail && !!veille.plat && veille.boites > 0;
        return {
          jour: Core.J3[Core.wd(d)], num: Core.num(d), today: d === a, other: d !== a, numLabel: Core.num(d) + ", aujourd'hui",
          mBox: box, mBoxNom: veille.plat ? veille.plat.nom : '',
          mNoBox: travail && !box, mNoBoxWhy: veille.plat ? 'le repas de la veille ne se garde pas' : 'rien de prévu la veille',
          mMeal: !travail && !!m, mNom: m ? m.nom : '', mTemps: m ? Core.temps(m) : '', mOpen: open('m' + d), mAria: 'Choisir un repas pour ' + Core.libelle('m' + d).toLowerCase(),
          mEmpty: !travail && !m,
          sMeal: !!s, sNom: s ? s.nom : '', sPad: pr ? '14px' : '0', sTemps: s ? (cs.gel ? 'Du congélateur' : Core.temps(s)) : '', presse: pr,
          sHasBox: !!s && cs.attendues > 0, sBox: s && cs.boites ? '· ' + pl(cs.boites, 'boîte') : '· sans boîte', sOpen: open('s' + d), sAria: 'Choisir un repas pour ' + Core.libelle('s' + d).toLowerCase(),
          sEmpty: !s
        };
      });
      var L = Core.liste(S, vv, sem, a);
      var k = st.slot, choix = {};
      if (k) {
        var dk = Core.jourDe(k), soir = Core.estSoir(k), bx = Core.boitesApres(S, k), pr = soir && Core.presse(S, dk), pris = {};
        KEYS.forEach(function (o) { if (o !== k && S.plan[o] && S.plan[o] !== 'dehors') pris[S.plan[o]] = Core.libelle(o).toLowerCase(); });
        choix = { titre: Core.libelle(k), sous: Core.jm(dk) + (pr ? ' · soir pressé' : '') + (bx ? ' · ' + pl(bx, 'boîte') + ' pour ' + Core.nomJour(Core.add(dk, 1)).toLowerCase() + ' midi' : ' · ' + tt + ' parts à table'), jour: Core.wd(dk), presse: pr, boites: bx, courant: Core.plat(S, vv, k), pris: pris };
      }
      var put = function (id, gel) {
        maj(function (S) {
          if (S.fait[k]) Core.annulerMange(S, k);
          if (id) S.plan[k] = id; else delete S.plan[k];
          if (id && gel) S.gel[k] = true; else delete S.gel[k];
          delete S.recase[k];
        });
        self.setState({ slot: null });
      };
      var sous = pasSept && W === 0 ? 'Prochaines courses ' + Core.court(S.sem.proch) : 'Courses le ' + N[jc];
      return Object.assign(jourCourses(self, st), {
        showWeek: !k && !st.courses,
        showChoix: !!k,
        showCourses: st.courses && !k,
        sheetJc: !!st.sheetJc && !k && !st.courses,
        w: W,
        titreSemaine: sem.titre,
        sousLabel: sous,
        jcAria: sous + ', changer le jour des courses',
        showCourt: pasSept && W === 0,
        courtNote: (sem.n < 7 ? 'Semaine raccourcie' : 'Semaine allongée') + ' : les courses passent au ' + Core.court(S.sem.proch) + '.' + (sem.n < 7 ? ' La suite de vos repas est dans la semaine du ' + Core.intervalle(sems[1].a, sems[1].b) + '.' : ''),
        pointHref: 'Point.dc.html?w=' + W,
        prevOff: W === 0, prevOp: W === 0 ? '0.35' : '1',
        nextOff: W === 1, nextOp: W === 1 ? '0.35' : '1',
        prevW: function () { self.setState({ w: 0 }); },
        nextW: function () { self.setState({ w: 1 }); },
        choix: choix,
        pick: function (id, gel) { put(id, gel); },
        retirer: function () { put(null); },
        closeChoix: function () { self.setState({ slot: null }); },
        openCourses: function () { self.setState({ courses: true }); },
        closeCourses: function () { self.setState({ courses: false }); },
        days: days,
        coursesLabel: 'Courses : ' + pl(L.total, 'article') + ' pour le Drive'
      });
    }
  }

  /* ================= Choisir un repas ================= */
  class Choix extends DCLogic {
    renderVals() {
      var self = this, p = this.props || {}, vv = V(), map = Core.stockMap(S), table = Core.tab(S), tt = tabTxt();
      var titre = p.titre || '', jour = p.jour, presse = !!p.presse, boites = p.boites || 0, pris = p.pris || {};
      var st = Object.assign({ q: '', express: presse, boite: boites > 0, filles: false, faisable: false, fiche: false }, (this.state || {})[titre]);
      var set = function (patch) { var n = {}; n[titre] = Object.assign({}, st, patch); self.setState(n); };
      var clear = function () { var n = {}; n[titre] = null; self.setState(n); };
      var courant = p.courant || null;
      var partsFor = function (d) { return table + (d.boite ? boites : 0); };
      var gele = function (d) { return d.congel >= table - Core.EPS; };
      var ok = function (d) { return Core.faisable(d, partsFor(d), map, table); };
      var choose = function (d, gel) { clear(); if (p.onPick) p.onPick(d.id, !!gel); };
      var libres = vv.list.filter(function (d) { return !(courant && d.id === courant.id); });
      var idees = [];
      var push = function (d, raison, gel) {
        if (idees.length >= 3 || pris[d.id] || idees.some(function (x) { return x.d.id === d.id; })) return;
        idees.push({ d: d, raison: raison, gel: gel });
      };
      libres.forEach(function (d) { if (d.jour === jour) push(d, 'Votre repas du ' + N[jour] + ' · ' + Core.temps(d), false); });
      libres.forEach(function (d) { if (gele(d)) push(d, 'Au congélateur · ' + pl(d.congel, 'part') + ', rien à cuisiner', true); });
      libres.forEach(function (d) { if (!gele(d) && ok(d) && (!presse || d.t <= 20)) push(d, 'Tout est en stock · ' + Core.temps(d) + (boites && !d.boite ? ' · sans boîte' : ''), false); });
      var q = Core.norm(st.q.trim());
      var shown = libres.filter(function (d) {
        return (!q || Core.norm(d.nom).indexOf(q) >= 0) && (!st.express || d.t <= 20) && (!st.boite || d.boite) && (!st.filles || d.filles) && (!st.faisable || ok(d));
      });
      shown.sort(function (x, y) { return (pris[x.id] ? 1 : 0) - (pris[y.id] ? 1 : 0) || (x.jour == null ? 7 : x.jour) - (y.jour == null ? 7 : y.jour) || x.nom.localeCompare(y.nom, 'fr'); });
      var rapide = function (key, c) { return Object.assign({ toggle: function () { var x = {}; x[key] = !st[key]; set(x); } }, teinte(st[key], c)); };
      return {
        showChoix: !(st.fiche && courant),
        showFiche: st.fiche && !!courant,
        openFiche: function () { set({ fiche: true }); },
        closeFiche: function () { set({ fiche: false }); },
        hasBack: true, noBack: false,
        back: function () { clear(); if (p.onBack) p.onBack(); },
        titre: titre,
        sousTitre: p.sousTitre || '',
        hasCourant: !!courant,
        courant: courant,
        courantNom: courant ? courant.nom : '',
        courantMeta: courant ? Core.temps(courant) + ' · ' + (boites && courant.boite ? fr(partsFor(courant)) + ' parts : ' + tt + ' à table, ' + pl(boites, 'boîte') : boites ? tt + ' parts à table, pas de boîte pour le lendemain' : tt + ' parts à table') : '',
        retirer: function () { clear(); if (p.onRetirer) p.onRetirer(); },
        hasIdees: idees.length > 0,
        ideesTitre: courant ? 'Changer pour' : 'Idées pour ce créneau',
        idees: idees.map(function (x, n) { return { nom: x.d.nom, raison: x.raison, aria: 'Choisir : ' + x.d.nom, line: trait(n), pick: function () { choose(x.d, x.gel); } }; }),
        countLabel: shown.length === libres.length ? libres.length + ' repas' : shown.length + ' sur ' + libres.length,
        q: st.q,
        onSearch: function (e) { set({ q: e.target.value }); },
        qExpress: rapide('express', VERT), qBoite: rapide('boite', AMBRE), qFilles: rapide('filles', ROSE), qFaisable: rapide('faisable', VERT),
        shown: shown.map(function (d) {
          var deja = pris[d.id], f = ok(d);
          return { nom: d.nom, tint: d.tint, temps: Core.temps(d), boite: d.boite, gel: d.gel, filles: d.filles, hasTag: !!deja || f, tag: deja ? 'Déjà ' + deja : 'En stock', tagBg: deja ? '#FCEFD2' : '#E3F1E7', tagFg: deja ? '#8A4B08' : '#17633D', aria: 'Choisir : ' + d.nom, pick: function () { choose(d, false); } };
        }),
        empty: shown.length === 0
      };
    }
  }

  /* ================= Nos repas ================= */
  class Repas extends DCLogic {
    renderVals() {
      var self = this, vv = V(), map = Core.stockMap(S);
      var st = Object.assign({ jour: -1, q: '', sel: null, form: false, express: false, boite: false, filles: false, faisable: false }, this.state);
      var D = vv.list.slice();
      D.sort(function (x, y) { return (x.jour == null ? 7 : x.jour) - (y.jour == null ? 7 : y.jour) || x.nom.localeCompare(y.nom, 'fr'); });
      var ok = function (d) { return faisableCeSoir(d, map); };
      var q = Core.norm(st.q.trim());
      var shown = D.filter(function (d) {
        return (st.jour < 0 || d.jour === st.jour) && (!q || Core.norm(d.nom).indexOf(q) >= 0) && (!st.express || d.t <= 20) && (!st.boite || d.boite) && (!st.filles || d.filles) && (!st.faisable || ok(d));
      });
      var sel = st.sel ? vv.byId[st.sel] || null : null;
      var rapide = function (key, c) { return Object.assign({ toggle: function () { var x = {}; x[key] = !st[key]; self.setState(x); } }, teinte(st[key], c)); };
      return {
        showFiche: !!sel && !st.form,
        showList: !sel && !st.form,
        showForm: st.form,
        sel: sel,
        close: function () { self.setState({ sel: null }); },
        add: function () { self.setState({ form: true }); },
        formCancel: function () { self.setState({ form: false }); },
        formSave: function (d) {
          var id = null;
          maj(function (S) {
            id = Core.id(S, 'n');
            S.repas.push({ id: id, nom: d.nom, court: Core.nomCourt(d.nom), type: null, t: d.t, four: d.four || false, boite: false, gel: false, note: '', placard: '', saisons: [], jour: null, filles: false, ing: d.ing });
          });
          self.setState({ form: false, sel: id, jour: -1, q: '', express: false, boite: false, filles: false, faisable: false });
        },
        change: function () {},
        del: function () { self.setState({ sel: null }); },
        q: st.q,
        onSearch: function (e) { self.setState({ q: e.target.value }); },
        countLabel: shown.length === D.length ? D.length + ' repas' : shown.length + ' repas sur ' + D.length,
        filters: ['Tous'].concat(Core.J3).map(function (label, i) { return Object.assign({ label: label, pick: function () { self.setState({ jour: i - 1 }); } }, chip(st.jour === i - 1)); }),
        qExpress: rapide('express', VERT), qBoite: rapide('boite', AMBRE), qFilles: rapide('filles', ROSE), qFaisable: rapide('faisable', VERT),
        shown: shown.map(function (d) {
          var sans = d.jour == null, f = ok(d);
          return { nom: d.nom, ok: f, pasOk: !f, tint: d.tint, boite: d.boite, gel: d.gel, filles: d.filles, jourLabel: sans ? 'Sans jour' : Core.JOURS[d.jour], jourBg: sans ? '#EEF1ED' : '#E3F1E7', jourFg: sans ? '#55625A' : '#17633D', temps: Core.temps(d), open: function () { self.setState({ sel: d.id }); } };
        }),
        empty: shown.length === 0
      };
    }
  }

  /* ================= Fiche repas ================= */
  class Fiche extends DCLogic {
    renderVals() {
      var self = this, p = this.props || {}, vv = V(), a = auj();
      var src = p.dish;
      if (!src) return { showFiche: false, editing: false, sheetSem: false, sheetNote: false };
      var dish = vv.byId[src.id] || src;
      var all = this.state || {};
      var st = Object.assign({ parts: null, editing: false, sheetSem: false, semW: 0, semRem: null, sheetNote: false, note: '' }, all[dish.id]);
      var set = function (patch) { var n = {}; n[dish.id] = Object.assign({}, st, patch); self.setState(n); };
      var change = function (patch) { maj(function (S) { S.repas.forEach(function (r) { if (r.id === dish.id) Object.assign(r, patch); }); }); };
      var table = Core.tab(S), bmax = Core.boitesMax(S);
      var defParts = table + (dish.boite ? bmax : 0);
      var parts = st.parts == null ? defParts : st.parts;
      var map = Core.stockMap(S);
      var sems = Core.semaines(S), W = st.semW ? 1 : 0, sem = sems[W];
      var cles = function (w) { return Core.creneaux(S, sems[w]).filter(function (k) { return w === 1 || Core.jourDe(k) >= a; }); };
      var curOf = function (w) { var r = null; cles(w).forEach(function (k) { if (!r && S.plan[k] === dish.id) r = k; }); return r; };
      var cur0 = curOf(0), cur1 = curOf(1);
      var nomDe = function (id) { return vv.byId[id] ? vv.byId[id].nom : 'un autre repas'; };
      var lib = function (k) { return Core.libelle(k) + (sem.n > 7 ? ' ' + Core.num(Core.jourDe(k)) : ''); };
      var retirer = function (S) { Core.creneaux(S, sems[W]).forEach(function (o) { if (S.plan[o] === dish.id) { delete S.plan[o]; delete S.gel[o]; } }); };
      var creneaux = cles(W).map(function (k, n) {
        var d = Core.jourDe(k), w = Core.wd(d), soir = Core.estSoir(k);
        var bx = soir && Core.boitesApres(S, k) > 0, pr = soir && Core.presse(S, d);
        var occ = S.plan[k] && S.plan[k] !== 'dehors' ? S.plan[k] : null, ici = occ === dish.id;
        var tag = pr && dish.t > 20 ? ['Soir pressé', '#FCEFD2', '#8A4B08'] : bx && !dish.boite ? ['Sans boîte', '#FCEFD2', '#8A4B08'] : dish.jour === w ? ['Son jour', '#E3F1E7', '#17633D'] : null;
        return {
          label: lib(k) + (d === a ? " · aujourd'hui" : ''),
          sub: ici ? 'Déjà prévu ici' : occ ? 'Remplace ' + nomDe(occ) : 'Libre',
          subFg: ici || !occ ? '#17633D' : '#55625A',
          hasTag: !!tag && !ici, tag: tag ? tag[0] : '', tagBg: tag ? tag[1] : '', tagFg: tag ? tag[2] : '',
          ici: ici, line: trait(n),
          aria: lib(k) + (ici ? ', déjà prévu ici' : occ ? ', remplace ' + nomDe(occ) : ', libre'),
          pick: function () {
            if (ici) { set({ sheetSem: false }); return; }
            maj(function (S) { retirer(S); if (S.fait[k]) Core.annulerMange(S, k); S.plan[k] = dish.id; delete S.gel[k]; delete S.recase[k]; });
            set({ semRem: occ ? nomDe(occ) : null, sheetSem: false });
          }
        };
      });
      var tag = function (key, c) {
        var on = !!dish[key];
        return Object.assign({ toggle: function () { var x = {}; x[key] = !on; change(x); if (key === 'boite') set({ parts: null }); } }, teinte(on, c));
      };
      var img = PHOTOS[dish.id];
      return {
        nom: dish.nom,
        tint: dish.tint,
        tintCss: img ? "#1C2A21 url('" + img + "') center / cover no-repeat" : dish.tint,
        photo: function () { choisirPhoto(dish.id); },
        photoLabel: img ? 'Changer la photo' : 'Ajouter une photo',
        hasPlacard: !!dish.placard,
        placard: 'Du placard : ' + dish.placard,
        temps: dish.t + ' min' + (dish.four === 'mijotage' ? ' + mijotage' : dish.four ? ' + cuisson au four' : ' de préparation') + (dish.congel ? ' · ' + pl(dish.congel, 'part') + ' au congélateur' : ''),
        showFiche: !st.editing,
        ctaPlan: !p.sansSemaine && !cur0 && !cur1,
        ctaDone: !p.sansSemaine && (!!cur0 || !!cur1),
        semLabel: cur0 ? 'Prévu ' + Core.libelle(cur0).toLowerCase() : cur1 ? 'Prévu ' + Core.libelle(cur1).toLowerCase() + ', semaine prochaine' : '',
        hasSemSub: !!st.semRem || (!!cur0 && !!cur1),
        semSub: st.semRem ? 'à la place de ' + st.semRem : cur0 && cur1 ? 'et ' + Core.libelle(cur1).toLowerCase() + ' la semaine prochaine' : '',
        sheetSem: st.sheetSem && !st.editing,
        openSem: function () { set({ sheetSem: true, semW: cur0 ? 0 : cur1 ? 1 : 0 }); },
        closeSem: function () { set({ sheetSem: false }); },
        semTitre: sem.titre,
        semaines: [0, 1].map(function (w) { return Object.assign({ label: w ? 'Semaine prochaine' : 'Cette semaine', pick: function () { set({ semW: w }); } }, chip(W === w)); }),
        creneaux: creneaux,
        hasRetirer: !!(W ? cur1 : cur0),
        retirerSem: function () { maj(retirer); set({ semRem: null, sheetSem: false }); },
        editing: st.editing,
        dishNow: dish,
        edit: function () { set({ editing: true }); },
        editCancel: function () { set({ editing: false }); },
        editSave: function (d) { change({ nom: d.nom, court: Core.nomCourt(d.nom), t: d.t, four: d.four || false, ing: d.ing }); set({ editing: false }); },
        editDelete: function () {
          set({ editing: false });
          maj(function (S) {
            S.repas = S.repas.filter(function (r) { return r.id !== dish.id; });
            ['plan', 'recase'].forEach(function (k) { Object.keys(S[k]).forEach(function (c) { if (S[k][c] === dish.id) { delete S[k][c]; delete S.gel[c]; } }); });
          });
          photo(dish.id, null);
          if (p.onDelete) p.onDelete(dish.id); else if (p.onBack) p.onBack();
        },
        hasBack: !!p.onBack,
        backLabel: p.backLabel || 'Nos repas',
        noBack: !p.onBack,
        back: p.onBack || function () {},
        days: Core.J3.map(function (label, i) { var on = dish.jour === i; return Object.assign({ label: label, pick: function () { change({ jour: on ? null : i }); } }, chip(on)); }),
        tBoite: tag('boite', AMBRE), tGel: tag('gel', BLEU), tFilles: tag('filles', ROSE),
        noteLabel: dish.note ? 'Pour les filles : ' + dish.note : 'Ajouter une note pour les filles',
        noteFg: dish.note ? '#1C2A21' : '#55625A',
        sheetNote: st.sheetNote && !st.editing,
        noteTxt: st.note,
        openNote: function () { set({ sheetNote: true, note: dish.note || '' }); },
        onNote: function (e) { set({ note: e.target.value }); },
        closeNote: function () { set({ sheetNote: false }); },
        saveNote: function () { change({ note: st.note.trim() }); set({ sheetNote: false }); },
        partsLabel: 'Quantités pour ' + fr(parts) + (parts >= 2 ? ' parts' : ' part'),
        partsDetail: parts === defParts ? Core.composition(S, dish.boite ? bmax : 0) : 'Réglage habituel : ' + fr(defParts) + ' parts',
        dec: function () { set({ parts: Math.max(1, parts - 1) }); },
        inc: function () { set({ parts: Math.min(20, parts + 1) }); },
        ings: dish.ing.map(function (g, i) {
          var need = g[1] * parts, have = map[g[0]] || 0, assez = have >= need - Core.EPS;
          return { nom: g[0], etat: assez ? 'en stock' : have > 0 ? Core.brut(have, g[2]) + ' en stock' : 'à acheter', etatFg: assez ? '#17633D' : have > 0 ? '#55625A' : '#8A4B08', qte: Core.besoin(need, g[2]), line: trait(i) };
        })
      };
    }
  }

  /* ================= Ajouter ou modifier un repas ================= */
  class Edition extends DCLogic {
    renderVals() {
      var self = this, p = this.props || {};
      var R = Core.RAYONS, P = S.produits.map(function (x) { return [x.nom, x.u, x.r]; });
      var COMMON = ['Pommes de terre', 'Carottes', 'Oignons', 'Courgettes', 'Riz basmati', 'Œufs', 'Crème fraîche', 'Emmental râpé'];
      var PARTS = Core.tab(S), r2 = Core.r2;
      var dish = p.dish || null;
      var key = dish ? 'e:' + dish.id : 'new';
      var init = dish
        ? { nom: dish.nom, t: dish.t, four: dish.four === true ? 'four' : dish.four || '', ings: dish.ing.map(function (g) { return [g[0], r2(g[1] * PARTS), g[2], g[3]]; }) }
        : { nom: '', t: 20, four: '', ings: [] };
      var st = Object.assign({ sheet: null, txt: '', pick: null, q: null, unit: 'g', rayon: R[3], confirm: false }, init, (this.state || {})[key]);
      var set = function (patch) { var n = {}; n[key] = Object.assign({}, st, patch); self.setState(n); };
      var clear = function () { var n = {}; n[key] = null; self.setState(n); };
      var pas = function (u) { return u === 'g' ? 50 : u === 'cl' ? 5 : u === 'tranche' ? 1 : 0.5; };
      var defQ = function (u) { return u === 'g' ? 200 : u === 'cl' ? 10 : 1; };
      var fq = function (q, u) { return Core.brut(q, u); };
      var sh = st.sheet, isRow = typeof sh === 'number', isAdd = sh === 'add';
      var typed = st.txt.trim(), t = Core.norm(typed), found = [];
      if (t) {
        P.forEach(function (x) { if (Core.norm(x[0]).indexOf(t) === 0) found.push(x); });
        P.forEach(function (x) { if (Core.norm(x[0]).indexOf(t) > 0) found.push(x); });
      } else COMMON.forEach(function (n) { P.forEach(function (x) { if (x[0] === n) found.push(x); }); });
      found = found.slice(0, 8);
      var canCreate = isAdd && !!t && !P.some(function (x) { return Core.norm(x[0]) === t; });
      var isCreate = canCreate && st.pick === '__new__';
      var cur = null;
      if (isRow) cur = st.ings[sh] || null;
      else if (isCreate) cur = [Core.majuscule(typed), 0, st.unit, st.rayon];
      else if (isAdd && st.pick) P.forEach(function (x) { if (x[0] === st.pick) cur = [x[0], 0, x[1], R[x[2]]]; });
      var q = !cur ? 0 : st.q != null ? st.q : isRow ? cur[1] : defQ(cur[2]);
      var step = cur ? pas(cur[2]) : 1;
      var closed = { sheet: null, txt: '', pick: null, q: null };
      var canSave = st.nom.trim().length > 0;
      var out = { nom: st.nom.trim(), t: st.t, four: st.four || false, ing: st.ings.map(function (g) { return [g[0], g[1] / PARTS]; }) };
      var r = S.reglages;
      return {
        titre: dish ? 'Modifier le repas' : 'Nouveau repas',
        isEdit: !!dish, isNew: !dish,
        retour: 'Repas.dc.html',
        hasCancel: true, noCancel: false,
        cancel: function () { clear(); if (p.onCancel) p.onCancel(); },
        saveBtn: canSave, saveLink: false, saveOff: !canSave,
        save: function () { clear(); if (p.onSave) p.onSave(out); },
        nom: st.nom,
        onNom: function (e) { set({ nom: e.target.value }); },
        tempsLabel: st.t + ' min de préparation',
        tDec: function () { set({ t: Math.max(5, st.t - 5) }); },
        tInc: function () { set({ t: Math.min(180, st.t + 5) }); },
        cuissons: [['four', 'Au four'], ['mijotage', 'Mijotage']].map(function (c) { var on = st.four === c[0]; return Object.assign({ label: c[1], pick: function () { set({ four: on ? '' : c[0] }); } }, chip(on)); }),
        partsLabel: 'pour ' + fr(PARTS) + ' parts',
        partsAide: 'Les quantités pour ' + pl(r.adultes, 'adulte') + (r.enfants ? ' et ' + pl(r.enfants, 'enfant') : '') + ". Les boîtes du midi s'ajoutent toutes seules.",
        hasIngs: st.ings.length > 0, noIngs: st.ings.length === 0,
        ings: st.ings.map(function (g, i) { return { nom: g[0], qte: fq(g[1], g[2]), aria: 'Modifier : ' + g[0], line: trait(i), open: function () { set({ sheet: i, txt: '', pick: null, q: null }); } }; }),
        openAdd: function () { set({ sheet: 'add', txt: '', pick: null, q: null }); },
        sheet: sh != null,
        closeSheet: function () { set(closed); },
        sheetTitre: isRow && cur ? cur[0] : 'Ajouter un ingrédient',
        isAdd: isAdd, isRow: isRow,
        txt: st.txt,
        onTxt: function (e) { set({ txt: e.target.value, pick: null, q: null }); },
        produits: found.map(function (x) { return Object.assign({ label: x[0], pick: function () { set({ pick: x[0], q: null }); } }, chip(st.pick === x[0])); }),
        canCreate: canCreate,
        creer: Object.assign({ label: 'Créer « ' + typed + ' »', pick: function () { set({ pick: '__new__', q: null }); } }, chip(isCreate), isCreate ? {} : { bd: '#55625A' }),
        isCreate: isCreate,
        unites: [['g', 'g'], ['cl', 'cl'], ['', 'pièce'], ['boîte', 'boîte'], ['tranche', 'tranche']].map(function (u) { return Object.assign({ label: u[1], pick: function () { set({ unit: u[0], q: null }); } }, chip(st.unit === u[0])); }),
        rayons: R.map(function (x) { return Object.assign({ label: x, pick: function () { set({ rayon: x }); } }, chip(st.rayon === x)); }),
        hasCur: !!cur, noCur: !cur,
        curQte: cur ? fq(q, cur[2] || 'pièce') : '',
        curDetail: cur ? (isRow ? '' : cur[0] + ' · ') + 'pour ' + fr(PARTS) + ' parts' : '',
        qDec: function () { set({ q: Math.max(step, r2(q - step)) }); },
        qInc: function () { set({ q: r2(q + step) }); },
        validerLabel: isRow ? 'Valider' : 'Ajouter au repas',
        validerBg: cur ? '#1F7A4D' : '#DDE5DC',
        validerFg: cur ? '#FFFFFF' : '#55625A',
        valider: function () {
          if (!cur) return;
          var item = [cur[0], q, cur[2], cur[3]];
          if (isCreate) maj(function (S) { var ri = R.indexOf(cur[3]); S.produits.push({ nom: cur[0], u: cur[2], r: ri, l: Core.LIEU_RAYON[ri] }); });
          var next = st.ings.slice();
          if (isRow) next[sh] = item;
          else { var at = -1; next.forEach(function (g, i) { if (g[0] === item[0]) at = i; }); if (at >= 0) next[at] = item; else next.push(item); }
          set(Object.assign({ ings: next }, closed));
        },
        retirer: function () { set(Object.assign({ ings: st.ings.filter(function (g, i) { return i !== sh; }) }, closed)); },
        confirm: st.confirm,
        confirmTexte: '« ' + (dish ? dish.nom : st.nom) + ' » sera retiré de vos repas.',
        askDel: function () { set({ confirm: true }); },
        noDel: function () { set({ confirm: false }); },
        delBtn: true, delLink: false,
        del: function () { clear(); if (p.onDelete) p.onDelete(); }
      };
    }
  }

  /* ================= Courses ================= */
  class Courses extends DCLogic {
    renderVals() {
      var self = this, p = this.props || {}, st = this.state || {}, a = auj(), vv = V();
      var w = +p.w === 1 ? 1 : 0, sem = Core.semaines(S)[w];
      var L = Core.liste(S, vv, sem, a);
      var groups = S.ordre.map(function (r) { return Core.RAYONS[r]; }).map(function (rayon) {
        var items = L.items.filter(function (it) { return it.rayon === rayon; });
        var left = items.filter(function (it) { return !it.on; }).length;
        return {
          titre: rayon,
          reste: left === 0 ? 'Terminé' : left + ' à prendre',
          items: items.map(function (it, i) {
            return Object.assign({
              nom: it.nom, on: it.on, qte: it.qte, pour: it.pour, line: trait(i),
              fg: it.on ? '#55625A' : '#1C2A21', deco: it.on ? 'line-through' : 'none',
              toggle: function () { maj(function (S) { Core.cocher(S, sem, it); }); }
            }, coche(it.on));
          })
        };
      }).filter(function (g) { return g.items.length > 0; });
      var text = groups.map(function (g) { return g.titre + '\n' + g.items.map(function (i) { return '- ' + i.nom + ' : ' + i.qte; }).join('\n'); }).join('\n\n');
      var sub = p.fini ? 'Point terminé · liste prête pour le Drive' : sem.titre + ' · stock déduit';
      if (st.copied === 'ok') sub = 'Liste copiée, prête à coller';
      if (st.copied === 'ko') sub = 'Copie impossible sur cet appareil';
      return {
        hasBack: !!p.onBack,
        backLabel: p.backLabel || 'Revenir au point',
        back: p.onBack || function () {},
        sub: sub,
        total: L.total,
        couvertsLabel: L.couverts ? pl(L.couverts, 'article') + (L.couverts > 1 ? ' couverts' : ' couvert') + ' par le stock. Ce qui est coché y entre.' : 'Ce qui est coché entre dans le stock.',
        progressLabel: !L.total ? 'Rien à acheter pour cette semaine' : L.count === L.total ? 'Tout est dans le panier' : L.count + ' sur ' + L.total + ' dans le panier',
        pct: (L.total ? Math.round(L.count / L.total * 100) : 0) + '%',
        groups: groups,
        copy: function () {
          try { navigator.clipboard.writeText(text).then(function () { self.setState({ copied: 'ok' }); }, function () { self.setState({ copied: 'ko' }); }); }
          catch (e) { self.setState({ copied: 'ko' }); }
        },
        drive: function () { window.open(DRIVE, '_blank', 'noopener'); }
      };
    }
  }

  /* ================= Point de la semaine ================= */
  class Point extends DCLogic {
    renderVals() {
      var self = this, a = auj(), vv = V(), map = Core.stockMap(S);
      var w = route().q.w === '1' ? 1 : 0, sem = Core.semaines(S)[w];
      var st = Object.assign({ step: 1, parti: {} }, this.state);
      var step = st.step, parti = st.parti;
      var cles = Core.creneaux(S, sem).filter(function (k) { return Core.jourDe(k) >= a; });
      var nb = 0, boites = 0, vides = 0;
      var slots = cles.map(function (k, n) {
        var c = Core.creneau(S, vv, k), cur = c.plat, d = Core.jourDe(k), pr = Core.estSoir(k) && Core.presse(S, d);
        var cand = Core.proposer(S, vv, sem, k);
        if (cur) { nb += 1; boites += c.boites; } else vides += 1;
        return {
          meta: Core.libelle(k) + (sem.n > 7 ? ' ' + Core.num(d) : '') + (pr ? ' · pressé' : '') + (cur ? ' · ' + cur.t + ' min' : '') + (c.attendues ? ' · ' + pl(c.attendues, 'boîte') : ''),
          nom: cur ? cur.nom : 'À choisir',
          fg: cur ? '#1C2A21' : '#55625A',
          line: trait(n),
          can: !!cand && !(cur && cand.id === cur.id),
          btn: cur ? 'Changer' : 'Proposer',
          change: function () { if (cand) maj(function (S) { S.plan[k] = cand.id; delete S.gel[k]; }); }
        };
      });
      var habs = Core.habituels(S, sem), habOn = habs.filter(function (x) { return x.on; }).length;
      var need = Core.besoins(S, vv, cles), enStock = need.ordre.filter(function (n) { return map[n] > 0; });
      var pris = enStock.filter(function (n) { return !parti[n]; }).length;
      var T = {
        1: ['Les repas', "Proposés d'après vos habitudes et vos soirs pressés. Touchez Changer pour une autre idée.", nb + ' repas · ' + pl(boites, 'boîte') + (vides ? ' · ' + vides + ' à choisir' : '')],
        2: ['Les habituels', habs.length ? "Ce qui revient au fil des semaines, déjà coché quand c'est le moment d'en reprendre." : "Pas encore d'habituel. Ils s'ajoutent dans Réglages, puis reviennent ici chaque semaine.", pl(habOn, 'habituel') + (habOn > 1 ? ' ajoutés' : ' ajouté') + ' à la liste'],
        3: ['Le stock est à jour ?', enStock.length ? "Ce que l'appli pense avoir pour cette semaine. Décochez ce qui a disparu." : "Rien en stock pour les repas de cette semaine : tout ira sur la liste.", pl(pris, 'produit') + ' du stock pris en compte']
      };
      var cur = T[step] || T[1];
      return {
        wizard: step < 4,
        s1: step === 1, s2: step === 2, s3: step === 3, s4: step === 4,
        w: w,
        stepLabel: Math.min(step, 4) + ' sur 4',
        segs: [1, 2, 3, 4].map(function (n) { return { bg: n <= step ? '#1F7A4D' : '#D5DED5' }; }),
        titre: cur[0], aide: cur[1], resume: cur[2],
        slots: slots,
        habs: habs.map(function (x, n) {
          return Object.assign({ nom: x.h.nom, qte: x.h.qte, on: x.on, freq: x.h.freq === 2 ? 'Une semaine sur deux' + (x.du ? '' : ' · pas cette semaine') : 'Chaque semaine', line: trait(n), toggle: function () { maj(function (S) { Core.basculerHab(S, sem, x.h.id); }); } }, coche(x.on));
        }),
        stock: enStock.map(function (n, i) {
          var on = !parti[n], u = need.need[n].u;
          return Object.assign({ nom: n, on: on, qte: Core.brut(map[n], u), sub: on ? 'Il en faut ' + Core.achat(need.need[n].q, u) : 'Plus en stock : tout ira sur la liste', fg: on ? '#1C2A21' : '#55625A', deco: on ? 'none' : 'line-through', line: trait(i), toggle: function () { var next = Object.assign({}, parti); next[n] = on; self.setState({ parti: next }); } }, coche(on));
        }),
        showBack: step > 1,
        prev: function () { self.setState({ step: Math.max(1, step - 1) }); },
        next: function () {
          if (step === 3) {
            var partis = Object.keys(parti).filter(function (n) { return parti[n]; });
            if (partis.length) maj(function (S) { S.stock = S.stock.filter(function (it) { return it.plat || partis.indexOf(it.nom) < 0; }); });
            self.setState({ step: 4, parti: {} });
          } else self.setState({ step: Math.min(4, step + 1) });
        },
        nextLabel: step === 3 ? 'Voir la liste de courses' : 'Continuer'
      };
    }
  }

  /* ================= Stock ================= */
  class Stock extends DCLogic {
    renderVals() {
      var self = this, a = auj(), vv = V();
      var st = Object.assign({ lieu: 'frigo', sheet: false, pick: null, txt: '', q: null, lieuAdd: null }, this.state);
      var items = S.stock;
      var pas = function (u) { return u === 'g' ? 100 : u === 'cl' ? 10 : 1; };
      var defQ = function (u) { return u === 'g' ? 500 : u === 'cl' ? 50 : u === 'tranche' ? 4 : u === '' ? 6 : 1; };
      var change = function (id, d) {
        maj(function (S) {
          S.stock.forEach(function (it) { if (it.id === id) it.q = Core.r2(it.q + d * pas(it.u)); });
          S.stock = S.stock.filter(function (it) { return it.q > Core.EPS; });
        });
      };
      var alerts = items.filter(function (it) { return it.seuil && it.q < it.seuil; }).map(function (it, i) { return { nom: it.nom, tag: 'reste ' + Core.brut(it.q, it.u), tagBg: '#E1ECF7', tagFg: '#1F4F82', line: trait(i) }; });
      var shown = items.filter(function (it) { return it.lieu === st.lieu; });
      /* Propositions de l'ajout rapide : le reste du dernier dîner, les habituels, puis les produits qui correspondent à la saisie. */
      var prop = [], vus = {};
      var ajoute = function (label, nom, u, lieu, q, plat) { if (prop.length >= 6 || vus[nom]) return; vus[nom] = true; prop.push({ label: label, nom: nom, u: u || '', lieu: lieu, q: q, plat: plat || null }); };
      var t = Core.norm(st.txt.trim());
      if (!t) {
        var soir = Core.plat(S, vv, 's' + a) || Core.plat(S, vv, 's' + Core.add(a, -1));
        if (soir) ajoute('Reste du dîner', 'Reste de ' + Core.minuscule(soir.court), 'part', 'frigo', 2, soir.id);
        S.habituels.slice(0, 3).forEach(function (h) { var lu = Core.lireQte(h.qte); ajoute(h.nom, h.nom, lu[1], Core.lieuDe(S, h.nom), lu[0]); });
        ['Œufs', 'Lait', 'Jambon blanc', 'Riz basmati', 'Coquillettes', 'Beurre'].forEach(function (n) { var x = Core.produit(S, n); if (x) ajoute(n, n, x.u, x.l, defQ(x.u)); });
      } else {
        items.forEach(function (it) { if (Core.norm(it.nom).indexOf(t) >= 0) ajoute(it.nom, it.nom, it.u, it.lieu, pas(it.u), it.plat); });
        S.produits.forEach(function (x) { if (Core.norm(x.nom).indexOf(t) === 0) ajoute(x.nom, x.nom, x.u, x.l, defQ(x.u)); });
        S.produits.forEach(function (x) { if (Core.norm(x.nom).indexOf(t) > 0) ajoute(x.nom, x.nom, x.u, x.l, defQ(x.u)); });
        S.habituels.forEach(function (h) { if (Core.norm(h.nom).indexOf(t) >= 0) { var lu = Core.lireQte(h.qte); ajoute(h.nom, h.nom, lu[1], Core.lieuDe(S, h.nom), lu[0]); } });
      }
      /* Ce qui est saisi et ne correspond à aucun produit connu peut être ajouté tel quel. */
      if (t && !prop.some(function (x) { return Core.norm(x.nom) === t; })) { var saisi = Core.majuscule(st.txt.trim()); ajoute('« ' + saisi + ' »', saisi, '', 'frigo', 1); }
      var cur = null;
      prop.forEach(function (x) { if (x.nom === st.pick) cur = x; });
      if (!cur) cur = prop[0] || { nom: 'Nouveau produit', u: '', lieu: 'frigo', q: 1, plat: null };
      var addQ = st.q != null ? st.q : cur.q;
      var addLieu = st.lieuAdd || cur.lieu;
      var reset = { pick: null, txt: '', q: null, lieuAdd: null };
      return {
        open: function () { self.setState(Object.assign({ sheet: true }, reset)); },
        close: function () { self.setState({ sheet: false }); },
        sheet: st.sheet,
        hasAlerts: alerts.length > 0,
        alerts: alerts,
        lieux: LIEUX.map(function (l) {
          var n = items.filter(function (it) { return it.lieu === l[0]; }).length;
          return Object.assign({ label: l[1] + ' · ' + n, pick: function () { self.setState({ lieu: l[0] }); } }, chip(st.lieu === l[0]));
        }),
        items: shown.map(function (it, i) {
          return { nom: it.nom, sub: Core.brut(it.q, it.u), line: trait(i), ariaMoins: 'Retirer : ' + it.nom, ariaPlus: 'Ajouter : ' + it.nom, dec: function () { change(it.id, -1); }, inc: function () { change(it.id, 1); } };
        }),
        empty: shown.length === 0,
        txt: st.txt,
        onTxt: function (e) { self.setState({ txt: e.target.value, pick: null, q: null, lieuAdd: null }); },
        produits: prop.map(function (x) { return Object.assign({ label: x.label, pick: function () { self.setState({ pick: x.nom, q: null, lieuAdd: null }); } }, chip(cur.nom === x.nom)); }),
        addNom: cur.nom,
        addQte: Core.brut(addQ, cur.u),
        addDec: function () { self.setState({ q: Math.max(pas(cur.u), Core.r2(addQ - pas(cur.u))) }); },
        addInc: function () { self.setState({ q: Core.r2(addQ + pas(cur.u)) }); },
        lieuxAdd: LIEUX.map(function (l) { return Object.assign({ label: l[1], pick: function () { self.setState({ lieuAdd: l[0] }); } }, chip(addLieu === l[0])); }),
        ajouter: function () {
          maj(function (S) { Core.entrer(S, cur.nom, addQ, cur.u, addLieu, cur.plat); });
          self.setState(Object.assign({ sheet: false, lieu: addLieu }, reset));
        },
        retirer: function () {
          maj(function (S) { Core.sortir(S, cur.nom, addQ, cur.u, cur.plat); });
          self.setState(Object.assign({ sheet: false }, reset));
        }
      };
    }
  }

  /* ================= Réglages ================= */
  class Reglages extends DCLogic {
    renderVals() {
      var self = this, r = S.reglages;
      var st = Object.assign({ sheetJc: false, sheetFichier: false }, this.state);
      var L = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
      var total = Core.tab(S);
      var regler = function (fn) { maj(function (S) { fn(S.reglages); }); };
      return Object.assign(jourCourses(self, st), {
        coursesJour: Core.JOURS[r.jc],
        nbHab: S.habituels.length || '',
        adultes: r.adultes,
        enfants: r.enfants,
        decA: function () { regler(function (x) { x.adultes = Math.max(1, x.adultes - 1); }); },
        incA: function () { regler(function (x) { x.adultes = Math.min(8, x.adultes + 1); }); },
        decE: function () { regler(function (x) { x.enfants = Math.max(0, x.enfants - 1); }); },
        incE: function () { regler(function (x) { x.enfants = Math.min(8, x.enfants + 1); }); },
        partsEnfant: [['1/4', 0.25], ['1/2', 0.5], ['3/4', 0.75], ['1', 1]].map(function (o) { return Object.assign({ label: o[0], pick: function () { regler(function (x) { x.part = o[1]; }); } }, chip(r.part === o[1])); }),
        partsLabel: 'Soit ' + fr(total) + (total >= 2 ? ' parts' : ' part') + ' à table à chaque repas.',
        people: r.boites.map(function (pers, n) {
          return {
            nom: pers.nom,
            days: L.map(function (label, i) {
              var on = !!pers.jours[i];
              return { label: label, on: on, aria: pers.nom + ', ' + N[i], bg: on ? '#FCEFD2' : '#FFFFFF', fg: on ? '#8A4B08' : '#55625A', bd: on ? '#E0B872' : '#DDE5DC', toggle: function () { regler(function (x) { x.boites[n].jours[i] = on ? 0 : 1; }); } };
            })
          };
        }),
        presses: L.map(function (label, i) {
          var on = !!r.presses[i];
          return { label: label, on: on, aria: 'Soir pressé, ' + N[i], bg: on ? '#E3F1E7' : '#FFFFFF', fg: on ? '#17633D' : '#55625A', bd: on ? '#9CC9AD' : '#DDE5DC', toggle: function () { regler(function (x) { x.presses[i] = on ? 0 : 1; }); } };
        }),
        sheetFichier: st.sheetFichier,
        openFichier: function () { self.setState({ sheetFichier: true }); },
        closeFichier: function () { self.setState({ sheetFichier: false }); },
        fichierEtat: etatFichier() + (S.modifs ? ' · ' + pl(S.modifs, 'modification') + ' à enregistrer.' : '.') + ' Rangez-le dans votre dossier partagé : l\'autre téléphone le charge à l\'ouverture.',
        enregistrer: function () { enregistrer(); },
        version: 'Nos repas ' + VERSION
      });
    }
  }

  /* ================= Les habituels ================= */
  class Habituels extends DCLogic {
    renderVals() {
      var self = this, R = Core.RAYONS;
      var VIDE = { nom: '', qte: '', freq: 1, rayon: 3 };
      var st = Object.assign({ sheet: null, form: VIDE }, this.state);
      var items = S.habituels, form = st.form;
      var setForm = function (patch) { self.setState({ form: Object.assign({}, form, patch) }); };
      var isEdit = st.sheet && st.sheet !== 'new';
      var canSave = form.nom.trim().length > 0;
      var FREQ = [[1, 'Chaque semaine'], [2, 'Une semaine sur deux']];
      var groupes = FREQ.map(function (f) {
        var list = items.filter(function (x) { return (x.freq === 2 ? 2 : 1) === f[0]; });
        return {
          titre: f[1], count: pl(list.length, 'produit'), n: list.length,
          items: list.map(function (x, i) { return { nom: x.nom, qte: x.qte, sub: R[x.rayon], aria: 'Modifier : ' + x.nom, line: trait(i), open: function () { self.setState({ sheet: x.id, form: { nom: x.nom, qte: x.qte, freq: x.freq, rayon: x.rayon } }); } }; })
        };
      }).filter(function (g) { return g.n > 0; });
      return {
        groupes: groupes,
        vide: items.length === 0,
        openNew: function () { self.setState({ sheet: 'new', form: VIDE }); },
        close: function () { self.setState({ sheet: null }); },
        sheet: !!st.sheet,
        sheetTitre: isEdit ? "Modifier l'habituel" : 'Nouvel habituel',
        isEdit: !!isEdit,
        fNom: form.nom, fQte: form.qte,
        onNom: function (e) { setForm({ nom: e.target.value }); },
        onQte: function (e) { setForm({ qte: e.target.value }); },
        freqs: FREQ.map(function (f) { return Object.assign({ label: f[1], pick: function () { setForm({ freq: f[0] }); } }, chip(form.freq === f[0])); }),
        rayons: R.map(function (x, i) { return Object.assign({ label: x, pick: function () { setForm({ rayon: i }); } }, chip(form.rayon === i)); }),
        saveOff: !canSave,
        saveBg: canSave ? '#1F7A4D' : '#DDE5DC',
        saveFg: canSave ? '#FFFFFF' : '#55625A',
        save: function () {
          if (!canSave) return;
          var rec = { nom: form.nom.trim(), qte: form.qte.trim() || '1', freq: form.freq, rayon: form.rayon };
          maj(function (S) {
            if (isEdit) S.habituels.forEach(function (x) { if (x.id === st.sheet) Object.assign(x, rec); });
            else S.habituels.push(Object.assign({ id: Core.id(S, 'h') }, rec));
          });
          self.setState({ sheet: null });
        },
        retirer: function () { maj(function (S) { S.habituels = S.habituels.filter(function (x) { return x.id !== st.sheet; }); }); self.setState({ sheet: null }); }
      };
    }
  }

  /* ================= Rayons et emplacements ================= */
  class Rayons extends DCLogic {
    renderVals() {
      var self = this, R = Core.RAYONS;
      var LX = [['frigo', 'Frigo', '#E1ECF7', '#1F4F82'], ['congel', 'Congélateur', '#E1ECF7', '#1F4F82'], ['placard', 'Placard', '#EEF1ED', '#55625A']];
      var st = Object.assign({ q: '', sel: null }, this.state);
      var all = S.produits.map(function (x) { return { nom: x.nom, rayon: x.r, lieu: x.l }; });
      var rang = {};
      S.ordre.forEach(function (r, i) { rang[r] = i; });
      var lieuOf = function (k) { var x = LX[0]; LX.forEach(function (l) { if (l[0] === k) x = l; }); return x; };
      var q = Core.norm(st.q.trim());
      var shown = all.filter(function (x) { return !q || Core.norm(x.nom).indexOf(q) >= 0; });
      shown.sort(function (x, y) { return rang[x.rayon] - rang[y.rayon] || x.nom.localeCompare(y.nom, 'fr'); });
      var sel = null;
      all.forEach(function (x) { if (x.nom === st.sel) sel = x; });
      var change = function (patch) { maj(function (S) { S.produits.forEach(function (x) { if (x.nom === sel.nom) Object.assign(x, patch); }); }); };
      var move = function (i, d) { var j = i + d; if (j < 0 || j >= S.ordre.length) return; maj(function (S) { var t = S.ordre[i]; S.ordre[i] = S.ordre[j]; S.ordre[j] = t; }); };
      var dernier = S.ordre.length - 1;
      return {
        ordre: S.ordre.map(function (r, i) {
          var n = all.filter(function (x) { return x.rayon === r; }).length;
          return { rang: i + 1, nom: R[r], count: pl(n, 'produit'), line: trait(i), ariaUp: 'Monter ' + R[r], ariaDown: 'Descendre ' + R[r], upOff: i === 0, downOff: i === dernier, upOp: i === 0 ? '0.35' : '1', downOp: i === dernier ? '0.35' : '1', up: function () { move(i, -1); }, down: function () { move(i, 1); } };
        }),
        countLabel: shown.length === all.length ? pl(all.length, 'produit') : shown.length + ' sur ' + all.length,
        q: st.q,
        onSearch: function (e) { self.setState({ q: e.target.value }); },
        produits: shown.map(function (x, i) { var l = lieuOf(x.lieu); return { nom: x.nom, sub: R[x.rayon], lieu: l[1], lieuBg: l[2], lieuFg: l[3], aria: 'Modifier : ' + x.nom, line: trait(i), open: function () { self.setState({ sel: x.nom }); } }; }),
        empty: shown.length === 0,
        sheet: !!sel,
        selNom: sel ? sel.nom : '',
        close: function () { self.setState({ sel: null }); },
        rayons: R.map(function (x, i) { return Object.assign({ label: x, pick: function () { change({ r: i }); } }, chip(!!sel && sel.rayon === i)); }),
        lieux: LX.map(function (l) { return Object.assign({ label: l[1], pick: function () { change({ l: l[0] }); } }, chip(!!sel && sel.lieu === l[0])); })
      };
    }
  }

  [['Ouverture', Ouverture], ['Jour', Jour], ['Main', Main], ['Choix', Choix], ['Repas', Repas], ['Fiche', Fiche], ['Edition', Edition], ['Courses', Courses], ['Point', Point], ['Stock', Stock], ['Reglages', Reglages], ['Habituels', Habituels], ['Rayons', Rayons]]
    .forEach(function (e) { Moteur.ecran(e[0], e[1]); });

  /* ---------- Cadre de l'appli ---------- */
  Moteur.globales(function () {
    var n = S.stock.filter(function (it) { return it.seuil && it.q < it.seuil; }).length;
    return { navBas: n > 0, navBasN: n, navStockAria: n ? 'Stock, ' + pl(n, 'produit') + ' en stock bas' : 'Stock' };
  });
  class Racine extends preact.Component {
    render() {
      racine = this;
      var r = route();
      return h('div', { id: 'cadre' }, h(Moteur.ecrans[r.nom], { key: location.hash }));
    }
  }

  function demarrer() {
    base = window.BASE_DEPART;
    S = lire() || Core.neuf(base, auj());
    semaineAJour();
    /* À l'ouverture, on propose de charger le fichier. */
    if (location.hash !== '#/Ouverture') { try { history.replaceState(null, '', '#/Ouverture'); } catch (e) { location.hash = '#/Ouverture'; } }
    Moteur.afficher(h(Racine, null), document.getElementById('app'));
    ouvrirPhotos(redessiner);
    window.addEventListener('hashchange', function () { semaineAJour(); redessiner(); });
    var parti = 0;
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { parti = Date.now(); return; }
      semaineAJour();
      /* De retour après plusieurs heures : on repropose de charger le fichier. */
      if (parti && Date.now() - parti > 3 * 3600 * 1000 && route().nom !== 'Ouverture') aller('Ouverture');
      redessiner();
    });
    /* Clavier de l'iPhone : le cadre suit la partie visible de l'écran, pour que les feuilles du bas restent au-dessus. */
    var vp = window.visualViewport, app = document.getElementById('app');
    if (vp) {
      var caler = function () { if (Math.abs(vp.scale - 1) > 0.01) return; app.style.height = vp.height + 'px'; app.style.top = vp.offsetTop + 'px'; };
      vp.addEventListener('resize', caler); vp.addEventListener('scroll', caler); caler();
    }
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* hors ligne indisponible : l'appli marche quand même */ });
    }
  }
  demarrer();
})();
