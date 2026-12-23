const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), vm = require('vm');
const Core = require('../src/core.js'); global.Core = Core; const Demo = require('../src/demo.js');
const T = '2026-06-15', clock = { now: T + 'T04:00:00.000Z', today: T }, em = k => k + '@demo.example';
const fresh = () => Demo.build(T);
const run = (db, who, action, p) => Core.handle(db, em(who), action, p, clock);
const ok = (db, who, a, p) => { const r = run(db, who, a, p); assert.equal(r.ok, true, r.message); return r; };
const no = (db, who, a, p, re) => { const before = JSON.stringify({ ...db, dirty: 0 }); const r = run(db, who, a, p); assert.equal(r.ok, false, 'should be refused'); assert.match(r.message, re); assert.equal(JSON.stringify({ ...db, dirty: 0 }), before, 'refusal must not change data'); };
const fin = (o = {}) => ({ title: 'Test', category: 'Operational', amount: 1000000, start: T, projectId: '', link: '', note: '', ...o });

test('strangers and inactive people get nothing', () => {
  const db = fresh(); assert.equal(run(db, 'ghost', 'view').denied, true); assert.equal(run(db, 'ghost', 'view').view, undefined);
  Core.find(db.users, em('intan')).active = false; assert.equal(run(db, 'intan', 'view').denied, true);
  assert.equal(run(db, 'laras', 'constructor').ok, false); assert.equal(run(db, 'laras', '__proto__').ok, false);
});
test('leave: counts working days, holds the balance, blocks overlap and overdraw', () => {
  const db = fresh(), left = ok(db, 'tiara', 'view').view.me.leave.left; assert.equal(left, 12);
  const v = ok(db, 'tiara', 'submitLeave', { category: 'Annual leave', start: '2026-07-06', end: '2026-07-12' }).view;
  assert.equal(v.me.leave.left, 7); assert.equal(v.me.leave.held, 5);
  no(db, 'tiara', 'submitLeave', { category: 'Annual leave', start: '2026-07-10', end: '2026-07-14' }, /already have leave/);
  no(db, 'tiara', 'submitLeave', { category: 'Annual leave', start: '2026-08-03', end: '2026-08-14' }, /7 left/);
  no(db, 'tiara', 'submitLeave', { category: 'Annual leave', start: '2026-12-30', end: '2027-01-04' }, /new year/);
  no(db, 'tiara', 'submitLeave', { category: 'Annual leave', start: '2026-02-31', end: '2026-03-04' }, /not a valid date/);
  no(db, 'tiara', 'submitLeave', { category: 'Annual leave', start: '2026-06-01', end: '2026-06-02' }, /past/);
  const id = v.requests[0].id; assert.equal(ok(db, 'tiara', 'cancel', { id }).view.me.leave.left, 12);
});
test('medical: HR first, then finance, health details hidden from finance, admin pays', () => {
  const db = fresh(), r = ok(db, 'tiara', 'submitMedical', { category: 'Dental', amount: 500000, start: T, link: 'https://x.y/z', note: 'root canal' }), id = r.id;
  no(db, 'bima', 'decide', { id, approve: true }, /not waiting for you/);
  const seen = ok(db, 'bima', 'view').view.requests.find(x => x.id === id);
  assert.equal(seen.note, ''); assert.equal(seen.category, 'Medical'); assert.ok(!JSON.stringify(seen).includes('Dental'));
  ok(db, 'sekar', 'decide', { id, approve: true, note: 'root canal ok' });
  assert.ok(!JSON.stringify(ok(db, 'bima', 'view').view.requests.find(x => x.id === id)).includes('root canal'));
  ok(db, 'bima', 'decide', { id, approve: true }); no(db, 'galih', 'markPaid', { id }, /finance admin/);
  ok(db, 'bima', 'markPaid', { id }); no(db, 'bima', 'markPaid', { id }, /finance admin/);
  no(db, 'tiara', 'submitMedical', { category: 'Dental', amount: 4600000, start: T, link: 'https://x.y/z' }, /remaining medical/);
  no(db, 'tiara', 'submitMedical', { category: 'Dental', amount: 1, start: T, link: 'javascript:alert(1)' }, /https/);
});
test('nobody approves their own request, and Rp 100 million needs two people', () => {
  const db = fresh(); let id = ok(db, 'bima', 'submitFinance', fin()).id; no(db, 'bima', 'decide', { id, approve: true }, /not waiting/);
  id = ok(db, 'laras', 'submitFinance', fin({ amount: 100000000 })).id;
  ok(db, 'bima', 'decide', { id, approve: true }); no(db, 'bima', 'decide', { id, approve: true }, /not waiting/);
  assert.equal(Core.find(db.requests, id).status, 'Pending'); ok(db, 'galih', 'decide', { id, approve: true }); assert.equal(Core.find(db.requests, id).status, 'Approved');
  id = ok(db, 'laras', 'submitFinance', fin()).id; no(db, 'bima', 'decide', { id, approve: false }, /reason/);
  no(db, 'bima', 'decide', { id, approve: 'yes' }, /reason/);
});
test('a request nobody could approve is refused, not left stuck', () => {
  const db = fresh(); ['raka', 'galih'].forEach(k => Core.find(db.users, em(k)).access.finance = 'user');
  no(db, 'laras', 'submitFinance', fin({ amount: 100000000 }), /2 different approvers/); no(db, 'bima', 'submitFinance', fin(), /an approver other than you/);
});
test('people see only what they should', () => {
  const db = fresh(), v = ok(db, 'arga', 'view').view;
  assert.ok(v.requests.every(r => r.owner === em('arga'))); assert.deepEqual(v.projects.map(p => p.name), ['Museum AR experience']);
  assert.equal(v.projects[0].money, undefined); assert.equal(v.audit, undefined); assert.equal(v.company, undefined); assert.ok(v.people.every(p => !p.access));
  assert.ok(ok(db, 'tiara', 'view').view.projects.find(p => p.name === 'Museum AR experience').money);
  assert.ok(ok(db, 'sekar', 'view').view.requests.every(r => r.owner === em('sekar') || r.steps.includes('hr')));
});
test('budgets: consultants on the project only, and approval makes it live', () => {
  const db = fresh(), pid = db.projects[1].id, lines = [{ category: 'People', item: 'x', amount: 5000000 }];
  no(db, 'nadine', 'submitBudget', { projectId: pid, lines }, /consultants/); no(db, 'laras', 'submitBudget', { projectId: pid, lines }, /consultants/);
  const id = ok(db, 'tiara', 'submitBudget', { projectId: pid, lines }).id; no(db, 'tiara', 'submitBudget', { projectId: pid, lines }, /already waiting/);
  assert.notDeepEqual(db.projects[1].budget, lines); ok(db, 'galih', 'decide', { id, approve: true }); ok(db, 'bima', 'decide', { id, approve: true }); assert.deepEqual(db.projects[1].budget, lines);
});
test('projects and billing', () => {
  const db = fresh(), p = { name: 'N', client: 'C', status: 'Active', lead: em('laras'), members: [em('arga')], start: T, end: T, value: 0, progress: 0 };
  no(db, 'arga', 'saveProject', p, /Only consultants/); const id = ok(db, 'laras', 'saveProject', p).id; no(db, 'arga', 'saveProject', { ...p, id }, /cannot edit/);
  const inv = { projectId: id, label: 'T1', amount: 5, due: T, status: 'Planned' }; ok(db, 'laras', 'saveInvoice', inv); const iid = db.invoices.at(-1).id;
  no(db, 'laras', 'saveInvoice', { ...inv, id: iid, status: 'Paid' }, /Only finance/); ok(db, 'bima', 'saveInvoice', { ...inv, id: iid, status: 'Paid' }); no(db, 'laras', 'saveInvoice', { ...inv, id: iid, status: 'Planned' }, /Only finance/);
});
test('settings: roles per menu, last admin is protected, each menu owns its rules', () => {
  const db = fresh(), raka = Core.find(db.users, em('raka')), u = { id: raka.id, name: 'R', title: '', team: 'hq', active: true, access: { ...raka.access, settings: 'user' } };
  no(db, 'raka', 'saveUser', u, /at least one/); no(db, 'bima', 'saveUser', u, /settings admin/);
  ok(db, 'raka', 'saveUser', { isNew: true, id: 'New@Demo.example', name: 'New', title: '', team: 'ar', active: true, access: { ...raka.access, hr: 'user' } }); assert.ok(Core.find(db.users, 'new@demo.example'));
  no(db, 'raka', 'saveUser', { ...u, access: { ...raka.access, hr: 'owner' } }, /role/);
  no(db, 'bima', 'saveRules', { leaveQuota: 20 }, /not an admin/); ok(db, 'bima', 'saveRules', { dualApprovalFrom: 50000000 });
  no(db, 'raka', 'saveTeams', { teams: [{ id: 'hq', name: 'HQ' }] }, /still has people/);
});

