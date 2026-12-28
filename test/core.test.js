const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), vm = require('vm');
const Core = require('../src/core.js'); global.Core = Core; const Demo = require('../src/demo.js');
const T = '2026-06-15', clock = { now: T + 'T04:00:00.000Z', today: T }, em = k => k + '@demo.example';
const fresh = () => { const db = Demo.build(T), files = {}; db.store = f => { const id = 'F' + Object.keys(files).length; files[id] = f.data; return id; }; db.fetch = id => files[id] || 'none'; db.projects.find(p => p.kind === 'office').budget[0].amount = 5e9; return db; };
const PDF = { name: 'bill.pdf', data: 'JVBERi0xLjQK' };
const SIGN = 'M20 50L30 40L40 55L50 38L60 56L70 40L80 52L90 44';
const run = (db, who, action, p) => Core.handle(db, em(who), action, p && p.approve === true && !('sign' in p) ? { ...p, sign: SIGN } : p, clock);
const who = (db, id) => Core.waitingFor(db, Core.find(db.requests, id)).map(e => e.split('@')[0]).sort().join();
const ok = (db, who, a, p) => { const r = run(db, who, a, p); assert.equal(r.ok, true, r.message); return r; };
const no = (db, who, a, p, re) => { const before = JSON.stringify({ ...db, dirty: 0 }); const r = run(db, who, a, p); assert.equal(r.ok, false, 'should be refused'); assert.match(r.message, re); assert.equal(JSON.stringify({ ...db, dirty: 0 }), before, 'refusal must not change data'); };
const fin = (o = {}) => ({ title: 'Test', category: 'Operational', amount: 1000000, start: T, projectId: 'OFC26-001', budgetLine: 'L1', note: '', ...o });

