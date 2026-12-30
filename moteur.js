/* Nos repas – moteur d'écrans.
   Affiche les gabarits des maquettes tels quels : {{ valeur }}, <sc-if>, <sc-for>, <dc-import>.
   Chaque écran est une classe avec renderVals(), comme dans les maquettes. Affichage par Preact. */
(function () {
  'use strict';
  var h = preact.h, Component = preact.Component;
  var SOURCES = {}, COMPILES = {}, ECRANS = {};
  var globales = function () { return {}; };
  var RE = /\{\{\s*([\w.]+)\s*\}\}/g;

  function lire(scope, chemin) {
    if (chemin === 'true') return true;
    if (chemin === 'false') return false;
    var p = chemin.split('.'), v = scope[p[0]];
    for (var i = 1; i < p.length; i++) { if (v == null) return undefined; v = v[p[i]]; }
    return v;
  }
  /* Une chaîne avec des {{ }} devient une fonction du contexte. Une liaison seule garde sa valeur brute (fonction, objet, booléen). */
  function valeur(str) {
    if (str.indexOf('{{') < 0) return function () { return str; };
    var seul = /^\s*\{\{\s*([\w.]+)\s*\}\}\s*$/.exec(str);
    if (seul) return function (sc) { return lire(sc, seul[1]); };
    var parts = [], last = 0, m;
    RE.lastIndex = 0;
    while ((m = RE.exec(str))) { if (m.index > last) parts.push(str.slice(last, m.index)); parts.push({ c: m[1] }); last = RE.lastIndex; }
    if (last < str.length) parts.push(str.slice(last));
    return function (sc) {
      var out = '';
      for (var i = 0; i < parts.length; i++) { var p = parts[i]; if (typeof p === 'string') out += p; else { var v = lire(sc, p.c); out += v == null ? '' : v; } }
      return out;
    };
  }
  function camel(s) { return s.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); }); }
  function lien(v) {
    if (typeof v !== 'string') return v;
    var m = /^([A-Za-z]+)\.dc\.html(\?.*)?$/.exec(v);
    return m ? '#/' + m[1] + (m[2] || '') : v;
  }
  function enfants(node) {
    var out = [];
    for (var n = node.firstChild; n; n = n.nextSibling) { var c = compiler(n); if (c) out.push(c); }
    return function (sc) {
      var res = [];
      for (var i = 0; i < out.length; i++) { var v = out[i](sc); if (v != null && v !== false) res.push(v); }
      return res;
    };
  }
  function compiler(node) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      if (!t.trim() && t.indexOf('\n') >= 0) return null;
      var f = valeur(t);
      return function (sc) { var v = f(sc); return v == null ? '' : String(v); };
    }
    if (node.nodeType !== 1) return null;
    var tag = node.localName;
    if (tag === 'helmet') return null;
    var kids = enfants(node);
    if (tag === 'sc-if') {
      var cond = valeur(node.getAttribute('value') || '');
      return function (sc) { return cond(sc) ? kids(sc) : null; };
    }
    if (tag === 'sc-for') {
      var liste = valeur(node.getAttribute('list') || ''), nom = node.getAttribute('as') || 'item';
      return function (sc) {
        var l = liste(sc) || [], res = [];
        for (var i = 0; i < l.length; i++) { var c = Object.create(sc); c[nom] = l[i]; res.push(kids(c)); }
        return res;
      };
    }
    var attrs = [], a = node.attributes;
    for (var i = 0; i < a.length; i++) {
      var k = a[i].name;
      if (k.indexOf('hint-') === 0) continue;
      attrs.push([k, valeur(a[i].value)]);
    }
    if (tag === 'dc-import') {
      var cible = node.getAttribute('name');
      return function (sc) {
        var props = {};
        for (var i = 0; i < attrs.length; i++) if (attrs[i][0] !== 'name') props[camel(attrs[i][0])] = attrs[i][1](sc);
        return h(ECRANS[cible], props);
      };
    }
    var champ = tag === 'input' || tag === 'textarea';
    return function (sc) {
      var props = {};
      for (var i = 0; i < attrs.length; i++) {
        var k = attrs[i][0], v = attrs[i][1](sc);
        if (k === 'onclick') k = 'onClick';
        else if (k === 'onchange') k = champ ? 'onInput' : 'onChange';
        else if (k === 'href') v = lien(v);
        else if (k.indexOf('aria-') === 0 && typeof v === 'boolean') v = String(v);
        props[k] = v;
      }
      return h(tag, props, kids(sc));
    };
  }
  function gabarit(nom) {
    if (COMPILES[nom]) return COMPILES[nom];
    var doc = new DOMParser().parseFromString('<!doctype html><body>' + SOURCES[nom] + '</body>', 'text/html');
    COMPILES[nom] = enfants(doc.body);
    return COMPILES[nom];
  }

  function DCLogic() { Component.apply(this, arguments); }
  DCLogic.prototype = Object.create(Component.prototype);
  DCLogic.prototype.constructor = DCLogic;
  DCLogic.prototype.render = function () {
    var vals = this.renderVals() || {};
    var sc = Object.create(globales());
    for (var k in vals) sc[k] = vals[k];
    return gabarit(this.constructor.gabarit)(sc);
  };

  window.Moteur = {
    DCLogic: DCLogic,
    h: h,
    gabarits: function (src) { for (var k in src) SOURCES[k] = src[k]; },
    ecran: function (nom, classe, gab) { classe.gabarit = gab || nom; ECRANS[nom] = classe; return classe; },
    ecrans: ECRANS,
    globales: function (f) { globales = f; },
    afficher: function (vnode, dans) { preact.render(vnode, dans); }
  };
})();
