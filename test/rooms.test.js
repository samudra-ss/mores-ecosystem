const test = require('node:test'), assert = require('node:assert/strict');
const Core = require('../src/core.js'); global.Core = Core; const Mores = require('../src/mores.js'); global.Mores = Mores; const Demo = require('../src/demo.js');
const T = '2026-06-15', em = k => k + '@demo.example', at = d => ({ now: d + 'T04:00:00.000Z', today: d });
const PDF = { name: 'bill.pdf', data: 'JVBERi0xLjQK' }, keep = db => Object.assign(db, { store: () => 'F1', fetch: () => PDF.data }), fresh = () => keep(Demo.build(T)), SIGN = 'M20 50L30 40L40 55L50 38L60 56L70 40L80 52L90 44', run = (db, who, a, p, d) => Core.handle(db, em(who), a, p && p.approve === true && !('sign' in p) ? { ...p, sign: SIGN } : p, at(d || T));
const ok = (db, who, a, p, d) => { const r = run(db, who, a, p, d); assert.equal(r.ok, true, r.message); return r; };
const no = (db, who, a, p, re, d) => { const b = JSON.stringify({ ...db, dirty: 0 }), r = run(db, who, a, p, d); assert.equal(r.ok, false, 'should be refused'); assert.match(r.message, re); assert.equal(JSON.stringify({ ...db, dirty: 0 }), b, 'a refusal changes nothing'); };
const view = (db, who, d) => ok(db, who, 'view', {}, d).view;
const L = (...n) => n.map(a => ({ category: 'Transport', item: 'x', amount: a }));

