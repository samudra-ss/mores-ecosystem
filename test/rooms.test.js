const test = require('node:test'), assert = require('node:assert/strict');
const Core = require('../src/core.js'); global.Core = Core; const Mores = require('../src/mores.js'); global.Mores = Mores; const Demo = require('../src/demo.js');
const T = '2026-06-15', em = k => k + '@demo.example', at = d => ({ now: d + 'T04:00:00.000Z', today: d });
const PDF = { name: 'bill.pdf', data: 'JVBERi0xLjQK' }, keep = db => Object.assign(db, { store: () => 'F1', fetch: () => PDF.data }), fresh = () => keep(Demo.build(T)), SIGN = 'M20 50L30 40L40 55L50 38L60 56L70 40L80 52L90 44', run = (db, who, a, p, d) => Core.handle(db, em(who), a, p && p.approve === true && !('sign' in p) ? { ...p, sign: SIGN } : p, at(d || T));
const ok = (db, who, a, p, d) => { const r = run(db, who, a, p, d); assert.equal(r.ok, true, r.message); return r; };
const no = (db, who, a, p, re, d) => { const b = JSON.stringify({ ...db, dirty: 0 }), r = run(db, who, a, p, d); assert.equal(r.ok, false, 'should be refused'); assert.match(r.message, re); assert.equal(JSON.stringify({ ...db, dirty: 0 }), b, 'a refusal changes nothing'); };
const view = (db, who, d) => ok(db, who, 'view', {}, d).view;
const L = (...n) => n.map(a => ({ category: 'Transport', item: 'x', amount: a }));