test('strangers and inactive people get nothing', () => {
  const db = fresh(); assert.equal(run(db, 'ghost', 'view').denied, true); assert.equal(run(db, 'ghost', 'view').view, undefined);
  Core.find(db.users, em('dwi')).active = false; assert.equal(run(db, 'dwi', 'view').denied, true);
  assert.equal(run(db, 'nopal', 'constructor').ok, false); assert.equal(run(db, 'nopal', '__proto__').ok, false);
});
test('leave: counts working days, holds the balance, blocks overlap and overdraw', () => {
  const db = fresh(), left = ok(db, 'tesya', 'view').view.me.leave.left; assert.equal(left, 12);
  const v = ok(db, 'tesya', 'submitLeave', { category: 'Annual leave', start: '2026-07-06', end: '2026-07-12' }).view;
  assert.equal(v.me.leave.left, 7); assert.equal(v.me.leave.held, 5);
  no(db, 'tesya', 'submitLeave', { category: 'Annual leave', start: '2026-07-10', end: '2026-07-14' }, /already have leave/);
  no(db, 'tesya', 'submitLeave', { category: 'Annual leave', start: '2026-08-03', end: '2026-08-14' }, /7 left/);
  no(db, 'tesya', 'submitLeave', { category: 'Annual leave', start: '2026-12-30', end: '2027-01-04' }, /new year/);
  no(db, 'tesya', 'submitLeave', { category: 'Annual leave', start: '2026-02-31', end: '2026-03-04' }, /not a valid date/);
  no(db, 'tesya', 'submitLeave', { category: 'Annual leave', start: '2026-06-01', end: '2026-06-02' }, /past/);
  const id = v.requests[0].id; assert.equal(ok(db, 'tesya', 'cancel', { id }).view.me.leave.left, 12);
});
test('medical: HR first, then finance, health details hidden from finance, admin pays', () => {
  const db = fresh(), r = ok(db, 'tedy', 'submitMedical', { category: 'Dental', amount: 500000, start: T, file: PDF, note: 'root canal' }), id = r.id;
  no(db, 'sam', 'decide', { id, approve: true }, /not waiting for you/);
  const seen = ok(db, 'sam', 'view').view.requests.find(x => x.id === id);
  assert.equal(seen.note, ''); assert.equal(seen.category, 'Medical'); assert.ok(!JSON.stringify(seen).includes('Dental'));
  ok(db, 'astrid', 'decide', { id, approve: true, note: 'root canal ok' });
  assert.ok(!JSON.stringify(ok(db, 'sam', 'view').view.requests.find(x => x.id === id)).includes('root canal'));
  ok(db, 'sam', 'decide', { id, approve: true }); no(db, 'darmastyo', 'markPaid', { id }, /finance admin/);
  ok(db, 'sam', 'markPaid', { id }); no(db, 'sam', 'markPaid', { id }, /finance admin/);
  no(db, 'tedy', 'submitMedical', { category: 'Dental', amount: 4600000, start: T, file: PDF }, /remaining medical/);
  no(db, 'tedy', 'submitMedical', { category: 'Dental', amount: 1, start: T }, /receipt is required/);
});
test('money: finance manager, then one BOD up to Rp 100 million and two above it', () => {
  const db = fresh(); let id = ok(db, 'nopal', 'submitFinance', fin({ amount: 100000000 })).id;
  assert.equal(who(db, id), 'sam'); no(db, 'ilham', 'decide', { id, approve: true }, /not waiting/); ok(db, 'sam', 'decide', { id, approve: true });
  assert.equal(who(db, id), 'darmastyo,ilham'); ok(db, 'ilham', 'decide', { id, approve: true }); assert.equal(Core.find(db.requests, id).status, 'Approved');
  id = ok(db, 'nopal', 'submitFinance', fin({ amount: 100000001 })).id; ok(db, 'sam', 'decide', { id, approve: true }); ok(db, 'ilham', 'decide', { id, approve: true });
  assert.equal(Core.find(db.requests, id).status, 'Pending'); no(db, 'ilham', 'decide', { id, approve: true }, /not waiting/); assert.equal(who(db, id), 'darmastyo'); ok(db, 'darmastyo', 'decide', { id, approve: true }); assert.equal(Core.find(db.requests, id).status, 'Approved');
  id = ok(db, 'nopal', 'submitFinance', fin()).id; no(db, 'sam', 'decide', { id, approve: false }, /reason/); no(db, 'sam', 'decide', { id, approve: 'yes' }, /reason/); no(db, 'seiba', 'decide', { id, approve: true }, /not waiting/);
});
test('the only finance manager cannot sign their own request: a BOD member signs that step', () => {
  const db = fresh(), id = ok(db, 'sam', 'submitFinance', fin()).id; no(db, 'sam', 'decide', { id, approve: true }, /not waiting/);
  assert.deepEqual(Core.find(db.requests, id).steps, ['bod', 'bod']); no(db, 'sam', 'submitFinance', fin({ amount: 2e8 }), /3 different approvers/);
});
test('leave: project manager or one level up, then HR, then one BOD', () => {
  const db = fresh(), lv = d => ({ category: 'Annual leave', start: d, end: d }), file = (w, d) => { const id = ok(db, w, 'submitLeave', lv(d)).id; return [id, Core.find(db.requests, id).steps.join()]; };
  let [id, st] = file('tesya', '2026-08-03'); assert.equal(st, 'lead,hr,bod'); assert.equal(who(db, id), 'panji'); no(db, 'astrid', 'decide', { id, approve: true }, /not waiting/);
  ok(db, 'panji', 'decide', { id, approve: true }); ok(db, 'astrid', 'decide', { id, approve: true }); assert.equal(who(db, id), 'darmastyo,ilham'); ok(db, 'darmastyo', 'decide', { id, approve: true }); assert.equal(Core.find(db.requests, id).status, 'Approved');
  Core.find(db.users, em('arif')).level = 'Specialist / SPV';
  [id, st] = file('ais', '2026-08-03'); assert.equal(st, 'upper,hr,bod'); assert.equal(who(db, id), 'arif');                                     // HQ goes by level, even on a project
  [id, st] = file('arif', '2026-08-03'); assert.equal(who(db, id), 'sam,seiba', 'the other manager is kept for the HR step');
  [id, st] = file('seiba', '2026-08-03'); assert.equal(st, 'hr,bod');                                                                              // nobody above a manager but the BOD
  [id, st] = file('astrid', '2026-08-03'); assert.equal(st, 'bod,bod');                                                                             // HR's own leave
  [id, st] = file('tedy', '2026-08-03'); assert.equal(st, 'upper,hr,bod'); assert.equal(who(db, id), 'nopal');                                   // manages a project, is on nobody else's
  Core.find(db.users, em('nopal')).active = false; assert.equal(who(db, id), 'panji', 'an empty level is skipped');
  [id, st] = file('ilham', '2026-08-03'); assert.equal(st, 'hr,bod'); ok(db, 'astrid', 'decide', { id, approve: true }); assert.equal(who(db, id), 'darmastyo');
});
test('every approval needs a signature drawn by hand, and only readers of the request can fetch it', () => {
  const db = fresh(), id = ok(db, 'nopal', 'submitFinance', fin()).id;
  for (const sign of ['', undefined, 'M1 1L2 2', '<svg onload=alert(1)>', SIGN + '"/><script>', 'M1 1' + 'L2 2'.repeat(2000), SIGN + 'L9999 1']) no(db, 'sam', 'decide', { id, approve: true, sign }, /signature/);
  ok(db, 'sam', 'decide', { id, approve: true }); const v = ok(db, 'nopal', 'view').view; assert.ok(!JSON.stringify(v).includes(SIGN)); assert.equal(v.requests.find(x => x.id === id).decisions[0].signed, true);
  assert.deepEqual(run(db, 'nopal', 'signatures', { id }).signs, [SIGN]); no(db, 'tyas', 'signatures', { id }, /cannot open/); no(db, 'astrid', 'signatures', { id }, /cannot open/); no(db, 'sam', 'signatures', { id: 'PAY-2026-05' }, /cannot open/);
  assert.equal(run(db, 'ilham', 'signatures', { id: 'PAY-2026-05' }).signs.length, 1);
  const x = ok(db, 'nopal', 'submitFinance', fin()).id; ok(db, 'sam', 'decide', { id: x, approve: false, note: 'No' });
});
test('a request nobody could approve is refused, not left stuck', () => {
  const db = fresh(); Core.find(db.users, em('darmastyo')).bod = false; no(db, 'nopal', 'submitFinance', fin({ amount: 100000001 }), /3 different approvers/);
  ok(db, 'nopal', 'submitFinance', fin()); Core.find(db.users, em('sam')).access.finance = 'user'; no(db, 'nopal', 'submitFinance', fin(), /different approvers/);
});
test('consultants: G1 is lowest and G3 highest, so leave without a project goes G1 to G2 to G3', () => {
  const db = fresh(), lv = { category: 'Annual leave', start: '2026-09-07', end: '2026-09-07' }, file = w => Core.find(db.requests, ok(db, w, 'submitLeave', lv).id), level = w => Core.find(db.users, em(w)).level;
  assert.deepEqual(['tedy', 'nopal', 'panji'].map(level), ['G1', 'G2', 'G3']);
  db.projects.forEach(p => { p.status = 'Closed'; });
  let r = file('tedy'); assert.equal(who(db, r.id), 'nopal'); no(db, 'panji', 'decide', { id: r.id, approve: true }, /not waiting/);
  r = file('nopal'); assert.equal(who(db, r.id), 'panji');
  r = file('panji'); assert.deepEqual(r.steps, ['hr', 'bod']);
});
test('someone who is needed later cannot use up their signature early', () => {
  const db = fresh(); Core.find(db.users, em('seiba')).access.hr = 'approval'; const id = ok(db, 'arif', 'submitLeave', { category: 'Annual leave', start: '2026-08-03', end: '2026-08-03' }).id; assert.equal(who(db, id), 'astrid,sam,seiba');
  Core.find(db.users, em('seiba')).access.hr = 'user'; assert.equal(who(db, id), 'sam,seiba');
});
test('only the project manager and division lead open a project dashboard, besides those who sign or review', () => {
  const db = fresh(), see = (w, name) => { const p = ok(db, w, 'view').view.projects.find(p => p.name === name); return p ? !!p.money : null; }, M = 'Museum AR experience', I = 'Open media index';
  for (const [w, x] of [['panji', true], ['dimas', true], ['ilham', true], ['darmastyo', true], ['sam', true], ['seiba', true], ['tyas', false], ['nopal', false], ['angga', false], ['upil', null], ['astrid', null], ['tedy', null]]) assert.equal(see(w, M), x, w + ' on ' + M);
  for (const [w, x] of [['upil', true], ['indri', false], ['yogi', null], ['dimas', null]]) assert.equal(see(w, I), x, w + ' on ' + I);
  const v = ok(db, 'tyas', 'view').view, p = v.projects.find(p => p.name === M); assert.equal(p.progress, undefined); assert.equal(p.canEdit, false); assert.ok(!JSON.stringify(v).includes('610000000'));
  assert.ok(v.requests.every(r => r.owner === em('tyas'))); assert.equal(v.audit, undefined); assert.equal(v.company, undefined); assert.ok(v.people.every(p => !p.access));
});
test('admin reviews every request, signs only new projects and as one level up, and still sees no health detail or salary', () => {
  const db = fresh(), v = ok(db, 'seiba', 'view').view; assert.equal(v.requests.length, db.requests.length); assert.ok(v.requests.every(r => !r.canDecide || ['upper', 'admin'].includes(r.steps[r.step])));
  assert.equal(v.payruns, undefined); assert.ok(v.requests.filter(r => r.type === 'medical').every(r => r.redacted && r.category === 'Medical'));
  const b = ok(db, 'ilham', 'view').view; assert.ok(!b.requests.some(r => r.type === 'medical'), 'claims never reach the BOD'); assert.ok(b.requests.some(r => r.type === 'leave'));
  assert.ok(ok(db, 'astrid', 'view').view.requests.every(r => r.owner === em('astrid') || r.steps.includes('hr')));
});
test('budgets: the project manager only, then finance and the BOD, and approval makes it live', () => {
  const db = fresh(), pid = db.projects[1].id, lines = [{ category: 'Direct cost', item: 'x', amount: 5000000, detail: '' }]; db.requests = db.requests.filter(r => r.projectId !== pid);
  for (const w of ['yogi', 'nopal', 'panji', 'sam', 'ilham', 'seiba']) no(db, w, 'submitBudget', { projectId: pid, lines }, /project manager/);
  no(db, 'tedy', 'submitBudget', { projectId: pid, lines: [{ ...lines[0], category: 'People' }] }, /budget category/);
  const id = ok(db, 'tedy', 'submitBudget', { projectId: pid, lines }).id; no(db, 'tedy', 'submitBudget', { projectId: pid, lines }, /already waiting/);
  ok(db, 'sam', 'decide', { id, approve: true }); assert.notDeepEqual(db.projects[1].budget, lines); ok(db, 'ilham', 'decide', { id, approve: true }); assert.deepEqual(db.projects[1].budget, [{ ...lines[0], id: 'L3' }]);
  const big = ok(db, 'tedy', 'submitBudget', { projectId: pid, lines: [{ ...lines[0], amount: 100000001 }] }).id; assert.deepEqual(Core.find(db.requests, big).steps, ['finance', 'bod', 'bod']);
});
test('new projects and initiatives wait for the admin, and stay shut until then', () => {
  const db = fresh(), p = { kind: 'initiative', name: 'Lab', division: 'research', lead: em('upil'), members: [em('yogi')], start: T, end: T, goal: 'Try' }, pid = () => db.projects.at(-1).id;
  no(db, 'nopal', 'saveProject', p, /does not add initiatives/); no(db, 'yogi', 'saveProject', { ...p, kind: 'project', client: 'C' }, /does not add projects/); no(db, 'yogi', 'saveProject', { ...p, division: 'ae' }, /division/); no(db, 'yogi', 'saveProject', { ...p, kind: 'x' }, /kind/);
  let id = ok(db, 'yogi', 'saveProject', p).id; assert.match(pid(), /^INI26-/); assert.equal(db.projects.at(-1).status, 'Proposed'); assert.equal(who(db, id), 'seiba'); no(db, 'panji', 'decide', { id, approve: true }, /not waiting/);
  no(db, 'upil', 'submitBudget', { projectId: pid(), lines: [] }, /not approved yet/); no(db, 'yogi', 'submitFinance', fin({ projectId: pid() }), /not approved yet/); no(db, 'upil', 'saveProject', { ...p, id: pid(), status: 'Active' }, /cannot edit/);
  ok(db, 'seiba', 'decide', { id, approve: true }); assert.equal(db.projects.at(-1).status, 'Planning'); no(db, 'yogi', 'submitFinance', fin({ projectId: pid() }), /no approved budget/); no(db, 'upil', 'saveInvoice', { projectId: pid(), label: 'x', amount: 1, due: T, status: 'Planned' }, /billing/);
  id = ok(db, 'dimas', 'saveProject', { ...p, division: 'creative', lead: em('dimas') }).id; ok(db, 'seiba', 'decide', { id, approve: false, note: 'Not now' }); assert.equal(db.projects.at(-1).status, 'Declined'); assert.ok(!ok(db, 'dimas', 'view').view.projects.some(x => x.id === pid()));
  id = ok(db, 'ais', 'saveProject', { ...p, kind: 'office', division: 'hq', lead: em('seiba') }).id; ok(db, 'ais', 'cancel', { id }); assert.equal(db.projects.at(-1).status, 'Declined');
  id = ok(db, 'seiba', 'saveProject', { ...p, kind: 'office', division: 'hq', lead: em('seiba') }).id; assert.deepEqual(Core.find(db.requests, id).steps, ['bod'], 'the only admin cannot approve their own');
});
test('projects and billing', () => {
  const db = fresh(), p = { name: 'N', client: 'C', status: 'Active', lead: em('nopal'), members: [em('tyas')], start: T, end: T, value: 0, progress: 0 };
  no(db, 'tyas', 'saveProject', p, /does not add projects/); ok(db, 'seiba', 'decide', { id: ok(db, 'nopal', 'saveProject', p).id, approve: true }); const id = db.projects.at(-1).id; no(db, 'tyas', 'saveProject', { ...p, id }, /cannot edit/);
  const inv = { projectId: id, label: 'T1', amount: 5, due: T, status: 'Planned' }; ok(db, 'nopal', 'saveInvoice', inv); const iid = db.invoices.at(-1).id;
  no(db, 'nopal', 'saveInvoice', { ...inv, id: iid, status: 'Paid' }, /Only finance/); ok(db, 'sam', 'saveInvoice', { ...inv, id: iid, status: 'Paid' }); no(db, 'nopal', 'saveInvoice', { ...inv, id: iid, status: 'Planned' }, /Only finance/);
});
test('settings: roles per menu, last admin is protected, each menu owns its rules', () => {
  const db = fresh(), boss = Core.find(db.users, em('seiba')), u = { id: boss.id, name: 'R', title: '', team: 'hq', level: 'Manager', active: true, access: { ...boss.access, settings: 'user' } };
  no(db, 'seiba', 'saveUser', u, /At least one active/); no(db, 'sam', 'saveUser', u, /Only a settings admin/);
  for (const w of ['ilham', 'nopal']) no(db, w, 'saveUser', { ...u, bod: true }, /Only a settings admin/);
  no(db, 'seiba', 'saveUser', { ...u, level: 'G1', access: boss.access }, /level/);
  ok(db, 'seiba', 'saveUser', { isNew: true, id: 'New@Demo.example', name: 'New', title: '', team: 'ae', level: 'Junior AE', active: true, access: { ...boss.access, hr: 'user' } }); assert.ok(Core.find(db.users, 'new@demo.example'));
  no(db, 'seiba', 'saveUser', { ...u, access: { ...boss.access, hr: 'owner' } }, /role/);
  no(db, 'sam', 'saveRules', { leaveQuota: 20 }, /not an admin/); ok(db, 'sam', 'saveRules', { oneBodUpTo: 50000000 });
  no(db, 'seiba', 'saveTeams', { teams: [{ id: 'hq', name: 'HQ', levels: ['Officer', 'Specialist / SPV', 'Manager'] }] }, /still has members/); no(db, 'seiba', 'saveTeams', { teams: [{ id: 'hq', name: 'HQ', levels: ['Officer'] }] }, /still at level Manager/);
});