test('trip: HR, finance, advance, real costs, settlement, and the project pays the real cost', () => {
  const db = fresh(), pid = db.projects[0].id, before = view(db, 'nopal').projects.find(p => p.id === pid).money.spent;
  const t = { title: 'Solo', category: 'Advance before the trip', start: '2026-06-20', end: '2026-06-22', projectId: pid, budgetLine: 'L2', lines: L(3e6, 1e6) };
  no(db, 'nopal', 'submitTrip', { ...t, start: '2026-06-01' }, /before you travel/); no(db, 'nopal', 'submitTrip', { ...t, lines: [] }, /lines/); no(db, 'dwi', 'submitTrip', t, /project you are on/);
  const id = ok(db, 'nopal', 'submitTrip', t).id;
  no(db, 'sam', 'decide', { id, approve: true }, /not waiting/); ok(db, 'astrid', 'decide', { id, approve: true }); ok(db, 'sam', 'decide', { id, approve: true }); ok(db, 'ilham', 'decide', { id, approve: true });
  no(db, 'nopal', 'fileTripCosts', { id, lines: L(1), file: PDF }, /advance is paid/, '2026-06-23');
  ok(db, 'sam', 'markPaid', { id }); no(db, 'nopal', 'fileTripCosts', { id, lines: L(1), file: PDF }, /started/);
  no(db, 'tedy', 'fileTripCosts', { id, lines: L(1), file: PDF }, /filed/, '2026-06-23');
  const D = '2026-06-23'; ok(db, 'nopal', 'fileTripCosts', { id, lines: L(5e6), file: PDF }, D);
  no(db, 'nopal', 'settleTrip', { id, approve: true }, /never their own/, D); no(db, 'darmastyo', 'settleTrip', { id, approve: true }, /finance admin/, D);
  no(db, 'sam', 'settleTrip', { id, approve: false }, /reason/, D); ok(db, 'sam', 'settleTrip', { id, approve: false, note: 'Hotel bill missing' }, D);
  ok(db, 'nopal', 'fileTripCosts', { id, lines: L(35e5), file: PDF }, D); no(db, 'sam', 'settleTrip', { id, approve: true, sign: '' }, /signature/, D); ok(db, 'sam', 'settleTrip', { id, approve: true }, D);
  assert.equal(view(db, 'nopal', D).projects.find(p => p.id === pid).money.spent, before + 35e5);
  no(db, 'sam', 'settleTrip', { id, approve: true }, /settle/, D);
});
test('trip claimed afterwards is paid at settlement, never as an advance', () => {
  const db = fresh(), id = ok(db, 'tedy', 'submitTrip', { title: 'Bogor', category: 'Claim after the trip', start: T, end: T, projectId: '', lines: L(5e5) }).id;
  ok(db, 'astrid', 'decide', { id, approve: true }); ok(db, 'sam', 'decide', { id, approve: true }); ok(db, 'darmastyo', 'decide', { id, approve: true }); no(db, 'sam', 'markPaid', { id }, /paid/);
  ok(db, 'tedy', 'fileTripCosts', { id, lines: L(6e5), file: PDF }); ok(db, 'sam', 'settleTrip', { id, approve: true }); assert.equal(Core.find(db.requests, id).status, 'Paid');
});
const TABLE = 'Person\tBasic salary\tBPJS\tPPh 21\nnopal@demo.example\tRp 18.500.000\t-555.000\t(925.000)\ntyas@demo.example\t10,500,000\t\t-';
test('payroll: two people, and nothing leaks before or beyond', () => {
  const db = fresh(), id = 'PAY-2026-07';
  for (const w of ['sam', 'darmastyo', 'nopal', 'ilham']) no(db, w, 'savePayroll', { period: '2026-07', text: TABLE }, /payroll admin/);
  ok(db, 'astrid', 'savePayroll', { period: '2026-07', text: TABLE });
  const r = view(db, 'astrid').payruns.find(x => x.id === id); assert.equal(r.slips[0].net, 17020000); assert.equal(r.slips[1].net, 10500000); assert.equal(r.total, 27520000);
  no(db, 'astrid', 'payPayroll', { id }, /approved payroll/); ok(db, 'astrid', 'sendPayroll', { id });
  no(db, 'astrid', 'decidePayroll', { id, approve: true }, /prepared it/); no(db, 'sam', 'decidePayroll', { id, approve: true }, /not waiting for you/); no(db, 'astrid', 'savePayroll', { period: '2026-07', text: TABLE }, /no longer change/);
  assert.equal(view(db, 'nopal').payslips.some(s => s.period === '2026-07'), false);
  no(db, 'ilham', 'decidePayroll', { id, approve: true, sign: '' }, /signature/); ok(db, 'ilham', 'decidePayroll', { id, approve: true }); no(db, 'ilham', 'payPayroll', { id }, /payroll admin/); ok(db, 'astrid', 'payPayroll', { id });
  assert.equal(view(db, 'nopal').payslips[0].net, 17020000);
  for (const w of ['sam', 'darmastyo', 'seiba', 'panji', 'nopal', 'tyas', 'upil']) { const v = view(db, w), s = JSON.stringify(v); assert.equal(v.payruns, undefined, w); assert.ok(v.payslips.every(x => db.payslips.find(y => y.id === x.id).who === em(w))); if (w !== 'nopal') assert.ok(!s.includes('17020000') && !s.includes('18500000'), w + ' sees a salary'); }
  assert.ok(!JSON.stringify(db.audit).includes('17020000'));
});
test('payroll: bad tables are refused, a shorter list leaves nobody behind, a lone preparer is stopped', () => {
  const db = fresh(), s = (t, re) => no(db, 'astrid', 'savePayroll', { period: '2026-08', text: t }, re), H = 'Person\tPay\n';
  s(H, /at least one/); s(H + 'ghost@demo.example\t1', /not in the people list/); s(H + 'nopal@demo.example\t1.500.000,50', /whole rupiah/); s(H + 'nopal@demo.example\t1500000.5', /whole rupiah/); s(H + 'nopal@demo.example\tabc', /whole rupiah/);
  s(H + 'nopal@demo.example\t1\nnopal@demo.example\t2', /twice/); s(H + 'nopal@demo.example\t-5', /below zero/); s('Person,Pay\nnopal@demo.example,1,500', /more cells/); s('Person\tPay\tpay\nx\t1\t1', /Two columns/); s('Person\tProject\tPay\nAhli\tNOPE\t1', /does not exist/);
  no(db, 'astrid', 'savePayroll', { period: '2026-13', text: TABLE }, /month/);
  ok(db, 'astrid', 'savePayroll', { period: '2026-08', text: TABLE }); ok(db, 'astrid', 'savePayroll', { period: '2026-08', text: H + 'tyas@demo.example\t5' });
  assert.deepEqual(view(db, 'astrid').payruns.find(r => r.id === 'PAY-2026-08').slips.map(x => [x.who, x.net]), [[em('tyas'), 5]]);
  Core.find(db.users, em('ilham')).access.payroll = 'user'; no(db, 'astrid', 'sendPayroll', { id: 'PAY-2026-08' }, /second person/);
});
test('project fees reach the project as one total, without names', () => {
  const db = fresh(), pid = db.projects[1].id, was = view(db, 'tedy').projects.find(p => p.id === pid).money.spent;
  ok(db, 'astrid', 'savePayroll', { period: '2026-07', text: 'Person\tProject\tFee\nSari Ahli\t' + pid + '\t5000000\nBudi Ahli\t' + pid + '\t3000000' }); ok(db, 'astrid', 'sendPayroll', { id: 'PAY-2026-07' });
  assert.equal(view(db, 'darmastyo').projects.find(p => p.id === pid).money.spent, was); ok(db, 'ilham', 'decidePayroll', { id: 'PAY-2026-07', approve: true });
  const v = view(db, 'darmastyo'); assert.equal(v.projects.find(p => p.id === pid).money.spent, was + 8e6); assert.ok(!JSON.stringify(v).includes('Sari Ahli'));
});
test('tasks stay inside their project', () => {
  const db = fresh(), pid = db.projects[0].id, t = { title: 'New', projectId: pid, assignee: em('yogi'), due: '', detail: '' };
  no(db, 'tyas', 'saveTask', t, /project you are on/); no(db, 'nopal', 'saveTask', { ...t, assignee: em('tyas') }, /not on that project/); ok(db, 'nopal', 'saveTask', t);
  const id = db.tasks.at(-1).id; assert.equal(view(db, 'tyas').tasks.some(x => x.id === id), false); no(db, 'tyas', 'moveTask', { id, status: 'Done' }, /cannot move/); no(db, 'tyas', 'commentTask', { id, text: 'hi' }, /cannot comment/);
  no(db, 'dimas', 'moveTask', { id, status: 'Done' }, /cannot move/); ok(db, 'upil', 'commentTask', { id, text: 'hi' }); ok(db, 'yogi', 'moveTask', { id, status: 'Done' }); no(db, 'yogi', 'moveTask', { id, status: 'Gone' }, /valid status/);
  ok(db, 'dwi', 'saveTask', { ...t, projectId: '', assignee: em('dwi') }); assert.equal(view(db, 'ilham').tasks.some(x => x.id === db.tasks.at(-1).id), false);
});
test('a project task nobody has can be taken by anyone on the project, once', () => {
  const db = fresh(), pid = db.projects[0].id; ok(db, 'nopal', 'saveTask', { title: 'Open', projectId: pid, assignee: '', due: '', detail: '' }); const id = db.tasks.at(-1).id;
  no(db, 'nopal', 'saveTask', { title: 'x', projectId: '', assignee: 'ghost' }, /Choose who/); assert.equal(view(db, 'yogi').tasks.find(t => t.id === id).canTake, true); no(db, 'tyas', 'takeTask', { id }, /not on its project/);
  ok(db, 'yogi', 'takeTask', { id }); const t = Core.find(db.tasks, id); assert.equal(t.assignee, em('yogi')); assert.equal(t.status, 'Doing'); no(db, 'indri', 'takeTask', { id }, /already took/);
});
test('job order: only the BOD gives one, the manager answers, and accepting opens the project', () => {
  const db = fresh(), j = { kind: 'project', name: 'Ferry', client: 'C', division: 'consultant', lead: em('nopal'), start: T, end: '2026-09-01', value: 5e6, brief: 'Plan first', sign: SIGN }, last = () => db.joborders.at(-1), n = db.projects.length;
  for (const w of ['seiba', 'nopal', 'panji', 'sam']) no(db, w, 'saveJob', j, /Only a BOD/); no(db, 'ilham', 'saveJob', { ...j, sign: '' }, /signature/); no(db, 'ilham', 'saveJob', { ...j, lead: em('ilham') }, /someone else/); no(db, 'ilham', 'saveJob', { ...j, brief: '' }, /instruction/); no(db, 'ilham', 'saveJob', { ...j, kind: 'office' }, /kind of work/);
  no(db, 'ilham', 'saveJob', { ...j, kind: 'initiative', division: 'research' }, /Research or Creative/); no(db, 'ilham', 'saveJob', { ...j, kind: 'initiative', lead: em('upil') }, /division/);
  ok(db, 'ilham', 'saveJob', j); const id = last().id; assert.equal(db.projects.length, n, 'nothing opens before the answer');
  assert.ok(view(db, 'nopal').jobs.some(x => x.id === id && x.canAnswer)); assert.ok(!view(db, 'tedy').jobs.some(x => x.id === id)); assert.equal(run(db, 'tedy', 'signatures', { id }).ok, false); assert.equal(run(db, 'nopal', 'signatures', { id }).signs[0], SIGN); assert.ok(!JSON.stringify(view(db, 'nopal').jobs).includes(SIGN));
  no(db, 'tedy', 'answerJob', { id, approve: true }, /not waiting/); no(db, 'nopal', 'answerJob', { id, approve: false }, /reason/); ok(db, 'nopal', 'answerJob', { id, approve: true });
  const p = db.projects.at(-1); assert.deepEqual([p.status, p.lead, p.value, p.division], ['Planning', em('nopal'), 5e6, 'consultant']); assert.ok(!db.requests.some(r => r.projectId === p.id), 'the BOD already said yes'); no(db, 'nopal', 'answerJob', { id, approve: true }, /not waiting/); no(db, 'ilham', 'cancelJob', { id }, /withdrawn/);
  ok(db, 'darmastyo', 'saveJob', { projectId: p.id, lead: em('tedy'), brief: 'Take over', sign: SIGN }); no(db, 'darmastyo', 'saveJob', { projectId: p.id, lead: em('panji'), brief: 'x', sign: SIGN }, /already has a job order/); ok(db, 'tedy', 'answerJob', { id: last().id, approve: true }); assert.equal(p.lead, em('tedy')); assert.deepEqual(p.members, [em('nopal')]);
  ok(db, 'darmastyo', 'saveJob', { projectId: p.id, lead: em('panji'), brief: 'x', sign: SIGN }); ok(db, 'ilham', 'cancelJob', { id: last().id }); no(db, 'panji', 'answerJob', { id: last().id, approve: true }, /not waiting/);
});
test('project cost by month adds up to what was used', () => {
  for (const p of view(fresh(), 'ilham').projects.filter(p => p.money)) assert.equal(Object.values(p.money.months).reduce((a, b) => a + b, 0), p.money.spent, p.name);
});
test('meetings: only the host sees the code, and checking in needs it on the day', () => {
  const db = fresh(), p = { title: 'M', date: '2026-06-16', time: '09:00', place: '', projectId: '', invited: [em('tyas'), em('upil')] };
  no(db, 'tedy', 'saveMeeting', { ...p, invited: [] }, /Invite/); no(db, 'tedy', 'saveMeeting', { ...p, time: '25:00' }, /start time/); no(db, 'tedy', 'saveMeeting', { ...p, date: '2026-06-01' }, /passed/); ok(db, 'tedy', 'saveMeeting', p);
  const m = db.meetings.at(-1), id = m.id; assert.equal(view(db, 'tyas').meetings.find(x => x.id === id).code, undefined); assert.equal(view(db, 'tedy').meetings.find(x => x.id === id).code, m.code); assert.equal(view(db, 'dwi').meetings.some(x => x.id === id), false);
  no(db, 'tyas', 'checkIn', { id, code: m.code }, /on the day/); no(db, 'tyas', 'checkIn', { id, code: '1' }, /not right/, '2026-06-16'); no(db, 'dwi', 'checkIn', { id, code: m.code }, /not invited/, '2026-06-16'); ok(db, 'tyas', 'checkIn', { id, code: m.code }, '2026-06-16');
  no(db, 'tyas', 'saveMinutes', { id, minutes: 'x' }, /host/, '2026-06-16'); ok(db, 'tedy', 'saveMinutes', { id, minutes: 'x', present: [em('tyas'), em('dwi')] }, '2026-06-16'); assert.deepEqual(m.present, [em('tyas')]); no(db, 'tedy', 'cancelMeeting', { id }, /already has/);
});
test('assets: HR manages them, people see only their own and no prices', () => {
  const db = fresh(), a = { name: 'Drone', category: 'Camera', status: 'In use', holder: em('tyas'), value: 9e6 };
  no(db, 'nopal', 'saveAsset', a, /Only HR/); no(db, 'astrid', 'saveAsset', { ...a, holder: '' }, /who has it/); ok(db, 'astrid', 'saveAsset', a);
  const v = view(db, 'tyas').assets; assert.ok(v.length && v.every(x => x.holder === em('tyas') && x.value === undefined)); ok(db, 'astrid', 'saveAsset', { ...a, id: db.assets.at(-1).id, status: 'In storage' }); assert.equal(db.assets.at(-1).holder, '');
});
test('switch-over keeps each project total and only a settings admin can do it', () => {
  const db = Demo.front(T); db.mores = Mores.read(Demo.sheets(T)); const live = view(db, 'ilham').projects.map(p => p.money.spent); assert.ok(live[0] > 0);
  no(db, 'ilham', 'savePayroll', { period: '2026-07', text: TABLE }, /Mores App/); no(db, 'sam', 'switchOver', {}, /admin/); ok(db, 'seiba', 'switchOver'); delete db.mores;
  db.requests = []; db.payruns = []; assert.deepEqual(view(db, 'ilham').projects.map(p => p.money.spent), live); no(db, 'seiba', 'switchOver', {}, /not connected/);
});
test('requests that cross the switch: old receipts stay in the old app, leave already begun can be entered', () => {
  const db = keep(Demo.front('2026-12-23')); db.mores = Mores.read(Demo.sheets('2026-12-23')); const J = '2027-01-05', med = d => ({ category: 'Dental', amount: 1e6, start: d, file: PDF }), lv = (a, b) => ({ category: 'Annual leave', start: a, end: b });
  ok(db, 'astrid', 'saveRules', { holidays: ['2027-01-01'] }, '2026-12-28'); ok(db, 'seiba', 'switchOver', {}, '2027-01-01'); delete db.mores;
  no(db, 'nopal', 'submitMedical', med('2026-12-20'), /old Mores App/, J); ok(db, 'nopal', 'submitMedical', med('2027-01-04'), J); ok(db, 'nopal', 'submitMedical', med('2027-12-30'), '2028-01-05');
  no(db, 'tedy', 'submitLeave', lv('2026-12-30', '2026-12-31'), /past/, J); ok(db, 'tedy', 'submitLeave', lv('2027-01-04', '2027-01-08'), J); assert.equal(view(db, 'tedy', J).me.leave.held, 5);
  no(db, 'upil', 'submitLeave', lv('2027-01-11', '2027-01-12'), /past/, '2027-01-16');
});