test('trip: HR, finance, advance, real costs, settlement, and the project pays the real cost', () => {
  const db = fresh(), pid = db.projects[0].id, before = view(db, 'laras').projects.find(p => p.id === pid).money.spent;
  const t = { title: 'Solo', category: 'Advance before the trip', start: '2026-06-20', end: '2026-06-22', projectId: pid, budgetLine: 'L2', lines: L(3e6, 1e6) };
  no(db, 'laras', 'submitTrip', { ...t, start: '2026-06-01' }, /before you travel/); no(db, 'laras', 'submitTrip', { ...t, lines: [] }, /lines/); no(db, 'intan', 'submitTrip', t, /project you are on/);
  const id = ok(db, 'laras', 'submitTrip', t).id;
  no(db, 'bima', 'decide', { id, approve: true }, /not waiting/); ok(db, 'sekar', 'decide', { id, approve: true }); ok(db, 'bima', 'decide', { id, approve: true }); ok(db, 'raka', 'decide', { id, approve: true });
  no(db, 'laras', 'fileTripCosts', { id, lines: L(1), file: PDF }, /advance is paid/, '2026-06-23');
  ok(db, 'bima', 'markPaid', { id }); no(db, 'laras', 'fileTripCosts', { id, lines: L(1), file: PDF }, /started/);
  no(db, 'tiara', 'fileTripCosts', { id, lines: L(1), file: PDF }, /filed/, '2026-06-23');
  const D = '2026-06-23'; ok(db, 'laras', 'fileTripCosts', { id, lines: L(5e6), file: PDF }, D);
  no(db, 'laras', 'settleTrip', { id, approve: true }, /never their own/, D); no(db, 'galih', 'settleTrip', { id, approve: true }, /finance admin/, D);
  no(db, 'bima', 'settleTrip', { id, approve: false }, /reason/, D); ok(db, 'bima', 'settleTrip', { id, approve: false, note: 'Hotel bill missing' }, D);
  ok(db, 'laras', 'fileTripCosts', { id, lines: L(35e5), file: PDF }, D); no(db, 'bima', 'settleTrip', { id, approve: true, sign: '' }, /signature/, D); ok(db, 'bima', 'settleTrip', { id, approve: true }, D);
  assert.equal(view(db, 'laras', D).projects.find(p => p.id === pid).money.spent, before + 35e5);
  no(db, 'bima', 'settleTrip', { id, approve: true }, /settle/, D);
});
test('trip claimed afterwards is paid at settlement, never as an advance', () => {
  const db = fresh(), id = ok(db, 'tiara', 'submitTrip', { title: 'Bogor', category: 'Claim after the trip', start: T, end: T, projectId: '', lines: L(5e5) }).id;
  ok(db, 'sekar', 'decide', { id, approve: true }); ok(db, 'bima', 'decide', { id, approve: true }); ok(db, 'galih', 'decide', { id, approve: true }); no(db, 'bima', 'markPaid', { id }, /paid/);
  ok(db, 'tiara', 'fileTripCosts', { id, lines: L(6e5), file: PDF }); ok(db, 'bima', 'settleTrip', { id, approve: true }); assert.equal(Core.find(db.requests, id).status, 'Paid');
});
const TABLE = 'Person\tBasic salary\tBPJS\tPPh 21\nlaras@demo.example\tRp 18.500.000\t-555.000\t(925.000)\narga@demo.example\t10,500,000\t\t-';
test('payroll: two people, and nothing leaks before or beyond', () => {
  const db = fresh(), id = 'PAY-2026-07';
  for (const w of ['bima', 'galih', 'laras', 'raka']) no(db, w, 'savePayroll', { period: '2026-07', text: TABLE }, /payroll admin/);
  ok(db, 'sekar', 'savePayroll', { period: '2026-07', text: TABLE });
  const r = view(db, 'sekar').payruns.find(x => x.id === id); assert.equal(r.slips[0].net, 17020000); assert.equal(r.slips[1].net, 10500000); assert.equal(r.total, 27520000);
  no(db, 'sekar', 'payPayroll', { id }, /approved payroll/); ok(db, 'sekar', 'sendPayroll', { id });
  no(db, 'sekar', 'decidePayroll', { id, approve: true }, /prepared it/); no(db, 'bima', 'decidePayroll', { id, approve: true }, /not waiting for you/); no(db, 'sekar', 'savePayroll', { period: '2026-07', text: TABLE }, /no longer change/);
  assert.equal(view(db, 'laras').payslips.some(s => s.period === '2026-07'), false);
  no(db, 'raka', 'decidePayroll', { id, approve: true, sign: '' }, /signature/); ok(db, 'raka', 'decidePayroll', { id, approve: true }); no(db, 'raka', 'payPayroll', { id }, /payroll admin/); ok(db, 'sekar', 'payPayroll', { id });
  assert.equal(view(db, 'laras').payslips[0].net, 17020000);
  for (const w of ['bima', 'galih', 'dimas', 'ratna', 'laras', 'arga', 'yoga']) { const v = view(db, w), s = JSON.stringify(v); assert.equal(v.payruns, undefined, w); assert.ok(v.payslips.every(x => db.payslips.find(y => y.id === x.id).who === em(w))); if (w !== 'laras') assert.ok(!s.includes('17020000') && !s.includes('18500000'), w + ' sees a salary'); }
  assert.ok(!JSON.stringify(db.audit).includes('17020000'));
});
test('payroll: bad tables are refused, a shorter list leaves nobody behind, a lone preparer is stopped', () => {
  const db = fresh(), s = (t, re) => no(db, 'sekar', 'savePayroll', { period: '2026-08', text: t }, re), H = 'Person\tPay\n';
  s(H, /at least one/); s(H + 'ghost@demo.example\t1', /not in the people list/); s(H + 'laras@demo.example\t1.500.000,50', /whole rupiah/); s(H + 'laras@demo.example\t1500000.5', /whole rupiah/); s(H + 'laras@demo.example\tabc', /whole rupiah/);
  s(H + 'laras@demo.example\t1\nlaras@demo.example\t2', /twice/); s(H + 'laras@demo.example\t-5', /below zero/); s('Person,Pay\nlaras@demo.example,1,500', /more cells/); s('Person\tPay\tpay\nx\t1\t1', /Two columns/); s('Person\tProject\tPay\nAhli\tNOPE\t1', /does not exist/);
  no(db, 'sekar', 'savePayroll', { period: '2026-13', text: TABLE }, /month/);
  ok(db, 'sekar', 'savePayroll', { period: '2026-08', text: TABLE }); ok(db, 'sekar', 'savePayroll', { period: '2026-08', text: H + 'arga@demo.example\t5' });
  assert.deepEqual(view(db, 'sekar').payruns.find(r => r.id === 'PAY-2026-08').slips.map(x => [x.who, x.net]), [[em('arga'), 5]]);
  Core.find(db.users, em('raka')).access.payroll = 'user'; no(db, 'sekar', 'sendPayroll', { id: 'PAY-2026-08' }, /second person/);
});
test('project fees reach the project as one total, without names', () => {
  const db = fresh(), pid = db.projects[1].id, was = view(db, 'tiara').projects.find(p => p.id === pid).money.spent;
  ok(db, 'sekar', 'savePayroll', { period: '2026-07', text: 'Person\tProject\tFee\nSari Ahli\t' + pid + '\t5000000\nBudi Ahli\t' + pid + '\t3000000' }); ok(db, 'sekar', 'sendPayroll', { id: 'PAY-2026-07' });
  assert.equal(view(db, 'galih').projects.find(p => p.id === pid).money.spent, was); ok(db, 'raka', 'decidePayroll', { id: 'PAY-2026-07', approve: true });
  const v = view(db, 'galih'); assert.equal(v.projects.find(p => p.id === pid).money.spent, was + 8e6); assert.ok(!JSON.stringify(v).includes('Sari Ahli'));
});
test('tasks stay inside their project', () => {
  const db = fresh(), pid = db.projects[0].id, t = { title: 'New', projectId: pid, assignee: em('nadine'), due: '', detail: '' };
  no(db, 'arga', 'saveTask', t, /project you are on/); no(db, 'laras', 'saveTask', { ...t, assignee: em('arga') }, /not on that project/); ok(db, 'laras', 'saveTask', t);
  const id = db.tasks.at(-1).id; assert.equal(view(db, 'arga').tasks.some(x => x.id === id), false); no(db, 'arga', 'moveTask', { id, status: 'Done' }, /cannot move/); no(db, 'arga', 'commentTask', { id, text: 'hi' }, /cannot comment/);
  no(db, 'citra', 'moveTask', { id, status: 'Done' }, /cannot move/); ok(db, 'yoga', 'commentTask', { id, text: 'hi' }); ok(db, 'nadine', 'moveTask', { id, status: 'Done' }); no(db, 'nadine', 'moveTask', { id, status: 'Gone' }, /valid status/);
  ok(db, 'intan', 'saveTask', { ...t, projectId: '', assignee: em('intan') }); assert.equal(view(db, 'raka').tasks.some(x => x.id === db.tasks.at(-1).id), false);
});
test('a project task nobody has can be taken by anyone on the project, once', () => {
  const db = fresh(), pid = db.projects[0].id; ok(db, 'laras', 'saveTask', { title: 'Open', projectId: pid, assignee: '', due: '', detail: '' }); const id = db.tasks.at(-1).id;
  no(db, 'laras', 'saveTask', { title: 'x', projectId: '', assignee: 'ghost' }, /Choose who/); assert.equal(view(db, 'nadine').tasks.find(t => t.id === id).canTake, true); no(db, 'arga', 'takeTask', { id }, /not on its project/);
  ok(db, 'nadine', 'takeTask', { id }); const t = Core.find(db.tasks, id); assert.equal(t.assignee, em('nadine')); assert.equal(t.status, 'Doing'); no(db, 'fajar', 'takeTask', { id }, /already took/);
});
test('job order: only the BOD gives one, the manager answers, and accepting opens the project', () => {
  const db = fresh(), j = { kind: 'project', name: 'Ferry', client: 'C', division: 'consultant', lead: em('laras'), start: T, end: '2026-09-01', value: 5e6, brief: 'Plan first', sign: SIGN }, last = () => db.joborders.at(-1), n = db.projects.length;
  for (const w of ['dimas', 'laras', 'ratna', 'bima']) no(db, w, 'saveJob', j, /Only a BOD/); no(db, 'raka', 'saveJob', { ...j, sign: '' }, /signature/); no(db, 'raka', 'saveJob', { ...j, lead: em('raka') }, /someone else/); no(db, 'raka', 'saveJob', { ...j, brief: '' }, /instruction/); no(db, 'raka', 'saveJob', { ...j, kind: 'office' }, /kind of work/);
  no(db, 'raka', 'saveJob', { ...j, kind: 'initiative', division: 'research' }, /Research or Creative/); no(db, 'raka', 'saveJob', { ...j, kind: 'initiative', lead: em('yoga') }, /division/);
  ok(db, 'raka', 'saveJob', j); const id = last().id; assert.equal(db.projects.length, n, 'nothing opens before the answer');
  assert.ok(view(db, 'laras').jobs.some(x => x.id === id && x.canAnswer)); assert.ok(!view(db, 'tiara').jobs.some(x => x.id === id)); assert.equal(run(db, 'tiara', 'signatures', { id }).ok, false); assert.equal(run(db, 'laras', 'signatures', { id }).signs[0], SIGN); assert.ok(!JSON.stringify(view(db, 'laras').jobs).includes(SIGN));
  no(db, 'tiara', 'answerJob', { id, approve: true }, /not waiting/); no(db, 'laras', 'answerJob', { id, approve: false }, /reason/); ok(db, 'laras', 'answerJob', { id, approve: true });
  const p = db.projects.at(-1); assert.deepEqual([p.status, p.lead, p.value, p.division], ['Planning', em('laras'), 5e6, 'consultant']); assert.ok(!db.requests.some(r => r.projectId === p.id), 'the BOD already said yes'); no(db, 'laras', 'answerJob', { id, approve: true }, /not waiting/); no(db, 'raka', 'cancelJob', { id }, /withdrawn/);
  ok(db, 'galih', 'saveJob', { projectId: p.id, lead: em('tiara'), brief: 'Take over', sign: SIGN }); no(db, 'galih', 'saveJob', { projectId: p.id, lead: em('ratna'), brief: 'x', sign: SIGN }, /already has a job order/); ok(db, 'tiara', 'answerJob', { id: last().id, approve: true }); assert.equal(p.lead, em('tiara')); assert.deepEqual(p.members, [em('laras')]);
  ok(db, 'galih', 'saveJob', { projectId: p.id, lead: em('ratna'), brief: 'x', sign: SIGN }); ok(db, 'raka', 'cancelJob', { id: last().id }); no(db, 'ratna', 'answerJob', { id: last().id, approve: true }, /not waiting/);
});
test('project cost by month adds up to what was used', () => {
  for (const p of view(fresh(), 'raka').projects.filter(p => p.money)) assert.equal(Object.values(p.money.months).reduce((a, b) => a + b, 0), p.money.spent, p.name);
});
test('meetings: only the host sees the code, and checking in needs it on the day', () => {
  const db = fresh(), p = { title: 'M', date: '2026-06-16', time: '09:00', place: '', projectId: '', invited: [em('arga'), em('yoga')] };
  no(db, 'tiara', 'saveMeeting', { ...p, invited: [] }, /Invite/); no(db, 'tiara', 'saveMeeting', { ...p, time: '25:00' }, /start time/); no(db, 'tiara', 'saveMeeting', { ...p, date: '2026-06-01' }, /passed/); ok(db, 'tiara', 'saveMeeting', p);
  const m = db.meetings.at(-1), id = m.id; assert.equal(view(db, 'arga').meetings.find(x => x.id === id).code, undefined); assert.equal(view(db, 'tiara').meetings.find(x => x.id === id).code, m.code); assert.equal(view(db, 'intan').meetings.some(x => x.id === id), false);
  no(db, 'arga', 'checkIn', { id, code: m.code }, /on the day/); no(db, 'arga', 'checkIn', { id, code: '1' }, /not right/, '2026-06-16'); no(db, 'intan', 'checkIn', { id, code: m.code }, /not invited/, '2026-06-16'); ok(db, 'arga', 'checkIn', { id, code: m.code }, '2026-06-16');
  no(db, 'arga', 'saveMinutes', { id, minutes: 'x' }, /host/, '2026-06-16'); ok(db, 'tiara', 'saveMinutes', { id, minutes: 'x', present: [em('arga'), em('intan')] }, '2026-06-16'); assert.deepEqual(m.present, [em('arga')]); no(db, 'tiara', 'cancelMeeting', { id }, /already has/);
});
test('assets: HR manages them, people see only their own and no prices', () => {
  const db = fresh(), a = { name: 'Drone', category: 'Camera', status: 'In use', holder: em('arga'), value: 9e6 };
  no(db, 'laras', 'saveAsset', a, /Only HR/); no(db, 'sekar', 'saveAsset', { ...a, holder: '' }, /who has it/); ok(db, 'sekar', 'saveAsset', a);
  const v = view(db, 'arga').assets; assert.ok(v.length && v.every(x => x.holder === em('arga') && x.value === undefined)); ok(db, 'sekar', 'saveAsset', { ...a, id: db.assets.at(-1).id, status: 'In storage' }); assert.equal(db.assets.at(-1).holder, '');
});
test('switch-over keeps each project total and only a settings admin can do it', () => {
  const db = Demo.front(T); db.mores = Mores.read(Demo.sheets(T)); const live = view(db, 'raka').projects.map(p => p.money.spent); assert.ok(live[0] > 0);
  no(db, 'raka', 'savePayroll', { period: '2026-07', text: TABLE }, /Mores App/); no(db, 'bima', 'switchOver', {}, /admin/); ok(db, 'dimas', 'switchOver'); delete db.mores;
  db.requests = []; db.payruns = []; assert.deepEqual(view(db, 'raka').projects.map(p => p.money.spent), live); no(db, 'dimas', 'switchOver', {}, /not connected/);
});
test('requests that cross the switch: old receipts stay in the old app, leave already begun can be entered', () => {
  const db = keep(Demo.front('2026-12-23')); db.mores = Mores.read(Demo.sheets('2026-12-23')); const J = '2027-01-05', med = d => ({ category: 'Dental', amount: 1e6, start: d, file: PDF }), lv = (a, b) => ({ category: 'Annual leave', start: a, end: b });
  ok(db, 'sekar', 'saveRules', { holidays: ['2027-01-01'] }, '2026-12-28'); ok(db, 'dimas', 'switchOver', {}, '2027-01-01'); delete db.mores;
  no(db, 'laras', 'submitMedical', med('2026-12-20'), /old Mores App/, J); ok(db, 'laras', 'submitMedical', med('2027-01-04'), J); ok(db, 'laras', 'submitMedical', med('2027-12-30'), '2028-01-05');
  no(db, 'tiara', 'submitLeave', lv('2026-12-30', '2026-12-31'), /past/, J); ok(db, 'tiara', 'submitLeave', lv('2027-01-04', '2027-01-08'), J); assert.equal(view(db, 'tiara', J).me.leave.held, 5);
  no(db, 'yoga', 'submitLeave', lv('2027-01-11', '2027-01-12'), /past/, '2027-01-16');
});