test('Google adapter: identity from Google, text-only cells, survives a round trip', () => {
  const sheets = {}, props = {}, mails = []; let active = 'boss@co.example';
  const sheet = () => { const d = []; const s = { d, setName(n) { sheets[n] = s; return s; }, setFrozenRows() {}, getMaxRows: () => 1000, insertRowsAfter() {},
    getDataRange: () => ({ getValues: () => { const w = d[0].length; return d.map(r => Array.from({ length: w }, (_, i) => r[i] ?? '')); } }),
    getRange: (r, c, h, w) => ({ setValues(v) { v.forEach((row, i) => d[r - 1 + i] = row.map(x => { if (typeof x === 'string' && x[0] === "'") return x.slice(1); assert.ok(r === 1 || x === '', 'unprotected cell: ' + x); return x; })); return this; }, setFontWeight() { return this; } }) }; return s; };
  const ss = { getSheets: () => [sheet()], insertSheet: n => sheet().setName(n), getSheetByName: n => sheets[n], getId: () => 'DB', getUrl: () => 'u' };
  const ctx = vm.createContext({ console: { log() {}, error() {} }, SpreadsheetApp: { create: () => ss, openById: () => ss, flush() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k], getProperties: () => props, setProperty: (k, v) => props[k] = v }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'Boss@co.example' }), getActiveUser: () => ({ getEmail: () => active }) }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: { formatDate: () => T }, ScriptApp: { getService: () => ({ getUrl: () => 'https://app' }) }, MailApp: { sendEmail: m => mails.push(m) }, HtmlService: {} });
  vm.runInContext(fs.readFileSync(__dirname + '/../src/core.js', 'utf8') + fs.readFileSync(__dirname + '/../src/Server.gs', 'utf8'), ctx);
  ctx.setup(); assert.throws(() => ctx.setup(), /Already/);
  const boss = ctx.api('view').view; assert.equal(boss.me.access.settings, 'admin');
  const all = Object.fromEntries(Core.MODULES.map(m => [m, 'user']));
  assert.equal(ctx.api('saveUser', { isNew: true, id: 'ana@co.example', name: '=IMPORTXML("x")', title: '', team: 'consultant', active: true, access: all }).ok, true);
  assert.equal(ctx.api('saveRules', { emailNotices: true }).ok, true);
  active = 'ana@co.example'; const sent = ctx.api('submitFinance', fin({ amount: 250000 })); assert.equal(sent.ok, true, sent.message);
  assert.deepEqual(mails[0].to, 'boss@co.example'); assert.ok(!mails[0].body.includes('250'));
  active = 'boss@co.example'; const r = ctx.api('decide', { id: sent.id, approve: true }); assert.equal(r.ok, true);
  assert.equal(r.view.requests[0].status, 'Approved'); assert.equal(r.view.requests[0].amount, 250000); assert.equal(mails[1].to, 'ana@co.example');
  assert.equal(sheets.requests.d.length, 2); assert.equal(sheets.users.d[2][1], '=IMPORTXML("x")');
  active = 'spy@co.example'; assert.equal(ctx.api('view').denied, true); active = ''; assert.equal(ctx.api('view').denied, true);
});
