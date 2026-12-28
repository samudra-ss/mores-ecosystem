/** Invented people, clients and amounts for the web demo. Never deployed to the live app. */
var Demo = (function () {
  'use strict';
  function build(today) {
    var year = today.slice(0, 4), add = Core.addDays, stamp = function (n) { return add(today, n) + 'T03:' + ('0' + (Math.abs(n) * 7 % 60)).slice(-2) + ':00.000Z'; };
    var thisYear = function (n) { var d = add(today, n); return d.slice(0, 4) === year ? d : n < 0 ? year + '-01-02' : year + '-12-31'; };
    var acc = function (h, f, p, r, s, y) { var o = {}; [h, f, p, r, s, y || 'u'].forEach(function (x, i) { o[Core.MODULES[i] || 'payroll'] = { u: 'user', a: 'approval', x: 'admin' }[x]; }); return o; };
    var U = [
      ['raka', 'Raka Pradana', 'President director', 'hq', 'uuuaua', '2019-03-04', 'BOD'],
      ['galih', 'Galih Nugroho', 'Director', 'hq', 'uuuuuu', '2020-06-01', 'BOD'],
      ['dimas', 'Dimas Prakoso', 'Operations manager', 'hq', 'uuuxxu', '2020-02-17', 'Manager'],
      ['sekar', 'Sekar Ayuningtyas', 'HR manager', 'hq', 'xuuaux', '2020-01-13', 'Manager'],
      ['bima', 'Bima Wicaksono', 'Finance manager', 'hq', 'uxuuuu', '2020-08-03', 'Manager'],
      ['andi', 'Andi Firmansyah', 'Finance supervisor', 'hq', 'uuuuuu', '2022-03-21', 'Specialist / SPV'],
      ['putri', 'Putri Anjani', 'Office officer', 'hq', 'uuuuuu', '2024-01-08', 'Officer'],
      ['ratna', 'Ratna Dewanti', 'Principal consultant', 'consultant', 'uuaauu', '2020-09-14', 'G3'],
      ['laras', 'Laras Puspita', 'Senior consultant', 'consultant', 'uuuuuu', '2021-02-15', 'G2'],
      ['tiara', 'Tiara Maheswari', 'Consultant', 'consultant', 'uuuuuu', '2023-09-11', 'G1'],
      ['wulan', 'Wulan Safitri', 'Senior account executive', 'ae', 'uuuuuu', '2022-01-10', 'Senior AE'],
      ['reza', 'Reza Kurniawan', 'Junior account executive', 'ae', 'uuuuuu', '2024-08-05', 'Junior AE'],
      ['yoga', 'Yoga Saputra', 'Program director', 'research', 'uuuuuu', '2021-05-10', 'Program Director'],
      ['nadine', 'Nadine Kusuma', 'Data analyst', 'research', 'uuuuuu', '2022-11-07', 'Research Officer'],
      ['fajar', 'Fajar Hidayat', 'Field researcher', 'research', 'uuuuuu', '2024-04-01', 'Research Officer'],
      ['citra', 'Citra Lestari', 'Head of creative', 'creative', 'uuuuuu', '2021-10-18', 'Head of Creative'],
      ['arga', 'Arga Mahendra', 'Motion designer', 'creative', 'uuuuuu', '2023-03-06', 'Creative Specialist'],
      ['intan', 'Intan Permata', 'Copywriter', 'creative', 'uuuuuu', '2025-02-03', 'Junior Creative']
    ];
    var id = function (k) { return k ? k + '@demo.example' : ''; };
    var db = { users: U.map(function (u) { return { id: id(u[0]), name: u[1], title: u[2], team: u[3], joined: u[5], active: true, leaveQuota: '', medicalQuota: '', access: acc.apply(null, u[4].split('')), prefs: {}, level: u[6] === 'BOD' ? '' : u[6], bod: u[6] === 'BOD' }; }), requests: [], projects: [], invoices: [], payruns: [], payslips: [], assets: [], tasks: [], meetings: [], joborders: [], settings: [], audit: [], dirty: [] };
    var heads = { consultant: 'ratna', research: 'yoga', creative: 'citra', ae: 'wulan', hq: 'dimas' };
    db.settings.push({ id: 'teams', value: Core.DEFAULTS.teams.map(function (t) { return { id: t.id, name: t.name, levels: t.levels.slice(), adds: t.adds.slice(), lead: id(heads[t.id]) }; }) });
    db.settings.push({ id: 'calendars', value: [{ id: 'inhouse@demo.example', name: 'In House' }, { id: 'cuti@demo.example', name: 'Cuti' }, { id: 'zoom@demo.example', name: 'Zoom' }] });
    /** An invented signature: the same squiggle for the same person every time. */
    function scribble(who) {
      var h = 7, x = 28, out = '', i; for (i = 0; i < who.length; i++) h = (h * 31 + who.charCodeAt(i)) % 99991;
      for (i = 0; i < 34; i++) { h = (h * 137 + 41) % 99991; x += 3 + h % 7; out += (i ? 'L' : 'M') + x + ' ' + Math.round(46 + Math.sin(i * (1 + h % 3 / 9)) * (12 + h % 17)); }
      return out + 'M' + 34 + ' 70L' + (x - 30) + ' 64L' + x + ' 68';
    }

    var D = Core.BUDGET_TYPES[0], N = Core.BUDGET_TYPES[1], M = Core.BUDGET_TYPES[2], O = Core.BUDGET_TYPES[3];
    var P = [
      ['Regional perception survey', 'Nusantara Institute', 'Active', 'laras', ['yoga', 'nadine', 'fajar', 'citra'], -70, 45, 850e6, 62, [[D, 'Survey team, 3 months', 240e6], [N, 'Flights and lodging', 65e6], [M, 'Enumerators in 12 cities', 180e6], [M, 'Panel and dashboards', 45e6]], 'project', 'consultant'],
      ['Brand reputation audit', 'Bahari Logistics', 'Active', 'tiara', ['nadine', 'wulan'], -40, 60, 420e6, 35, [[D, 'Consulting days', 150e6], [M, 'Media monitoring', 60e6]], 'project', 'consultant'],
      ['Museum AR experience', 'Kota Tua Heritage', 'Active', 'ratna', ['wulan', 'reza', 'arga', 'laras'], -25, 95, 610e6, 18, [[M, 'Headset rental', 140e6], [N, 'Site visits', 20e6]], 'project', 'creative'],
      ['Public health campaign', 'Sehat Bersama', 'On hold', 'laras', ['citra', 'intan', 'fajar'], -120, 20, 380e6, 48, [[D, 'Creative team', 95e6], [M, 'Video and print', 120e6]], 'project', 'creative'],
      ['Annual insight report', 'Internal', 'Active', 'yoga', ['nadine', 'intan'], -30, 100, 0, 25, [[D, 'Writers and editor', 48e6], [N, 'Data licences', 32e6], [O, 'Launch event', 20e6]], 'initiative', 'research', 'One public report a year that shows what Mores knows.'],
      ['Open media index', 'Internal', 'Active', 'yoga', ['fajar'], -50, 70, 0, 55, [[D, 'Coding team', 36e6], [N, 'Server and storage', 24e6]], 'initiative', 'research', 'A monthly index of media tone that clients can quote.'],
      ['Motion style library', 'Internal', 'Active', 'citra', ['arga', 'intan'], -35, 40, 0, 70, [[D, 'Design hours', 30e6], [M, 'Sound and typefaces', 15e6]], 'initiative', 'creative', 'Reusable motion pieces, so client videos start faster.'],
      ['Office running costs', 'Internal', 'Active', 'dimas', ['putri', 'andi'], -90, 90, 0, 40, [[N, 'Internet and software', 54e6], [O, 'Office supplies', 26e6], [O, 'Building fees', 40e6], [N, 'Local transport', 12e6]], 'office', 'hq'],
      ['Harbour visitor study', 'Teluk Biru Port', 'Proposed', 'wulan', ['reza', 'nadine'], 12, 120, 240e6, 0, [], 'project', 'ae']
    ];
    var num = {};
    P.forEach(function (p) { var pre = { project: 'PRJ', initiative: 'INI', office: 'OFC' }[p[10]] + year.slice(2) + '-'; num[pre] = (num[pre] || 0) + 1; db.projects.push({ id: pre + ('00' + num[pre]).slice(-3), name: p[0], client: p[1], status: p[2], lead: id(p[3]), members: p[4].map(id), start: add(today, p[5]), end: add(today, p[6]), value: p[7], progress: p[8], budget: p[9].map(function (l, i) { return { id: 'L' + (i + 1), category: l[0], item: l[1], amount: l[2], detail: '' }; }), createdAt: stamp(p[5] < 0 ? p[5] : -5), spentBefore: 0, kind: p[10], division: p[11], goal: p[12] || '' }); });
    [[0, 'Term 1: kickoff', 255e6, -60, 'Paid'], [0, 'Term 2: fieldwork complete', 340e6, 6, 'Invoiced'], [0, 'Term 3: final report', 255e6, 45, 'Planned'], [1, 'Term 1: kickoff', 126e6, -30, 'Paid'], [1, 'Term 2: midpoint', 168e6, 14, 'Planned'], [2, 'Down payment', 183e6, -4, 'Invoiced']]
      .forEach(function (v, i) { db.invoices.push({ id: 'INV' + year.slice(2) + '-00' + (i + 1), projectId: db.projects[v[0]].id, label: v[1], amount: v[2], due: add(today, v[3]), status: v[4] }); });

    var n = {};
    // status: Pending, a number of signatures already given, Rejected, Approved or Paid. Signers follow the real approval rules.
    function req(type, who, title, cat, value, start, end, pid, status, age, note, lines, item) {
      var steps = Core.stepsFor(db, Core.find(db.users, id(who)), type, value), given = typeof status === 'number' ? status : status === 'Pending' || status === 'Rejected' ? 0 : steps.length, dec = [], used = [];
      var sign = function (i, yes, why) { var by = Core.signers(db, id(who), steps[i]).filter(function (u) { return used.indexOf(u) < 0; })[0]; used.push(by); dec.push({ by: by, at: stamp(age + 1), approved: yes, note: why, step: steps[i], sign: yes ? scribble(by) : '' }); };
      for (var i = 0; i < given; i++) sign(i, true, '');
      if (status === 'Rejected') sign(0, false, 'Please attach the itemised invoice and send it again.');
      var pre = { leave: 'LV', medical: 'MD', finance: 'FN', budget: 'BG', trip: 'BT', project: 'PJ' }[type] + '-' + today.slice(2, 4) + today.slice(5, 7) + '-';
      n[pre] = (n[pre] || 0) + 1;
      db.requests.push({ id: pre + ('00' + n[pre]).slice(-3), type: type, owner: id(who), title: title, category: cat, amount: value, start: start, end: end || start, days: type === 'leave' ? Core.workingDays(start, end, []) : 0, projectId: pid == null ? '' : db.projects[pid].id, lines: lines || [], link: '', file: type === 'medical' || type === 'finance' ? { id: 'sample', name: type === 'medical' || cat === 'Reimbursement' ? 'Receipt.jpg' : 'Invoice.jpg', type: 'image/jpeg', size: 61440 } : null, budgetLine: item ? 'L' + item : '', note: note || '', status: typeof status === 'number' ? 'Pending' : status, step: given, steps: steps, decisions: dec, createdAt: stamp(age), updatedAt: stamp(age + 1), paidAt: status === 'Paid' ? stamp(age + 2) : '', paidBy: status === 'Paid' ? id('bima') : '', settle: null });
      return db.requests[db.requests.length - 1];
    }
    req('leave', 'laras', 'Annual leave', 'Annual leave', 0, thisYear(-150), thisYear(-147), null, 'Approved', -160);
    req('leave', 'nadine', 'Annual leave', 'Annual leave', 0, thisYear(-1), thisYear(3), null, 'Approved', -20);
    req('leave', 'arga', 'Annual leave', 'Annual leave', 0, thisYear(0), thisYear(6), null, 'Approved', -15);
    req('leave', 'yoga', 'Annual leave', 'Annual leave', 0, add(today, 5), add(today, 8), null, 'Approved', -9);
    req('leave', 'fajar', 'Annual leave', 'Annual leave', 0, add(today, 12), add(today, 16), null, 'Pending', -2, 'Family wedding in Solo.');
    req('leave', 'intan', 'Special leave', 'Special leave', 0, add(today, 7), add(today, 9), null, 1, -1, 'Moving house.');
    req('leave', 'tiara', 'Annual leave', 'Annual leave', 0, add(today, 20), add(today, 22), null, 2, -4);
    req('leave', 'putri', 'Annual leave', 'Annual leave', 0, add(today, 15), add(today, 17), null, 'Pending', -1, 'Visiting parents.');
    req('medical', 'laras', 'Dental claim', 'Dental', 850000, thisYear(-90), '', null, 'Paid', -88);
    req('medical', 'laras', 'Medicine claim', 'Medicine', 275000, thisYear(-6), '', null, 'Pending', -5);
    req('medical', 'reza', 'Outpatient claim', 'Outpatient', 640000, thisYear(-8), '', null, 1, -7, 'Follow-up visit.');
    req('medical', 'citra', 'Optical claim', 'Optical', 1450000, thisYear(-30), '', null, 'Approved', -28);
    req('finance', 'fajar', 'Enumerator fees, batch 1', 'Fund request', 92e6, add(today, -35), '', 0, 'Paid', -40, '', null, 3);
    req('finance', 'laras', 'Flights to Makassar and Medan', 'Reimbursement', 28400000, add(today, -20), '', 0, 'Paid', -24, '', null, 2);
    req('finance', 'nadine', 'Online panel licence', 'Vendor payment', 38500000, add(today, -10), '', 0, 'Approved', -12, '', null, 4);
    req('finance', 'laras', 'Enumerator fees, batch 2', 'Fund request', 74e6, add(today, 4), '', 0, 'Pending', -1, 'Field starts Monday in four cities.', null, 3);
    req('finance', 'tiara', 'Media monitoring, 3 months', 'Vendor payment', 57e6, add(today, -5), '', 1, 'Paid', -15, '', null, 2);
    req('finance', 'tiara', 'Expert panel honoraria', 'Vendor payment', 21e6, add(today, 3), '', 1, 1, -3, '', null, 1);
    req('finance', 'wulan', 'AR headset rental', 'Vendor payment', 125e6, add(today, 10), '', 2, 2, -4, 'Quote from the vendor is attached.', null, 1);
    req('finance', 'citra', 'Studio day, reshoot', 'Operational', 16500000, add(today, -3), '', 3, 'Rejected', -9, '', null, 2);
    req('finance', 'intan', 'Campaign video, first cut', 'Vendor payment', 88e6, add(today, -60), '', 3, 'Paid', -70, '', null, 2);
    req('finance', 'nadine', 'Data licence, one year', 'Vendor payment', 29500000, add(today, -14), '', 4, 'Paid', -18, '', null, 2);
    req('finance', 'fajar', 'Coding team, months 1 and 2', 'Fund request', 24e6, add(today, -22), '', 5, 'Paid', -26, '', null, 1);
    req('finance', 'arga', 'Sound library licence', 'Vendor payment', 9500000, add(today, -8), '', 6, 'Approved', -11, '', null, 2);
    req('finance', 'citra', 'Freelance animator', 'Fund request', 18e6, add(today, 5), '', 6, 1, -2, '', null, 1);
    req('finance', 'putri', 'Internet and software, this quarter', 'Operational', 13500000, add(today, -20), '', 7, 'Paid', -25, '', null, 1);
    req('finance', 'putri', 'Taxi and parking, client visits', 'Reimbursement', 640000, add(today, 2), '', 7, 'Pending', -1, '', null, 4);
    req('budget', 'ratna', 'Budget: Museum AR experience', 'Project budget', 495e6, today, '', 2, 1, -2, 'Based on the signed scope.', [{ id: 'L1', category: M, item: 'Headset rental', amount: 140e6, detail: '' }, { id: 'L2', category: N, item: 'Site visits', amount: 70e6, detail: '' }, { id: 'L3', category: D, item: 'AR developers, 4 months', amount: 190e6, detail: '2 people x 4 months x Rp 23.750.000' }, { id: 'L4', category: M, item: '3D assets', amount: 95e6, detail: '' }]);
    req('project', 'wulan', 'New project: Harbour visitor study', 'AE / Marcom Team', 0, add(today, 12), add(today, 120), 8, 'Pending', -1, 'Client asked to start after the holidays.');

    var cost = function (a, b, c) { return [{ category: 'Transport', item: 'Return flight', amount: a }, { category: 'Lodging', item: 'Hotel', amount: b }, { category: 'Daily allowance', item: 'Meals and local travel', amount: c }]; }, ADV = 'Advance before the trip';
    req('trip', 'laras', 'Makassar, enumerator training', ADV, 7600000, add(today, -4), add(today, -2), 0, 'Paid', -14, 'Two sessions with the field team.', cost(42e5, 22e5, 12e5), 2);
    req('trip', 'reza', 'Yogyakarta, museum site scan', ADV, 41e5, add(today, -9), add(today, -7), 2, 'Paid', -16, '', cost(18e5, 14e5, 9e5), 2).settle = { lines: cost(195e4, 14e5, 9e5), amount: 425e4, link: '', file: { id: 'sample', name: 'Receipts.jpg', type: 'image/jpeg', size: 61440 }, at: stamp(-6), status: 'Waiting', by: '', note: '' };
    req('trip', 'nadine', 'Medan, client data workshop', 'Claim after the trip', 58e5, add(today, 9), add(today, 11), 1, 'Pending', -1, '', cost(34e5, 15e5, 9e5), 1);

    var month = function (n) { var d = new Date(today.slice(0, 7) + '-15T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
    var base = { raka: 38e6, sekar: 21e6, bima: 22e6, laras: 185e5, galih: 36e6, dimas: 22e6, andi: 13e6, putri: 75e5, ratna: 26e6, tiara: 12e6, yoga: 17e6, nadine: 115e5, fajar: 85e5, citra: 16e6, arga: 105e5, wulan: 165e5, reza: 95e5, intan: 8e6 };
    [[-2, 'Paid'], [-1, 'Paid'], [0, 'Waiting']].forEach(function (m) {
      var p = month(m[0]), rid = 'PAY-' + p, k = 0, slip = function (who, pid, lines) { db.payslips.push({ id: rid + '-' + ('00' + ++k).slice(-3), runId: rid, who: who, projectId: pid, lines: lines, net: lines.reduce(function (n, l) { return n + l.amount; }, 0) }); };
      db.payruns.push({ id: rid, period: p, status: m[1], by: id('sekar'), decidedBy: m[1] === 'Paid' ? id('raka') : '', decidedAt: m[1] === 'Paid' ? p + '-24T03:00:00.000Z' : '', note: '', createdAt: p + '-22T03:00:00.000Z', paidAt: m[1] === 'Paid' ? p + '-25T03:00:00.000Z' : '', sign: m[1] === 'Paid' ? scribble(id('raka')) : '' });
      Object.keys(base).forEach(function (who) { var b = base[who]; slip(id(who), '', [{ label: 'Basic salary', amount: b }, { label: 'Transport and meals', amount: 15e5 }, { label: 'BPJS', amount: -Math.round(b * .03) }, { label: 'PPh 21', amount: -Math.round(b * .05) }]); });
      slip('Hendra Wijaya', db.projects[0].id, [{ label: 'Expert fee', amount: 75e5 }, { label: 'PPh 21', amount: -375e3 }]);
    });

    [['MacBook Pro 14', 'Laptop', 'laras', 'In use', 29e6], ['MacBook Pro 14', 'Laptop', 'arga', 'In use', 29e6], ['ThinkPad T14', 'Laptop', 'nadine', 'In use', 19e6], ['Meta Quest 3', 'AR headset', 'wulan', 'In use', 95e5], ['Meta Quest 3', 'AR headset', '', 'In repair', 95e5], ['Sony A7 IV', 'Camera', 'citra', 'In use', 36e6], ['Zoom H6 recorder', 'Other', '', 'In storage', 52e5]]
      .forEach(function (a, i) { db.assets.push({ id: 'AST-00' + (i + 1), name: a[0], category: a[1], serial: 'SN-' + (48213 + i * 977), status: a[3], holder: id(a[2]), bought: add(today, -400 + i * 37), value: a[4], note: '' }); });

    [[0, 'Finish questionnaire for Medan', 'laras', 'Doing', 2, 'yoga'], [0, 'Check enumerator contracts', 'laras', 'To do', -1, 'laras'], [0, 'Clean batch 1 data', 'nadine', 'Doing', 3, 'laras'], [0, 'Draft infographic set', 'citra', 'Review', 5, 'laras'], [0, 'Sampling plan', 'yoga', 'Done', -12, 'laras'], [1, 'Interview guide', 'tiara', 'To do', 6, 'ratna'], [1, 'Competitor media scan', 'nadine', 'Doing', 1, 'tiara'], [2, 'Storyboard for hall two', 'arga', 'Doing', 4, 'ratna'], [2, 'Headset test on site', 'reza', 'Done', -6, 'wulan'], [2, 'Review storyboard with client', 'laras', 'To do', 8, 'ratna'], [3, 'Rewrite campaign tagline', 'intan', 'To do', 12, 'laras'], [4, 'Chapter outline', 'nadine', 'Doing', 9, 'yoga'], [6, 'Export title presets', 'arga', 'Review', 3, 'citra']]
      .forEach(function (t, i) { db.tasks.push({ id: 'TSK-' + ('00' + (i + 1)).slice(-3), projectId: db.projects[t[0]].id, title: t[1], detail: '', assignee: id(t[2]), due: add(today, t[4]), status: t[3], comments: i ? [] : [{ by: id('yoga'), at: stamp(-1), text: 'Client asked for two more questions on trust.' }], createdBy: id(t[5]), createdAt: stamp(-14), updatedAt: stamp(-2) }); });

    [['Fieldwork stand-up', 0, '15:00', 'Meeting room 2', 0, 'yoga', ['laras', 'nadine', 'fajar'], '', 'Planned'], ['AR prototype review', 2, '10:00', 'https://meet.google.com/', 2, 'ratna', ['wulan', 'reza', 'arga', 'laras'], '', 'Planned'], ['Monthly all hands', 6, '09:30', 'Main hall', null, 'raka', ['galih', 'dimas', 'sekar', 'bima', 'andi', 'putri', 'ratna', 'laras', 'tiara', 'yoga', 'nadine', 'fajar', 'citra', 'arga', 'wulan', 'reza', 'intan'], '', 'Planned'], ['Survey kickoff', -7, '13:00', 'Meeting room 1', 0, 'laras', ['yoga', 'nadine', 'fajar'], 'Sample stays at 1.200 people. Fajar confirms the Medan team by Friday. Nadine shares the data template.', 'Done']]
      .forEach(function (m, i) { db.meetings.push({ id: 'MTG-00' + (i + 1), title: m[0], date: add(today, m[1]), time: m[2], place: m[3], projectId: m[4] == null ? '' : db.projects[m[4]].id, host: id(m[5]), invited: m[6].map(id), code: String(482913 + i * 1177), present: m[8] === 'Done' ? [id(m[5]), id('yoga'), id('fajar')] : [], minutes: m[7], status: m[8] }); });

    [['initiative', '', 'Podcast pilot season', 'Internal', 'creative', 'Six short episodes with clients we know well. Come back with a budget and a first guest list.', 'citra', 10, 110, 0, 'raka', 'Sent', -1], ['project', '', 'Ferry passenger study', 'Selat Utama Lines', 'consultant', 'The client wants a first plan before the end of next month. Start with the two busiest routes.', 'laras', 7, 100, 310e6, 'galih', 'Sent', -2], ['project', 1, 'Brand reputation audit', 'Bahari Logistics', 'consultant', 'Take this over from Ratna and keep the client close.', 'tiara', -40, 60, 420e6, 'raka', 'Accepted', -41]]
      .forEach(function (j, i) { db.joborders.push({ id: 'JO' + year.slice(2) + '-00' + (3 - i), kind: j[0], projectId: j[1] === '' ? '' : db.projects[j[1]].id, name: j[2], client: j[3], division: j[4], brief: j[5], lead: id(j[6]), start: add(today, j[7]), end: add(today, j[8]), value: j[9], by: id(j[10]), status: j[11], note: '', sign: scribble(id(j[10])), createdAt: stamp(j[12]), answeredAt: j[11] === 'Sent' ? '' : stamp(j[12] + 1) }); });
    // Two tasks nobody has yet: anyone on the project can take them.
    [[0, 'Book the Surabaya venue', 7], [2, 'Collect old museum photos', 9]].forEach(function (t, i) { db.tasks.push({ id: 'TSK-0' + (14 + i), projectId: db.projects[t[0]].id, title: t[1], detail: '', assignee: '', due: add(today, t[2]), status: 'To do', comments: [], createdBy: id('laras'), createdAt: stamp(-3), updatedAt: stamp(-3) }); });

    db.audit = [{ id: 'A001', at: stamp(-9), by: id('dimas'), action: 'Changed rules', target: '', detail: 'leaveQuota, medicalQuota' }, { id: 'A002', at: stamp(-7), by: id('dimas'), action: 'Edited person', target: id('ratna'), detail: 'hr:user finance:user project:approval report:approval settings:user payroll:user level:G3' }, { id: 'A003', at: stamp(-4), by: id('wulan'), action: 'Submitted', target: '', detail: 'AR headset rental' }];
    db.dirty = [];
    return db;
  }

  /** Invented company calendars: the same week pattern, whatever week is asked for. */
  function events(list, from, to) {
    var out = [], W = [[], [[0, 'Weekly town hall', '09:00', '09:45', 'Main hall'], [2, 'Zoom room A: client check-in', '13:00', '14:00', '']], [[0, 'Brand workshop', '10:00', '12:00', 'Meeting room 1']], [[2, 'Zoom room B: vendor call', '15:30', '16:00', ''], [1, 'Cuti: Nadine', '', '', '']], [[0, 'Fire drill, all floors', '14:00', '14:30', 'Lobby']], [[0, 'Friday sharing: AR in museums', '16:00', '17:00', 'Main hall'], [1, 'Cuti: Yoga', '', '', '']], []];
    for (var d = from; d <= to; d = Core.addDays(d, 1)) W[new Date(d + 'T00:00:00Z').getUTCDay()].forEach(function (e, i) { if (list[e[0]]) out.push({ id: d + i, cal: e[0], title: e[1], date: d, end: d, time: e[2], until: e[3], place: e[4] }); });
    return { events: out, failed: [] };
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
    db.projects = db.projects.slice(0, CODES.length); db.projects.forEach(function (p, i) { code[p.id] = p.id = CODES[i]; });
    var old = build(today).projects.map(function (p) { return p.id; }), to = function (x) { x.projectId = CODES[old.indexOf(x.projectId)] || ''; };
    db.requests = db.requests.filter(function (r) { return r.type === 'budget'; }); db.requests.forEach(to); db.invoices.forEach(to); db.tasks = []; db.meetings = []; db.joborders = db.joborders.filter(function (j) { return j.kind === 'initiative'; });
    db.audit = db.audit.filter(function (a) { return a.action !== 'Changed rules'; });
    return db;
  }
  return { build: build, front: front, sheets: sheets, events: events };
})();
if (typeof module !== 'undefined') module.exports = Demo;