test('Google adapter: identity from Google, text-only cells, survives a round trip', () => {
  const sheets = {}, props = {}, mails = []; let active = 'boss@co.example';
  const sheet = () => { const d = []; const s = { d, setName(n) { sheets[n] = s; return s; }, setFrozenRows() {}, getMaxRows: () => 1000, insertRowsAfter() {},
    getDataRange: () => ({ getValues: () => { const w = d[0].length; return d.map(r => Array.from({ length: w }, (_, i) => r[i] ?? '')); } }),
    getRange: (r, c, h, w) => ({ setValues(v) { v.forEach((row, i) => d[r - 1 + i] = row.map(x => { if (typeof x === 'string' && x[0] === "'") return x.slice(1); assert.ok(r === 1 || x === '', 'unprotected cell: ' + x); return x; })); return this; }, setFontWeight() { return this; } }) }; return s; };
  const ss = { getSheets: () => [sheet()], insertSheet: n => sheet().setName(n), getSheetByName: n => sheets[n], getId: () => 'DB', getUrl: () => 'u' };
  const blobs = [], drive = { createFolder: n => ({ getId: () => 'DIR' }), getFolderById: id => ({ createFile: b => { assert.equal(id, 'DIR'); blobs.push(b); return { getId: () => 'B' + (blobs.length - 1) }; } }), getFileById: id => ({ getBlob: () => ({ getBytes: () => blobs[Number(id.slice(1))].bytes }) }), getRootFolder: () => ({ getOwner: () => ({ getEmail: () => 'Boss@co.example' }) }) };
  const kept = {}, made = [], ev = (title, day, o = {}) => ({ getId: () => 'E' + title, getTitle: () => title, isAllDayEvent: () => !!o.all, getVisibility: () => o.vis || 'DEFAULT', getAllDayStartDate: () => new Date(day), getAllDayEndDate: () => new Date(Date.parse(day) + 864e5), getStartTime: () => new Date(day), getEndTime: () => new Date(day), getLocation: () => 'Room' });
  const cal = { getDefaultCalendar: () => ({}), getCalendarById: id => id === 'lost@co.example' ? null : { getEvents: () => [ev('Town hall', T), ev('Doctor', T, { vis: 'PRIVATE' })], getEventById: i => made.find(m => m.id === i) || null, createEvent: (t, a) => { const m = { id: 'N' + made.length, t, a, getId: () => m.id, setTitle: x => m.t = x, setTime: x => m.a = x, setLocation() {}, deleteEvent: () => made.splice(made.indexOf(m), 1) }; made.push(m); return m; } } };
  const ctx = vm.createContext({ console: { log() {}, error() {} }, SpreadsheetApp: { create: () => ss, openById: () => ss, flush() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k], getProperties: () => props, setProperty: (k, v) => props[k] = v }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'Boss@co.example' }), getActiveUser: () => ({ getEmail: () => active }) }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: { formatDate: () => T, base64Decode: s => Buffer.from(s, 'base64'), base64Encode: b => Buffer.from(b).toString('base64'), newBlob: (bytes, type, name) => ({ bytes, type, name }) }, ScriptApp: { getService: () => ({ getUrl: () => 'https://app' }) }, DriveApp: drive, CalendarApp: cal, CacheService: { getScriptCache: () => ({ get: k => kept[k], put: (k, v) => kept[k] = v }) }, MailApp: { sendEmail: m => mails.push(m) }, HtmlService: {} });
  vm.runInContext(fs.readFileSync(__dirname + '/../src/core.js', 'utf8') + fs.readFileSync(__dirname + '/../src/Server.gs', 'utf8'), ctx);
  ctx.setup(); assert.throws(() => ctx.setup(), /Already/);
  const boss = ctx.api('view').view; assert.equal(boss.me.access.settings, 'admin');
  const all = Object.fromEntries(Core.MODULES.map(m => [m, 'user']));
  assert.equal(ctx.api('saveUser', { isNew: true, id: 'ana@co.example', name: '=IMPORTXML("x")', title: '', team: 'consultant', active: true, access: all }).ok, true);
  const board = n => ctx.api('saveUser', { isNew: true, id: n + '@co.example', name: n, title: '', team: 'hq', bod: true, active: true, access: all }); assert.equal(board('one').ok, true);
  assert.equal(ctx.api('saveRules', { emailNotices: true }).ok, true);
  const head = sheets.projects.d[0], put = { id: 'OFC26-001', name: 'Office', client: 'Internal', status: 'Active', lead: 'one@co.example', members: '[]', start: T, end: T, value: 0, progress: 0, budget: JSON.stringify([{ id: 'L1', category: 'Direct cost', item: 'Paper', amount: 300000 }]), kind: 'office', division: 'hq' };
  sheets.projects.d.push(head.map(h => put[h] ?? ''));
  active = 'ana@co.example'; assert.match(ctx.api('submitFinance', fin({ amount: 300001 })).message, /more than what is left/); const sent = ctx.api('submitFinance', fin({ amount: 250000, file: PDF })); assert.equal(sent.ok, true, sent.message);
  assert.deepEqual(mails[0].to, 'boss@co.example'); assert.ok(!mails[0].body.includes('250'));
  active = 'boss@co.example'; assert.equal(ctx.api('decide', { id: sent.id, approve: true }).ok, false, 'no signature'); assert.equal(ctx.api('decide', { id: sent.id, approve: true, sign: SIGN }).ok, true);
  active = 'one@co.example'; const r = ctx.api('decide', { id: sent.id, approve: true, sign: SIGN }); assert.equal(r.ok, true, r.message); assert.equal(ctx.api('signatures', { id: sent.id }).signs[1], SIGN);
  assert.equal(r.view.requests[0].status, 'Approved'); assert.equal(r.view.requests[0].amount, 250000); assert.equal(mails[1].to, 'one@co.example'); assert.equal(mails[2].to, 'ana@co.example');
  assert.equal(blobs.length, 1); assert.match(blobs[0].name, /^FN-.* bill\.pdf$/); assert.equal(ctx.api('file', { id: sent.id }).data, PDF.data); assert.equal(ctx.api('wallpaper').ok, false);
  active = 'boss@co.example'; const C = { calendars: [{ id: 'all@co.example', name: 'All' }, { id: 'lost@co.example', name: 'Lost' }], calendarOut: 'all@co.example' }; assert.equal(ctx.api('saveRules', C).ok, true); assert.equal(ctx.api('saveRules', { calendars: [{ id: 'nope', name: 'x' }] }).ok, false);
  active = 'ana@co.example'; const week = ctx.api('calendar', { from: T, days: 7 }); assert.equal(week.failed.join(), 'Lost'); assert.equal(week.events.map(e => e.title).join(), 'Town hall,Busy'); assert.equal(week.events[1].place, ''); assert.equal(ctx.api('view').view.rules.calendars.length, 0);
  const M = { title: 'Sync', date: T, time: '09:00', place: '', projectId: '', invited: ['boss@co.example'] }; assert.equal(ctx.api('saveMeeting', M).ok, true); assert.equal(made.length, 1); const mid = sheets.meetings.d[1][0]; ctx.api('saveMeeting', { ...M, id: mid, title: 'Sync 2' }); assert.equal(made.length, 1); assert.equal(made[0].t, 'Sync 2'); ctx.api('cancelMeeting', { id: mid }); assert.equal(made.length, 0);
  active = 'one@co.example'; const mailed = mails.length, jo = ctx.api('saveJob', { kind: 'project', name: 'Port', client: 'C', division: 'consultant', lead: 'ana@co.example', start: T, end: T, value: 1, brief: 'Go', sign: SIGN }); assert.equal(jo.ok, true, jo.message); assert.equal(mails[mailed].to, 'ana@co.example');
  sheets.requests.d.forEach(row => row.splice(-2)); active = 'boss@co.example'; ctx.upgrade(); assert.equal(sheets.requests.d[0].at(-1), 'file'); active = 'one@co.example';
  assert.equal(sheets.requests.d.length, 2); assert.equal(sheets.users.d[2][1], '=IMPORTXML("x")');
  active = 'spy@co.example'; assert.equal(ctx.api('view').denied, true); active = ''; assert.equal(ctx.api('view').denied, true);
});

