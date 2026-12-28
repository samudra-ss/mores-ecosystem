/**
 * Bahasa Indonesia for the whole page. The app writes English, and this swaps the text as it lands on the page.
 * What people typed themselves (names, titles, notes) is collected first and never touched.
 * In src/bahasa.txt # stands for a number and {} for anything. What {} caught is translated on its own.
 */
var Lang = (function () {
  'use strict';
  var on = false, own = {}, memo = {}, watch = null, MISSING = [];
  // src/bahasa.txt, one "English => Indonesian" per line. (s) is an optional s, @ a date, $ an amount. "<= 2 1" gives another order.
  var WORDS = {}, P = [];
  '__BAHASA__'.split('\n').forEach(function (l) {
    var a = l.split(' => '); if (a.length < 2) return; var b = a[1].split(' <= ');
    if (!/[#@$]|\{\}/.test(a[0])) { WORDS[a[0]] = a[1]; return; }
    P.push({ size: a[0].replace(/[#@$]|\{\}/g, '').length, order: b[1] && b[1].split(' ').map(Number), out: b[0], re: new RegExp('^' + a[0].replace(/\(s\)/g, '~').replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/~/g, 's?').replace(/#/g, '(\\d[\\d.,]*|\\d)').replace(/@/g, '((?:\\d{1,2} )?[A-Z][a-z]{2,8}(?: \\d{4})?)').replace(/\\\$/g, '(-?Rp -?\\d[\\d.,]*(?: (?:jt|rb|M))?|-?Rp -?\\d)').replace(/\{\}/g, '(.+?)') + '$') });
  });
  // The most specific sentence wins, wherever it stands in the file.
  P.sort(function (a, b) { return b.size - a.size; });
  var TYPED = { name: 1, title: 1, client: 1, goal: 1, label: 1, item: 1, detail: 1, note: 1, minutes: 1, place: 1, text: 1, brief: 1, projectName: 1, budgetItem: 1, serial: 1, who: 1, file: 1 };
  function collect(v, key, auto) {
    if (typeof v === 'string') { if (v && TYPED[key] && !(auto && key === 'title')) own[v.trim()] = 1; return; }
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) { v.forEach(function (x) { if (key === 'levels' || key === 'names') own[x] = 1; else collect(x, key, auto); }); return; }
    var a = v.type === 'leave' || v.type === 'medical' || v.type === 'project' || v.type === 'budget'; // these titles are written by the app
    Object.keys(v).forEach(function (k) { collect(v[k], k, a); });
  }
  function say(t, inside) {
    if (own[t] || !/[A-Za-z]/.test(t)) return t;
    if (memo[t] != null) return memo[t];
    var out = Object.prototype.hasOwnProperty.call(WORDS, t) ? WORDS[t] : null;
    for (var i = 0; out === null && i < P.length; i++) { var m = t.match(P[i].re); if (m) { var n = 0, o = P[i].order; out = P[i].out.replace(/[#@$]|\{\}/g, function () { n++; return say(m[o ? o[n - 1] : n], true); }); } }
    if (out === null && t.indexOf('. ') > 0) out = t.split('. ').map(function (x, i, l) { return i < l.length - 1 ? say(x + '.', true) : say(x, true); }).join(' ');
    if (out === null && t.indexOf(', ') > 0) out = t.split(', ').map(function (x) { return say(x, true); }).join(', ');
    if (out === null) { out = t; MISSING.push(t); }
    return memo[t] = out;
  }
  function put(s) { var t = s.trim(), lead = /^, /.test(t) ? ', ' : ''; if (!t) return s; var got = lead + say(t.slice(lead.length)); return got === t ? s : s.replace(t, function () { return got; }); }
  var ATTR = ['title', 'placeholder', 'aria-label', 'data-l', 'label'];
  function sweep(root) {
    if (root.nodeType === 3) { var tag = root.parentNode && root.parentNode.nodeName; if (tag && !/^(TEXTAREA|SCRIPT|STYLE)$/.test(tag)) { var s = put(root.data); if (s !== root.data) root.data = s; } return; }
    if (root.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(root.nodeName)) return;
    [root].concat([].slice.call(root.querySelectorAll('[title],[placeholder],[aria-label],[data-l],[label]'))).forEach(function (e) { ATTR.forEach(function (a) { var v = e.getAttribute && e.getAttribute(a); if (v) { var s = a === 'aria-label' && v.indexOf('. ') > 0 ? v.split('. ').map(put).join('. ') : put(v); if (s !== v) e.setAttribute(a, s); } }); });
    var w = document.createTreeWalker(root, 4), n, all = []; while ((n = w.nextNode())) all.push(n); all.forEach(sweep);
  }
  function seen(list) { if (on) list.forEach(function (r) { if (r.type === 'characterData') sweep(r.target); else [].forEach.call(r.addedNodes, sweep); }); watch.takeRecords(); }
  return {
    missing: MISSING,
    say: function (t) { return on ? say(t) : t; },
    /** Called before every drawing of the page, with the data on it. */
    use: function (lang, view, more) {
      on = lang === 'id'; own = {}; memo = {}; collect(view, ''); collect(more, '');
      if (!watch) { watch = new MutationObserver(seen); watch.observe(document.body, { childList: true, subtree: true, characterData: true }); }
    }
  };
})();
