/**
 * Reads what the existing Mores apps already store. It never writes to them.
 *
 * Mores.read(tables) takes raw sheet rows and returns plain records. Who may open a finance request
 * follows the Mores finance app's own rule: the requester, its signers, its CC list and the finance team.
 * Roles in this app never widen that.
 */
var Mores = (function () {
  'use strict';

  function str(v) { return v == null ? '' : String(v).trim(); }
  function mail(v) { return str(v).toLowerCase(); }
  function mails(v) { return str(v).split(/[\s,;]+/).map(mail).filter(function (e) { return e.indexOf('@') > 0; }); }
  function web(v) { v = str(v); return /^https:\/\/[^\s"'<>]+$/.test(v) ? v : ''; }
  function number(v) { return typeof v === 'number' ? v : parseInt(str(v).replace(/[^0-9-]/g, ''), 10) || 0; }
  /** Sheet dates arrive as Date objects, or as "dd/MM/yyyy HH:mm:ss" Jakarta text, one line per signer. */
  function stamp(v) {
    if (v && typeof v.getTime === 'function') return isNaN(v.getTime()) ? '' : new Date(v.getTime()).toISOString();
    var m = str(v).split('\n').pop().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    return m ? new Date(Date.UTC(+m[3], m[2] - 1, +m[1], (+m[4] || 0) - 7, +m[5] || 0, +m[6] || 0)).toISOString() : '';
  }
  function jakartaDay(iso) { return iso ? new Date(Date.parse(iso) + 7 * 36e5).toISOString().slice(0, 10) : ''; }

  /** Find columns by header name, so a moved column still works and a renamed one is reported instead of misread. */
  function columns(rows, sheet, names, headerRow) {
    var head = (rows[headerRow || 0] || []).map(function (h) { return str(h).toLowerCase(); }), at = {};
    Object.keys(names).forEach(function (k) {
      at[k] = head.indexOf(names[k].toLowerCase());
      if (at[k] < 0) throw new Error('The Mores sheet "' + sheet + '" no longer has a column called "' + names[k] + '".');
    });
    return at;
  }

  function status(raw, items) {
    if (raw.indexOf('Pending') >= 0) return 'Pending';
    if (raw.indexOf('Approved') === 0) return items.length && items.every(function (i) { return i.transferred; }) ? 'Paid' : 'Approved';
    return raw || 'Unknown';
  }

  function read(t) {
    var users = {}, approvals = {}, cc = {}, items = {}, projects = [], known = {};

    var c = columns(t.users, 'Config_UserAccess', { email: 'Email', name: 'Nama', division: 'Divisi', title: 'Posisi/Jabatan', finance: 'Finance Page?' });
    t.users.slice(1).forEach(function (r) {
      var e = mail(r[c.email]); if (e.indexOf('@') < 1) return;
      users[e] = { id: e, name: str(r[c.name]) || e.split('@')[0], division: str(r[c.division]), title: str(r[c.title]), finance: mail(r[c.finance]) === 'true' };
    });
    // Approval emails sit in the third column. The app reads it by position, so this does too.
    t.approvals.slice(1).forEach(function (r) {
      var type = str(r[0]), level = parseInt(r[1], 10); if (!type || !level) return;
      approvals[type] = approvals[type] || {}; approvals[type][level] = (approvals[type][level] || []).concat(mails(r[2]));
    });
    t.general.slice(1).forEach(function (r) { if (str(r[0]) === 'Config_ccEmail') cc[str(r[1])] = (cc[str(r[1])] || []).concat(mails(r[2])); });

    var p = columns(t.projects, 'Project List', { id: 'ID', name: 'Project Name', client: 'Client', desk: 'Desk/Divisi', year: 'Year', status: 'Status' }, 1);
    t.projects.slice(2).forEach(function (r) {
      var id = str(r[p.id]); if (!id || known[id.toUpperCase()]) return;
      projects.push(known[id.toUpperCase()] = { id: id, name: str(r[p.name]) || id, client: str(r[p.client]), desk: str(r[p.desk]), year: str(r[p.year]), status: str(r[p.status]).replace(/^\d+\.\s*/, '') });
    });

    var i = columns(t.items, 'Item Details', { id: 'ID Pengajuan', project: 'Proyek', category: 'Kategori Transaksi', text: 'Deskripsi', amount: 'Total Sub Item', file: 'Bukti Transaksi/Lampiran', transfer: 'Status Transfer' });
    t.items.slice(1).forEach(function (r) {
      var id = str(r[i.id]); if (!id) return;
      var label = str(r[i.project]), hit = known[label.split(' - ')[0].trim().toUpperCase()];
      (items[id] = items[id] || []).push({ project: label, code: hit ? hit.id : '', category: str(r[i.category]), item: str(r[i.text]), amount: number(r[i.amount]), file: web(r[i.file]), transferred: mail(r[i.transfer]) === 'transferred' });
    });

    var names = { at: 'Timestamp Pengajuan', owner: 'Email Pengaju', id: 'ID Pengajuan', name: 'Nama', type: 'Jenis Pengajuan', total: 'Total', pdf: 'Generated PDF Form', overall: 'Overall Status' };
    for (var n = 1; n <= 5; n++) { names['s' + n] = 'Status L' + n; names['t' + n] = 'Timestamp L' + n; names['e' + n] = 'Signer Email L' + n; names['n' + n] = 'Catatan L' + n; }
    var d = columns(t.requests, 'Data', names);
    var requests = t.requests.slice(1).filter(function (r) { return str(r[d.id]); }).map(function (r) {
      var id = str(r[d.id]), type = str(r[d.type]), raw = str(r[d.overall]), lines = items[id] || [], at = stamp(r[d.at]), levels = approvals[type] || {};
      var o = { id: id, type: 'finance', ext: true, owner: mail(r[d.owner]), ownerName: str(r[d.name]), category: type, amount: number(r[d.total]), start: jakartaDay(at), createdAt: at, status: status(raw, lines), link: web(r[d.pdf]), lines: lines, pending: [], signers: [], levels: [] };
      o.title = lines.length ? (lines[0].item || type).slice(0, 90) + (lines.length > 1 ? ' and ' + (lines.length - 1) + ' more' : '') : type;
      if (o.status === 'Pending') {
        var bod = raw.match(/BOD \((.*?)\)/), level = (raw.match(/Level (\d+)/) || [])[1];
        o.pending = bod ? mails(bod[1]) : (levels[level] || []).slice();
      }
      for (var n = 1; n <= 5; n++) {
        var s = str(r[d['s' + n]]), by = mails(r[d['e' + n]]);
        if (!s && !levels[n]) continue;
        o.signers = o.signers.concat(by);
        o.levels.push({ level: n, status: s.indexOf('Pending') >= 0 ? 'Pending' : s, by: by, at: stamp(r[d['t' + n]]), note: str(r[d['n' + n]]) });
      }
      return o;
    });
    return { users: users, approvals: approvals, cc: cc, projects: projects, requests: requests };
  }

  function isFinance(m, email) { return !!(m.users[email] && m.users[email].finance); }
  function isApprover(m, email) { return Object.keys(m.approvals).some(function (t) { return Object.keys(m.approvals[t]).some(function (l) { return m.approvals[t][l].indexOf(email) >= 0; }); }); }
  function mayDecide(r, email) { return r.status === 'Pending' && r.pending.indexOf(email) >= 0; }
  function mayOpen(m, r, email) { return r.owner === email || r.signers.indexOf(email) >= 0 || mayDecide(r, email) || isFinance(m, email) || (m.cc[r.category] || []).indexOf(email) >= 0; }

  /** Every line charged to one project, with its parent request. Refused and cancelled requests cost nothing. */
  function charged(m, code) {
    var out = [];
    m.requests.forEach(function (r) {
      if (['Pending', 'Approved', 'Paid'].indexOf(r.status) < 0) return;
      r.lines.forEach(function (l) { if (l.code === code) out.push({ request: r, line: l }); });
    });
    return out;
  }

  return { read: read, isFinance: isFinance, isApprover: isApprover, mayDecide: mayDecide, mayOpen: mayOpen, charged: charged };
})();
if (typeof module !== 'undefined') module.exports = Mores;