test('money comes off one budget item, never more than what is left on it', () => {
  const db = fresh(), pid = db.projects[0].id, f = o => fin({ projectId: pid, budgetLine: 'L4', ...o }), left = (w, item) => ok(db, w, 'view').view.charge.find(c => c.id === pid).items.find(i => i.id === item).left;
  assert.equal(left('nopal', 'L4'), 6500000); assert.equal(left('indri', 'L4'), undefined, 'a member does not see the balance');
  no(db, 'nopal', 'submitFinance', f({ amount: 6500001 }), /Only Rp 6\.500\.000 is left for "Panel/); no(db, 'indri', 'submitFinance', f({ amount: 6500001 }), /more than what is left/);
  no(db, 'nopal', 'submitFinance', f({ budgetLine: 'L9' }), /budget item/); no(db, 'nopal', 'submitFinance', f({ projectId: '' }), /Choose the project/); no(db, 'dwi', 'submitFinance', f(), /project you are on/); no(db, 'angga', 'submitFinance', f({ projectId: db.projects[8].id }), /not approved/);
  const id = ok(db, 'indri', 'submitFinance', f({ amount: 6000000 })).id; assert.equal(left('nopal', 'L4'), 500000, 'waiting money is already held');
  const seen = ok(db, 'sam', 'view').view.requests.find(r => r.id === id); assert.equal(seen.budgetItem, 'Panel and dashboards'); assert.equal(seen.items.find(i => i.id === 'L4').left, 6500000); assert.equal(ok(db, 'indri', 'view').view.requests.find(r => r.id === id).items, undefined);
  ok(db, 'sam', 'decide', { id, approve: false, note: 'No' }); assert.equal(left('nopal', 'L4'), 6500000, 'a refusal gives it back');
  no(db, 'tesya', 'submitTrip', { title: 'x', category: 'Claim after the trip', start: T, end: T, projectId: db.projects[2].id, budgetLine: 'L2', lines: [{ category: 'Transport', item: 'x', amount: 2e7 }] }, /more than what is left/);
});
test('a revised budget keeps what was already charged, also when it comes from Excel without ids', () => {
  const db = fresh(), p = db.projects[1], was = p.budget.map(l => ({ category: l.category, item: l.item, amount: l.amount })), send = lines => ({ projectId: p.id, lines });
  no(db, 'tedy', 'submitBudget', send([was[0]]), /Media monitoring" already has Rp 57\.000\.000/); no(db, 'tedy', 'submitBudget', send([was[0], { ...was[1], amount: 56e6 }]), /cannot go below/);
  const id = ok(db, 'tedy', 'submitBudget', send([{ ...was[0], item: 'Extra', amount: 1e6 }, { ...was[1], amount: 80e6 }, was[0]])).id; assert.deepEqual(Core.find(db.requests, id).lines.map(l => l.id), ['L3', 'L2', 'L1']);
});
test('uploads: one real document, checked by its content, opened only by people who may see it', () => {
  const db = fresh(), m = f => ({ category: 'Dental', amount: 100000, start: T, file: f });
  for (const f of [{ name: 'a.pdf', data: 'PGh0bWw+' }, { name: 'a.html', data: PDF.data }, { name: 'a.pdf', data: PDF.data + '"><' }, { name: 'a.exe', data: 'TVqQAAMA' }]) no(db, 'tedy', 'submitMedical', m(f), /must be a PDF/);
  no(db, 'tedy', 'submitMedical', m({ name: 'a.pdf', data: 'JVBERi0x' + 'AAAA'.repeat(1750000) }), /bigger than 5 MB/); no(db, 'nopal', 'submitFinance', fin({ category: 'Reimbursement' }), /receipt is required/);
  const id = ok(db, 'tedy', 'submitMedical', m({ ...PDF, name: '../../<b>bill.pdf' })).id; assert.ok(!/[<>\/]/.test(Core.find(db.requests, id).file.name)); assert.ok(!JSON.stringify(db.requests).includes(PDF.data));
  for (const w of ['tedy', 'astrid', 'sam']) assert.equal(run(db, w, 'file', { id }).data, PDF.data); for (const w of ['seiba', 'nopal', 'ilham']) no(db, w, 'file', { id }, /cannot open/);
  assert.equal(ok(db, 'seiba', 'view').view.requests.find(r => r.id === id).file, null);
});
test('initiatives belong to Research and Creative, and only an admin changes the background', () => {
  const db = fresh(), p = { kind: 'initiative', name: 'Lab', division: 'creative', lead: em('dimas'), members: [], start: T, end: T, goal: 'Try' };
  for (const w of ['panji', 'nopal', 'angga', 'ais', 'seiba']) { assert.ok(!ok(db, w, 'view').view.me.can.adds.includes('initiative'), w); no(db, w, 'saveProject', p, /initiatives/); }
  no(db, 'dimas', 'saveProject', { ...p, members: [em('nopal')] }, /not in the Research or Creative/); ok(db, 'dimas', 'saveProject', { ...p, members: [em('yogi')] });
  for (const w of ['nopal', 'angga', 'ais']) assert.ok(!ok(db, w, 'view').view.projects.some(x => x.kind === 'initiative'), w);
  const jpg = { name: 'w.jpg', data: '/9j/4AAQ' }; no(db, 'astrid', 'saveRules', { background: { id: 'dusk' } }, /not an admin/); no(db, 'seiba', 'saveRules', { background: { id: 'x' } }, /background/); no(db, 'seiba', 'saveRules', { background: { id: 'custom', file: PDF } }, /JPG or PNG/);
  ok(db, 'seiba', 'saveRules', { background: { id: 'custom', file: jpg } }); assert.equal(run(db, 'nopal', 'wallpaper').data, jpg.data); assert.equal(ok(db, 'seiba', 'saveRules', { background: { id: 'dusk' } }).view.background.id, 'dusk');
});
