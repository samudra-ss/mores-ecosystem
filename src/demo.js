/** Invented people, clients and amounts for the desktop mock-up. Never deployed to the live app. */
var Demo = (function () {
  'use strict';
  function build(today) {
    var year = today.slice(0, 4), add = Core.addDays, stamp = function (n) { return add(today, n) + 'T03:' + ('0' + (Math.abs(n) * 7 % 60)).slice(-2) + ':00.000Z'; };
    var thisYear = function (n) { var d = add(today, n); return d.slice(0, 4) === year ? d : n < 0 ? year + '-01-02' : year + '-12-31'; };
    var acc = function (h, f, p, r, s) { var o = {}; [h, f, p, r, s].forEach(function (x, i) { o[Core.MODULES[i]] = { u: 'user', a: 'approval', x: 'admin' }[x]; }); return o; };
    var U = [
      ['raka', 'Raka Pradana', 'Operations director', 'hq', 'xxxxx', '2019-03-04'],
      ['sekar', 'Sekar Ayuningtyas', 'Head of people', 'hq', 'auuau', '2020-01-13'],
      ['bima', 'Bima Wicaksono', 'Finance manager', 'hq', 'uxuau', '2020-08-03'],
      ['laras', 'Laras Puspita', 'Senior consultant', 'consultant', 'uuuuu', '2021-02-15'],
      ['galih', 'Galih Nugroho', 'Consulting lead', 'consultant', 'uaaau', '2020-06-01'],
      ['tiara', 'Tiara Maheswari', 'Consultant', 'consultant', 'uuuuu', '2023-09-11'],
      ['yoga', 'Yoga Saputra', 'Research lead', 'research', 'uuuuu', '2021-05-10'],
      ['nadine', 'Nadine Kusuma', 'Data analyst', 'research', 'uuuuu', '2022-11-07'],
      ['fajar', 'Fajar Hidayat', 'Field researcher', 'research', 'uuuuu', '2024-04-01'],
      ['citra', 'Citra Lestari', 'Creative lead', 'creative', 'uuuuu', '2021-10-18'],
      ['arga', 'Arga Mahendra', 'Motion designer', 'creative', 'uuuuu', '2023-03-06'],
      ['wulan', 'Wulan Safitri', 'AR lead', 'ar', 'uuuuu', '2022-01-10'],
      ['reza', 'Reza Kurniawan', 'AR specialist', 'ar', 'uuuuu', '2024-08-05'],
      ['intan', 'Intan Permata', 'Copywriter', 'creative', 'uuuuu', '2025-02-03']
    ];
    var id = function (k) { return k ? k + '@demo.example' : ''; };
    var db = { users: U.map(function (u) { return { id: id(u[0]), name: u[1], title: u[2], team: u[3], joined: u[5], active: true, leaveQuota: '', medicalQuota: '', access: acc.apply(null, u[4].split('')), prefs: {} }; }), requests: [], projects: [], invoices: [], settings: [], audit: [], dirty: [] };

    var P = [
      ['Regional perception survey', 'Nusantara Institute', 'Active', 'laras', ['yoga', 'nadine', 'fajar', 'citra'], -70, 45, 850e6, 62, [['People', 'Survey team, 3 months', 240e6], ['Fieldwork', 'Enumerators in 12 cities', 180e6], ['Travel', 'Flights and lodging', 65e6], ['Tools and data', 'Panel and dashboards', 45e6]]],
      ['Brand reputation audit', 'Bahari Logistics', 'Active', 'galih', ['tiara', 'nadine', 'wulan'], -40, 60, 420e6, 35, [['People', 'Consulting days', 150e6], ['Tools and data', 'Media monitoring', 60e6]]],
      ['Museum AR experience', 'Kota Tua Heritage', 'Active', 'tiara', ['wulan', 'reza', 'arga', 'laras'], -25, 95, 610e6, 18, []],
      ['Public health campaign', 'Sehat Bersama', 'On hold', 'laras', ['citra', 'intan', 'fajar'], -120, 20, 380e6, 48, [['Production', 'Video and print', 120e6], ['People', 'Creative team', 95e6]]],
      ['Annual insight report', 'Mores internal', 'Planning', 'galih', ['yoga', 'intan'], 10, 100, 0, 0, []]
    ];
    P.forEach(function (p, i) { db.projects.push({ id: 'PRJ' + year.slice(2) + '-00' + (i + 1), name: p[0], client: p[1], status: p[2], lead: id(p[3]), members: p[4].map(id), start: add(today, p[5]), end: add(today, p[6]), value: p[7], progress: p[8], budget: p[9].map(function (l) { return { category: l[0], item: l[1], amount: l[2] }; }), createdAt: stamp(p[5] < 0 ? p[5] : -5) }); });
    [[0, 'Term 1: kickoff', 255e6, -60, 'Paid'], [0, 'Term 2: fieldwork complete', 340e6, 6, 'Invoiced'], [0, 'Term 3: final report', 255e6, 45, 'Planned'], [1, 'Term 1: kickoff', 126e6, -30, 'Paid'], [1, 'Term 2: midpoint', 168e6, 14, 'Planned'], [2, 'Down payment', 183e6, -4, 'Invoiced']]
      .forEach(function (v, i) { db.invoices.push({ id: 'INV' + year.slice(2) + '-00' + (i + 1), projectId: db.projects[v[0]].id, label: v[1], amount: v[2], due: add(today, v[3]), status: v[4] }); });

    var n = {};
    function req(type, who, title, cat, value, start, end, pid, status, age, note, lines) {
      var steps = type === 'leave' ? ['hr'] : type === 'medical' ? ['hr', 'finance'] : type === 'budget' ? ['project', 'finance'] : value >= 1e8 ? ['finance', 'finance'] : ['finance'];
      var by = { hr: 'sekar', finance: 'bima', project: 'galih' }, done = status === 'Pending' ? 0 : status === 'Step2' ? 1 : status === 'Rejected' || status === 'Cancelled' ? 0 : steps.length;
      var pre = { leave: 'LV', medical: 'MD', finance: 'FN', budget: 'BG' }[type] + '-' + today.slice(2, 4) + today.slice(5, 7) + '-';
      n[pre] = (n[pre] || 0) + 1;
      var dec = steps.slice(0, done).map(function (s, i) { return { by: id(i && steps[0] === s ? 'raka' : by[s]), at: stamp(age + 1), approved: true, note: '', step: s }; });
      if (status === 'Rejected') dec.push({ by: id(by[steps[0]]), at: stamp(age + 1), approved: false, note: 'Please attach the itemised invoice and send it again.', step: steps[0] });
      db.requests.push({ id: pre + ('00' + n[pre]).slice(-3), type: type, owner: id(who), title: title, category: cat, amount: value, start: start, end: end || start, days: type === 'leave' ? Core.workingDays(start, end, []) : 0, projectId: pid == null ? '' : db.projects[pid].id, lines: lines || [], link: type === 'leave' || type === 'budget' ? '' : 'https://drive.google.com/', note: note || '', status: status === 'Step2' ? 'Pending' : status, step: done, steps: steps, decisions: dec, createdAt: stamp(age), updatedAt: stamp(age + 1), paidAt: status === 'Paid' ? stamp(age + 2) : '', paidBy: status === 'Paid' ? id('bima') : '' });
    }
    req('leave', 'laras', 'Annual leave', 'Annual leave', 0, thisYear(-150), thisYear(-147), null, 'Approved', -160);
    req('leave', 'nadine', 'Annual leave', 'Annual leave', 0, thisYear(-1), thisYear(3), null, 'Approved', -20);
    req('leave', 'arga', 'Annual leave', 'Annual leave', 0, thisYear(0), thisYear(6), null, 'Approved', -15);
    req('leave', 'yoga', 'Annual leave', 'Annual leave', 0, add(today, 5), add(today, 8), null, 'Approved', -9);
    req('leave', 'fajar', 'Annual leave', 'Annual leave', 0, add(today, 12), add(today, 16), null, 'Pending', -2, 'Family wedding in Solo.');
    req('leave', 'intan', 'Special leave', 'Special leave', 0, add(today, 7), add(today, 9), null, 'Pending', -1, 'Moving house.');
    req('medical', 'laras', 'Dental claim', 'Dental', 850000, thisYear(-90), '', null, 'Paid', -88);
    req('medical', 'laras', 'Medicine claim', 'Medicine', 275000, thisYear(-6), '', null, 'Pending', -5);
    req('medical', 'reza', 'Outpatient claim', 'Outpatient', 640000, thisYear(-8), '', null, 'Step2', -7, 'Follow-up visit.');
    req('medical', 'citra', 'Optical claim', 'Optical', 1450000, thisYear(-30), '', null, 'Approved', -28);
    req('finance', 'fajar', 'Enumerator fees, batch 1', 'Cash advance', 92e6, add(today, -35), '', 0, 'Paid', -40);
    req('finance', 'laras', 'Flights to Makassar and Medan', 'Reimbursement', 28400000, add(today, -20), '', 0, 'Paid', -24);
    req('finance', 'nadine', 'Online panel licence', 'Vendor payment', 38500000, add(today, -10), '', 0, 'Approved', -12);
    req('finance', 'laras', 'Enumerator fees, batch 2', 'Cash advance', 74e6, add(today, 4), '', 0, 'Pending', -1, 'Field starts Monday in four cities.');
    req('finance', 'tiara', 'Media monitoring, 3 months', 'Vendor payment', 57e6, add(today, -5), '', 1, 'Paid', -15);
    req('finance', 'galih', 'Expert panel honoraria', 'Vendor payment', 21e6, add(today, 3), '', 1, 'Pending', -3);
    req('finance', 'wulan', 'AR headset rental', 'Vendor payment', 125e6, add(today, 10), '', 2, 'Step2', -4, 'Quote from two vendors in the link.');
    req('finance', 'citra', 'Studio day, reshoot', 'Operational', 16500000, add(today, -3), '', 3, 'Rejected', -9);
    req('budget', 'tiara', 'Budget: Museum AR experience', 'Project budget', 335e6, today, '', 2, 'Pending', -2, 'Based on the signed scope.', [{ category: 'People', item: 'AR developers, 4 months', amount: 190e6 }, { category: 'Production', item: '3D assets', amount: 95e6 }, { category: 'Travel', item: 'Site visits', amount: 50e6 }]);

    db.audit = [{ id: 'A001', at: stamp(-9), by: id('raka'), action: 'Changed rules', target: '', detail: 'leaveQuota, medicalQuota' }, { id: 'A002', at: stamp(-7), by: id('raka'), action: 'Edited person', target: id('galih'), detail: 'hr:user finance:approval project:approval report:approval settings:user' }, { id: 'A003', at: stamp(-4), by: id('wulan'), action: 'Submitted', target: '', detail: 'AR headset rental' }];
    db.dirty = [];
    return db;
  }

  /** The same sheets the Mores apps keep, with invented rows. Mores.read() turns them into records. */
  var CODES = ['STC90001', 'STC90002', 'INF90003', 'STC90004', 'INH90005'];
  function sheets(today) {
    var id = function (k) { return k + '@demo.example'; }, stamp = function (n) { return new Date(Date.parse(Core.addDays(today, n) + 'T03:20:00Z')); };
    var list = [['STC90001', 'Regional perception survey', 'Nusantara Institute', 'Stracom', '02. On Going'], ['STC90002', 'Brand reputation audit', 'Bahari Logistics', 'Stracom', '02. On Going'], ['INF90003', 'Museum AR experience', 'Kota Tua Heritage', 'Infra', '02. On Going'], ['STC90004', 'Public health campaign', 'Sehat Bersama', 'Stracom', '02. On Going'], ['INH90005', 'Annual insight report', 'Mores internal', 'In House', '02. On Going'], ['STC90006', 'Harbour visitor study', 'Teluk Biru Port', 'Stracom', '01. Prospectus'], ['INF90007', 'Bus terminal feasibility', 'Kota Lestari', 'Infra', '01. Prospectus'], ['INF80001', 'Water supply review', 'Tirta Makmur', 'Infra', '03. Portfolio']];
    var full = function (c) { var p = list.filter(function (x) { return x[0] === c; })[0]; return p ? c + ' - ' + p[2] + ' - ' + p[1] : c; };
    var head = ['Timestamp Pengajuan', 'Email Pengaju', 'ID Pengajuan', 'Nama', 'Jenis Pengajuan', 'Total', 'Ceklis Pernyataan', 'Auth Token'];
    for (var n = 1; n <= 5; n++) head.push('Status L' + n, 'Timestamp L' + n, 'Signer Email L' + n, 'Catatan L' + n, 'Tanda Tangan L' + n);
    head = head.concat(['QR Code Link', 'Generated PDF Form', 'Generated PDF Form (File Name)', 'Overall Status']);
    var data = [head], items = [['ID Pengajuan', 'Proyek', 'Kategori Transaksi', 'Deskripsi', 'Nominal', 'Qty', 'Total Sub Item', 'Bukti Transaksi/Lampiran', 'Bukti Transfer (URL)', 'Status Transfer']], who = {};
    var users = [['Email', 'Nama', 'Divisi', 'Posisi/Jabatan', 'Finance Page?']].concat(build(today).users.map(function (u) { who[u.id] = u.name; return [u.id, u.name, u.id === id('raka') || u.id === id('galih') ? 'BOD' : 'Operation', u.title, u.id === id('bima')]; }), [[id('dewi'), 'Dewi Anggraini', 'Operation', 'Office coordinator', false]]);
    function add(n, age, by, type, state, lines) {
      var rid = (type === 'Office Allocation' ? 'OFF' : type === 'Reimbursement' ? 'RMB' : 'PRJ') + '/' + today.slice(2, 4) + '/' + ('00' + n).slice(-3), total = 0, row = [];
      lines.forEach(function (l) { total += l[3]; items.push([rid, full(l[0]), l[1], l[2], l[3], 1, l[3], '', '', state === 'Paid' ? 'Transferred' : '']); });
      row = [stamp(age), id(by), rid, who[id(by)], type, total, true, ''];
      var bod = 'Pending Level 2 BOD (' + id('raka') + ', ' + id('galih') + ')', half = 'Pending Level 2 BOD (' + id('galih') + ')';
      var L = { L1: [['Pending (Level 1)']], L2: [['Approved', 'bima', ''], [bod]], Half: [['Approved', 'bima', ''], [half, 'raka', 'Agreed, within scope.']], Rejected: [['Rejected', 'bima', 'Please attach the itemised invoice and send it again.']], Approved: [['Approved', 'bima', ''], ['Approved', 'galih', '']], Paid: [['Approved', 'bima', ''], ['Approved', 'raka', '']] }[state];
      for (var i = 0; i < 5; i++) { var s = L[i]; row.push(s ? s[0] : '', s && s[1] ? stamp(age + 1) : '', s && s[1] ? id(s[1]) : '', s && s[2] || '', ''); }
      data.push(row.concat(['', '', '', { L1: 'Pending (Level 1)', L2: bod, Half: half, Paid: 'Approved' }[state] || state]));
    }
    add(1, -40, 'fajar', 'Project Allocation', 'Paid', [['STC90001', 'Fieldwork', 'Enumerator fees, batch 1', 92e6]]);
    add(2, -24, 'laras', 'Project Allocation', 'Paid', [['STC90001', 'Travel', 'Flights to Makassar and Medan', 194e5], ['STC90001', 'Travel', 'Lodging, 6 nights', 9e6]]);
    add(3, -15, 'tiara', 'Project Allocation', 'Approved', [['STC90002', 'Tools', 'Media monitoring, 3 months', 57e6]]);
    add(4, -12, 'nadine', 'Project Allocation', 'Approved', [['STC90001', 'Tools', 'Online panel licence', 385e5]]);
    add(5, -9, 'citra', 'Project Allocation', 'Rejected', [['STC90004', 'Production', 'Studio day, reshoot', 165e5]]);
    add(6, -6, 'arga', 'Office Allocation', 'Approved', [['Office', 'Office', 'Render workstation repair', 42e5]]);
    add(7, -4, 'wulan', 'Project Allocation', 'Half', [['INF90003', 'Production', 'AR headset rental', 125e6]]);
    add(8, -3, 'laras', 'Reimbursement', 'L1', [['STC90001', 'Travel', 'Taxi and tolls, client visits', 86e4]]);
    add(9, -1, 'laras', 'Project Allocation', 'L2', [['STC90001', 'Fieldwork', 'Enumerator fees, batch 2', 74e6]]);
    var steps = [['Jenis Pengajuan', 'Level', 'Email']];
    ['Project Allocation', 'Office Allocation', 'Reimbursement'].forEach(function (t) { steps.push([t, 1, id('bima')], [t, 2, id('raka')], [t, 2, id('galih')]); });
    return { requests: data, items: items, users: users, approvals: steps, general: [['Sheetcode', 'Key', 'Value']], projects: [[], ['', 'ID', 'Project Name', 'Client', 'Subclient', 'Desk/Divisi', 'Year', 'Status']].concat(list.map(function (p) { return ['', p[0], p[1], p[2], '', p[3], today.slice(0, 4), p[4]]; })) };
  }
  /** This app's own records when it fronts the Mores App: only what Mores does not keep. */
  function front(today) {
    var db = build(today), code = {};
    db.projects.forEach(function (p, i) { code[p.id] = p.id = CODES[i]; });
    var old = build(today).projects.map(function (p) { return p.id; }), to = function (x) { x.projectId = CODES[old.indexOf(x.projectId)] || ''; };
    db.requests = db.requests.filter(function (r) { return r.type === 'budget'; }); db.requests.forEach(to); db.invoices.forEach(to);
    db.audit = db.audit.filter(function (a) { return a.action !== 'Changed rules'; });
    return db;
  }
  return { build: build, front: front, sheets: sheets };
})();
if (typeof module !== 'undefined') module.exports = Demo;
