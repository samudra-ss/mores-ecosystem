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
  return { build: build };
})();
if (typeof module !== 'undefined') module.exports = Demo;
